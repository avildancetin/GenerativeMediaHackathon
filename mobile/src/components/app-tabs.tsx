import { NativeTabs } from 'expo-router/native-tabs';

import { Colors } from '@/constants/theme';
import { tr } from '@/i18n/tr';

/** Bottom tabs. Icons: SF Symbols on iOS (`sf`), Material Symbols on Android (`md`). */
export default function AppTabs() {
  return (
    <NativeTabs
      backgroundColor={Colors.surface}
      tintColor={Colors.primary}
      iconColor={{ default: Colors.textMuted, selected: Colors.primary }}
      indicatorColor={Colors.primarySoft}
      labelStyle={{ default: { color: Colors.textMuted }, selected: { color: Colors.primary } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{tr.tabs.map}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'map', selected: 'map.fill' }} md="map" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="report">
        <NativeTabs.Trigger.Label>{tr.tabs.report}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'camera', selected: 'camera.fill' }} md="photo_camera" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{tr.tabs.profile}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }} md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
