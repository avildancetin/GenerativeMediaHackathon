import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint, Issue } from '@/api/types';
import { severityTier } from '@/constants/theme';

import { IssueDot } from './issue-dot';

/** Home hero: the citizen's surroundings with the open issues on it. Static, decorative-free. */
export function HeroMap({ issues, center }: { issues: Issue[]; center: GeoPoint }) {
  return (
    <MapView
      style={StyleSheet.absoluteFill}
      region={{ latitude: center.lat - 0.0012, longitude: center.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      userInterfaceStyle="light"
      legalLabelInsets={{ top: 0, left: 0, right: 0, bottom: -40 }}
      scrollEnabled={false}
      zoomEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      showsPointsOfInterests={false}
      showsBuildings={false}
      showsUserLocation
      toolbarEnabled={false}
      pointerEvents="none">
      {issues.map((i) => (
        <Marker key={i.id} coordinate={{ latitude: i.location.lat, longitude: i.location.lng }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
          <IssueDot high={severityTier(i.severity) === 'high'} />
        </Marker>
      ))}
    </MapView>
  );
}
