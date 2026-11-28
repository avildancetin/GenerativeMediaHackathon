/**
 * All user-facing text lives here (UI language: Turkish).
 * Screens never hard-code strings; enum values from the API map to labels below,
 * so the app does not depend on the backend's wording.
 */
import type { CategoryId, IssueStatus, RejectReason, ReportVerdict, Severity } from '@/api/types';

export const tr = {
  appName: 'CivicLens',

  tabs: {
    map: 'Harita',
    report: 'Bildir',
    profile: 'Profil',
  },

  screens: {
    map: {
      title: 'Açık sorunlar',
      filterAll: 'Tümü',
      tiers: { high: 'Yüksek', medium: 'Orta', low: 'Düşük' },
      loading: 'Sorunlar yükleniyor…',
      empty: 'Bu filtrede açık sorun yok.',
      error: 'Sorunlar yüklenemedi.',
      locate: 'Konumuma git',
      openDetail: 'Sorun detayını aç',
      filterA11y: (label: string, n: number) => `${label}: ${n} sorun`,
    },
    report: {
      title: 'Sorun bildir',
      subtitle: 'Fotoğrafını çekin, konumu doğrulayın, gönderin. Sonucu birkaç saniyede görürsünüz.',
    },
    profile: {
      title: 'Katkılarım',
      subtitle: 'Bildirimleriniz, durumları ve kazandığınız puanlar.',
    },
    issue: {
      title: 'Sorun detayı',
    },
    result: {
      title: 'Bildirim sonucu',
    },
  },

  categories: {
    pothole: 'Çukur',
    sidewalk: 'Bozuk kaldırım',
    drainage: 'Tıkalı rögar / su birikintisi',
    streetlight: 'Arızalı sokak lambası',
    road_sign: 'Hasarlı / eksik tabela',
    fallen_tree: 'Devrilmiş ağaç / dal',
    garbage: 'Kaçak döküm / taşan çöp',
    graffiti: 'Grafiti / vandalizm',
    other: 'Diğer altyapı sorunu',
  } satisfies Record<CategoryId, string>,

  severity: {
    1: 'Kozmetik',
    2: 'Hafif',
    3: 'Orta',
    4: 'Ciddi',
    5: 'Tehlikeli',
  } satisfies Record<Severity, string>,

  status: {
    open: 'Açık',
    in_progress: 'Çalışma sürüyor',
    resolved: 'Çözüldü',
    dismissed: 'Kapatıldı',
  } satisfies Record<IssueStatus, string>,

  verdict: {
    accepted: 'Bildiriminiz alındı',
    merged: 'Mevcut bir bildirime eklendi',
    rejected: 'Bildirim kabul edilmedi',
  } satisfies Record<ReportVerdict, string>,

  rejectReason: {
    not_infrastructure: 'Fotoğrafta bir altyapı sorunu göremedik. Sorunu kadrajın ortasına alarak tekrar deneyin.',
    blurry: 'Fotoğraf bulanık ya da karanlık. Biraz yaklaşıp gün ışığında tekrar çekin.',
    unsafe_content: 'Bu fotoğraf bildirim için uygun değil.',
    not_a_real_photo: 'Ekran görüntüsü veya çizim kabul edilmiyor. Sorunun yerinde çekilmiş bir fotoğrafını gönderin.',
    low_confidence: 'Fotoğraftan emin olamadık. Farklı bir açıdan tekrar deneyin.',
  } satisfies Record<RejectReason, string>,

  pipelineStages: {
    upload: 'Fotoğraf yükleniyor',
    analyze: 'Fotoğraf inceleniyor',
    dedupe: 'Yakındaki bildirimlerle karşılaştırılıyor',
    priority: 'Öncelik hesaplanıyor',
  },

  common: {
    loading: 'Yükleniyor…',
    retry: 'Tekrar dene',
    back: 'Geri',
    points: (n: number) => `${n} puan`,
    reports: (n: number) => `${n} bildirim`,
    errorGeneric: 'Bir sorun oluştu. Bağlantınızı kontrol edip tekrar deneyin.',
    severityOf: (n: number) => `Şiddet ${n}/5`,
    priorityOf: (n: number) => `Öncelik ${n}/100`,
  },

  dev: {
    title: 'GELİŞTİRİCİ DURUMU',
    modeMock: 'Örnek veri (mock) modu: backend gerekmiyor',
    modeHttp: (url: string) => `Backend: ${url}`,
    openIssues: (n: number) => `${n} açık sorun yüklendi`,
    reporterId: (id: string) => `Cihaz kimliği: ${id}`,
    openSampleIssue: 'Örnek sorun detayını aç',
    previewResult: 'Sonuç ekranını önizle',
  },
} as const;

export function categoryLabel(id: CategoryId): string {
  return tr.categories[id] ?? tr.categories.other;
}
