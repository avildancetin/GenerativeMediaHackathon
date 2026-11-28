import { useImperativeHandle, useRef, type Ref } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

export type PinMapHandle = { recenter(point: GeoPoint): void };

export type PinMapProps = {
  ref?: Ref<PinMapHandle>;
  initial: GeoPoint;
  /** The map started moving under the pin (lift the pin). */
  onMoveStart(): void;
  /** The map stopped: the point now under the pin. */
  onSettle(point: GeoPoint): void;
};

/** Street-level span: close enough to put the pin on the right side of the road. */
const DELTA = 0.0016;

/**
 * Map for placing the report: the pin is fixed in the middle of the screen (drawn by the screen)
 * and the citizen moves the map under it, like choosing a pickup point.
 */
export function PinMap({ ref, initial, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<MapView>(null);
  const moving = useRef(false);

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
      onRegionChange={() => {
        if (moving.current) return;
        moving.current = true;
        onMoveStart();
      }}
      onRegionChangeComplete={(r) => {
        moving.current = false;
        onSettle({ lat: r.latitude, lng: r.longitude });
      }}
    />
  );
}
