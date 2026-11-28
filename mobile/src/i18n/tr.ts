/**
 * All user-facing text (Turkish). Screens never hard-code strings. Write uppercase text directly:
 * never call toUpperCase()/toLowerCase() on Turkish text (i/İ, ı/I).
 */
import type { CategoryId, IssueStatus, RejectReason, ReportVerdict, Severity } from '@/api/types';

export const tr = {
  appName: 'CivicLens',

  tabs: { home: 'Ana sayfa', map: 'Harita', reports: 'Bildirimlerim' },

  home: {
    fallbackPlace: 'Mahallen',
    openCount: (n: number) => `${n} açık sorun`,
    points: (n: number) => `${n} puan`,
    heroTitle: 'Bir sorun mu gördün?',
    heroBody: 'Fotoğrafını çek, konumu onayla. Gerisini biz hallederiz.',
    heroAction: 'Fotoğraf çek',
    nearby: 'Yakınında',
    seeMap: 'Haritada gör',
    mine: 'Son bildirimlerin',
    seeAll: 'Tümü',
  },

  map: {
    filters: { all: 'Tümü', high: 'Ciddi', medium: 'Orta', low: 'Hafif' },
    report: 'Sorun bildir',
    locate: 'Konumuma git',
    open: 'Detaylar',
    empty: 'Bu filtrede açık sorun yok.',
  },

  report: {
    title: 'Yeni bildirim',
    close: 'Kapat',
    photoStep: 'Fotoğraf',
    photoHint: 'Sorunu kadrajın ortasına al. Gün ışığında daha iyi sonuç verir.',
    takePhoto: 'Fotoğraf çek',
    fromGallery: 'Galeriden seç',
    change: 'Değiştir',
    locationStep: 'Konum',
    locating: 'Konum alınıyor…',
    locationDenied: 'Konum izni olmadan bildirimin yeri belirlenemez.',
    allowLocation: 'İzin ver',
    accuracy: (m: number) => `±${Math.round(m)} m doğruluk`,
    noteStep: 'Not',
    optional: 'isteğe bağlı',
    notePlaceholder: 'Örn. otobüs durağının hemen önünde',
    send: 'Gönder',
    cameraDenied: 'Kamera izni verilmedi. Galeriden bir fotoğraf seçebilirsin.',
  },

  analyzing: {
    title: 'İnceleniyor',
    body: 'Fotoğrafın yapay zekâ ile kontrol ediliyor. Birkaç saniye sürer.',
    stages: ['Fotoğraf yükleniyor', 'Sorun tanımlanıyor', 'Yakındaki bildirimler kontrol ediliyor', 'Öncelik belirleniyor'],
    failed: 'Bildirim gönderilemedi. Bağlantını kontrol edip tekrar dene.',
    retry: 'Tekrar dene',
    back: 'Geri dön',
  },

  result: {
    accepted: { title: 'Bildirimin alındı', body: 'Belediyenin iş listesine eklendi. Durumu buradan takip edebilirsin.' },
    merged: {
      title: 'Komşuların da görmüş',
      body: (others: number) =>
        others === 1
          ? 'Bu sorunu senden önce 1 kişi bildirdi. Bildirimin önceliğini yükseltti.'
          : `Bu sorunu senden önce ${others} kişi bildirdi. Bildirimin önceliğini yükseltti.`,
    },
    rejected: { title: 'Bu fotoğrafı kullanamadık' },
    category: 'Sorun',
    severity: 'Şiddet',
    tracking: 'Takip no',
    analysis: 'Analiz',
    analysedIn: (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} sn'de incelendi`,
    pointsLabel: 'Puan',
    points: (n: number) => `+${n} puan`,
    follow: 'Takip et',
    done: 'Tamam',
    retake: 'Tekrar çek',
    cancel: 'Vazgeç',
  },

  issue: {
    title: 'Sorun',
    status: 'Durum',
    reports: 'Bildiren',
    reportsValue: (n: number) => `${n} kişi`,
    firstSeen: 'İlk bildirim',
    priority: 'Öncelik',
    priorityValue: (n: number) => `${n} / 100`,
    distance: 'Uzaklık',
    timeline: 'Durum',
    steps: ['Bildirildi', 'İnceleniyor', 'Ekip yönlendirildi', 'Çözüldü'],
    dismissed: 'Belediye bu bildirimi kapattı.',
    aiNote: 'Yapay zekâ değerlendirmesi',
    confidence: (n: number) => `%${Math.round(n * 100)} güven`,
    fixPreview: 'Onarılmış hali',
    fixPreviewNote: 'Yapay zekâ önizlemesi, gerçek fotoğraf değildir.',
    seenToo: 'Ben de gördüm',
  },

  reports: {
    title: 'Bildirimlerim',
    summary: (points: number, badges: number) => `${points} puan · ${badges} rozet`,
    filters: { all: 'Tümü', open: 'Açık', resolved: 'Çözülen' },
    emptyTitle: 'Henüz bildirimin yok',
    emptyBody: 'Sokakta bir sorun gördüğünde fotoğrafını çek. Belediyeye iletilir, sen de takip edersin.',
    emptyAction: 'İlk bildirimini yap',
    emptyFilter: 'Bu filtrede bildirimin yok.',
    rejected: 'Kabul edilmedi',
    badges: 'Rozetler',
    badgeText: {
      first_report: 'İlk bildirimini yaptın.',
      watcher: '5 yeni sorun bildirdin.',
      confirmer: '3 mevcut sorunu teyit ettin.',
    } as Record<string, string>,
  },

  categories: {
    pothole: 'Çukur',
    sidewalk: 'Bozuk kaldırım',
    drainage: 'Tıkalı rögar',
    streetlight: 'Arızalı sokak lambası',
    road_sign: 'Hasarlı tabela',
    fallen_tree: 'Devrilmiş ağaç',
    garbage: 'Taşan çöp',
    graffiti: 'Grafiti',
    other: 'Diğer sorun',
  } satisfies Record<CategoryId, string>,

  severity: {
    1: 'Kozmetik',
    2: 'Hafif',
    3: 'Orta',
    4: 'Ciddi',
    5: 'Tehlikeli',
  } satisfies Record<Severity, string>,
  severityA11y: (s: number) => `Şiddet ${s} / 5`,

  status: {
    open: 'Açık',
    in_progress: 'Çalışma sürüyor',
    resolved: 'Çözüldü',
    dismissed: 'Kapatıldı',
  } satisfies Record<IssueStatus, string>,

  verdict: {
    accepted: 'Bildirimin alındı',
    merged: 'Mevcut bildirime eklendi',
    rejected: 'Kabul edilmedi',
  } satisfies Record<ReportVerdict, string>,

  rejectReason: {
    not_infrastructure: 'Fotoğrafta bir altyapı sorunu göremedik. Sorunu kadrajın ortasına alarak tekrar dene.',
    blurry: 'Fotoğraf bulanık ya da karanlık çıktı. Biraz yaklaşıp gün ışığında tekrar çek.',
    unsafe_content: 'Bu fotoğraf bildirim için uygun değil.',
    not_a_real_photo: 'Ekran görüntüsü veya çizim kabul edilmiyor. Sorunun yerinde çekilmiş bir fotoğrafını gönder.',
    low_confidence: 'Fotoğraftan emin olamadık. Farklı bir açıdan tekrar dene.',
  } satisfies Record<RejectReason, string>,

  common: {
    loading: 'Yükleniyor…',
    retry: 'Tekrar dene',
    back: 'Geri',
    errorGeneric: 'Bir sorun oluştu. Bağlantını kontrol edip tekrar dene.',
    reports: (n: number) => `${n} bildirim`,
  },
} as const;

export function categoryLabel(id: CategoryId): string {
  return tr.categories[id] ?? tr.categories.other;
}
