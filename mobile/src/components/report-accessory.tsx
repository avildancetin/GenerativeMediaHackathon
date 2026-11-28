import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Colors, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';

export function openReportCamera() {
  router.push({ pathname: '/report', params: { camera: '1' } });
}

/** Height the accessory adds above the tab bar (iOS 26 bottom accessory), for full-bleed screens. */
export const ACCESSORY_CLEARANCE = 56;

/**
 * The report entry point, in the tab bar's bottom accessory on every tab. A solid emerald capsule:
 * the one thing on screen that is unmistakably an action. `inline` is the folded form while scrolling.
 */
export function ReportAccessory({ placement }: { placement: 'regular' | 'inline' }) {
  const inline = placement === 'inline';
  return (
    <Pressable
      onPress={openReportCamera}
      accessibilityRole="button"
      accessibilityLabel={tr.accessory.title}
      style={({ pressed }) => [styles.capsule, inline && styles.inline, pressed && styles.pressed]}>
      <Icon name="camera" size={inline ? 15 : 19} color={Colors.onAction} />
      <AppText variant="label" color={Colors.onAction} numberOfLines={1} style={inline ? styles.inlineLabel : styles.label}>
        {inline ? tr.accessory.short : tr.accessory.title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  capsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Space[1],
    margin: 4,
    borderRadius: Radius.pill,
    backgroundColor: Colors.action,
  },
  inline: { margin: 3, gap: 6 },
  pressed: { backgroundColor: Colors.actionPressed },
  label: { fontSize: 17 },
  inlineLabel: { fontSize: 15 },
});
