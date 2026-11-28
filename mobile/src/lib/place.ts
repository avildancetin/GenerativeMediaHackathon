import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';

import type { GeoPoint } from '@/api/types';

/**
 * The neighbourhood Home is about: the citizen's own position (default) or one picked by hand in the
 * neighbourhood sheet. Shared so any screen can read it.
 */
export type ChosenPlace = { province: string; district: string; neighbourhood: string; point: GeoPoint | null };

let chosen: ChosenPlace | null = null;
const listeners = new Set<() => void>();

export const placeStore = {
  get: () => chosen,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  async choose(province: string, district: string, neighbourhood: string) {
    chosen = { province, district, neighbourhood, point: null };
    listeners.forEach((l) => l());
    // Resolve with the phone's geocoder; no stored coordinates are invented.
    try {
      const [hit] = await Location.geocodeAsync(`${neighbourhood}, ${district}, ${province}, Türkiye`);
      if (hit && chosen?.neighbourhood === neighbourhood) {
        chosen = { ...chosen, point: { lat: hit.latitude, lng: hit.longitude } };
        listeners.forEach((l) => l());
      }
    } catch {
      /* stays without a point: Home keeps the citizen's position for the map */
    }
  },
  useCurrentLocation() {
    chosen = null;
    listeners.forEach((l) => l());
  },
};

export function useChosenPlace() {
  return useSyncExternalStore(placeStore.subscribe, placeStore.get, placeStore.get);
}
