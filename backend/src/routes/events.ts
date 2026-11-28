import { Hono } from 'hono';
import { ERR } from '../tr.ts';
import { streamSSE } from 'hono/streaming';
import { config } from '../config.ts';
import { since, subscribe, type Envelope } from '../events.ts';
import type { ServerEventType } from '../types.ts';

export const events = new Hono();

const ALL: ServerEventType[] = ['hello', 'report.created', 'issue.updated', 'stats.updated'];
const HEARTBEAT_MS = 20_000;

/**
 * GET /api/events?types=issue.updated,stats.updated&reporterId=dev_4b1e
 * - types:      optional comma list, default all
 * - reporterId: optional; when set, `report.created` is only sent for that reporter's reports
 *               (the mobile app's "my reports"). Issue and stats events stay public.
 * - Last-Event-ID header (or ?lastEventId=) replays missed events after a reconnect.
 */
events.get('/', (c) => {
  const typesParam = c.req.query('types');
  const types = typesParam ? typesParam.split(',').map((t) => t.trim()) : ALL;
  const unknown = types.filter((t) => !(ALL as string[]).includes(t));
  if (unknown.length) return c.json({ error: ERR.unknownEventTypes(unknown) }, 400);
  const reporterId = c.req.query('reporterId');
  const lastId = Number(c.req.header('last-event-id') ?? c.req.query('lastEventId') ?? 0) || 0;

  const wanted = (env: Envelope) => {
    const e = env.event;
    if (!types.includes(e.type)) return false;
    if (e.type === 'report.created' && reporterId && e.report.reporterId !== reporterId) return false;
    return true;
  };

  c.header('X-Accel-Buffering', 'no'); // disable proxy buffering (nginx, some tunnels)

  return streamSSE(c, async (stream) => {
    const send = (env: Envelope) =>
      stream.writeSSE({ id: String(env.id), event: env.event.type, data: JSON.stringify(env.event) });

    // Queue writes so events stay in order even if the socket is slow.
    let chain = Promise.resolve();
    const enqueue = (env: Envelope) => {
      chain = chain.then(() => send(env)).catch(() => undefined);
    };

    if (types.includes('hello')) {
      await stream.writeSSE({
        event: 'hello',
        data: JSON.stringify({ type: 'hello', pipelineMode: config.mode, serverTime: new Date().toISOString() }),
        retry: 3000,
      });
    }
    if (lastId) since(lastId).filter(wanted).forEach(enqueue);

    const unsubscribe = subscribe((env) => {
      if (wanted(env)) enqueue(env);
    });

    let open = true;
    stream.onAbort(() => {
      open = false;
      unsubscribe();
    });

    // Comment line keeps idle connections alive through proxies and phone networks.
    while (open) {
      await stream.sleep(HEARTBEAT_MS);
      if (open) await stream.write(': ping\n\n').catch(() => (open = false));
    }
    unsubscribe();
  });
});
