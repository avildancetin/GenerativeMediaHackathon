import type { GeoPoint } from '@/api/types';

/** Great-circle distance in meters. */
export function distanceMeters(a: GeoPoint, b: GeoPoint): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** "80 m", "1,2 km" (Turkish decimal comma). */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  return `${(meters / 1000).toFixed(meters < 10_000 ? 1 : 0).replace('.', ',')} km`;
}

/** "bugün", "dün", "6 gün önce", "3 hafta önce". */
export function formatAge(iso: string, now = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'bugün';
  if (days === 1) return 'dün';
  if (days < 14) return `${days} gün önce`;
  if (days < 60) return `${Math.floor(days / 7)} hafta önce`;
  return `${Math.floor(days / 30)} ay önce`;
}

/** "28 Kas" short Turkish date. */
const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Ticket-style tracking number from a report id: rep_7f3a91c2d0 → BLD-7F3A-91C2. */
export function trackingNumber(reportId: string): string {
  const hex = reportId.replace(/^rep_/, '').replace(/[^0-9a-f]/gi, '').slice(0, 8);
  const up = hex.replace(/[a-f]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 32));
  return `BLD-${up.slice(0, 4)}-${up.slice(4, 8)}`;
}

/**
 * Issues still on the street: open, or being worked on. Assigning a department moves an issue to
 * in_progress at once, so the map and home must show both or they empty out as work starts.
 */
export const ACTIVE_STATUSES = ['open', 'in_progress'] as const satisfies readonly import('@/api/types').IssueStatus[];
