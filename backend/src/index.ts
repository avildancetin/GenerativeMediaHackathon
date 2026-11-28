import fs from 'node:fs';
import { ERR } from './tr.ts';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { attachUser, ensureBootstrapAdmin, type AuthVars } from './auth.ts';
import { config, modelSummary } from './config.ts';
import { UPLOADS_DIR } from './pipeline/mock.ts';
import { admin } from './routes/admin.ts';
import { analytics } from './routes/analytics.ts';
import { auth } from './routes/auth.ts';
import { events } from './routes/events.ts';
import { push } from './routes/push.ts';
import { issues } from './routes/issues.ts';
import { notifications } from './routes/notifications.ts';
import { reporters } from './routes/reporters.ts';
import { reports } from './routes/reports.ts';
import { stats } from './routes/stats.ts';
import { transcribeRoute } from './routes/transcribe.ts';
import { store } from './store.ts';
import type { Health } from './types.ts';

const app = new Hono<AuthVars>();

app.use('*', cors()); // open to all origins (hackathon); auth is a bearer header, not cookies
app.use('/api/*', attachUser);

app.get('/api/health', (c) =>
  c.json<Health>({ ok: true, pipelineMode: config.mode, models: modelSummary(), features: ['departments'] }),
);
app.route('/api/reports', reports);
app.route('/api/issues', issues);
app.route('/api/stats', stats);
app.route('/api/reporters', reporters);
app.route('/api/events', events);
app.route('/api/auth', auth);
app.route('/api/admin', admin);
app.route('/api/notifications', notifications);
app.route('/api/push', push);
app.route('/api/transcribe', transcribeRoute);
app.route('/api', analytics); // /api/analytics, /api/export/issues.csv (staff)

// Mock-mode photos and seed placeholders. In fal mode photos live on fal storage instead.
const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.svg': 'image/svg+xml',
};
app.get('/uploads/*', (c) => {
  const rel = decodeURIComponent(c.req.path.slice('/uploads/'.length));
  const file = path.resolve(UPLOADS_DIR, rel);
  if (!file.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(file)) return c.json({ error: ERR.notFoundRoute(c.req.method, c.req.path) }, 404);
  c.header('Content-Type', MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
  c.header('Cache-Control', 'public, max-age=3600');
  return c.body(fs.readFileSync(file));
});

app.notFound((c) => c.json({ error: ERR.notFoundRoute(c.req.method, c.req.path) }, 404));
app.onError((err, c) => {
  console.error('[server]', err);
  return c.json({ error: ERR.internal }, 500);
});

export { app };

await store.init(); // Postgres: creates/updates tables (idempotent)
await ensureBootstrapAdmin();

if (process.env.NODE_ENV !== 'test') {
  serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, (info) => {
    console.log(`backend listening on http://0.0.0.0:${info.port}  (public: ${config.publicUrl})`);
    console.log(`pipeline mode: ${config.mode}${config.mode === 'mock' ? ' (no FAL_KEY, zero cost)' : ''}`);
    console.log(`storage: ${store.describe}`);
    for (const [k, v] of Object.entries(modelSummary())) console.log(`  ${k.padEnd(16)} ${v}`);
    if (config.sms.devFixedCode) console.warn('SMS: demo mode, every phone login code is the fixed SMS_DEV_CODE');
    else if (process.env.SMS_DEV_CODE) console.warn('SMS: SMS_DEV_CODE ignored (needs exactly 6 digits and SMS_MODE=dev); codes are random');
    if (config.auth.disableStaffAuth) console.warn('WARNING: DISABLE_STAFF_AUTH=true, anyone can change issue status');
  });
}

// Close the database pool on Ctrl+C / container stop so Supabase does not keep idle connections.
for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sig, () => {
    void store.close().finally(() => process.exit(0));
  });
}
