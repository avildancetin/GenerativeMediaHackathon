/**
 * Runtime config from mobile/.env (see .env.example).
 * EXPO_PUBLIC_* values are inlined into the bundle: never put a secret here.
 * They must be read as literal `process.env.EXPO_PUBLIC_…` expressions to be inlined.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** The backend's port (backend/.env PORT). */
const BACKEND_PORT = 8787;

/**
 * Where the backend is when EXPO_PUBLIC_API_URL is not set: the same computer that serves the app
 * (Expo Go loads the bundle from the laptop's LAN address, e.g. 192.168.1.20:8081), on the backend's
 * port. The browser preview uses localhost.
 */
function sameHostAsMetro(): string {
  if (Platform.OS === 'web') return `http://localhost:${BACKEND_PORT}`;
  const goConfig = Constants.expoGoConfig as { debuggerHost?: string } | null;
  const hostUri = Constants.expoConfig?.hostUri ?? goConfig?.debuggerHost ?? '';
  const host = hostUri.split(':')[0];
  return host ? `http://${host}:${BACKEND_PORT}` : '';
}

const explicitUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
const apiUrl = explicitUrl || sameHostAsMetro();

export const config = {
  /** Backend base URL, e.g. http://192.168.1.20:8787 or a tunnel URL. */
  apiUrl,
  /**
   * Mock mode (offline, src/api/mock): only when asked for with EXPO_PUBLIC_USE_MOCK=true, or when
   * there is no way to know the backend's address. The real backend is the default.
   */
  useMock: process.env.EXPO_PUBLIC_USE_MOCK === 'true' || apiUrl === '',
} as const;

if (__DEV__) console.info(`[api] ${config.useMock ? 'mock data (offline)' : `backend ${config.apiUrl}`}`);
