/**
 * Screens import `api` from here and never care whether it is the mock or the real backend.
 * Switch with EXPO_PUBLIC_USE_MOCK / EXPO_PUBLIC_API_URL in mobile/.env (see lib/config.ts).
 */
import { config } from '@/lib/config';

import { httpApi } from './http';
import { mockApi } from './mock';
import type { Api } from './types';

export const api: Api = config.useMock ? mockApi : httpApi;

export { ApiError } from './http';
export type * from './types';
