// npm run seed  → replaces data/db.json with ~30 realistic demo issues around the demo city.
// Photos are generated SVG placeholders served by this backend (/uploads/seed/*.svg).
// Seed reports carry no pipeline stages, so /api/stats latency & cost reflect only real reports.
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from '../src/auth.ts';
import { CATEGORY_TR } from '../src/tr.ts';
import { config } from '../src/config.ts';
import { UPLOADS_DIR } from '../src/pipeline/mock.ts';
import { computePriority, newId } from '../src/rules.ts';
import { store, type StoredUser } from '../src/store.ts';
import {
  CATEGORY_DEPARTMENT,
  CATEGORY_IDS,
  DEPARTMENT_IDS,
  DEPARTMENTS,
  departmentLabelTr,
  type CategoryId,
  type DepartmentId,
  type Issue,
  type IssueActivity,
  type IssueStatus,
  type Report,
  type ReturnReason,
  type Severity,
} from '../src/types.ts';

// Demo centre: Vadistanbul (Sarıyer, Istanbul), where the live demo happens. Every seeded issue lies
// within SEED_RADIUS_M of it, so all of them show in the app's 1.5 km "… çevresinde" list.
// Override with SEED_CENTER=lat,lng and SEED_RADIUS_M.
const [cLat, cLng] = (process.env.SEED_CENTER ?? '41.1068,28.9896').split(',').map(Number) as [number, number];
const RADIUS_M = Number(process.env.SEED_RADIUS_M) || 1300;
/** Uniform random point in a disc of `radiusM` around the centre. */
function around(radiusM: number) {
  const r = radiusM * Math.sqrt(rand());
  const a = rand() * 2 * Math.PI;
  return {
    lat: cLat + (r * Math.cos(a)) / 111_320,
    lng: cLng + (r * Math.sin(a)) / (111_320 * Math.cos((cLat * Math.PI) / 180)),
  };
}

// Deterministic PRNG so every teammate gets the same seed data.
let s = 42;
const rand = () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

const EMOJI: Record<CategoryId, string> = {
  pothole: '🕳️', sidewalk: '🧱', drainage: '💧', streetlight: '💡', road_sign: '🪧',
  fallen_tree: '🌳', garbage: '🗑️', other: '❓', public_property: '🪑',
};
const COLOR: Record<CategoryId, string> = {
  pothole: '#5b5b5b', sidewalk: '#8a6d4b', drainage: '#2f6f9f', streetlight: '#c9a227', road_sign: '#b4442f',
  fallen_tree: '#3d7a3a', garbage: '#6b5a7a', other: '#55606e', public_property: '#4f7a8a',
};

const SAMPLES: Record<CategoryId, { d: string; r: string; sev: Severity }[]> = {
  pothole: [
    { d: 'İki şeritli caddenin sağ şeridinde büyük bir çukur.', r: 'Sağ şeritte, lastiğe zarar verecek genişlikte derin bir çukur.', sev: 4 },
    { d: 'Yaya geçidinde içi su dolu derin bir çukur.', r: 'Su altında görünmüyor ve otobüs şeridinde; araçlar ve yayalar için risk.', sev: 5 },
    { d: 'Kaldırım kenarı boyunca küçük çukurlar.', r: 'Kenarda sığ çukurlar; bisikletliler için rahatsız edici.', sev: 3 },
    { d: 'Rögar kapağı çevresinde çatlamış ve çökmekte olan asfalt.', r: 'Rögar çevresinde zemin çöküyor; trafikle birlikte kötüleşecek.', sev: 4 },
  ],
  sidewalk: [
    { d: 'Kaldırımda kırılmış ve yerinden kalkmış parke taşları.', r: 'Yaklaşık 5 cm yükselmiş kenarlar; açık bir takılma tehlikesi.', sev: 4 },
    { d: 'Yaya geçidinde engelli rampası yok.', r: 'Tekerlekli sandalye ve bebek arabası kullananlar geçide ulaşamıyor.', sev: 3 },
    { d: 'Otobüs durağının önünde gevşek parke taşları.', r: 'Kalabalık bekleme alanında taşlar ayak altında oynuyor.', sev: 3 },
  ],
  drainage: [
    { d: 'Şeridi kaplayan su birikintisiyle tıkalı yağmur suyu ızgarası.', r: 'Su şeridin yarısını kaplıyor ve yayalara sıçrıyor.', sev: 4 },
    { d: 'Yaprak ve plastikle tıkanmış rögar ızgarası.', r: 'Izgara tamamen kapalı; ilk yağmurda su basacak.', sev: 3 },
  ],
  streetlight: [
    { d: 'Bir ara sokakta yanmayan sokak lambası.', r: 'Yaya yolunun yaklaşık 50 metresi gece karanlık kalıyor.', sev: 3 },
    { d: 'Kapağı açık, eğilmiş aydınlatma direği.', r: 'Kaldırımın yanında el hizasında açıkta kablolar var.', sev: 5 },
  ],
  road_sign: [
    { d: 'Eğilmiş ve trafiğe sırtını dönmüş DUR levhası.', r: 'Kavşağa yaklaşan sürücüler levhayı göremiyor.', sev: 4 },
    { d: 'Silinmiş yaya geçidi çizgileri.', r: 'Zebra çizgileri özellikle gece neredeyse görünmüyor.', sev: 3 },
  ],
  fallen_tree: [
    { d: 'Kaldırımın üzerine düşmüş büyük bir ağaç dalı.', r: 'Kaldırımın tamamını kapatıyor, yayalar yola inmek zorunda kalıyor.', sev: 4 },
    { d: 'Fırtınadan sonra yola doğru eğilmiş ağaç.', r: 'Gövde dibinden çatlamış ve şeride doğru eğilmiş.', sev: 5 },
  ],
  garbage: [
    { d: 'Taşan çöp konteynerleri ve kaldırıma yığılmış poşetler.', r: 'Atıklar kaldırıma yayılıyor; hijyen sorunu.', sev: 2 },
    { d: 'Park yanına bırakılmış eşya ve inşaat atığı.', r: 'Büyük hacimli atık yaya yolunu kısmen kapatıyor.', sev: 3 },
  ],
  other: [{ d: 'Kaldırımın ortasına bırakılmış sahipsiz inşaat bariyeri.', r: 'Yaya yolunu kısmen daraltıyor ama geçiş mümkün.', sev: 2 }],
  public_property: [
    { d: 'Parkta arkalığı kırık, kıymık ve çivileri açıkta bir bank.', r: 'Açıktaki çiviler ve kıymıklı tahta oturanları yaralayabilir.', sev: 4 },
    { d: 'Çocuk parkında zinciri kopmuş bir salıncak.', r: 'Kopuk zincir ve oturak çocukların kullanımına açık; düşme riski var.', sev: 4 },
    { d: 'Otobüs durağının kırılmış cam paneli.', r: 'Kırık cam parçaları bekleme alanına dağılmış.', sev: 4 },
    { d: 'Bir çöp kutusunun kapağı kırılmış ve gövdesi ezilmiş.', r: 'Kullanılabilir durumda, güvenlik riski yok.', sev: 3 },
    { d: 'Alt geçit duvarına sprey boyayla yapılmış grafiti.', r: 'Görsel hasar, güvenliğe etkisi yok.', sev: 2 },
  ],
};

const MIX: CategoryId[] = [
  ...Array(8).fill('pothole'), ...Array(5).fill('sidewalk'), ...Array(3).fill('drainage'),
  ...Array(3).fill('streetlight'), ...Array(3).fill('road_sign'), ...Array(2).fill('fallen_tree'),
  ...Array(3).fill('garbage'), ...Array(5).fill('public_property'), 'other',
  // Added with departments (appended so the earlier issues keep their places): open garbage issues
  // that applyDepartmentWorkflow() assigns to Temizlik İşleri.
  'garbage', 'garbage',
];
const STATUS_MIX: IssueStatus[] = [
  ...Array(18).fill('open'), ...Array(6).fill('in_progress'), ...Array(5).fill('resolved'), 'dismissed',
];
// Demo accounts. Local demo only: the staff password is printed below and must never be used in a
// real deployment. Staff/admin log in with email + password; citizens by phone (code = devCode).
const DEMO_PASSWORD = process.env.SEED_PASSWORD ?? 'demo12345';
type SeedAccount = { id: string; email: string; phone?: string; displayName: string; role: StoredUser['role']; department?: DepartmentId };
/** Department accounts ("birim hesapları"): staff with a department, one per department. */
const DEPARTMENT_EMAIL: Record<DepartmentId, string> = {
  iski: 'iski@demo.city',
  fen_isleri: 'fen@demo.city',
  destek_hizmetleri: 'destek@demo.city',
  trafik: 'trafik@demo.city',
  park_bahce: 'park@demo.city',
  temizlik: 'temizlik@demo.city',
};
const deptUserId = (d: DepartmentId) => `usr_demo_dept_${d}`;
const ACCOUNTS: SeedAccount[] = [
  { id: 'usr_demo_admin', email: 'admin@demo.city', displayName: 'Demo Yönetici', role: 'admin' },
  { id: 'usr_demo_coordinator', email: 'koordinator@demo.city', displayName: 'Demo Koordinatör', role: 'coordinator' },
  { id: 'usr_demo_staff', email: 'staff@demo.city', displayName: 'Yol Bakım Ekibi (demo)', role: 'staff' },
  ...DEPARTMENTS.map((d) => ({ id: deptUserId(d.id), email: DEPARTMENT_EMAIL[d.id], displayName: d.tr, role: 'staff' as const, department: d.id })),
  ...['Ayşe', 'Mehmet', 'Zeynep', 'Can', 'Elif', 'Emre'].map((name, k) => ({
    id: `usr_demo_${name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}`,
    email: '',
    phone: `+9055500000${String(k + 1).padStart(2, '0')}`,
    displayName: name,
    role: 'citizen' as const,
  })),
];
const STAFF = { id: 'usr_demo_staff', displayName: 'Yol Bakım Ekibi (demo)' };
const COORDINATOR = { id: 'usr_demo_coordinator', displayName: 'Demo Koordinatör' };
const deptActor = (d: DepartmentId) => ({ id: deptUserId(d), displayName: departmentLabelTr(d) });
const REPORTERS = ACCOUNTS.filter((a) => a.role === 'citizen').map((a) => a.id);

/**
 * Makes the seeded issues show the department workflow (contract "Departments"):
 * - started issues were assigned by the coordinator to the suggested department, resolved ones
 *   were resolved by that department; the dismissed one has a reason;
 * - every department has at least two issues in progress (open issues are assigned if needed);
 * - two open potholes were sent back by Fen İşleri (other_department, cannot_repair).
 * Timestamps stay ordered and in the past. Mutates `issues`.
 */
function applyDepartmentWorkflow(issues: Issue[], now: number) {
  const iso = (ms: number) => new Date(ms).toISOString();
  const act = (at: string, kind: IssueActivity['kind'], by: IssueActivity['by'], extra: Partial<IssueActivity> = {}): IssueActivity => ({
    id: newId('act'),
    at,
    kind,
    by,
    ...extra,
  });
  const touch = (i: Issue, at: string) => {
    if (at > i.updatedAt) i.updatedAt = at;
  };
  /** A point in the issue's life: createdAt + share × (now − createdAt). */
  const lifeAt = (i: Issue, share: number) => {
    const created = new Date(i.createdAt).getTime();
    return iso(created + Math.floor((now - 60_000 - created) * share));
  };

  // 1. Issues the loop above already started (by STAFF) get the department story.
  for (const issue of issues) {
    const start = issue.statusHistory.find((h) => h.to === 'in_progress');
    if (!start) continue;
    start.by = COORDINATOR;
    const end = issue.statusHistory.at(-1)!;
    if (issue.status === 'dismissed') {
      end.by = COORDINATOR;
      issue.dismissReason = 'already_fixed';
      issue.activity = [act(start.at, 'started', COORDINATOR), act(end.at, 'dismissed', COORDINATOR, { dismissReason: 'already_fixed' })];
      continue;
    }
    const d = CATEGORY_DEPARTMENT[issue.category] ?? 'fen_isleri';
    issue.assignedTo = d;
    issue.assignedAt = start.at;
    issue.activity = [act(start.at, 'assigned', COORDINATOR, { department: d })];
    if (issue.status === 'resolved') {
      end.by = deptActor(d);
      issue.activity.push(act(end.at, 'resolved', deptActor(d), { actorDepartment: d }));
    }
    touch(issue, end.at);
  }

  // 2. Two open potholes are kept aside for the send-back examples.
  const openPotholes = issues.filter((i) => i.status === 'open' && i.category === 'pothole');
  const sentBack = openPotholes.slice(-2);

  // 3. At least two issues in progress per department.
  for (const d of DEPARTMENT_IDS) {
    let have = issues.filter((i) => i.status === 'in_progress' && i.assignedTo === d).length;
    for (const issue of issues) {
      if (have >= 2) break;
      if (issue.status !== 'open' || sentBack.includes(issue) || CATEGORY_DEPARTMENT[issue.category] !== d) continue;
      const at = lifeAt(issue, 0.4);
      issue.status = 'in_progress';
      issue.statusHistory.push({ from: 'open', to: 'in_progress', at, by: COORDINATOR });
      issue.assignedTo = d;
      issue.assignedAt = at;
      issue.activity = [act(at, 'assigned', COORDINATOR, { department: d })];
      touch(issue, at);
      have++;
    }
  }

  // 4. Sent back by Fen İşleri: open again, unassigned, `returned` kept.
  const backs: [ReturnReason, string][] = [
    ['other_department', 'Çukur İSKİ kazısından kalmış, onarım İSKİ’nin sorumluluğunda.'],
    ['cannot_repair', 'Altından doğalgaz hattı geçiyor; İGDAŞ çalışması bitmeden onarılamıyor.'],
  ];
  sentBack.forEach((issue, k) => {
    const [reason, note] = backs[k]!;
    const d: DepartmentId = 'fen_isleri';
    const assignedAt = lifeAt(issue, 0.3);
    const returnedAt = lifeAt(issue, 0.6);
    issue.statusHistory.push(
      { from: 'open', to: 'in_progress', at: assignedAt, by: COORDINATOR },
      { from: 'in_progress', to: 'open', at: returnedAt, by: deptActor(d) },
    );
    issue.activity = [
      act(assignedAt, 'assigned', COORDINATOR, { department: d }),
      act(returnedAt, reason, deptActor(d), { actorDepartment: d, department: d, note }),
    ];
    issue.returned = { department: d, reason, note, at: returnedAt };
    touch(issue, returnedAt);
  });
}

function svg(category: CategoryId, variant: number): string {
  const label = CATEGORY_TR[category];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768" viewBox="0 0 1024 768">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${COLOR[category]}"/><stop offset="1" stop-color="#1d232b"/></linearGradient></defs>
  <rect width="1024" height="768" fill="url(#g)"/>
  <text x="512" y="380" font-size="220" text-anchor="middle" dominant-baseline="middle">${EMOJI[category]}</text>
  <text x="512" y="600" font-family="system-ui, sans-serif" font-size="56" fill="#fff" text-anchor="middle">${label}</text>
  <text x="512" y="670" font-family="system-ui, sans-serif" font-size="28" fill="#ffffffaa" text-anchor="middle">demo fotoğrafı #${variant}</text>
</svg>`;
}

async function main() {
  await store.init();
  // Seeding replaces all reports and issues. On a real database that is destructive, so require --yes.
  if (store.kind === 'postgres' && !process.argv.includes('--yes')) {
    const existing = await store.listReports({ limit: 1 });
    if (existing.length) {
      console.error(`${store.describe} already has reports. Seeding would DELETE all reports and issues there.`);
      console.error('If that is what you want: npm run seed -- --yes');
      await store.close();
      process.exit(1);
    }
  }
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
    const location = around(RADIUS_M);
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
      title: CATEGORY_TR[category],
      description: sample.d,
      coverPhotoUrl,
      statusHistory: [
        { from: null, to: 'open' as const, at: createdAt, by: null },
        ...(status === 'in_progress' || closed
          ? [{ from: 'open' as const, to: 'in_progress' as const, at: new Date(Math.min(now, createdMs + 6 * 3_600_000)).toISOString(), by: STAFF }]
          : []),
        ...(closed ? [{ from: 'in_progress' as const, to: status, at: resolvedAt!, by: STAFF }] : []),
      ],
      reportIds,
      createdAt,
      updatedAt: resolvedAt ?? updatedAt,
      ...(resolvedAt ? { resolvedAt } : {}),
    });
  });

  applyDepartmentWorkflow(issues, now);

  // A few rejected reports so the dashboard's stats have all three verdicts.
  for (const [reason, description] of [
    ['not_infrastructure', 'Bir kafenin önünde çekilmiş bir özçekim.'],
    ['not_a_real_photo', 'Bir harita uygulamasının ekran görüntüsü.'],
    ['blurry', 'Bir sokağın karanlık ve hareketten bulanıklaşmış fotoğrafı.'],
  ] as const) {
    reports.push({
      id: newId('rep'),
      createdAt: new Date(now - Math.floor(rand() * 3 * 86_400_000)).toISOString(),
      reporterId: pick(REPORTERS),
      photoUrl: photo('other'),
      location: around(RADIUS_M),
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
  const others = (await store.listUsers()).filter(
    (u) => !ACCOUNTS.some((a) => a.id === u.id || (a.email && a.email === u.email) || (a.phone && a.phone === u.phone)),
  );
  // There is exactly one admin: if the database already has one (the owner, from ADMIN_EMAIL),
  // the demo admin is not added.
  const hasOwnAdmin = others.some((u) => u.role === 'admin');
  const accounts = hasOwnAdmin ? ACCOUNTS.filter((a) => a.role !== 'admin') : ACCOUNTS;
  const users: StoredUser[] = [
    ...others,
    ...accounts.map((a) => ({ ...a, passwordHash: a.role === 'citizen' ? null : passwordHash, createdAt })),
  ];

  await store.replaceAll({ reports, issues, users });
  console.log(`seeded ${issues.length} issues and ${reports.length} reports around ${cLat},${cLng}`);
  console.log(`db: ${store.describe}`);
  const staffList = accounts
    .filter((a) => a.role !== 'citizen')
    .map((a) => `${a.email} [${a.role}${a.department ? `, birim: ${departmentLabelTr(a.department)}` : ''}]`)
    .join(', ');
  const citizens = ACCOUNTS.filter((a) => a.phone).map((a) => a.phone).join(', ');
  console.log(`staff login (password "${DEMO_PASSWORD}"): ${staffList}`);
  console.log(`citizen phone logins (SMS code shown in the app in dev mode): ${citizens}`);
  console.log(`photos: served from <PUBLIC_URL>/uploads/seed/ (follows PUBLIC_URL at runtime, no reseed needed)`);
}

await main();
await store.close();
