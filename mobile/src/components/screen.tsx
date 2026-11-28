import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';

import { AppText } from './app-text';

type Props = {
  title?: string;
  subtitle?: string;
  children?: ReactNode;
  /** false for full-bleed screens like the map. */
  scroll?: boolean;
};

/** Standard page frame: light background, safe areas, optional title block. */
export function Screen({ title, subtitle, children, scroll = true }: Props) {
  const header = title ? (
    <View style={styles.header}>
      <AppText variant="title">{title}</AppText>
      {subtitle ? <AppText muted>{subtitle}</AppText> : null}
    </View>
  ) : null;

  if (!scroll) {
    return (
      <SafeAreaView style={styles.root} edges={['top']}>
        {header}
        {children}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="automatic">
        {header}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg, gap: Spacing.lg, paddingBottom: Spacing.xxl * 3 },
  header: { gap: Spacing.xs, paddingHorizontal: 0 },
});
