import { useRef, type RefObject } from 'react';
import { PanResponder, type GestureResponderEvent } from 'react-native';
import type MapView from 'react-native-maps';

import type { GeoPoint } from '@/api/types';

import { streetCamera } from './location-preview';

export const MIN_ZOOM = 11;
export const MAX_ZOOM = 20;

/** Where the camera is, as this code last set or measured it. */
export type Cam = { lat: number; lng: number; zoom: number };

type Touch = { readonly pageX: number; readonly pageY: number };

function centroid(touches: readonly Touch[]) {
  const n = touches.length;
  return { x: touches.reduce((s, t) => s + t.pageX, 0) / n, y: touches.reduce((s, t) => s + t.pageY, 0) / n };
}

function spread(touches: readonly Touch[]) {
  if (touches.length < 2) return 0;
  return Math.hypot(touches[0].pageX - touches[1].pageX, touches[0].pageY - touches[1].pageY);
}

/** Zoom level that shows `lngDelta` degrees across `widthPt` points (the same scale the pan math uses). */
export function zoomFor(lngDelta: number, widthPt: number): number {
  return Math.log2((360 * widthPt) / (256 * lngDelta));
}

/** Movement under this (pt) with one finger counts as a tap. */
const TAP_SLOP = 8;
const TAP_MS = 350;

/**
 * Pan and pinch for a map that takes no gestures itself. On iOS the native map stops receiving pan
 * and pinch in some places (the report flow's modal stack, and after it the Harita tab), so a
 * responder layer on top reads one-finger drags and two-finger pinches and moves the camera with
 * setCamera. Web Mercator scale: at zoom z one point is 360 / (256 · 2^z) degrees of longitude
 * (× cos(latitude) for latitude). A short touch without movement is reported as a tap.
 */
export function useMapGestures(
  map: RefObject<MapView | null>,
  cam: RefObject<Cam>,
  handlers: { onMoveStart?(): void; onSettle?(point: GeoPoint): void; onTap?(x: number, y: number): void },
) {
  const cb = useRef(handlers);
  cb.current = handlers;
  const last = useRef<{ x: number; y: number; spread: number; count: number } | null>(null);
  const start = useRef<{ x: number; y: number; at: number; moved: boolean; multi: boolean; lx: number; ly: number } | null>(null);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        const touches: readonly Touch[] = e.nativeEvent.touches;
        const c = centroid(touches.length ? touches : [e.nativeEvent]);
        last.current = { ...c, spread: spread(touches), count: touches.length || 1 };
        start.current = { ...c, at: Date.now(), moved: false, multi: touches.length > 1, lx: e.nativeEvent.locationX, ly: e.nativeEvent.locationY };
      },
      onPanResponderMove: (e: GestureResponderEvent) => {
        const touches: readonly Touch[] = e.nativeEvent.touches;
        if (!touches.length || !last.current || !start.current) return;
        const c = centroid(touches);
        if (touches.length > 1) start.current.multi = true;
        if (!start.current.moved) {
          if (!start.current.multi && Math.hypot(c.x - start.current.x, c.y - start.current.y) < TAP_SLOP) return;
          start.current.moved = true;
          cb.current.onMoveStart?.();
        }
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
        map.current?.setCamera(streetCamera({ lat: cam.current.lat, lng: cam.current.lng }, cam.current.zoom));
      },
      onPanResponderRelease: () => finish(),
      onPanResponderTerminate: () => finish(),
    }),
  ).current;

  function finish() {
    const s = start.current;
    last.current = null;
    start.current = null;
    if (s && !s.moved && !s.multi && Date.now() - s.at < TAP_MS) {
      cb.current.onTap?.(s.lx, s.ly);
      return;
    }
    if (s?.moved) cb.current.onSettle?.({ lat: cam.current.lat, lng: cam.current.lng });
  }

  return responder.panHandlers;
}
