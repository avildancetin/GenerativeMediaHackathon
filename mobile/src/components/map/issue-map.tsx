import { memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Dimensions, Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, type MapStyleElement } from 'react-native-maps';

import type { Issue } from '@/api/types';

import { IssueMarker } from './issue-marker';
import { inBounds, type IssueMapProps, type MapBounds } from './types';
import { useMapGestures, type Cam } from './use-map-gestures';

/** A tap this close (pt) to a pin's centre opens it. */
const HIT_RADIUS = 30;

/** Straight down: flat, calm, every pin readable. */
const CAMERA = { pitch: 0, heading: 0, zoom: 16, altitude: 1100 } as const;
/** Latitude span of the screen at CAMERA zoom, until the map reports its real region. */
const SCREEN_LAT_SPAN = 0.0062;

/**
 * Native map. iOS: Apple Maps "muted standard" (desaturated), flat.
 * The map takes no gestures itself: on iOS its native pan and pinch stopped working (as in the report
 * flow's pin map), so `useMapGestures` reads drags, pinches and taps on a layer above it, and a tap is
 * matched to the nearest pin on screen.
 * Android: Google Maps with a light grey style. Points of interest are hidden on both so the only
 * coloured things on the map are our issues.
 */
export const IssueMap = memo(function IssueMap({ ref, issues, selectedId, onSelect, onMapPress, initialCenter, onBoundsChange, attributionBottom }: IssueMapProps) {
  const mapRef = useRef<MapView>(null);
  // Fixed at the first render: the camera is the citizen's from then on (moves go through focus()).
  // Memoised and with a stable initial camera, the map does not re-render while it is being dragged.
  const [initialCamera] = useState(() => {
    const first = issues.find((i) => i.id === selectedId) ?? issues[0];
    const start = initialCenter ?? first?.location ?? { lat: 41.1068, lng: 28.9896 };
    return { ...CAMERA, center: { latitude: start.lat, longitude: start.lng } };
  });

  const latSpan = useRef(SCREEN_LAT_SPAN);
  // Our model of the camera: every move goes through this code, so it stays in step with the map.
  const cam = useRef<Cam>({ lat: initialCamera.center.latitude, lng: initialCamera.center.longitude, zoom: CAMERA.zoom });
  const bounds = useRef<MapBounds | null>(null);
  const latest = useRef({ issues, onSelect, onMapPress });
  latest.current = { issues, onSelect, onMapPress };

  const panHandlers = useMapGestures(mapRef, cam, {
    async onTap(x, y) {
      const map = mapRef.current;
      if (!map) return;
      const { issues: list } = latest.current;
      const b = bounds.current;
      const candidates = b ? list.filter((i) => inBounds(b, i.location)) : list;
      const points = await Promise.all(
        candidates.map((i) => map.pointForCoordinate({ latitude: i.location.lat, longitude: i.location.lng }).catch(() => null)),
      );
      let bestId: string | null = null;
      let bestD = HIT_RADIUS;
      points.forEach((p, k) => {
        const d = p ? Math.hypot(p.x - x, p.y - y) : Infinity;
        if (d <= bestD) {
          bestD = d;
          bestId = candidates[k]!.id;
        }
      });
      if (bestId) latest.current.onSelect(bestId);
      else latest.current.onMapPress?.();
    },
  });

  useImperativeHandle(ref, () => ({
    focus(point, liftFor = 0, zoom) {
      // Pan only: the citizen's zoom is theirs (a partial camera keeps zoom, pitch and heading).
      const span = zoom ? SCREEN_LAT_SPAN * 2 ** (CAMERA.zoom - zoom) : latSpan.current;
      const lift = (liftFor / 2 / Dimensions.get('window').height) * span;
      const center = { latitude: point.lat - lift, longitude: point.lng };
      cam.current = { lat: center.latitude, lng: center.longitude, zoom: zoom ?? cam.current.zoom };
      mapRef.current?.animateCamera(zoom ? { center, zoom, altitude: CAMERA.altitude * 2 ** (CAMERA.zoom - zoom) } : { center }, { duration: 450 });
    },
  }));

  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialCamera={initialCamera}
        onRegionChangeComplete={(r) => {
          latSpan.current = r.latitudeDelta;
          const next = {
            north: r.latitude + r.latitudeDelta / 2,
            south: r.latitude - r.latitudeDelta / 2,
            east: r.longitude + r.longitudeDelta / 2,
            west: r.longitude - r.longitudeDelta / 2,
          };
          bounds.current = next;
          onBoundsChange?.(next);
        }}
        mapType={Platform.OS === 'ios' ? 'mutedStandard' : 'standard'}
        customMapStyle={Platform.OS === 'android' ? ANDROID_LIGHT_STYLE : undefined}
        userInterfaceStyle="light"
        legalLabelInsets={{ top: 0, left: 0, right: 0, bottom: attributionBottom }}
        mapPadding={Platform.OS === 'android' ? { top: 0, left: 0, right: 0, bottom: attributionBottom } : undefined}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsIndoors={false}
        showsBuildings={false}
        toolbarEnabled={false}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        moveOnMarkerPress={false}
        pointerEvents="none">
        {issues.map((issue) => (
          <IssuePin key={issue.id} issue={issue} selected={issue.id === selectedId} />
        ))}
      </MapView>
      <View style={StyleSheet.absoluteFill} {...panHandlers} />
    </View>
  );
});

/**
 * Custom marker views are snapshotted; `tracksViewChanges` must stay on until the view (and its
 * font) has rendered, then go off for performance. Re-arm it whenever selection changes.
 */
function IssuePin({ issue, selected }: { issue: Issue; selected: boolean }) {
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
      tracksViewChanges={tracking}>
      <IssueMarker issue={issue} selected={selected} />
    </Marker>
  );
}

/** Google Maps style: light grey land, white roads, no POIs or transit, quiet labels. */
const ANDROID_LIGHT_STYLE: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#EFEEEA' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7D838D' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#EFEEEA' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ visibility: 'on' }, { color: '#E5E9E4' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#E7E5E0' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E2E5E9' }] },
  { featureType: 'road.local', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#DCE2E8' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#9AA0A9' }] },
];
