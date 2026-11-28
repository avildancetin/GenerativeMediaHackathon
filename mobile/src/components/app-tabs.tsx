import { NativeTabs } from 'expo-router/native-tabs';

import { ReportAccessory } from '@/components/report-accessory';
import { Colors, Fonts } from '@/constants/theme';
import { tr } from '@/i18n/tr';

/**
 * Three sections. Reporting is an action, not a section (HIG / Material), so it lives in the tab
 * bar's bottom accessory: always one tap away, on every tab.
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
      <NativeTabs.BottomAccessory>
        <AccessoryContent />
      </NativeTabs.BottomAccessory>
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

// Rendered twice by the system (regular + inline); keeps no state of its own.
function AccessoryContent() {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  return <ReportAccessory placement={placement} />;
}
