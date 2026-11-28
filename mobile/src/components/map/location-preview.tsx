import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { Pin } from './location-pin';

/**
 * Static, non-interactive map snippet with a pin at the report location, at street level. Uses a
 * camera (zoom) rather than a region: a region set before the view has its size was fitted to a
 * zero-sized frame on iOS and showed half the city.
 */
export function LocationPreview({ point, zoom = 16.5 }: { point: GeoPoint; zoom?: number }) {
  const center = { latitude: point.lat, longitude: point.lng };
  const camera = { center, zoom, altitude: 1100 * 2 ** (16 - zoom), pitch: 0, heading: 0 };
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      camera={camera}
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
      <Marker coordinate={center} anchor={{ x: 0.5, y: 0.5 }}>
        <Pin />
      </Marker>
    </MapView>
  );
}
