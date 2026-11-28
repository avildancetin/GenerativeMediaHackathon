import { router } from 'expo-router';

import { requireCitizen } from './auth-flow';

/**
 * Every report starts in our own camera screen (no system picker, no gallery). Reporting needs a
 * signed-in citizen with a name: otherwise sign-in opens first and continues into the camera.
 */
export function startReport() {
  if (!requireCitizen('report')) return;
  router.push('/report/camera');
}
