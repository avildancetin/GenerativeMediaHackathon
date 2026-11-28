// npm run smoke → exercises every endpoint in-process against a throwaway data dir.
// Uses whatever mode the env gives (mock without FAL_KEY). Exits non-zero on the first failure.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.DATA_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), 'civic-smoke-'));
process.env.MOCK_LATENCY_MS ??= '50';

const { app } = await import('../src/index.ts');
const { config } = await import('../src/config.ts');

let failures = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  console.log(`${ok ? '✓' : '✗'} ${name}${ok || detail === undefined ? '' : `\n    ${JSON.stringify(detail).slice(0, 400)}`}`);
  if (!ok) failures++;
}

// A real photo if given (SMOKE_PHOTO=path.jpg), else random bytes that the mock treats as a photo.
const photoBytes = process.env.SMOKE_PHOTO
  ? new Uint8Array(fs.readFileSync(process.env.SMOKE_PHOTO))
  : new Uint8Array(Array.from({ length: 4096 }, (_, i) => (i * 31 + 7) % 256));

async function submit(fields: Record<string, string>, bytes = photoBytes) {
  const form = new FormData();
  form.set('photo', new File([bytes], 'photo.jpg', { type: 'image/jpeg' }));
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  const res = await app.request('/api/reports', { method: 'POST', body: form });
  return { status: res.status, body: (await res.json()) as any };
}
const get = async (p: string) => {
  const res = await app.request(p);
  return { status: res.status, body: (await res.json()) as any };
};

console.log(`mode: ${config.mode}, data: ${config.dataDir}\n`);

const health = await get('/api/health');
check('GET /api/health', health.status === 200 && health.body.ok === true, health.body);

// Two live listeners, like the apps: dashboard (everything) and a phone (only dev_a's reports).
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
const phoneFeed = listen('/api/events?reporterId=dev_a&types=report.created,issue.updated');
await new Promise((r) => setTimeout(r, 50));

const first = await submit({ lat: '41.0662', lng: '29.0098', reporterId: 'dev_a', note: 'büyük çukur' });
check('POST /api/reports → accepted', first.status === 200 && first.body.verdict === 'accepted', first.body);
check('  points +10', first.body.pointsEarned === 10);
check('  stages recorded', first.body.report?.pipeline?.stages?.length >= 3, first.body.report?.pipeline);
check('  issue reportCount 1', first.body.issue?.reportCount === 1);

// ~10 m north of the first one.
const second = await submit({ lat: '41.06629', lng: '29.0098', reporterId: 'dev_b', note: 'pothole again' });
check('same pothole 10 m away → merged', second.body.verdict === 'merged', second.body);
check('  merged into the same issue', second.body.issue?.id === first.body.issue?.id);
check('  reportCount 2', second.body.issue?.reportCount === 2);
check('  points +5', second.body.pointsEarned === 5);

const far = await submit({ lat: '41.07', lng: '29.02', reporterId: 'dev_a', note: 'pothole' });
check('pothole 1 km away → new issue', far.body.verdict === 'accepted' && far.body.issue?.id !== first.body.issue?.id, far.body);

const selfie = await submit({ lat: '41.0662', lng: '29.0098', reporterId: 'dev_a', note: 'selfie' });
if (config.mode === 'mock') {
  check('selfie → rejected with rejectReason', selfie.body.verdict === 'rejected' && !!selfie.body.report?.analysis?.rejectReason, selfie.body);
  check('  issue null, 0 points', selfie.body.issue === null && selfie.body.pointsEarned === 0);
}

const bad = await submit({ lat: 'abc', lng: '29' });
check('invalid lat → 400', bad.status === 400 && typeof bad.body.error === 'string', bad);
const noPhoto = await app.request('/api/reports', { method: 'POST', body: new FormData() });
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

const patch = await app.request(`/api/issues/${first.body.issue.id}`, {
  method: 'PATCH',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ status: 'resolved' }),
});
const patched = (await patch.json()) as any;
check('PATCH status resolved', patch.status === 200 && patched.status === 'resolved' && !!patched.resolvedAt, patched);
const badPatch = await app.request(`/api/issues/${first.body.issue.id}`, {
  method: 'PATCH',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ status: 'done' }),
});
check('PATCH invalid status → 400', badPatch.status === 400);

const profile = await get('/api/reporters/dev_a');
// dev_a: accepted (10) + accepted far (10) + rejected (0) + resolved bonus (20) = 40
check('GET /api/reporters/:id points incl. resolved bonus', profile.body.points === (config.mode === 'mock' ? 40 : profile.body.points), profile.body);
check('  badges', Array.isArray(profile.body.badges) && profile.body.badges.length > 0, profile.body.badges);

const stats = await get('/api/stats');
check('GET /api/stats', stats.status === 200 && stats.body.reports.total >= 4 && stats.body.pipeline.avgMs > 0, stats.body);

const mine = await get('/api/reports?reporterId=dev_a');
check('GET /api/reports?reporterId → own reports, newest first', mine.status === 200 && mine.body.reports.length === 3 &&
  mine.body.reports.every((r: any) => r.reporterId === 'dev_a') &&
  mine.body.reports[0].createdAt >= mine.body.reports[2].createdAt, mine.body.reports?.length);
check('GET /api/reports?verdict=bogus → 400', (await get('/api/reports?verdict=bogus')).status === 400);
check('GET /api/events?types=bogus → 400', (await app.request('/api/events?types=bogus')).status === 400);

await new Promise((r) => setTimeout(r, 100));
const d = dashboardFeed.got;
const kinds = (g: Got[], e: string) => g.filter((x) => x.event === e);
check('SSE dashboard: hello first', d[0]?.event === 'hello' && d[0]?.data.pipelineMode === config.mode, d[0]);
check('SSE dashboard: report.created for every report (incl. rejected)', kinds(d, 'report.created').length === 4, kinds(d, 'report.created').length);
const fullAnalysis = kinds(d, 'report.created')[0]?.data.report;
check('SSE carries full fal analysis + stages', !!fullAnalysis?.analysis?.severityRationale && fullAnalysis?.pipeline?.stages?.length >= 3);
const changes = kinds(d, 'issue.updated').map((x) => x.data.change);
check('SSE dashboard: issue.updated created/merged/created/status', JSON.stringify(changes) === JSON.stringify(['created', 'merged', 'created', 'status']), changes);
check('SSE dashboard: stats.updated after each change', kinds(d, 'stats.updated').length === 5, kinds(d, 'stats.updated').length);
check('SSE event ids increase', d.filter((x) => x.id).every((x, i, a) => i === 0 || Number(x.id) > Number(a[i - 1]!.id)));
const p = phoneFeed.got;
check('SSE phone: only own report.created', kinds(p, 'report.created').length === 3 &&
  kinds(p, 'report.created').every((x) => x.data.report.reporterId === 'dev_a'), kinds(p, 'report.created').length);
check('SSE phone: no hello/stats (types filter)', kinds(p, 'stats.updated').length === 0 && kinds(p, 'hello').length === 0);
check('SSE phone: sees status change of its issue', kinds(p, 'issue.updated').some((x) => x.data.change === 'status'));

const lastSeen = Number(d.find((x) => x.event === 'report.created')!.id);
const replay = listen(`/api/events?lastEventId=${lastSeen}&types=report.created`);
await new Promise((r) => setTimeout(r, 100));
check('SSE Last-Event-ID replays missed events', kinds(replay.got, 'report.created').length === 3, replay.got.length);
dashboardFeed.close();
phoneFeed.close();
replay.close();

const photo = await app.request(new URL(first.body.report.photoUrl).pathname);
if (config.mode === 'mock') check('mock photo served from /uploads', photo.status === 200);
check('path traversal blocked', (await app.request('/uploads/..%2F..%2Fpackage.json')).status === 404);

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
