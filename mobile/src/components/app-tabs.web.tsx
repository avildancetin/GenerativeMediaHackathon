import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';

/**
 * Web fallback for the native tab bar. Web is only for quick previews in a browser;
 * the real targets are iOS and Android via Expo Go.
 */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList style={styles.bar}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton>{tr.tabs.map}</TabButton>
        </TabTrigger>
        <TabTrigger name="report" href="/report" asChild>
          <TabButton>{tr.tabs.report}</TabButton>
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton>{tr.tabs.profile}</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

// `ref` is typed for a View; Pressable does not need it here.
function TabButton({ children, isFocused, ref: _ref, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...props} style={styles.button}>
      <AppText variant="bodyStrong" color={isFocused ? Colors.primary : Colors.textMuted}>
        {children}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingVertical: Spacing.md,
  },
  button: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
});
