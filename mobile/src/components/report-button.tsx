import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { captureIssuePhoto } from '@/lib/capture';
import { reportSession } from '@/lib/report-session';

import { Icon } from './icon';

/** Camera first, then the form with the photo already in place. Cancelling the camera does nothing. */
export async function startReport() {
  const shot = await captureIssuePhoto();
  if (!shot) return;
  if ('denied' in shot) reportSession.setPending(null, true);
  else reportSession.setPending(shot.uri);
  router.push('/report');
}

/** Shared tap handling: ignore taps while the camera is already opening. */
export function useStartReport() {
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await startReport();
    } finally {
      setBusy(false);
    }
  };
  return { busy, start };
}

/**
 * Shutter: the report action on Map and Bildirimlerim, top right. A camera shutter (ring + core)
 * rather than a labelled pill; the same shutter anchors the Home viewfinder, so it is learned once.
 */
export function ShutterButton({ floating = false }: { floating?: boolean }) {
  const { busy, start } = useStartReport();
  return (
    <Pressable
      onPress={start}
      accessibilityRole="button"
      accessibilityLabel={tr.report.start}
      accessibilityState={{ busy }}
      hitSlop={6}
      style={({ pressed }) => [styles.ring, floating && styles.ringFloating, pressed && styles.pressed]}>
      <View style={styles.core}>
        <Icon name="camera" size={17} color={Colors.onInk} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: Colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Over the map the ring needs its own ground to read.
  ringFloating: { backgroundColor: Colors.surface, boxShadow: '0 2px 6px rgba(20, 20, 20, 0.06), 0 12px 32px rgba(20, 20, 20, 0.10)' },
  core: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.ink, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
