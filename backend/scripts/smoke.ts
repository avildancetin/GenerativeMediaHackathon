// npm run smoke → exercises every endpoint in-process against a throwaway data dir.
// Uses whatever mode the env gives (mock without FAL_KEY). Exits non-zero on the first failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
// Never run tests against the real database (backend/.env DATABASE_URL). Postgres only when asked
// explicitly with SMOKE_DATABASE_URL, which must point to an empty, throwaway database.
process.env.DATABASE_URL = process.env.SMOKE_DATABASE_URL ?? '';
process.env.DATA_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), 'civic-smoke-'));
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
const newStaff = await json('/api/admin/users', 'POST', { email: 'staff@smoke.test', password: 'staff-pass-1', displayName: 'Roads', role: 'staff', directorate: 'fen_isleri' }, adminToken);
check('admin creates staff account in Fen İşleri', newStaff.status === 201 && newStaff.body.user.role === 'staff' && newStaff.body.user.directorate === 'fen_isleri', newStaff.body);
check('staff without a unit → 400', (await json('/api/admin/users', 'POST', { email: 'x@smoke.test', password: 'staff-pass-1', role: 'staff' }, adminToken)).status === 400);
check('staff with an unknown unit → 400', (await json('/api/admin/users', 'POST', { email: 'x@smoke.test', password: 'staff-pass-1', role: 'staff', directorate: 'nope' }, adminToken)).status === 400);
const staffList = await json('/api/admin/users?role=staff', 'GET', undefined, adminToken);
check('admin lists staff', staffList.body.users?.length === 1);
const staffToken: string = (await json('/api/auth/login', 'POST', { email: 'staff@smoke.test', password: 'staff-pass-1' })).body.token;
check('staff account cannot report → 403', (await submit({ lat: '41.1', lng: '29.1', note: 'çukur' }, staffToken)).status === 403);
check('/me shows the staff unit', (await json('/api/auth/me', 'GET', undefined, staffToken)).body.user?.directorate === 'fen_isleri');

// ---- accounts: admin only
check('nobody can create a second admin', (await json('/api/admin/users', 'POST', { email: 'a2@smoke.test', password: 'admin-pass-2', role: 'admin' }, adminToken)).status === 400);
check('staff cannot open account management → 403', (await json('/api/admin/users', 'GET', undefined, staffToken)).status === 403);
const coord = await json('/api/admin/users', 'POST', { email: 'koord@smoke.test', password: 'koord-pass-1', displayName: 'Koord', role: 'coordinator', directorate: 'iski' }, adminToken);
check('admin creates a coordinator (no unit)', coord.status === 201 && coord.body.user.role === 'coordinator' && !('directorate' in coord.body.user), coord.body);
const coordToken: string = (await json('/api/auth/login', 'POST', { email: 'koord@smoke.test', password: 'koord-pass-1' })).body.token;
check('coordinator cannot manage accounts → 403', (await json('/api/admin/users', 'GET', undefined, coordToken)).status === 403 && (await json('/api/admin/users', 'POST', { email: 'k3@smoke.test', password: 'staff-pass-3', role: 'staff', directorate: 'iski' }, coordToken)).status === 403);
const all = await json('/api/admin/users', 'GET', undefined, adminToken);
check('admin sees every account, citizens too', ['admin', 'coordinator', 'staff', 'citizen'].every((r) => all.body.users.some((u: any) => u.role === r)), all.body.users.map((u: any) => u.role));
check('admin cannot promote anyone to admin', (await json(`/api/admin/users/${coord.body.user.id}`, 'PATCH', { role: 'admin' }, adminToken)).status === 400);
check('admin cannot change own role → 403', (await json(`/api/admin/users/${adminLogin.body.user.id}`, 'PATCH', { role: 'staff', directorate: 'iski' }, adminToken)).status === 403);
check('admin cannot delete itself → 403', (await json(`/api/admin/users/${adminLogin.body.user.id}`, 'DELETE', undefined, adminToken)).status === 403);
check('citizen role cannot change', (await json(`/api/admin/users/${A.id}`, 'PATCH', { role: 'staff', directorate: 'iski' }, adminToken)).status === 400);
check('citizen has no password to reset', (await json(`/api/admin/users/${A.id}/password`, 'POST', { newPassword: 'whatever-12' }, adminToken)).status === 400);
// Temporary staff: move between units, reset password, demote/promote, delete.
const temp = await json('/api/admin/users', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1', displayName: 'Saha', role: 'staff', directorate: 'park_bahce' }, adminToken);
const tempToken: string = (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1' })).body.token;
const moved = await json(`/api/admin/users/${temp.body.user.id}`, 'PATCH', { directorate: 'temizlik', displayName: 'Saha Ekibi' }, adminToken);
check('admin moves staff to another unit + renames', moved.body.user?.directorate === 'temizlik' && moved.body.user?.displayName === 'Saha Ekibi', moved.body);
check('  unit change logs the account out', (await json('/api/auth/me', 'GET', undefined, tempToken)).status === 401);
check('password reset too short → 400', (await json(`/api/admin/users/${temp.body.user.id}/password`, 'POST', { newPassword: 'short' }, adminToken)).status === 400);
check('admin resets a staff password', (await json(`/api/admin/users/${temp.body.user.id}/password`, 'POST', { newPassword: 'yeni-sifre-1' }, adminToken)).body.ok === true);
check('  old password refused, new one works', (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'saha-pass-1' })).status === 401 && (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'yeni-sifre-1' })).status === 200);
const promoted = await json(`/api/admin/users/${temp.body.user.id}`, 'PATCH', { role: 'coordinator' }, adminToken);
check('staff → coordinator drops the unit', promoted.body.user?.role === 'coordinator' && !('directorate' in promoted.body.user), promoted.body);
check('coordinator → staff needs a unit', (await json(`/api/admin/users/${temp.body.user.id}`, 'PATCH', { role: 'staff' }, adminToken)).status === 400);
const tempToken2: string = (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'yeni-sifre-1' })).body.token;
check('admin deletes an account', (await json(`/api/admin/users/${temp.body.user.id}`, 'DELETE', undefined, adminToken)).body.ok === true);
check('  deleted: gone, logged out, cannot log in', (await json(`/api/admin/users/${temp.body.user.id}`, 'PATCH', { displayName: 'XX' }, adminToken)).status === 404 && (await json('/api/auth/me', 'GET', undefined, tempToken2)).status === 401 && (await json('/api/auth/login', 'POST', { email: 'saha@smoke.test', password: 'yeni-sifre-1' })).status === 401);
check('delete a missing user → 404', (await json('/api/admin/users/usr_nope', 'DELETE', undefined, adminToken)).status === 404);

// ---- routing: new issues wait in the Koordinatör's inbox with a suggested unit
const dirs = await get('/api/directorates');
check('GET /api/directorates (public)', dirs.status === 200 && dirs.body.directorates.length === 6 && dirs.body.directorates.find((d: any) => d.id === 'fen_isleri')?.categories.includes('pothole') && dirs.body.directorates.some((d: any) => d.id === 'park_bahce'), dirs.body);
const fid = first.body.issue.id;
const fresh = (await get(`/api/issues/${fid}`)).body.issue;
check('new issue: unassigned, suggested Fen İşleri', fresh.directorate === null && fresh.suggestedDirectorate === 'fen_isleri' && fresh.assignmentHistory.length === 0, fresh);
const inbox = await get('/api/issues?directorate=unassigned');
check('inbox filter (directorate=unassigned)', inbox.body.issues.length > 0 && inbox.body.issues.every((i: any) => i.directorate === null));
check('bad directorate filter → 400', (await get('/api/issues?directorate=nope')).status === 400);
check('staff cannot change an unassigned issue → 403', (await json(`/api/issues/${fid}`, 'PATCH', { status: 'in_progress' }, staffToken)).status === 403);
check('staff cannot assign → 403', (await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'fen_isleri' }, staffToken)).status === 403);
check('assign to unknown unit → 400', (await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'nope' }, coordToken)).status === 400);
const toIski = await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'iski' }, coordToken);
check('coordinator sends it to another unit (İSKİ) → İşlemde at once', toIski.status === 200 && toIski.body.directorate === 'iski' && toIski.body.status === 'in_progress' && toIski.body.assignmentHistory.at(-1)?.by?.displayName === 'Koord', toIski.body);
check('  Fen İşleri staff cannot touch it → 403', (await json(`/api/issues/${fid}`, 'PATCH', { status: 'resolved' }, staffToken)).status === 403);
check('  Fen İşleri staff cannot return it → 403', (await json(`/api/issues/${fid}/return`, 'POST', {}, staffToken)).status === 403);
const notesIski = await json('/api/notifications', 'GET', undefined, (await json('/api/auth/login', 'POST', { email: 'koord@smoke.test', password: 'koord-pass-1' })).body.token);
check('notifications need a dashboard login', (await json('/api/notifications', 'GET')).status === 401 && (await json('/api/notifications', 'GET', undefined, A.token)).status === 403);
check('  Koordinatör desk has none yet', notesIski.status === 200 && notesIski.body.notifications.length === 0, notesIski.body);
const bulk = await json('/api/issues/assign-suggested', 'POST', {}, coordToken);
check('"Tümünü önerilene gönder" assigns the inbox (→ İşlemde)', bulk.status === 200 && bulk.body.assigned >= 1 && bulk.body.issues.every((i: any) => i.directorate === i.suggestedDirectorate && i.status === 'in_progress'), bulk.body);
check('  inbox keeps only issues without a suggestion', (await get('/api/issues?directorate=unassigned&status=open,in_progress')).body.issues.every((i: any) => i.suggestedDirectorate === null));
check('  İSKİ issue untouched by bulk', (await get(`/api/issues/${fid}`)).body.issue.directorate === 'iski');
const fenNotes = await json('/api/notifications', 'GET', undefined, staffToken);
check('Fen İşleri notified about its new work', fenNotes.body.notifications.length >= 1 && fenNotes.body.notifications.every((n: any) => n.audience === 'fen_isleri' && n.kind === 'assigned' && !n.read), fenNotes.body);
const reassign = await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'fen_isleri' }, coordToken);
check('coordinator moves it to Fen İşleri', reassign.body.directorate === 'fen_isleri' && reassign.body.assignmentHistory.length === 2);
check('  Fen İşleri gets "assigned"', (await json('/api/notifications', 'GET', undefined, staffToken)).body.notifications.some((n: any) => n.issueId === fid && n.kind === 'assigned'));
check('return with an unknown reason → 400', (await json(`/api/issues/${fid}/return`, 'POST', { reason: 'tired' }, staffToken)).status === 400);
const returned = await json(`/api/issues/${fid}/return`, 'POST', { reason: 'cannot_repair', note: 'Ekipman yok' }, staffToken);
const lastRoute = returned.body.assignmentHistory?.at(-1);
check('staff "Onarılamadı" → inbox, Açık again', returned.status === 200 && returned.body.directorate === null && returned.body.status === 'open' && lastRoute?.kind === 'returned' && lastRoute?.reason === 'cannot_repair' && lastRoute?.note === 'Ekipman yok', returned.body);
const desk = await json('/api/notifications', 'GET', undefined, coordToken);
check('  Koordinatör desk notified with reason + note', desk.body.notifications[0]?.kind === 'cannot_repair' && desk.body.notifications[0]?.note === 'Ekipman yok' && desk.body.notifications[0]?.department === 'fen_isleri', desk.body.notifications[0]);
check('  return an unassigned issue → 409', (await json(`/api/issues/${fid}/return`, 'POST', {}, staffToken)).status === 409);
await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'fen_isleri' }, coordToken);
const unassigned = await json(`/api/issues/${fid}/assign`, 'POST', { directorate: null }, coordToken);
check('coordinator takes it back (directorate: null)', unassigned.body.directorate === null && unassigned.body.assignmentHistory.at(-1)?.kind === 'unassigned' && unassigned.body.status === 'in_progress', unassigned.body.assignmentHistory);
check('  Fen İşleri gets "unassigned"', (await json('/api/notifications', 'GET', undefined, staffToken)).body.notifications[0]?.kind === 'unassigned');
const hist0 = await get(`/api/issues/${fid}/history`);
check('GET /api/issues/:id/history', JSON.stringify(hist0.body.events.map((e: any) => [e.kind, e.actor, e.department ?? null])) === JSON.stringify([
  ['assigned', 'admin', 'iski'], ['assigned', 'admin', 'fen_isleri'], ['cannot_repair', 'fen_isleri', 'fen_isleri'], ['assigned', 'admin', 'fen_isleri'], ['unassigned', 'admin', 'fen_isleri'],
]), hist0.body.events);
check('  history of an unknown issue → 404', (await get('/api/issues/iss_nope/history')).status === 404);
check('mark one notification read', (await json('/api/notifications/read', 'POST', { ids: [desk.body.notifications[0].id] }, coordToken)).body.ok && (await json('/api/notifications', 'GET', undefined, coordToken)).body.notifications[0].read === true);
await json('/api/notifications/read', 'POST', {}, staffToken);
const unreadBefore = (await json('/api/notifications', 'GET', undefined, coordToken)).body.notifications.filter((n: any) => !n.read).length;
check('mark all read: the caller\'s unit only', (await json('/api/notifications', 'GET', undefined, staffToken)).body.notifications.every((n: any) => n.read) && (await json('/api/notifications', 'GET', undefined, coordToken)).body.notifications.filter((n: any) => !n.read).length === unreadBefore);
// Give both test issues to Fen İşleri, then back to Açık so the push tests below start from open.
await json(`/api/issues/${fid}/assign`, 'POST', { directorate: 'fen_isleri' }, coordToken);
await json(`/api/issues/${farBefore.id}/assign`, 'POST', { directorate: 'fen_isleri' }, coordToken);
check('staff cannot mark Geçersiz → 403', (await json(`/api/issues/${fid}`, 'PATCH', { status: 'dismissed' }, staffToken)).status === 403);
check('coordinator can change status of any issue', (await json(`/api/issues/${fid}`, 'PATCH', { status: 'open' }, coordToken)).status === 200);
await json(`/api/issues/${farBefore.id}`, 'PATCH', { status: 'open' }, coordToken);
check('coordinator can read analytics', (await json('/api/analytics', 'GET', undefined, coordToken)).status === 200);
check('Fen İşleri list (directorate=fen_isleri)', (await get('/api/issues?directorate=fen_isleri')).body.issues.some((i: any) => i.id === fid));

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
check('  same status again → no new history, no push', again.status === 200 && again.body.statusHistory.length === progress.body.statusHistory.length && outbox.length === 2, again.body.statusHistory);
const patch = await json(`/api/issues/${first.body.issue.id}`, 'PATCH', { status: 'resolved' }, staffToken);
const hist = patch.body.statusHistory ?? [];
check('statusHistory: … → open → in_progress → resolved', JSON.stringify(hist.slice(-2).map((h: any) => [h.from, h.to])) === JSON.stringify([['open', 'in_progress'], ['in_progress', 'resolved']]) && hist[0]?.from === null, hist);
check('  creation by system, changes by staff (with their unit)', hist[0]?.by === null && hist.at(-1)?.by?.displayName === 'Roads' && hist.at(-1)?.by?.directorate === 'fen_isleri' && !('email' in (hist.at(-1)?.by ?? {})), hist);
check('  unit resolved → Koordinatör desk notified', (await json('/api/notifications', 'GET', undefined, coordToken)).body.notifications.some((n: any) => n.kind === 'resolved' && n.issueId === fid && n.department === 'fen_isleri'));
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
const allChanges = kinds(d, 'issue.updated').map((x) => x.data.change);
const changes = allChanges.filter((c) => c !== 'assigned');
check('SSE dashboard: issue.updated assigned for routing (assign, bulk, return)', allChanges.filter((c) => c === 'assigned').length >= 6, allChanges);
check('SSE dashboard: issue.updated created/merged/confirmed in order', JSON.stringify(changes.filter((c) => c !== 'status')) === JSON.stringify(['created', 'merged', 'created', 'confirmed', 'created', 'created']), changes);
check('SSE dashboard: issue.updated status for staff changes and assignments', changes.filter((c) => c === 'status').length >= 10, changes);
check('SSE dashboard: stats.updated after each change', kinds(d, 'stats.updated').length >= 11, kinds(d, 'stats.updated').length);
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

const photo = await app.request(new URL(first.body.report.photoUrl).pathname);
if (config.mode === 'mock') check('mock photo served from /uploads', photo.status === 200);
check('path traversal blocked', (await app.request('/uploads/..%2F..%2Fpackage.json')).status === 404);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
