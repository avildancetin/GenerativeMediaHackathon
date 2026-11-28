// Postgres storage (Supabase or any Postgres 14+). Issues and reports are stored with their full API
// shape in `data jsonb`; the other columns mirror the fields we filter and sort on.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { DepartmentId, Issue, PipelineStage, Report } from '../types.ts';
import { createLock, upgradeIssue, upgradeReport, type IssueFilter, type ReportFilter, type Session, type Store, type StoredUser } from './types.ts';

const SCHEMA = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8');

/** Arbitrary constant for pg_advisory_lock: "the dedupe decision". */
const DEDUPE_LOCK_KEY = 74_100_101;

// Timestamps come back as ISO strings so stored JSON and columns never disagree.
pg.types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, (v) => new Date(v).toISOString());

export interface PgOptions {
  url: string;
  ssl: 'auto' | 'require' | 'off';
  poolMax: number;
}

/** Host and database name only, for logs. */
function describeUrl(url: string): string {
  try {
    const u = new URL(url);
    return `Postgres ${u.hostname}:${u.port || 5432}${u.pathname}`;
  } catch {
    return 'Postgres (unparseable DATABASE_URL)';
  }
}

function sslFor(url: string, mode: PgOptions['ssl']): pg.PoolConfig['ssl'] {
  if (mode === 'off') return false;
  let local = false;
  try {
    local = ['localhost', '127.0.0.1', '::1'].includes(new URL(url).hostname);
  } catch {
    /* handled by pg */
  }
  if (mode === 'auto' && local) return false;
  // Supabase serves TLS with its own CA; encrypt without pinning it.
  return { rejectUnauthorized: false };
}

const issueRow = (i: Issue) => [
  i.id, i.category, i.status, i.severity, i.reportCount, i.priorityScore,
  i.location.lat, i.location.lng, i.title, i.createdAt, i.updatedAt, JSON.stringify(i),
];
const UPSERT_ISSUE = `
  insert into issues (id, category, status, severity, report_count, priority_score, lat, lng, title, created_at, updated_at, data)
  values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
  on conflict (id) do update set
    category = excluded.category, status = excluded.status, severity = excluded.severity,
    report_count = excluded.report_count, priority_score = excluded.priority_score,
    lat = excluded.lat, lng = excluded.lng, title = excluded.title,
    updated_at = excluded.updated_at, data = excluded.data`;

const reportRow = (r: Report) => [r.id, r.issueId, r.reporterId, r.verdict, r.analysis.category, r.createdAt, JSON.stringify(r)];
const INSERT_REPORT = `
  insert into reports (id, issue_id, reporter_id, verdict, category, created_at, data)
  values ($1, $2, $3, $4, $5, $6, $7::jsonb)`;

type UserRow = {
  id: string;
  email: string | null;
  phone: string | null;
  display_name: string;
  role: StoredUser['role'];
  password_hash: string | null;
  created_at: string;
  department: string | null;
};
const toUser = (r: UserRow): StoredUser => ({
  id: r.id,
  email: r.email ?? '',
  ...(r.phone ? { phone: r.phone } : {}),
  displayName: r.display_name,
  role: r.role,
  passwordHash: r.password_hash,
  createdAt: r.created_at,
  ...(r.department ? { department: r.department as DepartmentId } : {}),
});
// Empty email / missing phone are stored as NULL so the unique indexes allow many citizens / staff.
const userRow = (u: StoredUser) => [u.id, u.email || null, u.phone ?? null, u.displayName, u.role, u.passwordHash, u.createdAt, u.department ?? null];
const INSERT_USER = `insert into users (id, email, phone, display_name, role, password_hash, created_at, department) values ($1, $2, $3, $4, $5, $6, $7, $8)`;

export function createPgStore(opts: PgOptions): Store {
  const pool = new pg.Pool({
    connectionString: opts.url,
    ssl: sslFor(opts.url, opts.ssl),
    max: opts.poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  // A dropped idle connection (Supabase restarts, network blips) must not crash the server.
  pool.on('error', (err) => console.warn(`[db] idle connection error: ${err.message}`));

  const q = <R extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values?: unknown[]) => pool.query<R>(text, values);

  async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await pool.connect();
    try {
      await c.query('begin');
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (err) {
      await c.query('rollback').catch(() => undefined);
      throw err;
    } finally {
      c.release();
    }
  }

  const localLock = createLock();

  return {
    kind: 'postgres',
    describe: describeUrl(opts.url),

    async init() {
      await q(SCHEMA);
    },
    async close() {
      await pool.end();
    },

    // In-process lock first (so one server does not tie up pool connections waiting), then a
    // session-level advisory lock so several backend instances also take turns.
    withDedupeLock(fn) {
      return localLock(async () => {
        const c = await pool.connect();
        try {
          await c.query('select pg_advisory_lock($1)', [DEDUPE_LOCK_KEY]);
          try {
            return await fn();
          } finally {
            await c.query('select pg_advisory_unlock($1)', [DEDUPE_LOCK_KEY]);
          }
        } finally {
          c.release();
        }
      });
    },

    async getReport(id) {
      const { rows } = await q<{ data: Report }>('select data from reports where id = $1', [id]);
      return rows[0] && upgradeReport(rows[0].data);
    },
    async listReports(f: ReportFilter = {}) {
      const where: string[] = [];
      const vals: unknown[] = [];
      const add = (sql: string, v: unknown) => {
        vals.push(v);
        where.push(sql.replace('?', `$${vals.length}`));
      };
      if (f.reporterId) add('reporter_id = ?', f.reporterId);
      if (f.verdict) add('verdict = ?', f.verdict);
      if (f.issueId) add('issue_id = ?', f.issueId);
      if (f.since) add('created_at >= ?', f.since);
      let sql = `select data from reports${where.length ? ` where ${where.join(' and ')}` : ''} order by created_at desc`;
      if (f.limit) {
        vals.push(f.limit);
        sql += ` limit $${vals.length}`;
      }
      const { rows } = await q<{ data: Report }>(sql, vals);
      return rows.map((r) => upgradeReport(r.data));
    },
    async addReport(report) {
      await q(INSERT_REPORT, reportRow(report));
    },
    async appendStage(reportId, stage: PipelineStage) {
      await tx(async (c) => {
        const { rows } = await c.query<{ data: Report }>('select data from reports where id = $1 for update', [reportId]);
        const r = rows[0]?.data;
        if (!r) return;
        r.pipeline.stages.push(stage);
        if (stage.costUsd) r.pipeline.totalCostUsd += stage.costUsd;
        await c.query('update reports set data = $2::jsonb where id = $1', [reportId, JSON.stringify(r)]);
      });
    },

    async patchReportPhoto(reportId, patch, stage) {
      return tx(async (c) => {
        const { rows } = await c.query<{ data: Report }>('select data from reports where id = $1 for update', [reportId]);
        const r = rows[0]?.data;
        if (!r) return undefined;
        Object.assign(r, patch);
        r.pipeline.stages.push(stage);
        if (stage.costUsd) r.pipeline.totalCostUsd += stage.costUsd;
        await c.query('update reports set data = $2::jsonb where id = $1', [reportId, JSON.stringify(r)]);
        return upgradeReport(r);
      });
    },

    async getIssue(id) {
      const { rows } = await q<{ data: Issue }>('select data from issues where id = $1', [id]);
      return rows[0] && upgradeIssue(rows[0].data);
    },
    async listIssues(f: IssueFilter = {}) {
      const where: string[] = [];
      const vals: unknown[] = [];
      if (f.statuses) {
        vals.push(f.statuses);
        where.push(`status = any($${vals.length})`);
      }
      if (f.categories) {
        vals.push(f.categories);
        where.push(`category = any($${vals.length})`);
      }
      const { rows } = await q<{ data: Issue }>(
        `select data from issues${where.length ? ` where ${where.join(' and ')}` : ''}`,
        vals,
      );
      return rows.map((r) => upgradeIssue(r.data));
    },
    async upsertIssue(issue) {
      await q(UPSERT_ISSUE, issueRow(issue));
    },
    async commit(report, issue) {
      await tx(async (c) => {
        if (issue) await c.query(UPSERT_ISSUE, issueRow(issue)); // first: the report references it
        await c.query(INSERT_REPORT, reportRow(report));
      });
    },

    async addConfirmation(issueId, reporterId) {
      const { rowCount } = await q(
        'insert into confirmations (issue_id, reporter_id) values ($1, $2) on conflict do nothing',
        [issueId, reporterId],
      );
      return rowCount === 1;
    },
    async confirmersOf(issueId) {
      const { rows } = await q<{ reporter_id: string }>('select reporter_id from confirmations where issue_id = $1', [issueId]);
      return rows.map((r) => r.reporter_id);
    },

    async listUsers() {
      const { rows } = await q<UserRow>('select * from users order by created_at');
      return rows.map(toUser);
    },
    async getUser(id) {
      const { rows } = await q<UserRow>('select * from users where id = $1', [id]);
      return rows[0] && toUser(rows[0]);
    },
    async getUserByPhone(phone) {
      const { rows } = await q<UserRow>('select * from users where phone = $1', [phone]);
      return rows[0] && toUser(rows[0]);
    },
    async getUserByEmail(email) {
      if (!email) return undefined; // citizens have ""
      const { rows } = await q<UserRow>('select * from users where email = $1', [email]);
      return rows[0] && toUser(rows[0]);
    },
    async addUser(user) {
      await q(INSERT_USER, userRow(user));
    },
    async updateUser(u) {
      await q('update users set email = $2, phone = $3, display_name = $4, role = $5, password_hash = $6, department = $7 where id = $1', [
        u.id, u.email || null, u.phone ?? null, u.displayName, u.role, u.passwordHash, u.department ?? null,
      ]);
    },

    async listNotificationReads(userId) {
      const { rows } = await q<{ notification_id: string }>('select notification_id from notification_reads where user_id = $1', [userId]);
      return rows.map((r) => r.notification_id);
    },
    async addNotificationReads(userId, ids) {
      if (!ids.length) return;
      await q(
        `insert into notification_reads (user_id, notification_id)
         select $1, unnest($2::text[]) on conflict do nothing`,
        [userId, ids],
      );
    },

    async getSession(tokenHash) {
      const { rows } = await q<{ token_hash: string; user_id: string; created_at: string; expires_at: string }>(
        'select * from sessions where token_hash = $1',
        [tokenHash],
      );
      const s = rows[0];
      return s && ({ tokenHash: s.token_hash, userId: s.user_id, createdAt: s.created_at, expiresAt: s.expires_at } satisfies Session);
    },
    async addSession(s) {
      await q('delete from sessions where expires_at < now()'); // housekeeping while writing anyway
      await q('insert into sessions (token_hash, user_id, created_at, expires_at) values ($1, $2, $3, $4)', [
        s.tokenHash, s.userId, s.createdAt, s.expiresAt,
      ]);
    },
    async deleteSession(tokenHash) {
      await q('delete from sessions where token_hash = $1', [tokenHash]);
    },
    async deleteSessionsForUser(userId) {
      await q('delete from sessions where user_id = $1', [userId]);
    },

    async pushTokensFor(reporterIds) {
      if (!reporterIds.length) return [];
      const { rows } = await q<{ expo_push_token: string; reporter_id: string }>(
        'select expo_push_token, reporter_id from push_tokens where reporter_id = any($1)',
        [reporterIds],
      );
      return rows.map((r) => ({ expoPushToken: r.expo_push_token, reporterId: r.reporter_id }));
    },
    async upsertPushToken(reg) {
      await q(
        `insert into push_tokens (expo_push_token, reporter_id, updated_at) values ($1, $2, now())
         on conflict (expo_push_token) do update set reporter_id = excluded.reporter_id, updated_at = now()`,
        [reg.expoPushToken, reg.reporterId],
      );
    },
    async deletePushToken(token) {
      await q('delete from push_tokens where expo_push_token = $1', [token]);
    },

    async replaceAll(next) {
      await tx(async (c) => {
        await c.query('delete from reports');
        await c.query('delete from issues');
        if (next.users) {
          await c.query('delete from sessions');
          await c.query('delete from notification_reads');
          await c.query('delete from users');
          for (const u of next.users) await c.query(INSERT_USER, userRow(u));
        }
        for (const i of next.issues) await c.query(UPSERT_ISSUE, issueRow(i));
        for (const r of next.reports) await c.query(INSERT_REPORT, reportRow(r));
      });
    },
  };
}
