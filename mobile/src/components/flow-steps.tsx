import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Gutter, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';

/**
 * Top of every report step: a thin three-part progress line across the screen (photo, place, note),
 * then a row with the screen's own control on the left and "Adım 2 / 3 · Konum" as plain text on the
 * right. Nothing here is boxed, so nothing reads as a button except the control itself.
 */
export function FlowHeader({ step, top, onImage = false, left }: { step: 1 | 2 | 3; /** Floats at this offset over an image or map; omitted, it sits in the page flow. */ top?: number; onImage?: boolean; left: ReactNode }) {
  const labels = tr.flow.steps;
  const done = onImage ? '#FFFFFF' : Colors.ink;
  const ahead = onImage ? 'rgba(255,255,255,0.35)' : 'rgba(20,20,20,0.14)';
  return (
    <View style={top === undefined ? styles.inline : [styles.floating, { top }]} pointerEvents="box-none">
      <View style={styles.track} accessible accessibilityRole="progressbar" accessibilityLabel={tr.flow.a11y(step, labels.length, labels[step - 1])}>
        {labels.map((_, i) => (
          <View key={i} style={[styles.segment, { backgroundColor: i + 1 < step ? done : i + 1 === step ? Colors.action : ahead }]} />
        ))}
      </View>
      <View style={styles.row} pointerEvents="box-none">
        {left}
        <AppText
          variant="meta"
          color={onImage ? '#FFFFFF' : Colors.ink}
          style={onImage ? styles.onImageText : styles.onLightText}
          importantForAccessibility="no">
          {tr.flow.label(step, labels.length, labels[step - 1])}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', left: Gutter, right: Gutter, gap: Space[1.5] },
  inline: { paddingHorizontal: Gutter, gap: Space[1.5] },
  track: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 3, borderRadius: 1.5 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  onImageText: { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  onLightText: { textShadowColor: 'rgba(255,255,255,0.9)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } },
});
