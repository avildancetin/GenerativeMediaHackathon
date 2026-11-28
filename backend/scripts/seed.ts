// npm run seed  → replaces data/db.json with ~30 realistic demo issues around the demo city.
// Photos are generated SVG placeholders served by this backend (/uploads/seed/*.svg).
// Seed reports carry no pipeline stages, so /api/stats latency & cost reflect only real reports.
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from '../src/auth.ts';
import { config } from '../src/config.ts';
import { UPLOADS_DIR } from '../src/pipeline/mock.ts';
import { computePriority, newId } from '../src/rules.ts';
import { store, type StoredUser } from '../src/store.ts';
import {
  CATEGORY_IDS,
  CATEGORY_LABELS,
  type CategoryId,
  type Issue,
  type IssueStatus,
  type Report,
  type Severity,
} from '../src/types.ts';

// Demo city centre (Beşiktaş, Istanbul — matches the contract examples). Override with SEED_CENTER=lat,lng
const [cLat, cLng] = (process.env.SEED_CENTER ?? '41.0662,29.0098').split(',').map(Number) as [number, number];

// Deterministic PRNG so every teammate gets the same seed data.
let s = 42;
const rand = () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

const EMOJI: Record<CategoryId, string> = {
  pothole: '🕳️', sidewalk: '🧱', drainage: '💧', streetlight: '💡', road_sign: '🪧',
  fallen_tree: '🌳', garbage: '🗑️', graffiti: '🎨', other: '❓',
};
const COLOR: Record<CategoryId, string> = {
  pothole: '#5b5b5b', sidewalk: '#8a6d4b', drainage: '#2f6f9f', streetlight: '#c9a227', road_sign: '#b4442f',
  fallen_tree: '#3d7a3a', garbage: '#6b5a7a', graffiti: '#b0477e', other: '#55606e',
};

const SAMPLES: Record<CategoryId, { d: string; r: string; sev: Severity }[]> = {
  pothole: [
    { d: 'Large pothole in the right lane of a two-lane street.', r: 'Deep pothole in the right lane, wide enough to damage a tyre.', sev: 4 },
    { d: 'Deep pothole filled with water at a pedestrian crossing.', r: 'Hidden by water, in a lane used by buses; risk to vehicles and pedestrians.', sev: 5 },
    { d: 'Cluster of small potholes along the curb.', r: 'Shallow holes near the curb, uncomfortable for cyclists.', sev: 3 },
    { d: 'Cracked asphalt with a sinking patch near a manhole.', r: 'Surface subsiding around the manhole; will worsen with traffic.', sev: 4 },
  ],
  sidewalk: [
    { d: 'Several paving slabs broken and lifted on the sidewalk.', r: 'Raised edges of about 5 cm, a clear trip hazard.', sev: 4 },
    { d: 'Missing curb ramp at a crosswalk.', r: 'Wheelchair and stroller users cannot reach the crossing.', sev: 3 },
    { d: 'Loose paving stones in front of a bus stop.', r: 'Stones move underfoot in a busy waiting area.', sev: 3 },
  ],
  drainage: [
    { d: 'Blocked storm drain with standing water across the lane.', r: 'Water covers half the lane and splashes pedestrians.', sev: 4 },
    { d: 'Drain grate clogged with leaves and plastic.', r: 'Fully covered grate; will flood at the next rain.', sev: 3 },
  ],
  streetlight: [
    { d: 'Streetlight off on a residential street.', r: 'Dark stretch of about 50 m along a footpath at night.', sev: 3 },
    { d: 'Leaning lamp post with an open access panel.', r: 'Exposed wiring at hand height next to the sidewalk.', sev: 5 },
  ],
  road_sign: [
    { d: 'Stop sign bent and turned away from traffic.', r: 'Drivers approaching the junction cannot see the sign.', sev: 4 },
    { d: 'Faded pedestrian crossing markings.', r: 'Zebra stripes barely visible, especially at night.', sev: 3 },
  ],
  fallen_tree: [
    { d: 'Large branch lying across the sidewalk.', r: 'Blocks the full width of the sidewalk, forcing people onto the road.', sev: 4 },
    { d: 'Tree leaning over the road after the storm.', r: 'Trunk cracked at the base, leaning towards the lane.', sev: 5 },
  ],
  garbage: [
    { d: 'Overflowing bins with bags piled on the pavement.', r: 'Waste spreading onto the sidewalk; hygiene problem.', sev: 2 },
    { d: 'Dumped furniture and construction waste next to a park.', r: 'Bulky waste partly blocking a footpath.', sev: 3 },
  ],
  graffiti: [
    { d: 'Graffiti sprayed on the wall of a public underpass.', r: 'Cosmetic damage, no safety impact.', sev: 1 },
    { d: 'Tagged bus shelter panels.', r: 'Cosmetic; panels still intact.', sev: 2 },
  ],
  other: [{ d: 'Damaged bench with a broken backrest in a park.', r: 'Sharp broken edge on a public bench.', sev: 3 }],
};

const MIX: CategoryId[] = [
  ...Array(8).fill('pothole'), ...Array(5).fill('sidewalk'), ...Array(3).fill('drainage'),
  ...Array(3).fill('streetlight'), ...Array(3).fill('road_sign'), ...Array(2).fill('fallen_tree'),
  ...Array(3).fill('garbage'), ...Array(2).fill('graffiti'), 'other',
];
const STATUS_MIX: IssueStatus[] = [
  ...Array(18).fill('open'), ...Array(6).fill('in_progress'), ...Array(5).fill('resolved'), 'dismissed',
];
// Demo accounts. Local demo only: these passwords are printed below and must never be used in a real deployment.
const DEMO_PASSWORD = process.env.SEED_PASSWORD ?? 'demo12345';
const ACCOUNTS: { id: string; email: string; displayName: string; role: StoredUser['role'] }[] = [
  { id: 'usr_demo_admin', email: 'admin@demo.city', displayName: 'Demo Admin', role: 'admin' },
  { id: 'usr_demo_staff', email: 'staff@demo.city', displayName: 'Road Maintenance (demo)', role: 'staff' },
  ...['Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Emre'].map((name) => ({
    id: `usr_demo_${name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`,
    email: `${name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@demo.city`,
    displayName: name,
    role: 'citizen' as const,
  })),
];
const REPORTERS = ACCOUNTS.filter((a) => a.role === 'citizen').map((a) => a.id);

function svg(category: CategoryId, variant: number): string {
  const label = CATEGORY_LABELS[category];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768" viewBox="0 0 1024 768">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${COLOR[category]}"/><stop offset="1" stop-color="#1d232b"/></linearGradient></defs>
  <rect width="1024" height="768" fill="url(#g)"/>
  <text x="512" y="380" font-size="220" text-anchor="middle" dominant-baseline="middle">${EMOJI[category]}</text>
  <text x="512" y="600" font-family="system-ui, sans-serif" font-size="56" fill="#fff" text-anchor="middle">${label}</text>
  <text x="512" y="670" font-family="system-ui, sans-serif" font-size="28" fill="#ffffffaa" text-anchor="middle">demo seed photo #${variant}</text>
</svg>`;
}

async function main() {
  const seedDir = path.join(UPLOADS_DIR, 'seed');
  fs.mkdirSync(seedDir, { recursive: true });
  for (const c of CATEGORY_IDS) for (let v = 1; v <= 3; v++) fs.writeFileSync(path.join(seedDir, `${c}-${v}.svg`), svg(c, v));
  const photo = (c: CategoryId) => `${config.publicUrl}/uploads/seed/${c}-${1 + Math.floor(rand() * 3)}.svg`;

  const now = Date.now();
  const issues: Issue[] = [];
  const reports: Report[] = [];

  MIX.forEach((category, idx) => {
    const sample = pick(SAMPLES[category]);
    const status = STATUS_MIX[idx % STATUS_MIX.length]!;
    // Scatter within ~1.5 km of the centre.
    const location = { lat: cLat + (rand() - 0.5) * 0.027, lng: cLng + (rand() - 0.5) * 0.036 };
    const createdMs = now - Math.floor(rand() * 9 * 86_400_000) - 3_600_000;
    const reportCount = pick([1, 1, 1, 2, 2, 3, 4, 6, 8]);
    const issueId = newId('iss');
    const coverPhotoUrl = photo(category);

    const reportIds: string[] = [];
    let lastMs = createdMs;
    for (let k = 0; k < reportCount; k++) {
      const at = k === 0 ? createdMs : lastMs + Math.floor(rand() * 18 * 3_600_000);
      lastMs = Math.min(at, now - 60_000);
      const id = newId('rep');
      reportIds.push(id);
      reports.push({
        id,
        createdAt: new Date(lastMs).toISOString(),
        reporterId: pick(REPORTERS),
        photoUrl: k === 0 ? coverPhotoUrl : photo(category),
        location: { lat: location.lat + (rand() - 0.5) * 0.0002, lng: location.lng + (rand() - 0.5) * 0.0002 },
        verdict: k === 0 ? 'accepted' : 'merged',
        analysis: {
          isValid: true,
          imageQuality: Math.round((0.7 + rand() * 0.28) * 100) / 100,
          category,
          categoryConfidence: Math.round((0.8 + rand() * 0.19) * 100) / 100,
          severity: sample.sev,
          severityRationale: sample.r,
          description: sample.d,
        },
        issueId,
        pipeline: { mode: 'mock', totalMs: 0, totalCostUsd: 0, stages: [] },
      });
    }

    const createdAt = new Date(createdMs).toISOString();
    const updatedAt = new Date(lastMs).toISOString();
    const closed = status === 'resolved' || status === 'dismissed';
    const resolvedAt = closed ? new Date(Math.min(now, lastMs + 86_400_000)).toISOString() : undefined;
    issues.push({
      id: issueId,
      category,
      status,
      location,
      severity: sample.sev,
      reportCount,
      ...computePriority({ severity: sample.sev, reportCount, category, createdAt, until: resolvedAt }),
      title: CATEGORY_LABELS[category],
      description: sample.d,
      coverPhotoUrl,
      reportIds,
      createdAt,
      updatedAt: resolvedAt ?? updatedAt,
      ...(resolvedAt ? { resolvedAt } : {}),
    });
  });

  // A few rejected reports so the dashboard's stats have all three verdicts.
  for (const [reason, description] of [
    ['not_infrastructure', 'A selfie of a person in front of a café.'],
    ['not_a_real_photo', 'A screenshot of a map app.'],
    ['blurry', 'A dark, motion-blurred photo of a street.'],
  ] as const) {
    reports.push({
      id: newId('rep'),
      createdAt: new Date(now - Math.floor(rand() * 3 * 86_400_000)).toISOString(),
      reporterId: pick(REPORTERS),
      photoUrl: photo('other'),
      location: { lat: cLat + (rand() - 0.5) * 0.02, lng: cLng + (rand() - 0.5) * 0.02 },
      verdict: 'rejected',
      analysis: {
        isValid: false,
        rejectReason: reason,
        imageQuality: reason === 'blurry' ? 0.2 : 0.85,
        category: 'other',
        categoryConfidence: 0.1,
        severity: 1,
        severityRationale: '',
        description,
      },
      issueId: null,
      pipeline: { mode: 'mock', totalMs: 0, totalCostUsd: 0, stages: [] },
    });
  }

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const createdAt = new Date(now - 10 * 86_400_000).toISOString();
  // Keep accounts that are not demo accounts (e.g. the ADMIN_EMAIL admin, real sign-ups).
  const others = store.listUsers().filter((u) => !ACCOUNTS.some((a) => a.id === u.id || a.email === u.email));
  const users: StoredUser[] = [...others, ...ACCOUNTS.map((a) => ({ ...a, passwordHash, createdAt }))];

  store.replaceAll({ reports, issues, users });
  console.log(`seeded ${issues.length} issues and ${reports.length} reports around ${cLat},${cLng}`);
  console.log(`db: ${store.file}`);
  console.log(`demo accounts (password "${DEMO_PASSWORD}"): ${ACCOUNTS.map((a) => `${a.email} [${a.role}]`).join(', ')}`);
  console.log(`photos: ${config.publicUrl}/uploads/seed/  (set PUBLIC_URL before seeding if phones need a LAN IP)`);
}

await main();
