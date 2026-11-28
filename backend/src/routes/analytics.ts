import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { computeAnalytics, issuesToCsv } from '../analytics.ts';
import { requireRole, type AuthVars } from '../auth.ts';
import { withFreshPriority } from '../rules.ts';
import { store } from '../store.ts';
import { CATEGORY_IDS, ISSUE_STATUSES, type CategoryId, type IssueStatus } from '../types.ts';

export const analytics = new Hono<AuthVars>();
// Mounted at /api, so the staff check goes on each route: a use('*') here would also catch every
// unknown /api/... path and answer 401 instead of 404.
const staffOnly = requireRole('staff', 'coordinator', 'admin');

const parseDate = (s: string | undefined, endOfDay = false): Date | undefined | 'invalid' => {
  if (!s) return undefined;
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z` : s);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
};

/** GET /api/analytics?from=YYYY-MM-DD&to=YYYY-MM-DD&cellM=300 → Analytics (default: last 30 days) */
analytics.get('/analytics', staffOnly, async (c) => {
  const from = parseDate(c.req.query('from'));
  const to = parseDate(c.req.query('to'), true);
  if (from === 'invalid' || to === 'invalid') return c.json({ error: ERR.badDates }, 400);
  if (from && to && from > to) return c.json({ error: ERR.fromAfterTo }, 400);
  const cellM = Number(c.req.query('cellM')) || undefined;
  return c.json(await computeAnalytics({ from, to, cellM }));
});

/** GET /api/export/issues.csv?status=&category= → text/csv, sorted by priority (same filters as /api/issues) */
analytics.get('/export/issues.csv', staffOnly, async (c) => {
  const status = c.req.query('status')?.split(',').filter(Boolean);
  const category = c.req.query('category')?.split(',').filter(Boolean);
  if (status?.some((s) => !(ISSUE_STATUSES as readonly string[]).includes(s))) return c.json({ error: ERR.badEnum('status', ISSUE_STATUSES) }, 400);
  if (category?.some((s) => !(CATEGORY_IDS as readonly string[]).includes(s))) return c.json({ error: ERR.badEnum('category', CATEGORY_IDS) }, 400);
  const issues = (
    await store.listIssues({
      ...(status ? { statuses: status as IssueStatus[] } : {}),
      ...(category ? { categories: category as CategoryId[] } : {}),
    })
  )
    .map((i) => withFreshPriority(i))
    .sort((a, b) => b.priorityScore - a.priorityScore);
  const date = new Date().toISOString().slice(0, 10);
  c.header('Content-Type', 'text/csv; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename="sorunlar-${date}.csv"`);
  return c.body(issuesToCsv(issues));
});
