// Expo push notifications. The mobile app registers its Expo push token (POST /api/push/register);
// when staff change an issue's status we notify everyone who reported that issue.
// Fire-and-forget: a push failure never fails the staff action.
import { config } from './config.ts';
import { store } from './store.ts';
import { pushTextTr } from './tr.ts';
import type { Issue, IssueStatus } from './types.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK = 100; // Expo accepts at most 100 messages per request

export const isExpoPushToken = (t: string) => /^Expo(nent)?PushToken\[[^\]]+\]$/.test(t);

export interface PushMessage {
  to: string;
  title: string;
  body: string;
  data: { issueId: string; status: IssueStatus; type: 'issue.status' };
  sound: 'default';
  channelId: 'default';
}

/** Dry-run mode records messages here instead of sending (tests, demos without a phone). */
export const outbox: PushMessage[] = [];

/** Statuses that notify reporters. Re-opening an issue is a staff correction, not news. */
const NOTIFY: IssueStatus[] = ['in_progress', 'resolved', 'dismissed'];

export async function notifyStatusChange(issue: Issue, status: IssueStatus) {
  if (!NOTIFY.includes(status)) return;
  // Everyone who reported it with a photo, plus everyone who confirmed it ("Ben de gördüm").
  const [reports, confirmers] = await Promise.all([store.listReports({ issueId: issue.id }), store.confirmersOf(issue.id)]);
  const reporterIds = [...new Set([...reports.map((r) => r.reporterId), ...confirmers])].filter((id) => id !== 'anonymous');
  const tokens = [...new Set((await store.pushTokensFor(reporterIds)).map((t) => t.expoPushToken))];
  if (!tokens.length) return;
  const { title, body } = pushTextTr(issue.category, status);
  const messages: PushMessage[] = tokens.map((to) => ({
    to,
    title,
    body,
    data: { issueId: issue.id, status, type: 'issue.status' },
    sound: 'default',
    channelId: 'default',
  }));
  void send(messages);
}

async function send(messages: PushMessage[]) {
  if (config.push.dryRun) {
    outbox.push(...messages);
    console.log(`[push] dry run: ${messages.length} message(s) for ${messages[0]?.data.issueId}`);
    return;
  }
  for (let i = 0; i < messages.length; i += CHUNK) {
    const chunk = messages.slice(i, i + CHUNK);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          ...(config.push.expoAccessToken ? { authorization: `Bearer ${config.push.expoAccessToken}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { status: 'ok' | 'error'; message?: string; details?: { error?: string } }[];
        errors?: unknown;
      };
      if (!res.ok) {
        console.warn(`[push] Expo HTTP ${res.status}: ${JSON.stringify(json.errors ?? json).slice(0, 200)}`);
        continue;
      }
      // Tickets come back in the same order as the messages.
      json.data?.forEach((ticket, k) => {
        if (ticket.status !== 'error') return;
        const token = chunk[k]!.to;
        if (ticket.details?.error === 'DeviceNotRegistered') void store.deletePushToken(token).catch(() => undefined); // app uninstalled
        console.warn(`[push] ${token.slice(0, 26)}…: ${ticket.details?.error ?? ticket.message}`);
      });
      const ok = json.data?.filter((t) => t.status === 'ok').length ?? 0;
      console.log(`[push] sent ${ok}/${chunk.length} for ${chunk[0]?.data.issueId}`);
    } catch (err) {
      console.warn(`[push] send failed: ${(err as Error).message}`);
    }
  }
}
