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

/** Issues this device joined with "Ben de gördüm" (no photo, so no report id to remember). */
export async function getConfirmedIssueIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(CONFIRMED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export async function rememberConfirmation(issueId: string): Promise<void> {
  try {
    const ids = await getConfirmedIssueIds();
    if (!ids.includes(issueId)) await AsyncStorage.setItem(CONFIRMED_KEY, JSON.stringify([issueId, ...ids].slice(0, 200)));
  } catch {
    /* not fatal */
  }
}
