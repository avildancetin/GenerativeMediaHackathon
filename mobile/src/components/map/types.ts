import type { Ref } from 'react';

import type { GeoPoint, Issue } from '@/api/types';

export interface IssueMapHandle {
  /**
   * Move the camera to a point, keeping the current zoom unless `zoom` is given. `liftFor` (pt) keeps
   * the point visible above a bottom sheet of that height by aiming the camera slightly south of it.
   */
  focus(point: GeoPoint, liftFor?: number, zoom?: number): void;
}

/** The visible part of the map, in degrees. */
export type MapBounds = { north: number; south: number; east: number; west: number };

export function inBounds(b: MapBounds, p: GeoPoint): boolean {
  return p.lat <= b.north && p.lat >= b.south && p.lng <= b.east && p.lng >= b.west;
}

export interface IssueMapProps {
  ref?: Ref<IssueMapHandle>;
  issues: Issue[];
  selectedId: string | null;
  onSelect(id: string): void;
  /** Tap on empty map (not on a pin). */
  onMapPress?(): void;
  /** Where the camera starts (first render only). */
  initialCenter?: GeoPoint | null;
  /** Fires when the camera settles, with what is on screen. */
  onBoundsChange?(bounds: MapBounds): void;
  /** Bottom inset for the Apple / Google attribution; 0 tucks it under the tab bar. */
  attributionBottom: number;
}
