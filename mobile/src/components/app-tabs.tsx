import { router } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Float, Radius, Space } from '@/constants/theme';
import { tr } from '@/i18n/tr';

import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { markSignInOffered, shouldOfferSignIn } from '@/lib/auth';
import { startReport } from '@/lib/start-report';

const BAR_HEIGHT = 64;
/** The camera button rises this far above the bar. */
const RISE = 22;

function barBottom(insetBottom: number) {
  return insetBottom > 0 ? Math.max(insetBottom - Space[1], Space[1.5]) : Space[1.5];
}

/** Space a scrolling screen leaves at its end so its last row clears the floating bar. */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return barBottom(insets.bottom) + BAR_HEIGHT + Space[2];
}

/** Space a bottom panel leaves so its controls clear the bar and the camera button rising out of it. */
export function useTabBarClearance() {
  const insets = useSafeAreaInsets();
  return barBottom(insets.bottom) + BAR_HEIGHT + RISE + CRADLE_EXTRA + Space[1.5];
}

/** The cradle behind the camera button reaches this much higher than the button itself. */
const CRADLE_EXTRA = 8;

/**
 * Four sections and, in the middle, the report action: an emerald camera button set into the bar,
 * one size up from the tabs so it is never mistaken for one. The bar floats over the content.
 */
export default function AppTabs() {
  const insets = useSafeAreaInsets();

  // First launch only: offer phone sign-in once ("Şimdi değil" closes it for good; Profil has it later).
  useEffect(() => {
    void shouldOfferSignIn().then((offer) => {
      if (!offer) return;
      void markSignInOffered();
      setTimeout(() => router.push('/auth'), 400);
    });
  }, []);

  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList style={[styles.bar, { bottom: barBottom(insets.bottom) }]}>
        <TabTrigger name="index" href="/" asChild>
          <TabButton icon="home" iconOn="homeOn" label={tr.tabs.home} />
        </TabTrigger>
        <TabTrigger name="map" href="/map" asChild>
          <TabButton icon="map" iconOn="mapOn" label={tr.tabs.map} />
        </TabTrigger>
        <View style={styles.centreSlot}>
          <View style={styles.cradle} />
          <Pressable
            onPress={startReport}
            accessibilityRole="button"
            accessibilityLabel={tr.report.start}
            style={({ pressed }) => [styles.camera, pressed && styles.cameraPressed]}>
            <Icon name="viewfinder" size={26} color={Colors.onAction} />
          </Pressable>
        </View>
        <TabTrigger name="reports" href="/reports" asChild>
          <TabButton icon="list" iconOn="listOn" label={tr.tabs.reports} />
        </TabTrigger>
        <TabTrigger name="profile" href="/profile" asChild>
          <TabButton icon="person" iconOn="personOn" label={tr.tabs.profile} />
        </TabTrigger>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = TabTriggerSlotProps & { icon: IconName; iconOn: IconName; label: string };

// `ref` is typed for a View; Pressable does not need it here.
function TabButton({ icon, iconOn, label, isFocused, ref: _ref, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} accessibilityLabel={label} style={styles.tab}>
      <Icon name={isFocused ? iconOn : icon} size={22} color={isFocused ? Colors.action : Colors.faint} />
      <AppText variant="meta" color={isFocused ? Colors.ink : Colors.faint} numberOfLines={1} style={styles.tabLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1 },
  bar: {
    position: 'absolute',
    left: Space[2],
    right: Space[2],
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.panel,
    paddingHorizontal: Space[0.5],
    ...Float,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: BAR_HEIGHT },
  tabLabel: { fontSize: 11, lineHeight: 14 },

  centreSlot: { width: 76, height: BAR_HEIGHT, alignItems: 'center' },
  // A white disc behind the button joins it to the bar, like a button set into the rail.
  cradle: { position: 'absolute', top: -RISE - CRADLE_EXTRA, width: 76, height: 76, borderRadius: 38, backgroundColor: Colors.surface },
  camera: {
    position: 'absolute',
    top: -RISE,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.action,
    alignItems: 'center',
    justifyContent: 'center',
    ...Float,
  },
  cameraPressed: { backgroundColor: Colors.actionPressed, transform: [{ scale: 0.96 }] },
});
