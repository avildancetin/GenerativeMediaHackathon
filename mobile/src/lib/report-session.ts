/**
 * Hand-off between the report screens (form → analysing → result). One report at a time, in
 * memory: if the app is killed mid-report, the citizen simply starts again.
 */
import { router } from 'expo-router';

import type { GeoPoint, NewReport, SubmitReportResponse } from '@/api/types';

type Draft = { photoUri: string; location: GeoPoint; note?: string };

let draft: Draft | null = null;
let result: SubmitReportResponse | null = null;
let pending: { photoUri: string | null; cameraDenied: boolean } | null = null;

export const reportSession = {
  /** Photo captured before the form opened (the camera opens first, then the form). */
  setPending(photoUri: string | null, cameraDenied = false) {
    pending = { photoUri, cameraDenied };
  },
  takePending() {
    const p = pending;
    pending = null;
    return p;
  },
  setDraft(d: Draft) {
    draft = d;
    result = null;
  },
  draft: () => draft,
  toRequest(reporterId: string): NewReport | null {
    return draft ? { ...draft, reporterId } : null;
  },
  setResult(r: SubmitReportResponse) {
    result = r;
  },
  result: () => result,
  clear() {
    draft = null;
    result = null;
    pending = null;
  },
};

/** Close the whole report flow and return to where it was opened (or Home after a deep link). */
export function exitReportFlow() {
  reportSession.clear();
  if (router.canDismiss()) router.dismissAll();
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
