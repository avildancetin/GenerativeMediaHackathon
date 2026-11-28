import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint, Issue } from '@/api/types';
import { severityTier } from '@/constants/theme';

import { Dot } from './issue-dot';

/** Static, non-interactive map of the neighbourhood with a dot per open issue. */
export function AreaPreview({ issues, center }: { issues: Issue[]; center: GeoPoint }) {
  const pts = [center, ...issues.map((i) => i.location)];
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const region = {
    latitude: (Math.min(...lats) + Math.max(...lats)) / 2,
    longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2,
    latitudeDelta: Math.max(0.006, (Math.max(...lats) - Math.min(...lats)) * 1.5),
    longitudeDelta: Math.max(0.006, (Math.max(...lngs) - Math.min(...lngs)) * 1.5),
  };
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
      showsBuildings={false}
      toolbarEnabled={false}
      pointerEvents="none">
      {issues.map((i) => (
        <Marker key={i.id} coordinate={{ latitude: i.location.lat, longitude: i.location.lng }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <Dot high={severityTier(i.severity) === 'high'} />
        </Marker>
      ))}
    </MapView>
  );
}
