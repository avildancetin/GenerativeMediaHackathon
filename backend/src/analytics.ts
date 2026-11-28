// Municipality analytics: pure aggregation over the store, no extra storage.
import { withFreshPriority } from './rules.ts';
import { store } from './store.ts';
import { CATEGORY_TR, SEVERITY_TR, STATUS_TR } from './tr.ts';
import { CATEGORY_IDS, type Analytics, type CategoryId, type GeoPoint, type Issue, type RejectReason } from './types.ts';

const DAY_MS = 86_400_000;
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const day = (iso: string) => iso.slice(0, 10);
const hoursBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 3_600_000;

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * p) - 1))]!;
}

export async function computeAnalytics(opts: { from?: Date; to?: Date; cellM?: number } = {}): Promise<Analytics> {
  const to = opts.to ?? new Date();
  const from = opts.from ?? new Date(to.getTime() - 29 * DAY_MS);
  const cellM = Math.min(5000, Math.max(50, opts.cellM ?? 300));
  const inRange = (iso: string) => iso >= from.toISOString() && iso <= to.toISOString();

  const [reportsSince, issuesAll] = await Promise.all([store.listReports({ since: from.toISOString() }), store.listIssues()]);
  const reports = reportsSince.filter((r) => inRange(r.createdAt));
  const allIssues = issuesAll.map((i) => withFreshPriority(i, to));

  // ---- timeline, one row per UTC day in range (empty days included so charts have no gaps)
  const timeline: Analytics['timeline'] = [];
  for (let t = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()); t <= to.getTime(); t += DAY_MS) {
    timeline.push({ date: new Date(t).toISOString().slice(0, 10), reports: 0, accepted: 0, merged: 0, rejected: 0, issuesOpened: 0, issuesResolved: 0 });
  }
  const row = (iso: string) => timeline.find((x) => x.date === day(iso));
  for (const r of reports) {
    const x = row(r.createdAt);
    if (!x) continue;
    x.reports++;
    x[r.verdict]++;
  }
  for (const i of allIssues) {
    const opened = inRange(i.createdAt) ? row(i.createdAt) : undefined;
    if (opened) opened.issuesOpened++;
    const resolved = i.status === 'resolved' && i.resolvedAt && inRange(i.resolvedAt) ? row(i.resolvedAt) : undefined;
    if (resolved) resolved.issuesResolved++;
  }

  // ---- per category (issues opened in range)
  const issues = allIssues.filter((i) => inRange(i.createdAt));
  const resolveHours = (list: Issue[]) =>
    list.filter((i) => i.status === 'resolved' && i.resolvedAt).map((i) => hoursBetween(i.createdAt, i.resolvedAt!));
  const categories: Analytics['categories'] = CATEGORY_IDS.map((category) => {
    const list = issues.filter((i) => i.category === category);
    const hours = resolveHours(list);
    return {
      category,
      issues: list.length,
      open: list.filter((i) => i.status === 'open').length,
      inProgress: list.filter((i) => i.status === 'in_progress').length,
      resolved: list.filter((i) => i.status === 'resolved').length,
      dismissed: list.filter((i) => i.status === 'dismissed').length,
      avgSeverity: list.length ? round(list.reduce((s, i) => s + i.severity, 0) / list.length) : 0,
      avgResolveHours: hours.length ? round(hours.reduce((a, b) => a + b, 0) / hours.length) : null,
    };
  }).filter((c) => c.issues > 0);

  // ---- time to resolve
  const hours = resolveHours(issues).sort((a, b) => a - b);
  const resolution = {
    resolvedCount: hours.length,
    avgHours: hours.length ? round(hours.reduce((a, b) => a + b, 0) / hours.length) : null,
    medianHours: percentile(hours, 0.5) === null ? null : round(percentile(hours, 0.5)!),
    p90Hours: percentile(hours, 0.9) === null ? null : round(percentile(hours, 0.9)!),
  };

  // ---- why reports were rejected (tells staff whether the AI gate is too strict)
  const rejectReasons: Partial<Record<RejectReason, number>> = {};
  for (const r of reports) {
    const reason = r.analysis.rejectReason;
    if (r.verdict === 'rejected' && reason) rejectReasons[reason] = (rejectReasons[reason] ?? 0) + 1;
  }

  // ---- hotspots: currently open work on a grid (not limited to the date range)
  const open = allIssues.filter((i) => i.status === 'open' || i.status === 'in_progress');
  const refLat = open.length ? open.reduce((s, i) => s + i.location.lat, 0) / open.length : 0;
  const dLat = cellM / 111_320;
  const dLng = cellM / (111_320 * Math.max(0.1, Math.cos((refLat * Math.PI) / 180)));
  const cells = new Map<string, Issue[]>();
  for (const i of open) {
    const key = `${Math.floor(i.location.lat / dLat)}:${Math.floor(i.location.lng / dLng)}`;
    cells.set(key, [...(cells.get(key) ?? []), i]);
  }
  const hotspots = [...cells.values()]
    .map((list) => {
      const center: GeoPoint = {
        lat: round(list.reduce((s, i) => s + i.location.lat, 0) / list.length, 6),
        lng: round(list.reduce((s, i) => s + i.location.lng, 0) / list.length, 6),
      };
      const counts = new Map<CategoryId, number>();
      for (const i of list) counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
      const topCategory = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]![0];
      return { center, openIssues: list.length, avgPriority: round(list.reduce((s, i) => s + i.priorityScore, 0) / list.length), topCategory };
    })
    .sort((a, b) => b.openIssues - a.openIssues || b.avgPriority - a.avgPriority);

  return { range: { from: from.toISOString(), to: to.toISOString() }, timeline, categories, resolution, rejectReasons, hotspots, cellM };
}

// ---- CSV export

// Turkish headers and labels for municipality staff; *_kodu columns keep the API ids for re-import.
const COLUMNS: [string, (i: Issue) => string | number | undefined][] = [
  ['sorun_no', (i) => i.id],
  ['baslik', (i) => i.title],
  ['kategori', (i) => CATEGORY_TR[i.category]],
  ['kategori_kodu', (i) => i.category],
  ['durum', (i) => STATUS_TR[i.status]],
  ['durum_kodu', (i) => i.status],
  ['siddet', (i) => i.severity],
  ['siddet_aciklama', (i) => SEVERITY_TR[i.severity]],
  ['oncelik_puani', (i) => i.priorityScore],
  ['oncelik_siddet', (i) => i.priorityBreakdown.severity],
  ['oncelik_bildirim', (i) => i.priorityBreakdown.reports],
  ['oncelik_kategori', (i) => i.priorityBreakdown.category],
  ['oncelik_bekleme', (i) => i.priorityBreakdown.age],
  ['bildirim_sayisi', (i) => i.reportCount],
  ['enlem', (i) => i.location.lat],
  ['boylam', (i) => i.location.lng],
  ['aciklama', (i) => i.description],
  ['olusturulma', (i) => i.createdAt],
  ['guncellenme', (i) => i.updatedAt],
  ['cozulme', (i) => i.resolvedAt],
  ['fotograf', (i) => i.coverPhotoUrl],
  ['onarim_onizleme', (i) => i.fixPreviewUrl],
];

function cell(v: string | number | undefined): string {
  if (v === undefined || v === null) return '';
  let s = String(v);
  // Spreadsheet formula injection guard (citizen-influenced text ends up here).
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function issuesToCsv(issues: Issue[]): string {
  const lines = [COLUMNS.map(([h]) => h).join(','), ...issues.map((i) => COLUMNS.map(([, f]) => cell(f(i))).join(','))];
  // BOM so Excel opens Turkish characters correctly.
  return `﻿${lines.join('\r\n')}\r\n`;
}
