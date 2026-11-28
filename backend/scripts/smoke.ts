// npm run smoke → exercises every endpoint in-process against a throwaway data dir.
// Uses whatever mode the env gives (mock without FAL_KEY). Exits non-zero on the first failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
// Never run tests against the real database (backend/.env DATABASE_URL). Postgres only when asked
// explicitly with SMOKE_DATABASE_URL, which must point to an empty, throwaway database.
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL ?? '';
// Never spend fal credits from a test run, even when backend/.env has a FAL_KEY.
process.env.FAL_KEY = '';
process.env.DATA_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), 'mahal-smoke-'));
process.env.MOCK_LATENCY_MS ??= '50';
process.env.ADMIN_EMAIL = 'admin@smoke.test';
process.env.ADMIN_PASSWORD = 'admin-pass-1';
process.env.DISABLE_STAFF_AUTH = 'false';
process.env.PUSH_DRY_RUN = 'true';
process.env.SMS_MODE = 'dev';
process.env.SMS_RESEND_SEC = '1'; // the real default is 30 s

const { app } = await import('../src/index.ts');
const { config } = await import('../src/config.ts');
const { outbox } = await import('../src/push.ts');
/** Push is fire-and-forget after the staff response; give it a moment (a DB lookup) to land. */
const settle = async (expected: number) => {
  for (let i = 0; i < 50 && outbox.length < expected; i++) await new Promise((r) => setTimeout(r, 20));
  await new Promise((r) => setTimeout(r, 50)); // and make sure nothing extra arrives
};

let failures = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : `\n    ${JSON.stringify(detail).slice(0, 400)}`}`);
  if (!ok) failures++;
}

// A real photo if given (SMOKE_PHOTO=path.jpg), else random bytes that the mock treats as a photo.
const photoBytes = process.env.SMOKE_PHOTO
  ? new Uint8Array(fs.readFileSync(process.env.SMOKE_PHOTO))
  : new Uint8Array(Array.from({ length: 4096 }, (_, i) => (i * 31 + 7) % 256));

/** Reporting needs a logged-in citizen: pass their token (none = anonymous, which must fail). */
async function submit(fields: Record<string, string>, token?: string, bytes = photoBytes) {
  const form = new FormData();
  form.set('photo', new File([bytes], 'photo.jpg', { type: 'image/jpeg' }));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await app.request('/api/reports', { method: 'POST', body: form, ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}) });
  return { status: res.status, body: (await res.json()) as any };
}
const get = async (p: string) => {
  const res = await app.request(p);
  return { status: res.status, body: (await res.json()) as any };
};

console.log(`mode: ${config.mode}, data: ${config.dataDir}\n`);

const health = await get('/api/health');
check('GET /api/health', health.status === 200 && health.body.ok === true, health.body);

// Three citizens logged in by phone (number → code → name), like the app does.
async function citizen(phone: string, name: string) {
  const post = async (p: string, body: unknown): Promise<any> => {
    const res = await app.request(p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return res.json();
  };
  const { devCode } = await post('/api/auth/phone/start', { phone });
  const auth = await post('/api/auth/phone/verify', { phone, code: devCode, displayName: name });
  return { id: auth.user.id as string, token: auth.token as string };
}
const A = await citizen('+905550001001', 'Ahmet Kaya');
const B = await citizen('+905550001002', 'Büşra Demir');
const C = await citizen('+905550001003', 'Cem Öztürk');
check('test citizens logged in by phone', !!A.token && !!B.token && !!C.token);

// Two live listeners, like the apps: dashboard (everything) and a phone (only A's reports).
type Got = { event: string; id?: string; data: any };
function listen(url: string) {
  const got: Got[] = [];
  const ctrl = new AbortController();
  void (async () => {
    const res = await app.request(url, { signal: ctrl.signal });
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let i: number;
        while ((i = buf.indexOf('\n\n')) !== -1) {
          const block = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const field = (k: string) => block.split('\n').find((l) => l.startsWith(`${k}:`))?.slice(k.length + 1).trim();
          const data = field('data');
          if (data) got.push({ event: field('event') ?? 'message', id: field('id'), data: JSON.parse(data) });
        }
      }
    } catch {
      /* aborted */
    }
  })();
  return { got, close: () => ctrl.abort() };
}
const dashboardFeed = listen('/api/events');
const phoneFeed = listen(`/api/events?reporterId=${A.id}&types=report.created,issue.updated`);
await new Promise((r) => setTimeout(r, 50));

const anon = await submit({ lat: '41.0662', lng: '29.0098', note: 'büyük çukur' });
check('report without login → 401 (Turkish message)', anon.status === 401 && typeof anon.body.error === 'string', anon.body);
const first = await submit({ lat: '41.0662', lng: '29.0098', note: 'büyük çukur' }, A.token);
check('POST /api/reports → accepted', first.status === 200 && first.body.verdict === 'accepted', first.body);
check('  points +10', first.body.pointsEarned === 10);
check('  stages recorded', first.body.report?.pipeline?.stages?.length >= 3, first.body.report?.pipeline);
check('  issue reportCount 1', first.body.issue?.reportCount === 1);
check('  photo private until checked (processing, photoUrl "")', first.body.report?.photoStatus === 'processing' && first.body.report?.photoUrl === '' && first.body.issue?.coverPhotoUrl === '', first.body.report);
check('  one vision call: analyze stage, no dedupe stage', first.body.report?.pipeline?.stages?.some((s: any) => s.stage === 'analyze') && !first.body.report?.pipeline?.stages?.some((s: any) => s.stage === 'dedupe'));

// ~10 m north of the first one.
const second = await submit({ lat: '41.06629', lng: '29.0098', note: 'pothole again' }, B.token);
check('same pothole 10 m away → merged', second.body.verdict === 'merged', second.body);
check('  merged into the same issue', second.body.issue?.id === first.body.issue?.id);
check('  reportCount 2', second.body.issue?.reportCount === 2);
check('  points +5', second.body.pointsEarned === 5);

const far = await submit({ lat: '41.07', lng: '29.02', note: 'pothole' }, A.token);
check('pothole 1 km away → new issue', far.body.verdict === 'accepted' && far.body.issue?.id !== first.body.issue?.id, far.body);

const selfie = await submit({ lat: '41.0662', lng: '29.0098', note: 'selfie' }, A.token);
if (config.mode === 'mock') {
  check('selfie → rejected with rejectReason', selfie.body.verdict === 'rejected' && !!selfie.body.report?.analysis?.rejectReason, selfie.body);
  check('  issue null, 0 points', selfie.body.issue === null && selfie.body.pointsEarned === 0);
}

const bad = await submit({ lat: 'abc', lng: '29' }, A.token);
check('invalid lat → 400', bad.status === 400 && typeof bad.body.error === 'string', bad);
const noPhoto = await app.request('/api/reports', { method: 'POST', body: new FormData(), headers: { authorization: `Bearer ${A.token}` } });
check('missing photo → 400', noPhoto.status === 400);

const list = await get('/api/issues');
const scores = list.body.issues.map((i: any) => i.priorityScore);
check('GET /api/issues sorted by priority', JSON.stringify(scores) === JSON.stringify([...scores].sort((a: number, b: number) => b - a)), scores);
const near = await get('/api/issues?near=41.0662,29.0098&radius=100&status=open');
check('GET /api/issues?near&radius&status', near.body.issues.length === 1, near.body.issues.length);
const badFilter = await get('/api/issues?status=nope');
check('invalid status filter → 400', badFilter.status === 400);

const detail = await get(`/api/issues/${first.body.issue.id}`);
check('GET /api/issues/:id with reports', detail.status === 200 && detail.body.reports.length === 2, detail.body);
check('GET /api/reports/:id', (await get(`/api/reports/${first.body.report.id}`)).status === 200);
check('GET /api/issues/unknown → 404', (await get('/api/issues/iss_nope')).status === 404);

// ---- "Ben de gördüm" (confirm without a photo, citizen login). The far issue was reported by A.
const confirm = async (id: string, token?: string) => {
  const res = await app.request(`/api/issues/${id}/confirm`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: '{}',
  });
  return { status: res.status, body: (await res.json()) as any };
};
const farBefore = far.body.issue;
check('confirm without login → 401', (await confirm(farBefore.id)).status === 401);
const c1 = await confirm(farBefore.id, C.token);
check('confirm → reportCount +1, confirmCount 1', c1.status === 200 && c1.body.reportCount === farBefore.reportCount + 1 && c1.body.confirmCount === 1, c1.body);
check('  priority recomputed upwards', c1.body.priorityScore > farBefore.priorityScore, [farBefore.priorityScore, c1.body.priorityScore]);
const c2 = await confirm(farBefore.id, C.token);
check('confirm again by the same citizen → no change', c2.status === 200 && c2.body.reportCount === c1.body.reportCount && c2.body.confirmCount === 1, c2.body);
const c3 = await confirm(farBefore.id, A.token);
check('confirm by its own photo reporter → no change', c3.status === 200 && c3.body.reportCount === c1.body.reportCount, c3.body);
check('confirm unknown issue → 404', (await confirm('iss_nope', C.token)).status === 404);
const farAfter = await get(`/api/issues/${farBefore.id}`);
check('confirmation persisted (GET issue)', farAfter.body.issue.reportCount === c1.body.reportCount && farAfter.body.issue.confirmCount === 1, farAfter.body.issue);

// ---- accounts
const json = async (path: string, method: string, body?: unknown, token?: string) => {
  const res = await app.request(path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* csv */ }
  return { status: res.status, body: parsed, headers: res.headers };
};

// ---- citizens: phone + SMS code (dev mode returns the code as devCode)
check('email sign-up is gone (POST /api/auth/register → 404)', (await json('/api/auth/register', 'POST', { email: 'a@b.co', password: 'secret123' })).status === 404);
check('phone/start bad number → 400', (await json('/api/auth/phone/start', 'POST', { phone: '12345' })).status === 400);
const s1 = await json('/api/auth/phone/start', 'POST', { phone: '0532 111 22 33' });
check('phone/start ("0532 …" accepted) → devCode + resendInSec', s1.status === 200 && /^\d{6}$/.test(s1.body.devCode) && s1.body.resendInSec === 1, s1.body);
check('phone/start again at once → 429 (resend wait)', (await json('/api/auth/phone/start', 'POST', { phone: '+905321112233' })).status === 429);
const wrongCode = s1.body.devCode === '000000' ? '111111' : '000000';
check('phone/verify wrong code → 401', (await json('/api/auth/phone/verify', 'POST', { phone: '+905321112233', code: wrongCode, displayName: 'Ayşe' })).status === 401);
const reg = await json('/api/auth/phone/verify', 'POST', { phone: '+905321112233', code: s1.body.devCode, displayName: 'Ayşe' });
check('phone/verify first time → 201, citizen created', reg.status === 201 && !!reg.body.token && reg.body.user.role === 'citizen' && reg.body.user.phone === '+905321112233' && reg.body.user.email === '', reg.body);
check('  no password hash leaked', !JSON.stringify(reg.body).includes('scrypt') && !('passwordHash' in reg.body.user));
check('  code is single-use', (await json('/api/auth/phone/verify', 'POST', { phone: '+905321112233', code: s1.body.devCode, displayName: 'Ayşe' })).status === 401);
await new Promise((r) => setTimeout(r, 1100)); // resend wait (1 s in this test)
const s2 = await json('/api/auth/phone/start', 'POST', { phone: '+90 532 111 22 33' });
const login = await json('/api/auth/phone/verify', 'POST', { phone: '05321112233', code: s2.body.devCode, displayName: 'Ayşe' });
check('second phone login → 200, same account', login.status === 200 && login.body.user.id === reg.body.user.id, login.body);
let tries = 0;
await new Promise((r) => setTimeout(r, 1100));
const s3 = await json('/api/auth/phone/start', 'POST', { phone: '+905329998877' });
for (let i = 0; i < 5; i++) tries = (await json('/api/auth/phone/verify', 'POST', { phone: '+905329998877', code: s3.body.devCode === '000000' ? '111111' : '000000', displayName: 'X Y' })).status;
check('5 wrong codes → 429, then even the right code fails', tries === 429 && (await json('/api/auth/phone/verify', 'POST', { phone: '+905329998877', code: s3.body.devCode, displayName: 'X Y' })).status === 429);
await new Promise((r) => setTimeout(r, 1100));
const s4 = await json('/api/auth/phone/start', 'POST', { phone: '+905447776655' });
const noName = await json('/api/auth/phone/verify', 'POST', { phone: '+905447776655', code: s4.body.devCode });
check('new citizen without a name → needsName, empty name', noName.status === 201 && noName.body.needsName === true && noName.body.user.displayName === '', noName.body);
const nnForm = new FormData();
nnForm.set('photo', new File([photoBytes], 'p.jpg', { type: 'image/jpeg' }));
nnForm.set('lat', '41.2'); nnForm.set('lng', '29.2');
const nnReport = await app.request('/api/reports', { method: 'POST', body: nnForm, headers: { authorization: `Bearer ${noName.body.token}` } });
check('  report before giving the name → 403', nnReport.status === 403);
check('  confirm before giving the name → 403', (await app.request(`/api/issues/${first.body.issue.id}/confirm`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${noName.body.token}` }, body: '{}' })).status === 403);
check('  name shorter than 2 → 400', (await json('/api/auth/me', 'PATCH', { displayName: ' A ' }, noName.body.token)).status === 400);
const named = await json('/api/auth/me', 'PATCH', { displayName: 'Deniz Yılmaz' }, noName.body.token);
check('  PATCH /api/auth/me sets the name', named.status === 200 && named.body.user.displayName === 'Deniz Yılmaz', named.body);
const nnForm2 = new FormData();
nnForm2.set('photo', new File([photoBytes], 'p.jpg', { type: 'image/jpeg' }));
nnForm2.set('lat', '41.2'); nnForm2.set('lng', '29.2');
check('  after the name, reporting works', (await app.request('/api/reports', { method: 'POST', body: nnForm2, headers: { authorization: `Bearer ${noName.body.token}` } })).status === 200);
check('returning citizen login has no needsName', login.body.needsName === undefined, login.body);
check('citizen cannot use email login', (await json('/api/auth/login', 'POST', { email: '', password: '' })).status === 401);
const citizenToken: string = login.body.token;
const me = await json('/api/auth/me', 'GET', undefined, citizenToken);
check('GET /api/auth/me', me.status === 200 && me.body.user.displayName === 'Ayşe', me.body);
check('GET /api/auth/me without token → 401', (await json('/api/auth/me', 'GET')).status === 401);

// A logged-in citizen's report is credited to their account, not the device id in the form.
const loggedReport = await (async () => {
  const form = new FormData();
  form.set('photo', new File([photoBytes], 'p.jpg', { type: 'image/jpeg' }));
  for (const [k, v] of Object.entries({ lat: '41.08', lng: '29.03', reporterId: 'device_xyz', note: 'garbage' })) form.set(k, v);
  const res = await app.request('/api/reports', { method: 'POST', body: form, headers: { authorization: `Bearer ${citizenToken}` } });
  return (await res.json()) as any;
})();
check('report while logged in → reporterId = user id', loggedReport.report?.reporterId === login.body.user.id, loggedReport.report?.reporterId);
const ayse = await get(`/api/reporters/${login.body.user.id}`);
check('reporter profile has displayName', ayse.body.displayName === 'Ayşe' && ayse.body.points === 10, ayse.body);

// Staff: citizens and anonymous callers cannot change status.
const unauthPatch = await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'resolved' });
check('PATCH without login → 401', unauthPatch.status === 401);
check('PATCH as citizen → 403', (await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'resolved' }, citizenToken)).status === 403);
check('admin endpoints as citizen → 403', (await json('/api/admin/users', 'GET', undefined, citizenToken)).status === 403);

const adminLogin = await json('/api/auth/login', 'POST', { email: 'admin@smoke.test', password: 'admin-pass-1' });
check('bootstrap admin from ADMIN_EMAIL can log in', adminLogin.status === 200 && adminLogin.body.user.role === 'admin', adminLogin.body);
const adminToken: string = adminLogin.body.token;
const newStaff = await json('/api/admin/users', 'POST', { email: 'staff@smoke.test', password: 'staff-pass-1', displayName: 'Roads', role: 'staff' }, adminToken);
check('admin creates staff account', newStaff.status === 201 && newStaff.body.user.role === 'staff', newStaff.body);
const staffList = await json('/api/admin/users?role=staff', 'GET', undefined, adminToken);
check('admin lists staff', staffList.body.users?.length === 1);
const staffToken: string = (await json('/api/auth/login', 'POST', { email: 'staff@smoke.test', password: 'staff-pass-1' })).body.token;
check('staff account cannot report → 403', (await submit({ lat: '41.1', lng: '29.1', note: 'çukur' }, staffToken)).status === 403);

// ---- three levels: one admin > coordinators ("Koordinatör") > staff ("Personel")
check('nobody can create a second admin', (await json('/api/admin/users', 'POST', { email: 'a2@smoke.test', password: 'admin-pass-2', role: 'admin' }, adminToken)).status === 400);
check('staff cannot open account management → 403', (await json('/api/admin/users', 'GET', undefined, staffToken)).status === 403);
const coord = await json('/api/admin/users', 'POST', { email: 'koord@smoke.test', password: 'koord-pass-1', displayName: 'Koord', role: 'coordinator' }, adminToken);
check('admin creates a coordinator', coord.status === 201 && coord.body.user.role === 'coordinator', coord.body);
const coordToken: string = (await json('/api/auth/login', 'POST', { email: 'koord@smoke.test', password: 'koord-pass-1' })).body.token;
check('coordinator can log in to the dashboard', !!coordToken);
const coordList = await json('/api/admin/users', 'GET', undefined, coordToken);
check('coordinator sees staff only', coordList.status === 200 && coordList.body.users.length === 1 && coordList.body.users.every((u: any) => u.role === 'staff'), coordList.body);
const adminList = await json('/api/admin/users', 'GET', undefined, adminToken);
check('admin sees admin + coordinators + staff, no citizens', adminList.body.users.map((u: any) => u.role).sort().join() === 'admin,coordinator,staff', adminList.body.users.map((u: any) => u.role));
const coordStaff = await json('/api/admin/users', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1', displayName: 'Saha', role: 'staff' }, coordToken);
check('coordinator creates staff', coordStaff.status === 201, coordStaff.body);
check('coordinator cannot create a coordinator → 403', (await json('/api/admin/users', 'POST', { email: 'k2@smoke.test', password: 'koord-pass-2', role: 'coordinator' }, coordToken)).status === 403);
check('coordinator cannot promote staff → 403', (await json(`/api/admin/users/${coordStaff.body.user.id}`, 'PATCH', { role: 'coordinator' }, coordToken)).status === 403);
check('coordinator cannot touch the admin → 403', (await json(`/api/admin/users/${adminLogin.body.user.id}/password`, 'POST', { newPassword: 'hacked-pass' }, coordToken)).status === 403);
check('coordinator cannot touch another coordinator → 403', (await json(`/api/admin/users/${coord.body.user.id}`, 'PATCH', { displayName: 'X Y' }, coordToken)).status === 403);
check('admin cannot promote anyone to admin', (await json(`/api/admin/users/${coord.body.user.id}`, 'PATCH', { role: 'admin' }, adminToken)).status === 400);
check('admin cannot reset its own password here → 403', (await json(`/api/admin/users/${adminLogin.body.user.id}/password`, 'POST', { newPassword: 'whatever-1' }, adminToken)).status === 403);
check('coordinator renames staff', (await json(`/api/admin/users/${coordStaff.body.user.id}`, 'PATCH', { displayName: 'Saha Ekibi' }, coordToken)).body.user?.displayName === 'Saha Ekibi');
check('coordinator can change issue status', (await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'open' }, coordToken)).status === 200);
check('coordinator can read analytics', (await json('/api/analytics', 'GET', undefined, coordToken)).status === 200);
// Password reset: short → 400; ok → old password and old sessions stop working.
const sahaToken: string = (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1' })).body.token;
check('password reset too short → 400', (await json(`/api/admin/users/${coordStaff.body.user.id}/password`, 'POST', { newPassword: 'short' }, coordToken)).status === 400);
const reset = await json(`/api/admin/users/${coordStaff.body.user.id}/password`, 'POST', { newPassword: 'yeni-sifre-1' }, coordToken);
check('coordinator resets a staff password', reset.status === 200 && reset.body.ok === true, reset.body);
check('  old session logged out', (await json('/api/auth/me', 'GET', undefined, sahaToken)).status === 401);
check('  old password refused', (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1' })).status === 401);
check('  new password works', (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'yeni-sifre-1' })).status === 200);
const resetCoord = await json(`/api/admin/users/${coord.body.user.id}/password`, 'POST', { newPassword: 'koord-pass-9' }, adminToken);
check('admin resets a coordinator password', resetCoord.status === 200 && (await json('/api/auth/me', 'GET', undefined, coordToken)).status === 401);
const demote = await json(`/api/admin/users/${coord.body.user.id}`, 'PATCH', { role: 'staff' }, adminToken);
check('admin moves a coordinator to staff', demote.status === 200 && demote.body.user.role === 'staff', demote.body);
check('reset on a missing user → 404', (await json('/api/admin/users/usr_nope/password', 'POST', { newPassword: 'whatever-12' }, adminToken)).status === 404);

// ---- push registration (the first issue was reported by A and B)
check('push register without login → 401', (await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[aaa]' })).status === 401);
check('push register bad token → 400', (await json('/api/push/register', 'POST', { expoPushToken: 'nope' }, A.token)).status === 400);
const regA = await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[aaa]', reporterId: 'ignored' }, A.token);
check('push register → tied to the account', regA.status === 200 && regA.body.reporterId === A.id, regA.body);
await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[bbb]' }, B.token);
await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[ccc]' }, reg.body.token); // not a reporter of it
check('push register as staff → 403', (await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[sss]' }, staffToken)).status === 403);

const progress = await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'in_progress' }, staffToken);
check('PATCH as staff → in_progress', progress.status === 200 && progress.body.status === 'in_progress', progress.body);
await settle(2);
check('  push to both reporters only (dry run)', outbox.length === 2 && outbox.map((m) => m.to).sort().join() === 'ExponentPushToken[aaa],ExponentPushToken[bbb]', outbox);
check('  push text Turkish + data', outbox[0]?.title.includes('işleme') && outbox[0]?.data.issueId === first.body.issue.id && outbox[0]?.data.status === 'in_progress', outbox[0]);
const again = await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'in_progress' }, staffToken);
await settle(2);
check('  same status again → no new history, no push', again.status === 200 && again.body.statusHistory.length === 2 && outbox.length === 2, again.body.statusHistory);
const patch = await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'resolved' }, staffToken);
const hist = patch.body.statusHistory ?? [];
check('statusHistory: open → in_progress → resolved', JSON.stringify(hist.map((h: any) => [h.from, h.to])) === JSON.stringify([[null, 'open'], ['open', 'in_progress'], ['in_progress', 'resolved']]), hist);
check('  creation by system, changes by staff', hist[0]?.by === null && hist[2]?.by?.displayName === 'Roads' && !('email' in (hist[2]?.by ?? {})), hist);
await settle(4);
check('  resolved push sent', outbox.length === 4 && outbox[3]!.title.includes('çözüldü'), outbox.slice(2));
await json('/api/push/unregister', 'POST', { expoPushToken: 'ExponentPushToken[bbb]' });
await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'open' }, staffToken);
await settle(4);
check('reopen → no push', outbox.length === 4);
await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'resolved' }, staffToken);
await settle(5);
check('after unregister only A is notified', outbox.length === 5 && outbox[4]!.to === 'ExponentPushToken[aaa]', outbox.slice(4));
const patchFinal = patch;
check('confirm a resolved issue → 409', (await confirm(first.body.issue.id, C.token)).status === 409);
// Confirmers get the status push too.
await json('/api/push/register', 'POST', { expoPushToken: 'ExponentPushToken[conf]' }, C.token);
await json(`/api/issues/${farBefore.id}`, 'PATCH', { status: 'in_progress' }, staffToken);
await settle(7);
check('confirmer receives the status push', outbox.slice(5).some((m) => m.to === 'ExponentPushToken[conf]') && outbox.slice(5).some((m) => m.to === 'ExponentPushToken[aaa]'), outbox.slice(5).map((m) => m.to));
check('PATCH as staff → resolved', patchFinal.status === 200 && patchFinal.body.status === 'resolved' && !!patchFinal.body.resolvedAt, patchFinal.body);
check('PATCH invalid status → 400', (await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'done' }, staffToken)).status === 400);

// ---- analytics + export (staff only)
check('analytics without login → 401', (await json('/api/analytics', 'GET')).status === 401);
const an = await json('/api/analytics', 'GET', undefined, staffToken);
check('GET /api/analytics', an.status === 200 && an.body.timeline.length === 30 && an.body.categories.length > 0 && an.body.resolution.resolvedCount === 1, an.body);
check('  today counted in timeline', an.body.timeline.at(-1).reports >= 5, an.body.timeline.at(-1));
check('  reject reasons counted', an.body.rejectReasons?.not_infrastructure === 1, an.body.rejectReasons);
check('  hotspots for open issues', an.body.hotspots.length >= 1 && an.body.hotspots.every((h: any) => h.openIssues > 0), an.body.hotspots);
check('analytics bad date → 400', (await json('/api/analytics?from=yesterday', 'GET', undefined, staffToken)).status === 400);
const csv = await json('/api/export/issues.csv?status=open,in_progress', 'GET', undefined, staffToken);
const csvLines = String(csv.body).trim().split('\r\n');
check('GET /api/export/issues.csv', csv.status === 200 && csv.headers.get('content-type')?.startsWith('text/csv') === true &&
  csvLines[0]!.replace('﻿', '').startsWith('sorun_no,baslik,kategori,kategori_kodu,durum') && csvLines.length >= 3, csvLines.slice(0, 2));

// Logout revokes only that token.
check('logout', (await json('/api/auth/logout', 'POST', undefined, citizenToken)).status === 200);
check('  revoked token → 401', (await json('/api/auth/me', 'GET', undefined, citizenToken)).status === 401);
check('  other session still valid', (await json('/api/auth/me', 'GET', undefined, reg.body.token)).status === 200);

const profile = await get(`/api/reporters/${A.id}`);
// A: accepted (10) + accepted far (10) + rejected (0) + resolved bonus (20) = 40
check('GET /api/reporters/:id points incl. resolved bonus', profile.body.points === (config.mode === 'mock' ? 40 : profile.body.points), profile.body);
check('  badges', Array.isArray(profile.body.badges) && profile.body.badges.length > 0, profile.body.badges);

const stats = await get('/api/stats');
check('GET /api/stats', stats.status === 200 && stats.body.reports.total >= 4 && stats.body.pipeline.avgMs > 0, stats.body);

const mine = await get(`/api/reports?reporterId=${A.id}`);
check('GET /api/reports?reporterId → own reports, newest first', mine.status === 200 && mine.body.reports.length === 3 &&
  mine.body.reports.every((r: any) => r.reporterId === A.id) &&
  mine.body.reports[0].createdAt >= mine.body.reports[2].createdAt, mine.body.reports?.length);
check('GET /api/reports?verdict=bogus → 400', (await get('/api/reports?verdict=bogus')).status === 400);
check('GET /api/events?types=bogus → 400', (await app.request('/api/events?types=bogus')).status === 400);

await new Promise((r) => setTimeout(r, 100));
const d = dashboardFeed.got;
const kinds = (g: Got[], e: string) => g.filter((x) => x.event === e);
check('SSE dashboard: hello first', d[0]?.event === 'hello' && d[0]?.data.pipelineMode === config.mode, d[0]);
check('SSE dashboard: report.created for every report (incl. rejected)', kinds(d, 'report.created').length === 6, kinds(d, 'report.created').length);
const fullAnalysis = kinds(d, 'report.created')[0]?.data.report;
check('SSE carries full fal analysis + stages', !!fullAnalysis?.analysis?.severityRationale && fullAnalysis?.pipeline?.stages?.length >= 3);
// photo_ready arrives in the background, interleaved; checked on its own below.
const changes = kinds(d, 'issue.updated').map((x) => x.data.change).filter((c: string) => c !== 'photo_ready');
check('SSE dashboard: issue.updated created/merged/created/status', JSON.stringify(changes) === JSON.stringify(['created', 'merged', 'created', 'confirmed', 'created', 'created', 'status', 'status', 'status', 'status', 'status']), changes);
check('SSE dashboard: stats.updated after each change', kinds(d, 'stats.updated').length === 11, kinds(d, 'stats.updated').length);
check('SSE event ids increase', d.filter((x) => x.id).every((x, i, a) => i === 0 || Number(x.id) > Number(a[i - 1]!.id)));
const p = phoneFeed.got;
check('SSE phone: only own report.created', kinds(p, 'report.created').length === 3 &&
  kinds(p, 'report.created').every((x) => x.data.report.reporterId === A.id), kinds(p, 'report.created').length);
check('SSE phone: no hello/stats (types filter)', kinds(p, 'stats.updated').length === 0 && kinds(p, 'hello').length === 0);
check('SSE phone: sees status change of its issue', kinds(p, 'issue.updated').some((x) => x.data.change === 'status'));

const lastSeen = Number(d.find((x) => x.event === 'report.created')!.id);
const replay = listen(`/api/events?lastEventId=${lastSeen}&types=report.created`);
await new Promise((r) => setTimeout(r, 100));
check('SSE Last-Event-ID replays missed events', kinds(replay.got, 'report.created').length === 5, replay.got.length);
dashboardFeed.close();
phoneFeed.close();
replay.close();

// ---- privacy gate (background): processing → public (blurred copy) or withheld, never the original
await new Promise((r) => setTimeout(r, Number(process.env.MOCK_LATENCY_MS) * 2 + 300));
const firstNow = await get(`/api/reports/${first.body.report.id}`);
check('privacy: report becomes public with a photo', firstNow.body.photoStatus === 'public' && firstNow.body.photoUrl.startsWith('http'), firstNow.body);
check('privacy: privacy stage recorded', firstNow.body.pipeline.stages.some((s: any) => s.stage === 'privacy'));
const issueNow = await get(`/api/issues/${first.body.issue.id}`);
check('privacy: issue cover set from the first public photo', issueNow.body.issue.coverPhotoUrl === firstNow.body.photoUrl, issueNow.body.issue.coverPhotoUrl);
check('privacy: photo_ready event sent', kinds(d, 'issue.updated').some((x) => x.data.change === 'photo_ready' && x.data.issue.id === first.body.issue.id));
const selfieNow = await get(`/api/reports/${selfie.body.report.id}`);
check('privacy: rejected photo never published', selfieNow.body.photoStatus === 'withheld' && selfieNow.body.photoUrl === '', selfieNow.body);
check('privacy: originals are not served', (await app.request(`/uploads/../private/${first.body.report.id}.jpg`)).status === 404);
if (config.mode === 'mock') {
  const hidden = await submit({ lat: '40.99', lng: '29.10', note: 'çukur gizle' }, C.token);
  await new Promise((r) => setTimeout(r, Number(process.env.MOCK_LATENCY_MS) * 2 + 300));
  const hiddenNow = await get(`/api/reports/${hidden.body.report.id}`);
  const hiddenIssue = await get(`/api/issues/${hidden.body.issue.id}`);
  check('privacy: flagged photo withheld, issue still listed without a photo', hiddenNow.body.photoStatus === 'withheld' && hiddenNow.body.photoUrl === '' && hiddenIssue.body.issue.coverPhotoUrl === '', hiddenNow.body);
  const broken = await submit({ lat: '40.98', lng: '29.11', note: 'çukur gizlilik hatası' }, C.token);
  await new Promise((r) => setTimeout(r, Number(process.env.MOCK_LATENCY_MS) * 2 + 300));
  check('privacy: a failing check withholds (fail closed)', (await get(`/api/reports/${broken.body.report.id}`)).body.photoStatus === 'withheld');
}

// Blur really changes the boxed region and nothing else.
{
  const sharp = (await import('sharp')).default;
  const { blurBoxes } = await import('../src/pipeline/image.ts');
  const w = 200, h = 100;
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) raw[i * 3] = raw[i * 3 + 1] = raw[i * 3 + 2] = (i % w) % 2 ? 255 : 0; // stripes
  const img = await sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  const out = await sharp(await blurBoxes(img, [[0.25, 0.5, 0.3, 0.6]])).raw().toBuffer();
  const px = (x: number, y: number) => out[(y * w + x) * 3]!;
  const insideFlat = Math.abs(px(49, 50) - px(50, 50)) < 60;
  const outsideSharp = Math.abs(px(149, 50) - px(150, 50)) > 120;
  check('blur: boxed region smoothed, the rest untouched', insideFlat && outsideSharp, { inside: [px(49, 50), px(50, 50)], outside: [px(149, 50), px(150, 50)] });
}

// ---- voice note
async function sendAudio(token: string | undefined, file: File | null) {
  const form = new FormData();
  if (file) form.set('audio', file);
  const res = await app.request('/api/transcribe', { method: 'POST', body: form, ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}) });
  return { status: res.status, body: (await res.json()) as any };
}
const clip = () => new File([new Uint8Array(2048)], 'note.m4a', { type: 'audio/m4a' });
check('POST /api/transcribe without login → 401', (await sendAudio(undefined, clip())).status === 401);
check('POST /api/transcribe without audio → 400', (await sendAudio(A.token, null)).status === 400);
check('POST /api/transcribe with an image → 415', (await sendAudio(A.token, new File([photoBytes], 'x.jpg', { type: 'image/jpeg' }))).status === 415);
const generic = await sendAudio(A.token, new File([new Uint8Array(2048)], 'note.m4a', { type: '' }));
check('POST /api/transcribe untyped .m4a (React Native) accepted', generic.status === 200, generic.body);
if (config.mode === 'mock') {
  const said = await sendAudio(A.token, clip());
  check('POST /api/transcribe → Turkish text', said.status === 200 && typeof said.body.text === 'string' && said.body.text.length > 0, said.body);
}

// ---- departments: assignment, department actions, overrides, notifications (contract "Departments")
{
  check('health lists the departments feature', Array.isArray(health.body.features) && health.body.features.includes('departments'), health.body);
  const boss = await json('/api/admin/users', 'POST', { email: 'boss@smoke.test', password: 'boss-pass-1', displayName: 'Boss', role: 'coordinator' }, adminToken);
  const bossToken: string = (await json('/api/auth/login', 'POST', { email: 'boss@smoke.test', password: 'boss-pass-1' })).body.token;
  check('department only for staff → 400', (await json('/api/admin/users', 'POST', { email: 'k9@smoke.test', password: 'koord-pass-9', role: 'coordinator', department: 'iski' }, adminToken)).status === 400);
  check('unknown department → 400', (await json('/api/admin/users', 'POST', { email: 'x9@smoke.test', password: 'staff-pass-9', role: 'staff', department: 'polis' }, bossToken)).status === 400);
  const fen = await json('/api/admin/users', 'POST', { email: 'fen@smoke.test', password: 'fen-pass-1', displayName: 'Fen İşleri', role: 'staff', department: 'fen_isleri' }, bossToken);
  check('coordinator creates a department account', fen.status === 201 && fen.body.user.department === 'fen_isleri' && fen.body.user.role === 'staff', fen.body);
  const fenLogin = await json('/api/auth/login', 'POST', { email: 'fen@smoke.test', password: 'fen-pass-1' });
  check('  login returns user.department', fenLogin.body.user?.department === 'fen_isleri', fenLogin.body.user);
  const fenToken: string = fenLogin.body.token;
  const iski = await json('/api/admin/users', 'POST', { email: 'iski@smoke.test', password: 'iski-pass-1', displayName: 'İSKİ', role: 'staff' }, adminToken);
  const iskiToken0: string = (await json('/api/auth/login', 'POST', { email: 'iski@smoke.test', password: 'iski-pass-1' })).body.token;
  const setDept = await json(`/api/admin/users/${iski.body.user.id}`, 'PATCH', { department: 'iski' }, bossToken);
  check('PATCH user department (coordinator, staff target)', setDept.status === 200 && setDept.body.user.department === 'iski', setDept.body);
  check('  department change logs the user out', (await json('/api/auth/me', 'GET', undefined, iskiToken0)).status === 401);
  check('  department on a coordinator → 400', (await json(`/api/admin/users/${boss.body.user.id}`, 'PATCH', { department: 'iski' }, adminToken)).status === 400);
  const iskiToken: string = (await json('/api/auth/login', 'POST', { email: 'iski@smoke.test', password: 'iski-pass-1' })).body.token;

  const feed = listen('/api/events?types=issue.updated');
  await new Promise((r) => setTimeout(r, 50));
  const rep = await submit({ lat: '40.95', lng: '29.20', note: 'çukur' }, C.token);
  const issueId: string = rep.body.issue.id;
  check('department account cannot PATCH → 403', (await json(`/api/issues/${issueId}`, 'PATCH', { status: 'resolved' }, fenToken)).status === 403);
  check('PATCH bad assignedTo → 400', (await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: 'polis' }, bossToken)).status === 400);
  check('PATCH empty body → 400', (await json(`/api/issues/${issueId}`, 'PATCH', {}, bossToken)).status === 400);
  const outboxBefore = outbox.length;
  const assigned = await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: 'fen_isleri' }, bossToken);
  const a = assigned.body;
  check('assign as coordinator → in_progress', assigned.status === 200 && a.assignedTo === 'fen_isleri' && !!a.assignedAt && a.status === 'in_progress', a);
  check('  statusHistory entry by the coordinator', a.statusHistory.at(-1)?.to === 'in_progress' && a.statusHistory.at(-1)?.by?.id === boss.body.user.id, a.statusHistory);
  check('  activity assigned', a.activity?.length === 1 && a.activity[0].kind === 'assigned' && a.activity[0].department === 'fen_isleri' && a.activity[0].id.startsWith('act_'), a.activity);
  await settle(outboxBefore + 1);
  check('  citizen push for in_progress', outbox.length === outboxBefore + 1 && outbox.at(-1)?.data.status === 'in_progress', outbox.slice(outboxBefore));
  const again = await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: 'fen_isleri' }, bossToken);
  check('  same department again → no-op', again.body.activity.length === 1 && again.body.statusHistory.length === a.statusHistory.length);

  const fenNotes = await json('/api/notifications', 'GET', undefined, fenToken);
  const fenNote = fenNotes.body.notifications?.find((n: any) => n.issueId === issueId);
  check('department sees an assigned notification', fenNotes.status === 200 && fenNote?.kind === 'assigned' && fenNote?.department === 'fen_isleri' && fenNote?.read === false && !!fenNote?.issueTitle, fenNotes.body);
  check('  other department does not', !(await json('/api/notifications', 'GET', undefined, iskiToken)).body.notifications.some((n: any) => n.issueId === issueId));
  check('notifications need a dashboard login', (await json('/api/notifications', 'GET')).status === 401 && (await json('/api/notifications', 'GET', undefined, C.token)).status === 403);

  check('department-action by another department → 409', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'resolve' }, iskiToken)).status === 409);
  check('department-action by a coordinator → 403', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'resolve' }, bossToken)).status === 403);
  check('department-action bad action → 400', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'nope' }, fenToken)).status === 400);
  check('cannot_repair without note → 400', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'cannot_repair', note: '  ' }, fenToken)).status === 400);
  const back = await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'cannot_repair', note: ' Doğalgaz hattı var. ' }, fenToken);
  const b = back.body;
  check('cannot_repair → open, unassigned, returned set', back.status === 200 && b.status === 'open' && !b.assignedTo && !b.assignedAt &&
    b.returned?.reason === 'cannot_repair' && b.returned?.department === 'fen_isleri' && b.returned?.note === 'Doğalgaz hattı var.', b);
  check('  activity cannot_repair with actorDepartment', b.activity.at(-1)?.kind === 'cannot_repair' && b.activity.at(-1)?.actorDepartment === 'fen_isleri' && b.activity.at(-1)?.by?.id === fen.body.user.id, b.activity);
  const bossNotes = await json('/api/notifications', 'GET', undefined, bossToken);
  const bossNote = bossNotes.body.notifications?.find((n: any) => n.issueId === issueId);
  check('coordinator gets the cannot_repair notification', bossNote?.kind === 'cannot_repair' && bossNote?.note === 'Doğalgaz hattı var.' && bossNote?.read === false, bossNotes.body);
  check('mark one read', (await json('/api/notifications/read', 'POST', { ids: [bossNote?.id] }, bossToken)).body.ok === true &&
    (await json('/api/notifications', 'GET', undefined, bossToken)).body.notifications.find((n: any) => n.id === bossNote?.id)?.read === true);
  check('mark read bad ids → 400', (await json('/api/notifications/read', 'POST', { ids: 'all' }, fenToken)).status === 400);
  await json('/api/notifications/read', 'POST', {}, fenToken);
  check('mark all read', (await json('/api/notifications', 'GET', undefined, fenToken)).body.notifications.every((n: any) => n.read), undefined);
  check('  read state is per user', (await json('/api/notifications', 'GET', undefined, adminToken)).body.notifications.find((n: any) => n.id === bossNote?.id)?.read === false);

  // Reassign to İSKİ (returned stays), İSKİ resolves.
  const re = await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: 'iski' }, bossToken);
  check('reassign keeps returned', re.body.assignedTo === 'iski' && re.body.status === 'in_progress' && re.body.returned?.reason === 'cannot_repair', re.body);
  const moved = await json(`/api/issues/${re.body.id}`, 'PATCH', { assignedTo: 'fen_isleri' }, bossToken);
  check('  move between departments → fromDepartment', moved.body.activity.at(-1)?.fromDepartment === 'iski', moved.body.activity.at(-1));
  const iskiNotes = (await json('/api/notifications', 'GET', undefined, iskiToken)).body.notifications.filter((n: any) => n.issueId === issueId);
  check('  old department gets unassigned', iskiNotes.some((n: any) => n.kind === 'unassigned' && n.id.endsWith(':from')), iskiNotes);
  await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: 'iski' }, bossToken);
  const resolved = await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'resolve' }, iskiToken);
  check('department resolves → resolved, stays assigned', resolved.status === 200 && resolved.body.status === 'resolved' && !!resolved.body.resolvedAt && resolved.body.assignedTo === 'iski', resolved.body);
  check('  coordinator gets resolved notification', (await json('/api/notifications', 'GET', undefined, bossToken)).body.notifications.some((n: any) => n.issueId === issueId && n.kind === 'resolved' && n.department === 'iski'));

  // Severity override + revert.
  const sevBefore: number = resolved.body.severity;
  const newSev = sevBefore === 1 ? 2 : 1;
  check('plain staff cannot override severity → 403', (await json(`/api/issues/${issueId}`, 'PATCH', { severity: newSev }, staffToken)).status === 403);
  check('severity out of range → 400', (await json(`/api/issues/${issueId}`, 'PATCH', { severity: 7 }, bossToken)).status === 400);
  const sev = await json(`/api/issues/${issueId}`, 'PATCH', { severity: newSev }, bossToken);
  check('severity override keeps aiSeverity', sev.body.severity === newSev && sev.body.aiSeverity === sevBefore && sev.body.priorityScore !== resolved.body.priorityScore, sev.body);
  check('  activity severity_changed', sev.body.activity.at(-1)?.kind === 'severity_changed' && sev.body.activity.at(-1)?.severityFrom === sevBefore && sev.body.activity.at(-1)?.severityTo === newSev);
  const rev = await json(`/api/issues/${issueId}`, 'PATCH', { severity: null }, bossToken);
  check('severity null → back to the AI value', rev.body.severity === sevBefore && rev.body.aiSeverity === undefined, rev.body);

  // Dismiss with reason; reopening clears it.
  check('dismissReason without dismissed → 400', (await json(`/api/issues/${issueId}`, 'PATCH', { status: 'open', dismissReason: 'already_fixed' }, bossToken)).status === 400);
  check('bad dismissReason → 400', (await json(`/api/issues/${issueId}`, 'PATCH', { status: 'dismissed', dismissReason: 'meh' }, bossToken)).status === 400);
  const dis = await json(`/api/issues/${issueId}`, 'PATCH', { status: 'dismissed', dismissReason: 'private_property' }, staffToken);
  check('dismiss with reason', dis.body.status === 'dismissed' && dis.body.dismissReason === 'private_property' &&
    dis.body.activity.at(-1)?.kind === 'dismissed' && dis.body.activity.at(-1)?.dismissReason === 'private_property', dis.body);
  check('department cannot resolve a dismissed issue → 409', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'resolve' }, iskiToken)).status === 409);
  check('department cannot send back a dismissed issue → 409', (await json(`/api/issues/${issueId}/department-action`, 'POST', { action: 'other_department' }, iskiToken)).status === 409);
  check('  issue stays dismissed', (await json(`/api/issues/${issueId}`, 'GET')).body.issue.status === 'dismissed');
  const reopen = await json(`/api/issues/${issueId}`, 'PATCH', { status: 'open' }, staffToken);
  check('  reopen clears dismissReason, activity reopened', reopen.body.dismissReason === undefined && reopen.body.activity.at(-1)?.kind === 'reopened', reopen.body);
  const un = await json(`/api/issues/${issueId}`, 'PATCH', { assignedTo: null }, bossToken);
  check('unassign → activity unassigned', !un.body.assignedTo && un.body.activity.at(-1)?.kind === 'unassigned' && un.body.activity.at(-1)?.department === 'iski', un.body.activity?.at(-1));

  await new Promise((r) => setTimeout(r, 50));
  const ch = feed.got.filter((x) => x.event === 'issue.updated' && x.data.issue.id === issueId).map((x) => x.data.change).filter((c: string) => c !== 'photo_ready');
  check('SSE: assignment / severity / status changes', ch.includes('assignment') && ch.includes('severity') && ch.filter((c: string) => c === 'status').length >= 3, ch);
  feed.close();
}

const photo = await app.request(new URL(firstNow.body.photoUrl).pathname);
if (config.mode === 'mock') check('mock photo served from /uploads', photo.status === 200);
check('path traversal blocked', (await app.request('/uploads/..%2F..%2Fpackage.json')).status === 404);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
