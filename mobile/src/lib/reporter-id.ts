import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'civiclens.reporterId';
let cached: Promise<string> | null = null;

/**
 * Anonymous, stable id for this device. No login: points and "my reports" hang off this id.
 */
export function getReporterId(): Promise<string> {
  cached ??= (async () => {
    try {
      const existing = await AsyncStorage.getItem(KEY);
      if (existing) return existing;
      const id = `dev_${Math.random().toString(36).slice(2, 10)}`;
      await AsyncStorage.setItem(KEY, id);
      return id;
    } catch {
      // Storage unavailable: fall back to a per-session id rather than blocking the app.
      return `dev_${Math.random().toString(36).slice(2, 10)}`;
    }
  })();
  return cached;
}
