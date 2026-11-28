import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Glass } from './glass';
import { Icon } from './icon';

/** Every report starts in our own camera screen (no system picker, no gallery). */
export function startReport() {
  router.push('/report/camera');
}

/**
 * "Bildir": emerald-tinted liquid glass capsule, top right of Home, Map and Bildirimlerim.
 */
export function ReportButton() {
  return (
    <Pressable onPress={startReport} accessibilityRole="button" accessibilityLabel={tr.report.start} hitSlop={6}>
      {({ pressed }) => (
        <Glass tint={Colors.action} interactive style={[styles.capsule, pressed && styles.pressed]}>
          <Icon name="viewfinder" size={18} color={Colors.onAction} />
          <AppText variant="label" color={Colors.onAction}>
            {tr.report.startShort}
          </AppText>
        </Glass>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Space[1],
    height: 48,
    paddingHorizontal: Space[2.5],
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  pressed: { opacity: 0.8 },
});
