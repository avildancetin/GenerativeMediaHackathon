import { useImperativeHandle, useRef, type Ref } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';
import { distanceMeters } from '@/lib/format';

export type PinMapHandle = { recenter(point: GeoPoint): void };

export type PinMapProps = {
  ref?: Ref<PinMapHandle>;
  initial: GeoPoint;
  /** The map started moving under the pin (lift the pin). */
  onMoveStart(): void;
  /** The map stopped: the point now under the pin. */
  onSettle(point: GeoPoint): void;
};

/** Map nudges smaller than this (user-location updates, settling) are not the citizen moving the pin. */
const JITTER_M = 3;
/** Street-level span: close enough to put the pin on the right side of the road. */
const DELTA = 0.0016;

/**
 * Map for placing the report: the pin is fixed in the middle of the screen (drawn by the screen)
 * and the citizen moves the map under it, like choosing a pickup point.
 */
export function PinMap({ ref, initial, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<MapView>(null);
  const moving = useRef(false);
  const settled = useRef<GeoPoint | null>(null);

  useImperativeHandle(ref, () => ({
    recenter(p) {
      map.current?.animateToRegion({ latitude: p.lat, longitude: p.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }, 350);
    },
  }));

  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: initial.lat, longitude: initial.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      userInterfaceStyle="light"
      showsUserLocation
      showsMyLocationButton={false}
      showsCompass={false}
      showsPointsOfInterests={false}
      showsBuildings={false}
      toolbarEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      onRegionChange={(r) => {
        if (moving.current) return;
        const p = { lat: r.latitude, lng: r.longitude };
        if (settled.current && distanceMeters(settled.current, p) < JITTER_M) return;
        moving.current = true;
        onMoveStart();
      }}
      onRegionChangeComplete={(r) => {
        const p = { lat: r.latitude, lng: r.longitude };
        const moved = !settled.current || distanceMeters(settled.current, p) >= JITTER_M;
        if (!moving.current && !moved) return;
        moving.current = false;
        if (moved) settled.current = p;
        onSettle(settled.current ?? p);
      }}
    />
  );
}
