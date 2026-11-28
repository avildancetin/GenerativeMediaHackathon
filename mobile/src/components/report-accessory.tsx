import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon } from './icon';

export function openReportCamera() {
  router.push({ pathname: '/report', params: { camera: '1' } });
}

/**
 * The report entry point, rendered in the tab bar's bottom accessory (iOS 26: floats above the tab
 * bar and folds into it while scrolling). `inline` is the folded, compact form.
 */
export function ReportAccessory({ placement }: { placement: 'regular' | 'inline' }) {
  if (placement === 'inline') {
    return (
      <Pressable onPress={openReportCamera} accessibilityRole="button" accessibilityLabel={tr.accessory.title} style={styles.inline}>
        <View style={[styles.lens, styles.lensSmall]}>
          <Icon name="camera" size={13} color={Colors.onAction} />
        </View>
        <AppText variant="label" numberOfLines={1}>
          {tr.accessory.short}
        </AppText>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={openReportCamera}
      accessibilityRole="button"
      accessibilityLabel={tr.accessory.title}
      accessibilityHint={tr.accessory.hint}
      style={({ pressed }) => [styles.regular, pressed && styles.pressed]}>
      <View style={styles.lens}>
        <Icon name="camera" size={17} color={Colors.onAction} />
      </View>
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {tr.accessory.title}
        </AppText>
        <AppText variant="meta" muted numberOfLines={1}>
          {tr.accessory.hint}
        </AppText>
      </View>
      <Icon name="chevron" size={14} color={Colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  regular: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Space[1.5], paddingHorizontal: Space[1.5] },
  inline: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Space[1] },
  pressed: { opacity: 0.6 },
  lens: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.action, alignItems: 'center', justifyContent: 'center' },
  lensSmall: { width: 24, height: 24, borderRadius: 12 },
  text: { flex: 1 },
});
