import { useSyncExternalStore } from 'react';

import type { Issue } from '@/api/types';

/**
 * Shared between the map (behind) and the issue sheet (in front): which issues the sheet pages
 * through and which one is showing. Either side can change the selection; both follow it.
 */
type State = { issues: Issue[]; selectedId: string | null };

let state: State = { issues: [], selectedId: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const mapSelection = {
  open(issues: Issue[], selectedId: string) {
    state = { issues, selectedId };
    emit();
  },
  select(selectedId: string) {
    if (state.selectedId === selectedId) return;
    state = { ...state, selectedId };
    emit();
  },
  clear() {
    if (!state.selectedId) return;
    state = { ...state, selectedId: null };
    emit();
  },
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useMapSelection(): State {
  return useSyncExternalStore(mapSelection.subscribe, mapSelection.get, mapSelection.get);
}
