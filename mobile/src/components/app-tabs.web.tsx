import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { ReportAccessory } from './report-accessory';

/** Browser-preview stand-in for the native tab bar. Real targets: iOS and Android. */
export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <View style={styles.accessory}>
        <ReportAccessory placement="regular" />
      </View>
      <TabList style={styles.bar}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton>{tr.tabs.home}</TabButton>
        </TabTrigger>
        <TabTrigger name="map" href="/map" asChild>
          <TabButton>{tr.tabs.map}</TabButton>
        </TabTrigger>
        <TabTrigger name="reports" href="/reports" asChild>
          <TabButton>{tr.tabs.reports}</TabButton>
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

// `ref` is typed for a View; Pressable does not need it here.
function TabButton({ children, isFocused, ref: _ref, ...props }: TabTriggerSlotProps) {
  return (
    <Pressable {...props} style={styles.button}>
      <AppText variant="label" color={isFocused ? Colors.ink : Colors.faint}>
        {children}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  accessory: {
    height: 52,
    marginHorizontal: Space[2],
    marginBottom: Space[1],
    borderRadius: 26,
    backgroundColor: Colors.surface,
    boxShadow: '0 4px 16px rgba(20,20,20,0.08)',
    flexDirection: 'row',
  },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: Colors.ground,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.hairline,
    paddingVertical: Space[1.5],
  },
  button: { paddingHorizontal: Space[2], paddingVertical: Space[0.5] },
});
