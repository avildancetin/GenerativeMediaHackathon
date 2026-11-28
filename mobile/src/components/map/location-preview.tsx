import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { Pin } from './location-pin';

/** Static, non-interactive map snippet with a pin at the report location. */
export function LocationPreview({ point }: { point: GeoPoint }) {
  const region = { latitude: point.lat, longitude: point.lng, latitudeDelta: 0.003, longitudeDelta: 0.003 };
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      region={region}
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
      <Marker coordinate={region} anchor={{ x: 0.5, y: 0.5 }}>
        <Pin />
      </Marker>
    </MapView>
  );
}
