import { memo, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { PanResponder, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { streetCamera } from './location-preview';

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
const MIN_ZOOM = 13;
const MAX_ZOOM = 20;

type Touch = { readonly pageX: number; readonly pageY: number };

function centroid(touches: readonly Touch[]) {
  const n = touches.length;
  return { x: touches.reduce((s, t) => s + t.pageX, 0) / n, y: touches.reduce((s, t) => s + t.pageY, 0) / n };
}

function spread(touches: readonly Touch[]) {
  if (touches.length < 2) return 0;
  return Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
}

/**
 * Map for placing the report: the pin is fixed in the middle of the screen (drawn by the screen)
 * and the citizen moves the map under it, like choosing a pickup point.
 *
 * In the report flow (a modal stack) the native map never received pan or pinch on iOS, while the
 * same map in the Harita tab did. So this map takes no gestures itself: a responder layer on top reads
 * one-finger drags and two-finger pinches and moves the camera with setCamera. Web Mercator scale:
 * at zoom z one screen point is 360 / (256 · 2^z) degrees of longitude (× cos(latitude) for latitude).
 */
export const PinMap = memo(function PinMap({ ref, initial, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<MapView>(null);
  const [start] = useState(() => streetCamera(initial, ZOOM));
  const cam = useRef({ lat: initial.lat, lng: initial.lng, zoom: ZOOM });
  const last = useRef<{ x: number; y: number; spread: number; count: number } | null>(null);
  const cb = useRef({ onMoveStart, onSettle });
  cb.current = { onMoveStart, onSettle };

  const apply = () => {
    const { lat, lng, zoom } = cam.current;
    map.current?.setCamera(streetCamera({ lat, lng }, zoom));
  };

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

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        const touches: readonly Touch[] = e.nativeEvent.touches;
        const c = centroid(touches.length ? touches : [e.nativeEvent]);
        last.current = { ...c, spread: spread(touches), count: touches.length || 1 };
        cb.current.onMoveStart();
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        const touches: readonly Touch[] = e.nativeEvent.touches;
        if (!touches.length || !last.current) return;
        const c = centroid(touches);
        const s = spread(touches);
        // A finger added or lifted: restart from here instead of jumping.
        if (touches.length !== last.current.count) {
          last.current = { ...c, spread: s, count: touches.length };
          return;
        }
        const now = cam.current;
        let zoom = now.zoom;
        if (touches.length >= 2 && last.current.spread > 0 && s > 0) {
          zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom + Math.log2(s / last.current.spread)));
        }
        const lngPerPt = 360 / (256 * 2 ** zoom);
        const latPerPt = lngPerPt * Math.cos((now.lat * Math.PI) / 180);
        cam.current = {
          zoom,
          lng: now.lng - (c.x - last.current.x) * lngPerPt,
          lat: now.lat + (c.y - last.current.y) * latPerPt,
        };
        last.current = { ...c, spread: s, count: touches.length };
        apply();
      },
      onPanResponderRelease: () => {
        last.current = null;
        cb.current.onSettle({ lat: cam.current.lat, lng: cam.current.lng });
      },
      onPanResponderTerminate: () => {
        last.current = null;
        cb.current.onSettle({ lat: cam.current.lat, lng: cam.current.lng });
      },
    }),
  ).current;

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
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers} />
    </View>
  );
});
