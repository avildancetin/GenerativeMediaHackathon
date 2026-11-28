// Turkish formatting helpers (tr-TR: decimal comma, "dk / sa / g" units).

const nf2 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Compact age for table cells: "şimdi", "12dk", "5sa", "3g". */
export function formatAge(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, (now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'şimdi';
  if (minutes < 60) return `${Math.round(minutes)}dk`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)}sa`;
  return `${Math.round(hours / 24)}g`;
}

/** "az önce" / "5 dk önce" / "3 sa önce" / "2 gün önce". */
export function formatAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, (now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return 'az önce';
  if (minutes < 60) return `${Math.round(minutes)} dk önce`;
  const hours = minutes / 60;
  if (hours < 24) return `${Math.round(hours)} sa önce`;
  return `${Math.round(hours / 24)} gün önce`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatMs(ms: number): string {
  return ms >= 1000 ? `${nf2.format(ms / 1000)} sn` : `${Math.round(ms)} ms`;
}

export function formatUsd(usd: number): string {
  if (usd === 0) return '$0';
  const digits = usd < 0.01 ? 4 : 2;
  return `$${new Intl.NumberFormat('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(usd)}`;
}

export function percent(n: number): string {
  return `%${Math.round(n * 100)}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('tr-TR').format(n);
}

/** "24 Kasım" */
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}

/** "14:21" */
export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}
