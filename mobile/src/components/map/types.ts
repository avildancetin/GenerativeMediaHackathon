import type { Ref } from 'react';

import type { GeoPoint, Issue } from '@/api/types';

export interface IssueMapHandle {
  /** Fly the camera to a point (used when a card is swiped or "locate me" is pressed). */
  focus(point: GeoPoint): void;
}

export interface IssueMapProps {
  ref?: Ref<IssueMapHandle>;
  issues: Issue[];
  selectedId: string | null;
  onSelect(id: string): void;
  /** Space covered by floating UI, so the camera centres within the visible part of the map. */
  insets: { top: number; bottom: number };
}
