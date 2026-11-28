import { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { GeoPoint, Issue } from '@/api/types';
import { severityTier } from '@/constants/theme';

import { IssueDot } from './issue-dot';
import { streetCamera } from './location-preview';

/** Neighbourhood scale. */
const ZOOM = 15;

/** Home hero: the citizen's surroundings with the open issues on it. Static, decorative-free. */
export function HeroMap({ issues, center }: { issues: Issue[]; center: GeoPoint }) {
  const map = useRef<MapView>(null);
  const placed = useRef(false);
  // Aim a little south so the place sits in the visible top part, above the page.
  const camera = useMemo(() => streetCamera({ lat: center.lat - 0.0012, lng: center.lng }, ZOOM), [center.lat, center.lng]);
  useEffect(() => {
    map.current?.animateCamera(camera, { duration: 400 });
  }, [camera]);
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialCamera={camera}
      onMapReady={() => {
        // "Ready" fires again on every tile load; the camera only needs setting once here.
        if (placed.current) return;
        placed.current = true;
        map.current?.setCamera(camera);
      }}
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
