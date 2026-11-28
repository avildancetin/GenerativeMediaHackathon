// Every human-readable string the backend returns, in Turkish (tr-TR), in one place.
// Ids and enum values (pothole, open, not_infrastructure…) stay English: they are API keys.
// Mirrors the label tables in shared/src/index.ts.
import type { CategoryId, DirectorateId, IssueStatus, RejectReason, Severity } from './types.ts';

export const CATEGORY_TR: Record<CategoryId, string> = {
  pothole: 'Çukur',
  sidewalk: 'Bozuk kaldırım',
  drainage: 'Drenaj / su birikintisi',
  streetlight: 'Arızalı sokak lambası',
  road_sign: 'Hasarlı trafik levhası',
  fallen_tree: 'Devrilmiş ağaç',
  garbage: 'Çöp ve kaçak döküm',
  other: 'Diğer sorun',
  public_property: 'Hasarlı kent mobilyası',
};

export const DIRECTORATE_TR: Record<DirectorateId, string> = {
  fen_isleri: 'Fen İşleri Müdürlüğü',
  iski: 'İSKİ',
  destek_hizmetleri: 'Destek Hizmetleri Müdürlüğü',
  trafik: 'Trafik Müdürlüğü',
  park_bahce: 'Park ve Bahçeler Müdürlüğü',
  temizlik: 'Temizlik İşleri Müdürlüğü',
};

export const ROLE_TR = { citizen: 'Vatandaş', staff: 'Personel', coordinator: 'Koordinatör', admin: 'Yönetici' } as const;

export const STATUS_TR: Record<IssueStatus, string> = {
  open: 'Açık',
  in_progress: 'İşlemde',
  resolved: 'Çözüldü',
  dismissed: 'Geçersiz',
};

export const SEVERITY_TR: Record<Severity, string> = {
  1: 'Kozmetik',
  2: 'Küçük',
  3: 'Orta',
  4: 'Ciddi',
  5: 'Acil tehlike',
};

export const REJECT_TR: Record<RejectReason, string> = {
  not_infrastructure: 'Altyapı sorunu değil',
  blurry: 'Bulanık veya karanlık',
  unsafe_content: 'Uygunsuz içerik',
  not_a_real_photo: 'Gerçek fotoğraf değil',
  low_confidence: 'Emin olunamadı',
};

// ---- messages to the citizen (SubmitReportResponse.message)

export const REJECT_MESSAGE_TR: Record<RejectReason, string> = {
  not_infrastructure: 'Bu fotoğrafta bir sokak sorunu göremedik. Gün ışığında, daha yakından tekrar deneyin.',
  blurry: 'Fotoğraf çok bulanık ya da karanlık. Telefonu sabit tutup daha iyi ışıkta tekrar deneyin.',
  unsafe_content: 'Bu fotoğraf herkese açık haritada gösterilemez. Lütfen yalnızca sorunu fotoğraflayın.',
  not_a_real_photo:
    'Bu bir ekran görüntüsü, çizim ya da ekran fotoğrafı gibi görünüyor. Lütfen sorunun olduğu yerde fotoğraf çekin.',
  low_confidence: 'Sorunun ne olduğunu anlayamadık. Daha net bir fotoğraf çekin ya da kısa bir not ekleyin.',
};

export function acceptedMessageTr(category: CategoryId, severity: Severity): string {
  const what = CATEGORY_TR[category].toLocaleLowerCase('tr-TR');
  return severity >= 4
    ? `Teşekkürler! Bu sorunu (${what}) acil olarak işaretleyip belediyeye ilettik.`
    : `Teşekkürler! Bildirdiğiniz sorun (${what}) belediyenin listesine eklendi.`;
}

export function mergedMessageTr(reportCount: number): string {
  const others = reportCount - 1;
  return `Teşekkürler! ${others} komşunuz da bu sorunu bildirdi. Önceliğini artırdınız.`;
}

// ---- pipeline stage notes (shown on the dashboard)

export const NOTE_TR = {
  analyzed: (c: CategoryId, s: Severity) => `${CATEGORY_TR[c]}, şiddet ${s}`,
  rejected: (r: RejectReason) => `reddedildi: ${REJECT_TR[r]}`,
  analyzeFailed: (why: string) => `analiz başarısız: ${why}`,
  noneNearby: 'yakında açık sorun yok',
  matched: (id: string, m: number, conf: number) => `${id} ile eşleşti (${m} m, güven ${conf.toFixed(2)})`,
  noneSame: (n: number, best?: number) =>
    `yakında ${n} sorun var, hiçbiri aynı değil${best !== undefined ? ` (en yüksek güven ${best.toFixed(2)})` : ''}`,
  dedupeFailed: (n: number) => `karşılaştırma başarısız, yeni sorun olarak kaydedildi (yakında ${n} sorun)`,
  fixPreview: 'arka planda, yanıttan sonra',
};

export const ANALYSIS_FAILED_DESCRIPTION = 'Fotoğraf analiz edilemedi.';

// ---- push notifications to reporters when staff change an issue's status

export function pushTextTr(category: CategoryId, status: IssueStatus): { title: string; body: string } {
  const what = CATEGORY_TR[category].toLocaleLowerCase('tr-TR');
  switch (status) {
    case 'in_progress':
      return { title: 'Sorununuz işleme alındı 🚧', body: `Belediye, bildirdiğiniz sorun (${what}) üzerinde çalışmaya başladı.` };
    case 'resolved':
      return { title: 'Sorun çözüldü ✅', body: `Bildirdiğiniz sorun (${what}) çözüldü. Teşekkürler, +20 puan kazandınız!` };
    case 'dismissed':
      return { title: 'Bildiriminiz geçersiz sayıldı', body: `Belediye, bildirdiğiniz sorunu (${what}) inceledi ve geçersiz saydı.` };
    default:
      return { title: 'Bildiriminiz güncellendi', body: `Bildirdiğiniz sorunun (${what}) durumu: ${STATUS_TR[status]}.` };
  }
}

// ---- badges (ReporterProfile.badges)

export const BADGES_TR = {
  first: { id: 'first_report', label: 'İlk bildirim', emoji: '📸', description: 'İlk bildiriminizi gönderdiniz.' },
  spotter: { id: 'spotter', label: 'Gözcü', emoji: '🔍', description: '5 bildiriminiz kabul edildi.' },
  guardian: { id: 'guardian', label: 'Şehrin bekçisi', emoji: '🛡️', description: '20 bildiriminiz kabul edildi.' },
  confirmer: { id: 'confirmer', label: 'Doğrulayıcı', emoji: '🤝', description: 'Bir komşunuzun bildirdiği sorunu doğruladınız.' },
  fixer: { id: 'fixer', label: 'Çözüm getiren', emoji: '🛠️', description: 'Bildirdiğiniz bir sorun çözüldü.' },
  hazard: { id: 'hazard_hunter', label: 'Tehlike avcısı', emoji: '🚨', description: 'Şiddeti 5 olan bir tehlike bildirdiniz.' },
} as const;

// ---- API errors ({ error }) shown to users

export const ERR = {
  photoTooLarge: (mb: number) => `Fotoğraf çok büyük (en fazla ${mb} MB). Lütfen cihazda küçültün.`,
  expectedMultipart: '"photo" dosyası içeren multipart/form-data bekleniyor.',
  photoRequired: '"photo" alanı (dosya) zorunludur.',
  unsupportedType: (t: string) => `Desteklenmeyen fotoğraf türü "${t}". JPEG veya PNG kullanın.`,
  badLatLng: '"lat" ve "lng" geçerli WGS84 koordinatları olmalıdır.',
  pipelineFailed: 'Fotoğraf şu anda işlenemedi. Lütfen tekrar deneyin.',
  reportNotFound: 'Bildirim bulunamadı.',
  issueNotFound: 'Sorun bulunamadı.',
  userNotFound: 'Kullanıcı bulunamadı.',
  badEnum: (field: string, allowed: readonly string[]) => `${field} şunlardan biri olmalıdır: ${allowed.join(', ')}`,
  badNear: 'near "enlem,boylam" biçiminde olmalıdır.',
  badStatusBody: (allowed: readonly string[]) => `İstek gövdesi { "status": ${allowed.map((s) => `"${s}"`).join(' | ')} } olmalıdır.`,
  badDates: 'from/to tarih olmalıdır (YYYY-AA-GG veya ISO).',
  fromAfterTo: 'from, to tarihinden önce olmalıdır.',
  unknownEventTypes: (t: string[]) => `bilinmeyen olay türü: ${t.join(', ')}`,
  // auth
  loginRequired: 'Önce giriş yapın (Authorization: Bearer <token>).',
  roleRequired: (roles: string[]) => `Bu işlem için gereken rol: ${roles.join(' veya ')}.`,
  invalidEmail: 'Geçerli bir e-posta adresi girin.',
  passwordTooShort: (n: number) => `Şifre en az ${n} karakter olmalıdır.`,
  emailTaken: 'Bu e-posta adresiyle bir hesap zaten var.',
  wrongCredentials: 'E-posta veya şifre hatalı.',
  tooManyAttempts: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.',
  emptyDisplayName: 'Adınızı girin (en az 2 karakter).',
  nameRequired: 'Devam etmek için önce adınızı girin.',
  loginToAct: 'Bunun için telefon numaranızla giriş yapın.',
  citizensOnly: 'Personel hesapları bildirim yapamaz; mobil uygulamada vatandaş olarak giriş yapın.',
  wrongCurrentPassword: 'Mevcut şifre hatalı.',
  cannotDemoteSelf: 'Kendi yönetici rolünüzü kaldıramazsınız.',
  notFoundRoute: (m: string, p: string) => `Böyle bir uç nokta yok: ${m} ${p}`,
  internal: 'Sunucu hatası.',
  badPushToken: 'expoPushToken geçerli bir Expo push token olmalıdır (ExponentPushToken[…]).',
  reporterIdRequired: 'Giriş yapılmadıysa reporterId zorunludur.',
  cannotConfirmClosed: 'Bu sorun kapatılmış; artık teyit edilemez.',
  badPhone: 'Geçerli bir cep telefonu numarası girin (ör. 0532 123 45 67).',
  codeTooSoon: (s: number) => `Yeni kod için ${s} saniye bekleyin.`,
  codeHourlyLimit: 'Bu numara için çok fazla kod istendi. Bir saat sonra tekrar deneyin.',
  codeWrong: 'Kod hatalı. Tekrar deneyin.',
  codeExpired: 'Kodun süresi doldu. Yeni kod isteyin.',
  codeTooManyTries: 'Çok fazla hatalı deneme. Yeni kod isteyin.',
  staffUseEmail: 'Belediye personeli panele e-posta ve şifreyle giriş yapar.',
  noPasswordForPhoneAccount: 'Bu hesap telefonla giriş yapar; şifresi yoktur.',
  badReturnReason: (allowed: readonly string[]) => `"reason" şunlardan biri olmalı: ${allowed.join(', ')}.`,
  badDirectorate: (allowed: readonly string[]) => `"directorate" şunlardan biri olmalı: ${allowed.join(', ')}.`,
  staffNeedsDirectorate: 'Personel hesabı için bir birim (müdürlük) seçilmeli.',
  cannotAssignClosed: 'Kapanmış (çözülmüş veya geçersiz) bir sorun bir birime gönderilemez.',
  notYourDirectorate: 'Bu sorun sizin biriminize atanmamış.',
  staffCannotDismiss: 'Personel bir sorunu geçersiz sayamaz; bunu koordinatör yapar.',
  cannotReturnClosed: 'Kapanmış bir sorun geri gönderilemez.',
  notAssigned: 'Bu sorun henüz bir birime atanmamış.',
  cannotEditSelf: 'Kendi hesabınızın rolünü değiştiremez veya hesabınızı silemezsiniz.',
  cannotEditAdmin: 'Yönetici hesabı bu şekilde değiştirilemez.',
  citizenNoPassword: 'Vatandaşlar telefonla giriş yapar; şifreleri yoktur.',
  citizenRoleChange: 'Vatandaş hesabının rolü değiştirilemez.',
  singleAdmin: 'Sistemde tek bir yönetici olabilir; yeni yönetici eklenemez.',
  notYourAccount: 'Bu hesabı yönetme yetkiniz yok.',
  roleNotYours: (allowed: readonly string[]) =>
    allowed.length ? `Bu rolü atayamazsınız. İzin verilen: ${allowed.map((r) => ROLE_TR[r as keyof typeof ROLE_TR] ?? r).join(', ')}.` : 'Rol değiştirme yetkiniz yok.',
  citizenRoleNotAllowed: 'Vatandaş hesapları telefonla girişte otomatik açılır; buradan yalnızca personel veya yönetici eklenir.',
};
