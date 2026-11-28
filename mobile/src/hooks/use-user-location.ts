import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { GeoPoint } from '@/api/types';

type State = { location: GeoPoint | null; denied: boolean };

/**
 * Foreground location for the map. Never blocks the screen: the map works without it.
 * `refresh()` asks again (e.g. from the "locate me" button) and returns the fresh point.
 */
export function useUserLocation() {
  const [state, setState] = useState<State>({ location: null, denied: false });

  const refresh = useCallback(async (): Promise<GeoPoint | null> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setState({ location: null, denied: true });
        return null;
      }
      // Last known position first (instant), then a fresh fix.
      const last = await Location.getLastKnownPositionAsync();
      if (last) setState({ location: { lat: last.coords.latitude, lng: last.coords.longitude }, denied: false });
      const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { lat: fresh.coords.latitude, lng: fresh.coords.longitude };
      setState({ location: point, denied: false });
      return point;
    } catch {
      // Location services off or no fix: show the "allow / settings" state instead of
      // "Konum alınıyor…" forever (keeps a point we already had).
      setState((s) => (s.location ? s : { location: null, denied: true }));
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
