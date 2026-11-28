import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';

import type { GeoPoint } from '@/api/types';

import { distanceMeters } from './format';
import { PROVINCES } from './locations';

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
    // Start at the district's centre right away, then refine to the neighbourhood with the geocoder.
    const fallback = PROVINCES.find((p) => p.name === province)?.districts.find((d) => d.name === district)?.center ?? null;
    chosen = { province, district, neighbourhood, point: fallback };
    listeners.forEach((l) => l());
    try {
      const [hit] = await Location.geocodeAsync(`${neighbourhood}, ${district}, ${province}, Türkiye`);
      const point = hit ? { lat: hit.latitude, lng: hit.longitude } : null;
      // Common names ("Cumhuriyet") can resolve to another city: only accept hits inside the district's area.
      const plausible = point && (!fallback || distanceMeters(fallback, point) < 15_000);
      if (point && plausible && chosen?.neighbourhood === neighbourhood) {
        chosen = { ...chosen, point };
        listeners.forEach((l) => l());
      }
    } catch {
      /* keeps the district centre */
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
