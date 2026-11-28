import { memo, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';
import { distanceMeters } from '@/lib/format';

import { streetCamera } from './location-preview';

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
/** Street level: close enough to put the pin on the right side of the road. */
const ZOOM = 17.5;

/**
 * Map for placing the report: the pin is fixed in the middle of the screen (drawn by the screen)
 * and the citizen moves the map under it, like choosing a pickup point.
 */
export const PinMap = memo(function PinMap({ ref, initial, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<MapView>(null);
  const moving = useRef(false);
  const settled = useRef<GeoPoint | null>(null);
  // Fixed once: react-native-maps re-sends `initialRegion` on every render, which snapped the map
  // back to the start whenever this screen re-rendered (the pin could not be moved).
  const [start] = useState(() => streetCamera(initial, ZOOM));

  const startMove = () => {
    if (moving.current) return;
    moving.current = true;
    onMoveStart();
  };
  // A tap that does not move the map ends with no region change: put the pin back down.
  const endTouch = () => {
    setTimeout(() => {
      if (!moving.current || !settled.current) return;
      moving.current = false;
      onSettle(settled.current);
    }, 700);
  };

  useImperativeHandle(ref, () => ({
    recenter(p) {
      map.current?.animateCamera({ center: { latitude: p.lat, longitude: p.lng } }, { duration: 350 });
    },
  }));

  // Built like the Harita tab's map, which pans and zooms fine: a stable initial camera, only
  // onRegionChangeComplete from the map. The pin lift starts from a touch the wrapper only observes
  // (onTouchStart claims nothing, the map keeps every gesture).
  return (
    <View style={StyleSheet.absoluteFill} onTouchStart={startMove} onTouchEnd={endTouch} onTouchCancel={endTouch}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialCamera={start}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        userInterfaceStyle="light"
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsBuildings={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        onRegionChangeComplete={(r) => {
          const p = { lat: r.latitude, lng: r.longitude };
          const moved = !settled.current || distanceMeters(settled.current, p) >= JITTER_M;
          if (!moving.current && !moved) return;
          moving.current = false;
          if (moved) settled.current = p;
          onSettle(settled.current ?? p);
        }}
      />
    </View>
  );
});
