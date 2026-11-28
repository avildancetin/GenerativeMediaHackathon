/**
 * All user-facing text (Turkish). Screens never hard-code strings. Write uppercase text directly:
 * never call toUpperCase()/toLowerCase() on Turkish text (i/İ, ı/I).
 */
import type { CategoryId, IssueStatus, RejectReason, ReportVerdict, Severity } from '@/api/types';

export const tr = {
  appName: 'CivicLens',

  tabs: { home: 'Ana sayfa', map: 'Harita', reports: 'Bildirimlerim', profile: 'Profil' },

  home: {
    fallbackPlace: 'Mahallen',
    openCount: (n: number) => `${n} açık sorun`,
    seeMap: 'Haritada gör',
    nearby: 'Yakınında',
    nearbyIn: (place: string) => `${place} çevresinde`,
    emptyArea: 'Bu çevrede açık sorun yok. Bir sorun görürsen ilk bildiren sen ol.',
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
    shoot: 'Fotoğraf çek',
    torch: 'Işık',
    zoom: 'Yakınlaştır',
    close: 'Vazgeç',
    usePhoto: 'Fotoğrafı kullan',
    confirmQuestion: 'Sorun net görünüyor mu?',
    retake: 'Yeniden çek',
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

  flow: {
    steps: ['Fotoğraf', 'Konum', 'Not'],
    a11y: (n: number, total: number, label: string) => `Adım ${n} / ${total}: ${label}`,
    label: (n: number, total: number, label: string) => `Adım ${n}/${total} · ${label}`,
  },

  location: {
    title: 'Sorun tam olarak nerede?',
    body: 'Haritayı kaydırıp iğneyi sorunun üstüne getir.',
    fromYou: (distance: string) => `Konumundan ${distance} uzakta`,
    atYou: 'Tam bulunduğun yerde',
    tooFarTitle: 'İğne konumundan çok uzakta',
    tooFarBody: (max: number) => `Bildirim, sorunun yanındayken gönderilir. İğneyi ${max} m içine getir.`,
    resolving: 'Adres bulunuyor…',
    confirm: 'Konumu onayla',
    backToMe: 'Konumuma dön',
    locating: 'Konumun alınıyor…',
    denied: 'Bildirimin yerini doğrulamak için konum izni gerekiyor.',
    allow: 'Konuma izin ver',
    openSettings: 'Ayarları aç',
  },

  details: {
    title: 'Eklemek istediğin bir şey var mı?',
    body: 'Ekibin sorunu bulmasını kolaylaştıracak bir ayrıntı yazabilirsin. Boş bırakabilirsin.',
    send: 'Belediyeye bildir',
    editPhoto: 'Fotoğrafı değiştir',
    editPlace: 'Konumu değiştir',
  },

  voice: {
    start: 'Sesle anlat',
    stop: 'Bitir',
    recording: (time: string) => `Kaydediliyor · ${time}`,
    working: 'Yazıya dökülüyor…',
    denied: 'Sesle anlatmak için mikrofon izni gerekiyor.',
    openSettings: 'Ayarları aç',
    failed: 'Ses kaydı yazıya dökülemedi. Notu yazarak ekleyebilirsin.',
    empty: 'Ses anlaşılamadı. Tekrar dene ya da yaz.',
    hint: 'En fazla 1 dakika. Kayıt yazıya dökülür, ses saklanmaz.',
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
    sessionExpired: 'Oturumun geçersiz ya da süresi dolmuş. Tekrar giriş yapıp gönder.',
    unreachable: 'Sunucuya ulaşılamadı. Telefon ve bilgisayar aynı ağda mı, backend açık mı?',
    signIn: 'Giriş yap',
    nameMissing: 'Bildirim gönderebilmen için adını eklemen gerekiyor.',
    addName: 'Adını ekle',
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
    openIssue: 'Ayrıntıları gör',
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
    where: 'Konum',
    seenToo: 'Ben de gördüm',
    seenTooHint: 'Fotoğraf gerekmez. Önceliği yükseltir, süreci sen de takip edersin.',
    joined: 'Sen de bildirdin',
    reportedByYou: 'Bunu sen bildirdin',
    joinFailed: 'Kaydedilemedi, tekrar dene',
  },

  process: {
    heading: 'Süreç',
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
    emptyBody: 'Alttaki kamera düğmesiyle bir sorunu çektiğinde, takip numarası ve durumuyla bu listeye eklenir.',
    guestTitle: 'Bildirimlerin burada toplanır',
    guestBody: 'Sorun bildirmek ve bildirdiklerini takip etmek için telefon numaranla giriş yap.',
    emptyFilter: 'Bu filtrede bildirimin yok.',
    rejected: 'Kabul edilmedi',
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
    other: 'Diğer sorun',
    public_property: 'Hasarlı kent mobilyası',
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

  auth: {
    later: 'Şimdi değil',
    title: 'Telefonunla giriş yap',
    body: 'Numarana gelen kodla girersin; şifre yok. Haritayı herkes görebilir, sorun bildirmek için giriş gerekiyor.',
    reason: {
      report: 'Sorun bildirmek için önce giriş yap. Böylece her bildirimin arkasında gerçek bir kişi olur.',
      join: '“Ben de gördüm” demek için önce giriş yap. Böylece her desteğin arkasında gerçek bir kişi olur.',
    },
    phone: 'Cep telefonu',
    phonePlaceholder: '5XX XXX XX XX',
    send: 'Kod gönder',
    sending: 'Gönderiliyor…',
    privacy: 'Numaran yalnızca giriş ve durum bildirimleri için kullanılır, kimseyle paylaşılmaz.',
    codeTitle: 'Kodu gir',
    codeBody: (phone: string) => `${phone} numarasına gönderdiğimiz 6 haneli kodu yaz.`,
    devCode: (code: string) => `Demo: SMS servisi henüz bağlı değil, kodun ${code}.`,
    verifying: 'Doğrulanıyor…',
    resendIn: (s: number) => `Yeni kod ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} sonra istenebilir`,
    resend: 'Kodu tekrar gönder',
    changeNumber: 'Numarayı değiştir',
    nameTitle: 'Adın ne?',
    nameBody: 'Bildirimlerin bu adla belediyeye ulaşır.',
    name: 'Ad soyad',
    namePlaceholder: 'Adın ve soyadın',
    nameDone: 'Devam et',
    nameSaving: 'Kaydediliyor…',
    errorGeneric: 'Şu an giriş yapılamıyor. Bağlantını kontrol edip tekrar dene.',
    codeA11y: 'Doğrulama kodu',
  },

  profile: {
    title: 'Profil',
    stats: { reported: 'Bildirdiğin', joined: 'Katıldığın', resolved: 'Çözülen' },
    place: 'Mahallen',
    placeAuto: 'Konumuna göre',
    permissions: 'İzinler',
    camera: 'Kamera',
    location: 'Konum',
    granted: 'Açık',
    deniedState: 'Kapalı',
    ask: 'İzin ver',
    about: 'Nasıl çalışır?',
    aboutSteps: [
      'Fotoğrafın yapay zekâ ile kontrol edilir ve sorunun türü belirlenir.',
      'Aynı yerden gelen bildirimler tek bir sorunda birleştirilir; her yeni bildirim önceliği artırır.',
      'Belediye, sorunları öncelik sırasıyla ekiplere yönlendirir; durumu Bildirimlerim\'de görürsün.',
    ],
    version: (v: string) => `Sürüm ${v}`,
    signInTitle: 'Sorun bildirmek için giriş yap',
    signInBody: 'Haritayı ve sorunları herkes görebilir. Sorun bildirmek ve “Ben de gördüm” demek için telefon numaranla giriş yapman gerekiyor; böylece sahte bildirimlerin önüne geçiyoruz. Durum değişince sana da haber veririz.',
    guest: 'Misafir',
    guestLine: 'Giriş yapılmadı',
    noName: 'Adını ekle',
    nameMissing: 'Bildirim yapabilmen için adını eklemen gerekiyor.',
    addName: 'Adını ekle',
    signIn: 'Telefonla giriş yap',
    signOut: 'Çıkış yap',
    accountLine: (phone: string) => `${phone} · telefonla giriş`,
  },

  mockBanner: {
    forced: 'Çevrimdışı demo: bildirimler sunucuya gönderilmiyor (EXPO_PUBLIC_USE_MOCK=true).',
    no_backend_url: 'Sunucu adresi bulunamadı: bildirimler gönderilmiyor. mobile/.env içinde EXPO_PUBLIC_API_URL ayarlayın.',
  },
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
