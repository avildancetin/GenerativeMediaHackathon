import { memo, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { streetCamera } from './location-preview';
import { useMapGestures, type Cam } from './use-map-gestures';

export type PinMapHandle = { recenter(point: GeoPoint): void };

export type PinMapProps = {
  ref?: Ref<PinMapHandle>;
  initial: GeoPoint;
  /** The map started moving under the pin (lift the pin). */
  onMoveStart(): void;
  /** The map stopped: the point now under the pin. */
  onSettle(point: GeoPoint): void;
};

/** Street level: close enough to put the pin on the right side of the road. */
const ZOOM = 17.5;

/**
 * Map for placing the report: the pin is fixed in the middle of the screen (drawn by the screen)
 * and the citizen moves the map under it, like choosing a pickup point. The map takes no gestures
 * itself: `useMapGestures` reads pan and pinch on a layer above it (see there for why).
 */
export const PinMap = memo(function PinMap({ ref, initial, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<MapView>(null);
  const [start] = useState(() => streetCamera(initial, ZOOM));
  const cam = useRef<Cam>({ lat: initial.lat, lng: initial.lng, zoom: ZOOM });
  const cb = useRef({ onSettle });
  cb.current = { onSettle };
  const panHandlers = useMapGestures(map, cam, { onMoveStart, onSettle });

  // The pin starts on the phone's position.
  useEffect(() => {
    cb.current.onSettle({ lat: initial.lat, lng: initial.lng });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    recenter(p) {
      cam.current = { ...cam.current, lat: p.lat, lng: p.lng };
      map.current?.animateCamera({ center: { latitude: p.lat, longitude: p.lng } }, { duration: 350 });
      cb.current.onSettle(p);
    },
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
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
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        pointerEvents="none"
      />
      <View style={StyleSheet.absoluteFill} {...panHandlers} />
    </View>
  );
});
