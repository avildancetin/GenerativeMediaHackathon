import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { GeoPoint } from '@/api/types';
import { AppText } from '@/components/app-text';
import { FlowHeader } from '@/components/flow-steps';
import { Glass } from '@/components/glass';
import { Icon } from '@/components/icon';
import { PinMap, type PinMapHandle } from '@/components/map/pin-map';
import { PillButton } from '@/components/pill-button';
import { Colors, Float, Gutter, Radius, Space } from '@/constants/theme';
import { useUserLocation } from '@/hooks/use-user-location';
import { tr } from '@/i18n/tr';
import { distanceMeters, formatDistance } from '@/lib/format';
import { reportSession } from '@/lib/report-session';

/** A report must be made on the spot: the pin may sit at most this far from the phone's position. */
export const MAX_PIN_DISTANCE_M = 100;
/** Under this the pin counts as "where you are". */
const AT_YOU_M = 12;
/** How far the card reaches up over the map. */
const OVERLAP = 28;

type Address = { line1: string; line2?: string } | null;

/**
 * Adım 2, Konum: the map moves under a fixed pin (like choosing a pickup point). The pin is
 * checked against the phone's own position; too far and it cannot be confirmed.
 */
export default function LocationStep() {
  const insets = useSafeAreaInsets();
  const { location, denied, refresh } = useUserLocation();
  const mapRef = useRef<PinMapHandle>(null);
  const [pin, setPin] = useState<GeoPoint | null>(null);
  const [moving, setMoving] = useState(false);
  const address = useAddress(moving ? null : pin);

  // Pin lift while the map moves.
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(lift, { toValue: moving ? 1 : 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [moving, lift]);

  // Stable, so the memoised map is never re-rendered while the citizen drags it.
  const onMoveStart = useCallback(() => setMoving(true), []);
  const onSettle = useCallback((p: GeoPoint) => {
    setMoving(false);
    setPin(p);
  }, []);

  const distance = pin && location ? distanceMeters(location, pin) : null;
  const tooFar = distance !== null && distance > MAX_PIN_DISTANCE_M;
  const canConfirm = !!pin && !!location && !moving && !tooFar;

  const confirm = () => {
    if (!pin || !canConfirm) return;
    reportSession.setPoint(pin, address ? [address.line1, address.line2].filter(Boolean).join(', ') : undefined);
    router.push('/report/details');
  };

  return (
    <View style={styles.root}>
      <View style={styles.mapArea}>
        {location ? (
          <>
            <PinMap ref={mapRef} initial={location} onMoveStart={onMoveStart} onSettle={onSettle} />
            {/* The pin's tip marks the centre of the map. */}
            <View style={styles.pinAnchor} pointerEvents="none">
              <Animated.View style={{ transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) }] }}>
                <View style={[styles.pinHead, tooFar && styles.pinHeadFar]}>
                  <View style={styles.pinCore} />
                </View>
                <View style={[styles.pinStem, tooFar && styles.pinStemFar]} />
              </Animated.View>
              <Animated.View style={[styles.pinShadow, { transform: [{ scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) }] }]} />
            </View>

            <Pressable
              onPress={() => location && mapRef.current?.recenter(location)}
              accessibilityRole="button"
              style={[styles.recenter, { bottom: OVERLAP + Space[1.5] }]}>
              <Glass interactive style={styles.capsule}>
                <Icon name="locate" size={16} />
                <AppText variant="label">{tr.location.backToMe}</AppText>
              </Glass>
            </Pressable>
          </>
        ) : null}

        <FlowHeader
          step={2}
          top={insets.top + Space[1]}
          left={
            <Pressable onPress={() => router.back()} accessibilityRole="button" hitSlop={6}>
              <Glass interactive style={styles.capsule}>
                <View style={styles.flip}>
                  <Icon name="chevron" size={14} />
                </View>
                <AppText variant="label">{tr.common.back}</AppText>
              </Glass>
            </Pressable>
          }
        />
      </View>

      <View style={[styles.card, { paddingBottom: insets.bottom + Space[2] }]}>
        <AppText variant="headline">{tr.location.title}</AppText>

        {location ? (
          <>
            <View style={styles.address}>
              {/* The last known address stays (dimmed while the map moves) so the text never flickers. */}
              <AppText variant="bodyMedium" numberOfLines={1} style={moving && styles.stale}>
                {address ? address.line1 : tr.location.resolving}
              </AppText>
              {address?.line2 ? (
                <AppText variant="sub" muted numberOfLines={1} style={moving && styles.stale}>
                  {address.line2}
                </AppText>
              ) : null}
            </View>

            {tooFar ? (
              <View style={styles.warning} accessibilityRole="alert">
                <View style={styles.warningMark} />
                <View style={styles.warningText}>
                  <AppText variant="label" color={Colors.red}>
                    {tr.location.tooFarTitle}
                  </AppText>
                  <AppText variant="sub" muted>
                    {tr.location.tooFarBody(MAX_PIN_DISTANCE_M)}
                  </AppText>
                </View>
              </View>
            ) : (
              <AppText variant="sub" muted style={moving && styles.stale}>
                {distance === null
                  ? tr.location.body
                  : distance < AT_YOU_M
                    ? tr.location.atYou
                    : tr.location.fromYou(formatDistance(distance))}
              </AppText>
            )}

            <PillButton label={tr.location.confirm} variant="ink" disabled={!canConfirm} onPress={confirm} />
          </>
        ) : denied ? (
          <>
            <AppText variant="sub" muted>
              {tr.location.denied}
            </AppText>
            <PillButton label={tr.location.allow} variant="ink" onPress={async () => (await refresh()) ?? Linking.openSettings()} />
          </>
        ) : (
          <AppText variant="sub" muted>
            {tr.location.locating}
          </AppText>
        )}
      </View>
    </View>
  );
}

/**
 * Street and number for the pin, from the OS geocoder, once the map has stopped. The previous
 * answer stays until a new one arrives; lookups are debounced because the system geocoder is
 * rate-limited and starts failing when asked on every small move.
 */
function useAddress(point: GeoPoint | null): Address {
  const [address, setAddress] = useState<Address>(null);
  const lat = point ? Number(point.lat.toFixed(5)) : undefined;
  const lng = point ? Number(point.lng.toFixed(5)) : undefined;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      Location.reverseGeocodeAsync({ latitude: lat, longitude: lng })
        .then(([a]) => {
          if (cancelled || !a) return;
          const street = [a.street, a.streetNumber].filter(Boolean).join(' ');
          const area = [a.district, a.subregion ?? a.city].filter(Boolean).join(', ');
          const line1 = street || a.name || area;
          if (line1) setAddress({ line1, line2: line1 === area ? undefined : area || undefined });
        })
        .catch(() => {
          // Keep the last good address; coordinates only if there never was one.
          if (!cancelled) setAddress((prev) => prev ?? { line1: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [lat, lng]);
  return address;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  mapArea: { flex: 1, backgroundColor: '#E8E7E2', marginBottom: -OVERLAP },

  capsule: { flexDirection: 'row', alignItems: 'center', gap: Space[1], height: 44, paddingHorizontal: Space[2], borderRadius: Radius.pill, overflow: 'hidden' },
  flip: { transform: [{ rotate: '180deg' }] },
  recenter: { position: 'absolute', right: Gutter },

  pinAnchor: { position: 'absolute', left: 0, right: 0, bottom: '50%', alignItems: 'center' },
  pinHead: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.action,
    borderWidth: 3,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...Float,
  },
  pinHeadFar: { backgroundColor: Colors.red },
  pinCore: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.surface },
  pinStem: { alignSelf: 'center', width: 3, height: 16, borderRadius: 1.5, backgroundColor: Colors.action },
  pinStemFar: { backgroundColor: Colors.red },
  pinShadow: { position: 'absolute', bottom: -3, width: 14, height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.25)' },

  card: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.hero,
    borderTopRightRadius: Radius.hero,
    paddingHorizontal: Gutter,
    paddingTop: Space[3],
    gap: Space[2],
  },
  address: { gap: 2 },
  stale: { opacity: 0.4 },
  warning: { flexDirection: 'row', gap: Space[1.5] },
  warningMark: { width: 3, borderRadius: 1.5, backgroundColor: Colors.red },
  warningText: { flex: 1, gap: 2 },
});
