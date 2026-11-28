import { router } from 'expo-router';

/** Every report starts in our own camera screen (no system picker, no gallery). */
export function startReport() {
  router.push('/report/camera');
}
