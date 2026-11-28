import { NativeTabs } from 'expo-router/native-tabs';

import { Colors, Fonts } from '@/constants/theme';
import { tr } from '@/i18n/tr';

/**
 * Three sections. Reporting is an action, not a section (HIG / Material), so it lives in the
 * top-right "Bildir" button of each main screen, not in the tab bar.
 */
export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={Colors.ground}
      tintColor={Colors.ink}
      iconColor={{ default: Colors.faint, selected: Colors.ink }}
      indicatorColor={Colors.sunken}
      labelStyle={{
        default: { color: Colors.faint, fontFamily: Fonts.medium },
        selected: { color: Colors.ink, fontFamily: Fonts.semibold },
      }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{tr.tabs.home}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="map">
        <NativeTabs.Trigger.Label>{tr.tabs.map}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="reports">
        <NativeTabs.Trigger.Label>{tr.tabs.reports}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }} md="receipt_long" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

