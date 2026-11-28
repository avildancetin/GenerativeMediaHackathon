// The only entry point to persistence. DATABASE_URL set ⇒ Postgres (Supabase); empty ⇒ a JSON file,
// so the backend still runs with zero setup. Every method is async; call `await store.init()` once
// at startup (the server and the scripts do).
import { config } from './config.ts';
import { createJsonStore } from './db/jsonStore.ts';
import { createPgStore } from './db/pgStore.ts';
import type { Store } from './db/types.ts';

export type { IssueFilter, ReportFilter, Session, Store, StoredUser } from './db/types.ts';

export const store: Store = config.db.url
  ? createPgStore({ url: config.db.url, ssl: config.db.ssl, poolMax: config.db.poolMax })
  : createJsonStore(config.dataDir);
