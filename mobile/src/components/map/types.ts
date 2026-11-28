import type { Ref } from 'react';

import type { GeoPoint, Issue } from '@/api/types';

export interface IssueMapHandle {
  /**
   * Fly the camera to a point. `liftFor` (pt) keeps the point visible above a bottom sheet of that
   * height by aiming the camera slightly south of it.
   */
  focus(point: GeoPoint, liftFor?: number): void;
}

export interface IssueMapProps {
  ref?: Ref<IssueMapHandle>;
  issues: Issue[];
  selectedId: string | null;
  onSelect(id: string): void;
  /** Tap on empty map (not on a pin). */
  onMapPress?(): void;
  /** Bottom inset for the Apple / Google attribution, so it sits low and out of the way. */
  attributionBottom: number;
}
