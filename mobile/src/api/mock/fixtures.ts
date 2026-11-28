/**
 * Seed data for mock mode: open issues around the hackathon venue (Vadistanbul, Sarıyer),
 * so the map has content wherever the demo phone is.
 */
import { categoryLabel } from '@/i18n/tr';

import type { CategoryId, Issue, IssueStatus, Severity } from '../types';
import { computePriority } from './priority';

const CENTER = { lat: 41.1068, lng: 28.9896 };

type Seed = [CategoryId, Severity, number, number, string, number, number, IssueStatus?];

// [category, severity, reportCount, daysAgo, description, dLat, dLng, status]
const SEEDS: Seed[] = [
  ['pothole', 5, 9, 6, 'Sağ şeritte derin çukur, araç lastiğine zarar verebilir.', 0.0021, -0.0012],
  ['pothole', 4, 4, 3, 'Yaya geçidinin hemen önünde genişleyen çukur.', -0.0016, 0.0024],
  ['sidewalk', 3, 3, 9, 'Kaldırım taşları yerinden çıkmış, yürüyüşü zorlaştırıyor.', 0.0008, 0.0031],
  ['drainage', 4, 6, 2, 'Rögar tıkalı, yağmurdan sonra yol kenarında su birikiyor.', -0.0029, -0.0018],
  ['streetlight', 3, 2, 12, 'Sokak lambası birkaç gecedir yanmıyor.', 0.0034, 0.0009],
  ['road_sign', 4, 2, 1, 'Dur levhası devrilmiş, kavşakta görünmüyor.', -0.0007, -0.0035],
  ['fallen_tree', 5, 5, 0, 'Fırtınada kopan dal kaldırımı kapatıyor.', 0.0014, -0.0041],
  ['garbage', 2, 3, 4, 'Konteyner taşmış, çevreye çöp dağılmış.', -0.0038, 0.0011],
  ['public_property', 2, 1, 15, 'Parktaki bankın oturma tahtaları kırık.', 0.0026, 0.0038],
  ['sidewalk', 2, 1, 7, 'Engelli rampası kırık.', -0.0019, 0.0042, 'in_progress'],
  ['pothole', 3, 2, 20, 'Otopark girişinde çukur.', 0.0041, -0.0027, 'resolved'],
];

export function seedIssues(now = new Date()): Issue[] {
  return SEEDS.map(([category, severity, reportCount, daysAgo, description, dLat, dLng, status], i) => {
    const createdAt = new Date(now.getTime() - daysAgo * 86_400_000).toISOString();
    const { score, breakdown } = computePriority({ severity, reportCount, category, createdAt, now });
    return {
      id: `iss_seed${String(i + 1).padStart(2, '0')}`,
      category,
      status: status ?? 'open',
      location: { lat: CENTER.lat + dLat, lng: CENTER.lng + dLng },
      severity,
      reportCount,
      priorityScore: score,
      priorityBreakdown: breakdown,
      title: categoryLabel(category),
      description,
      coverPhotoUrl: '', // mock: no photo, screens show a category placeholder
      reportIds: [],
      createdAt,
      updatedAt: createdAt,
      ...(status === 'resolved' ? { resolvedAt: now.toISOString() } : {}),
    };
  });
}
