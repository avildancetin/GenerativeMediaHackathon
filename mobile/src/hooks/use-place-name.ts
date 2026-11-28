import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import type { GeoPoint } from '@/api/types';

export type PlaceName = { primary: string; secondary?: string } | null;

/** Neighbourhood / district for a point, from the OS geocoder. Null until known or on failure. */
export function usePlaceName(point: GeoPoint | null): PlaceName {
  const [place, setPlace] = useState<PlaceName>(null);
  const lat = point?.lat;
  const lng = point?.lng;

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let cancelled = false;
    Location.reverseGeocodeAsync({ latitude: lat, longitude: lng })
      .then(([a]) => {
        if (cancelled || !a) return;
        const primary = a.district ?? a.subregion ?? a.city ?? null;
        if (primary) setPlace({ primary, secondary: a.subregion && a.subregion !== primary ? a.subregion : (a.city ?? undefined) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lat, lng]);

  return place;
}
