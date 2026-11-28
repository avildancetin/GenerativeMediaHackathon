import { useMemo, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { Pin } from './location-pin';

/** Apple Maps altitude (m) matching Google zoom 16; each zoom step halves it. */
const ALTITUDE_AT_16 = 1100;

export function streetCamera(point: GeoPoint, zoom: number) {
  return {
    center: { latitude: point.lat, longitude: point.lng },
    zoom,
    altitude: ALTITUDE_AT_16 * 2 ** (16 - zoom),
    pitch: 0,
    heading: 0,
  };
}

/**
 * Static, non-interactive map snippet with a pin at the report location, at street level.
 * react-native-maps (Fabric) re-sends `region`/`camera` props before the view has a size, which
 * showed half the city: so the camera goes in as `initialCamera` and is set again once the map is ready.
 */
export function LocationPreview({ point, zoom = 16.5 }: { point: GeoPoint; zoom?: number }) {
  const map = useRef<MapView>(null);
  const placed = useRef(false);
  const camera = useMemo(() => streetCamera(point, zoom), [point, zoom]);
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialCamera={camera}
      onMapReady={() => {
        // "Ready" fires again on every tile load; the camera only needs setting once.
        if (placed.current) return;
        placed.current = true;
        map.current?.setCamera(camera);
      }}
      liteMode={Platform.OS === 'android'}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      userInterfaceStyle="light"
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
      pointerEvents="none">
      <Marker coordinate={camera.center} anchor={{ x: 0.5, y: 0.5 }}>
        <Pin />
      </Marker>
    </MapView>
  );
}
