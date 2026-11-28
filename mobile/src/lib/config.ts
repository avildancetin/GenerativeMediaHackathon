/**
 * Runtime config from mobile/.env (see .env.example).
 * EXPO_PUBLIC_* values are inlined into the bundle: never put a secret here.
 * They must be read as literal `process.env.EXPO_PUBLIC_…` expressions to be inlined.
 */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

export const config = {
  /** Backend base URL, e.g. http://192.168.1.20:8787 or a tunnel URL. */
  apiUrl,
  /**
   * Mock mode: the app runs fully offline against src/api/mock.
   * On by default until the backend is reachable; set EXPO_PUBLIC_USE_MOCK=false to use apiUrl.
   */
  useMock: process.env.EXPO_PUBLIC_USE_MOCK !== 'false' || apiUrl === '',
} as const;
