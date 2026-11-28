import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, Space } from '@/constants/theme';

import { AppText } from './app-text';

type Option<T extends string> = { value: T; label: string; count?: number };

/**
 * Text tabs on a hairline, like the index of a printed register: the active one is ink with a short
 * rule underneath, the others are faint. Counts sit beside the label so each tab says what it holds.
 */
export function FilterTabs<T extends string>({ value, options, onChange }: { value: T; options: Option<T>[]; onChange(v: T): void }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 6, bottom: 6 }}
            style={({ pressed }) => [styles.tab, pressed && !active && styles.pressed]}>
            <View style={styles.labelRow}>
              <AppText variant="bodyMedium" color={active ? Colors.ink : Colors.faint}>
                {o.label}
              </AppText>
              {o.count !== undefined ? (
                <AppText variant="meta" color={active ? Colors.muted : Colors.faint} style={styles.count}>
                  {o.count}
                </AppText>
              ) : null}
            </View>
            <View style={[styles.rule, active && styles.ruleActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: Space[3], marginBottom: -Space[1], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.hairline },
  tab: { minHeight: 44, justifyContent: 'flex-end' },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingBottom: Space[1] },
  count: { fontFamily: Fonts.medium, fontVariant: ['tabular-nums'] },
  // Sits on the bar's hairline so the active tab reads as cut into it.
  rule: { height: 2, marginBottom: -StyleSheet.hairlineWidth, borderRadius: 1, backgroundColor: 'transparent' },
  ruleActive: { backgroundColor: Colors.ink },
  pressed: { opacity: 0.6 },
});
