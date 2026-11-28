import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';
import { captureIssuePhoto } from '@/lib/capture';
import { reportSession } from '@/lib/report-session';

import { AppText } from './app-text';
import { Icon } from './icon';

/** Camera first, then the form with the photo already in place. Cancelling the camera does nothing. */
export async function startReport() {
  const shot = await captureIssuePhoto();
  if (!shot) return;
  if ('denied' in shot) reportSession.setPending(null, true);
  else reportSession.setPending(shot.uri);
  router.push('/report');
}

/**
 * "Bildir": the report action, top-right of every main screen (the compose spot iOS users know from
 * Mail and Messages). Emerald is reserved for it.
 */
export function ReportButton() {
  const [busy, setBusy] = useState(false);
  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await startReport();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={tr.report.start}
      accessibilityState={{ busy }}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <Icon name="camera" size={16} color={Colors.onAction} />
      <AppText variant="label" color={Colors.onAction}>
        {tr.report.startShort}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1],
    height: 44,
    paddingHorizontal: Space[2],
    borderRadius: Radius.pill,
    backgroundColor: Colors.action,
  },
  pressed: { backgroundColor: Colors.actionPressed },
});
