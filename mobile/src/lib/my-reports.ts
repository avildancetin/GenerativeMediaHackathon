import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Ids of reports sent from this device, newest first. The API contract has no "list my reports"
 * endpoint, so the device remembers its own ids and fetches each via GET /api/reports/:id.
 */
const KEY = 'civiclens.myReports';

export async function getMyReportIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function rememberReport(id: string): Promise<void> {
  try {
    const ids = await getMyReportIds();
    await AsyncStorage.setItem(KEY, JSON.stringify([id, ...ids.filter((x) => x !== id)].slice(0, 100)));
  } catch {
    /* not fatal: the report itself was sent */
  }
}

const CONFIRMED_KEY = 'civiclens.confirmedIssues';

export type Confirmation = { id: string; at: string };

/** Issues this device joined with "Ben de gördüm" (no photo, so no report id), newest first. */
export async function getConfirmations(): Promise<Confirmation[]> {
  try {
    const raw = await AsyncStorage.getItem(CONFIRMED_KEY);
    const list = raw ? (JSON.parse(raw) as (string | Confirmation)[]) : [];
    // Older builds stored bare ids.
    return list.map((x) => (typeof x === 'string' ? { id: x, at: new Date(0).toISOString() } : x));
  } catch {
    return [];
  }
}

export async function getConfirmedIssueIds(): Promise<string[]> {
  return (await getConfirmations()).map((c) => c.id);
}

export async function rememberConfirmation(issueId: string): Promise<void> {
  try {
    const list = await getConfirmations();
    if (list.some((c) => c.id === issueId)) return;
    await AsyncStorage.setItem(CONFIRMED_KEY, JSON.stringify([{ id: issueId, at: new Date().toISOString() }, ...list].slice(0, 200)));
  } catch {
    /* not fatal */
  }
}
