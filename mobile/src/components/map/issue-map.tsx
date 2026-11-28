import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker, type MapStyleElement } from 'react-native-maps';

import type { Issue } from '@/api/types';

import { IssueMarker } from './issue-marker';
import type { IssueMapProps } from './types';

/** Pitched camera for a light 3D read of the street, as in the reference design. */
const CAMERA = { pitch: 45, heading: 0, zoom: 16, altitude: 1100 } as const;

/**
 * Native map. iOS: Apple Maps "muted standard" (desaturated) with 3D buildings.
 * Android: Google Maps with a light grey style. Points of interest are hidden on both so the only
 * coloured things on the map are our issues.
 */
export function IssueMap({ ref, issues, selectedId, onSelect, insets }: IssueMapProps) {
  const mapRef = useRef<MapView>(null);
  const first = issues.find((i) => i.id === selectedId) ?? issues[0];

  useImperativeHandle(ref, () => ({
    focus(point) {
      mapRef.current?.animateCamera(
        { ...CAMERA, center: { latitude: point.lat, longitude: point.lng } },
        { duration: 450 },
      );
    },
  }));

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialCamera={{
        ...CAMERA,
        center: { latitude: first?.location.lat ?? 41.1068, longitude: first?.location.lng ?? 28.9896 },
      }}
      mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
      customMapStyle={Platform.OS === 'android' ? ANDROID_LIGHT_STYLE : undefined}
      userInterfaceStyle="light"
      mapPadding={{ top: insets.top, bottom: insets.bottom, left: 0, right: 0 }}
      showsUserLocation
      showsMyLocationButton={false}
      showsCompass={false}
      showsPointsOfInterests={false}
      showsIndoors={false}
      showsBuildings
      toolbarEnabled={false}
      rotateEnabled={false}
      moveOnMarkerPress={false}>
      {issues.map((issue) => (
        <IssuePin key={issue.id} issue={issue} selected={issue.id === selectedId} onPress={() => onSelect(issue.id)} />
      ))}
    </MapView>
  );
}

/**
 * Custom marker views are snapshotted; `tracksViewChanges` must stay on until the view (and its
 * font) has rendered, then go off for performance. Re-arm it whenever selection changes.
 */
function IssuePin({ issue, selected, onPress }: { issue: Issue; selected: boolean; onPress(): void }) {
  const [tracking, setTracking] = useState(true);

  useEffect(() => {
    setTracking(true);
    const t = setTimeout(() => setTracking(false), 500);
    return () => clearTimeout(t);
  }, [selected]);

  return (
    <Marker
      coordinate={{ latitude: issue.location.lat, longitude: issue.location.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={selected ? 2 : 1}
      tracksViewChanges={tracking}
      onPress={onPress}>
      <IssueMarker issue={issue} selected={selected} />
    </Marker>
  );
}

/** Google Maps style: light grey land, white roads, no POIs or transit, quiet labels. */
const ANDROID_LIGHT_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#F1F2F4' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7D838D' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F1F2F4' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#E5E9E4' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#EAECEF' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E2E5E9' }] },
  { featureType: 'road.local', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#DCE2E8' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#9AA0A9' }] },
];
