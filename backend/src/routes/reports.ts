import { Hono } from 'hono';
import type { AuthVars } from '../auth.ts';
import { config } from '../config.ts';
import { ACCEPTED_MIME, submitReport } from '../pipeline/index.ts';
import { store } from '../store.ts';

export const reports = new Hono<AuthVars>();

const tooLarge = () => `Photo too large (max ${config.maxUploadBytes / 1024 / 1024} MB). Resize on device.`;

reports.post('/', async (c) => {
  const len = Number(c.req.header('content-length') ?? 0);
  if (len > config.maxUploadBytes + 64 * 1024) return c.json({ error: tooLarge() }, 413);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: 'Expected multipart/form-data with a "photo" file.' }, 400);
  }

  const photo = form.get('photo');
  if (!(photo instanceof File) || photo.size === 0) {
    return c.json({ error: 'Field "photo" (file) is required.' }, 400);
  }
  if (photo.size > config.maxUploadBytes) return c.json({ error: tooLarge() }, 413);

  // Some clients (React Native) send an empty or generic type; treat those as JPEG.
  const mime = !photo.type || photo.type === 'application/octet-stream' ? 'image/jpeg' : photo.type.toLowerCase();
  if (!ACCEPTED_MIME.includes(mime)) {
    return c.json({ error: `Unsupported photo type "${photo.type}". Use JPEG or PNG.` }, 415);
  }

  const lat = Number(form.get('lat'));
  const lng = Number(form.get('lng'));
  if (
    form.get('lat') === null ||
    form.get('lng') === null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return c.json({ error: 'Fields "lat" and "lng" must be valid WGS84 numbers.' }, 400);
  }

  // Logged in ⇒ the account id is the reporter (points follow the person across devices).
  // Anonymous reports still work with a device id, so the app is usable before login exists.
  const user = c.get('user');
  const reporterId = user?.id ?? (String(form.get('reporterId') ?? '').trim().slice(0, 100) || 'anonymous');
  const noteRaw = form.get('note');
  const note = typeof noteRaw === 'string' && noteRaw.trim() ? noteRaw.trim().slice(0, 1000) : undefined;

  try {
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const result = await submitReport({ bytes, mime, location: { lat, lng }, reporterId, note });
    const r = result.report;
    console.log(
      `[report] ${r.id} ${result.verdict} ${r.analysis.category} ${r.pipeline.totalMs} ms $${r.pipeline.totalCostUsd}`,
    );
    return c.json(result);
  } catch (err) {
    console.error('[report] pipeline error', err);
    return c.json({ error: 'Could not process the photo right now. Please try again.' }, 502);
  }
});

/**
 * GET /api/reports?reporterId=&verdict=&issueId=&limit=  → { reports: Report[] }, newest first.
 * Mobile: "my reports" history. Dashboard: live feed / audit of what the fal pipeline decided.
 */
reports.get('/', (c) => {
  const { reporterId, verdict, issueId } = c.req.query();
  if (verdict && !['accepted', 'merged', 'rejected'].includes(verdict)) {
    return c.json({ error: 'verdict must be one of accepted, merged, rejected' }, 400);
  }
  const limit = Math.max(1, Math.min(500, Number(c.req.query('limit')) || 50));
  const list = store
    .listReports()
    .filter((r) => !reporterId || r.reporterId === reporterId)
    .filter((r) => !verdict || r.verdict === verdict)
    .filter((r) => !issueId || r.issueId === issueId)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
  return c.json({ reports: list });
});

reports.get('/:id', (c) => {
  const report = store.getReport(c.req.param('id'));
  return report ? c.json(report) : c.json({ error: 'Report not found' }, 404);
});
