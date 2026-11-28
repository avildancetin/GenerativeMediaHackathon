import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Colors, Radius } from '@/constants/theme';

import { AppText } from './app-text';

type Option<T extends string> = { value: T; label: string };

/** Segmented control: a sunken track with a white thumb under the selected option. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  style,
  tone = 'default',
}: {
  /** `floating`: white track with an ink thumb, for use over the map. */
  tone?: 'default' | 'floating';
  options: Option<T>[];
  value: T;
  onChange(v: T): void;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.track, tone === 'floating' && styles.trackFloating, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.option, active && (tone === 'floating' ? styles.activeFloating : styles.active)]}>
            <AppText
              variant="label"
              color={active ? (tone === 'floating' ? Colors.onInk : Colors.ink) : Colors.muted}
              style={styles.label}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', backgroundColor: Colors.sunken, borderRadius: Radius.pill, padding: 4 },
  option: { flex: 1, height: Platform.select({ android: 48, default: 44 }), borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  trackFloating: { backgroundColor: Colors.surface },
  activeFloating: { backgroundColor: Colors.ink },
  active: { backgroundColor: Colors.surface, boxShadow: '0 1px 3px rgba(20, 20, 20, 0.10)' },
  label: { fontSize: 15 },
});
