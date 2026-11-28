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
    seriousNearby: (n: number) => `${n} tanesi ciddi`,
    viewfinderTitle: 'Bir sorun mu var?',
    viewfinderBody: 'Fotoğrafını çek, gerisini biz hallederiz.',
    nearbySummary: (open: number, serious: number) => (serious > 0 ? `${open} açık sorun · ${serious} tanesi ciddi` : `${open} açık sorun`),
    seeMap: 'Haritada gör',
    nearby: 'Yakınında',
    mine: 'Son bildirimlerin',
    seeAll: 'Tümü',
  },

  map: {
    openCount: (n: number) => `${n} açık sorun`,
    locate: 'Konumumu göster',
    open: 'Detayları gör',
    directions: 'Yol tarifi',
    empty: 'Yakında açık sorun yok.',
  },

  place: {
    title: { neighbourhood: 'Mahalle seç', district: 'İlçe seç', province: 'İl seç' },
    search: { neighbourhood: 'Mahalle ara', district: 'İlçe ara', province: 'İl ara' },
    useLocation: 'Konumumu kullan',
    noMatch: 'Eşleşen sonuç yok.',
    change: 'Mahalleyi değiştir',
    province: 'İl',
    district: 'İlçe',
    pick: 'Seç',
  },

  camera: {
    hint: 'Sorunu kadrajın ortasına al',
    shoot: 'Fotoğraf çek',
    torch: 'Flaş',
    permissionTitle: 'Kamera izni gerekiyor',
    permissionBody: 'Bildirim, sorunun yerinde çekilmiş bir fotoğrafıyla gönderilir.',
    allow: 'Kameraya izin ver',
    openSettings: 'Ayarları aç',
    webFallback: 'Bu önizlemede kamera yok.',
    openWeb: 'Fotoğraf seç (önizleme)',
  },

  sheet: {
    position: (n: number, total: number) => `${n} / ${total}`,
    details: 'Ayrıntılar',
  },

  report: {
    start: 'Sorun bildir: kamerayı aç',
    startShort: 'Bildir',
    title: 'Yeni bildirim',
    close: 'Kapat',
    photoStep: 'Fotoğraf',
    photoHint: 'Sorunu kadrajın ortasına al. Gün ışığında daha iyi sonuç verir.',
    takePhoto: 'Fotoğraf çek',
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
  },

  analyzing: {
    title: 'İnceleniyor',
    body: 'Fotoğrafın yapay zekâ ile kontrol ediliyor. Birkaç saniye sürer.',
    stages: ['Fotoğraf yükleniyor', 'Sorun tanımlanıyor', 'Yakındaki bildirimler kontrol ediliyor', 'Öncelik belirleniyor'],
    failed: 'Bildirim gönderilemedi. Bağlantını kontrol edip tekrar dene.',
    failedTitle: 'Gönderilemedi',
    failedShort: 'Bağlantı hatası',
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
    openIssue: 'Bildirimi aç',
    badge: { accepted: 'Alındı', merged: 'Birleştirildi', rejected: 'Kabul edilmedi' },
    done: 'Tamam',
    retake: 'Tekrar çek',
    cancel: 'Vazgeç',
  },

  issue: {
    title: 'Sorun',
    process: 'Süreç',
    details: 'Ayrıntılar',
    reports: 'Bildiren',
    reportsValue: (n: number) => `${n} kişi`,
    firstSeen: 'İlk bildirim',
    priority: 'Öncelik',
    priorityValue: (n: number) => `${n} / 100`,
    distance: 'Uzaklık',
    seenToo: 'Ben de gördüm',
    seenTooHint: 'Fotoğraf gerekmez. Önceliği yükseltir, süreci sen de takip edersin.',
    joined: 'Sen de bildirdin',
    reportedByYou: 'Bunu sen bildirdin',
    joinFailed: 'Kaydedilemedi, tekrar dene',
  },

  process: {
    stages: [
      { short: 'Bildirildi', title: 'Bildirildi', body: 'Bildirim belediyeye ulaştı.' },
      { short: 'İnceleniyor', title: 'İnceleniyor', body: 'Belediye bildirimi değerlendiriyor ve ekibe yönlendirecek.' },
      { short: 'Ekip sahada', title: 'Ekip sahada', body: 'Onarım ekibi bu sorun üzerinde çalışıyor.' },
      { short: 'Çözüldü', title: 'Çözüldü', body: 'Belediye sorunun giderildiğini bildirdi.' },
    ],
    dismissed: { title: 'Kapatıldı', body: 'Belediye bu bildirimi işlem yapmadan kapattı.' },
    a11y: (n: number, total: number, title: string) => `Süreç: ${total} aşamadan ${n}. aşama, ${title}`,
  },

  reports: {
    title: 'Bildirimlerim',
    filters: { all: 'Tümü', open: 'Açık', resolved: 'Çözülen' },
    emptyTitle: 'İlk bildirimin burada görünecek',
    emptyBody: 'Sağ üstteki Bildir ile bir sorunu çektiğinde, takip numarası ve durumuyla bu listeye eklenir.',
    emptyFilter: 'Bu filtrede bildirimin yok.',
    rejected: 'Kabul edilmedi',
    summary: (n: number, resolved: number) => (resolved > 0 ? `${n} bildirim · ${resolved} tanesi çözüldü` : `${n} bildirim`),
    joinedOn: (date: string) => `${date} tarihinde katıldın`,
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
