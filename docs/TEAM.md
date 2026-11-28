# Ekip çalışma düzeni

Kurallar kısaca: herkes kendi klasöründe çalışır, ortak nokta yalnızca `docs/API_CONTRACT.md`
(ve onun kod hali `shared/`). Ayrıntılar kök `AGENTS.md` dosyasında.

## Roller

| Kişi | İsim | GitHub | Klasör | Sorumluluk |
| ---- | ---- | ------ | ------ | ---------- |
| 1 | Vildan | _@kullanıcı_ | `backend/`, `shared/` | API, fal vision pipeline, veri, seed, mock mod. Sözleşmenin bekçisi. fal kredileri ve `FAL_KEY` bu kişide. |
| 2 | Barış | _@kullanıcı_ | `dashboard/` | Belediye paneli: öncelik listesi, harita, detay, durum güncelleme, istatistik. Resmi ve sade UI. |
| 3 | Kamil Berkay Çetin | @kbc0 | `mobile/` | Vatandaş uygulaması (Expo): fotoğraf → anında sonuç, harita, puan/rozet. Ciddi, sade UI, sadece açık tema. |

**Ortak ürün kararları**

- Kullanıcıya görünen bütün metinler **Türkçe** (hedef: Türk belediyeleri ve vatandaşlar). Kod,
  yorumlar, commit mesajları ve README İngilizce kalır.
- Görsel dil **ciddi ve güven veren** bir kamu hizmeti tonunda. **Dark mode yok**, her iki uygulama
  da sadece açık temada çalışır.
- Demo cihazları: hem iPhone hem Android. Mobil uygulama ikisinde de Expo Go ile test edilir.

Ortak dosyalar (`README.md`, kök `AGENTS.md`, `.gitignore`, `.github/`): her değişiklik ayrı küçük PR.
Final README'yi tek kişi (öneri: Kişi 1) toparlar.

## İlk saat (herkes birlikte)

1. Repoyu klonla, kök `AGENTS.md` ve kendi klasörünün `AGENTS.md` dosyasını oku.
2. `docs/API_CONTRACT.md` üzerinden birlikte geçin: alan adları, kategori listesi, öncelik formülü.
   Gerekirse değiştirin, sonra **v1 olarak dondurun** (bundan sonra sadece ekleme).
3. Kişi 1: fal kuponunu yükle, API key oluştur, fal Agent'a `docs/PIPELINE.md` içindeki soruyu sor.
4. Herkes kendi klasörünü kendi `AGENTS.md` dosyasındaki komutla scaffold eder, ilk PR'ı açar.
5. Yukarıdaki tabloya isimleri ve GitHub kullanıcı adlarını yazın, `.github/CODEOWNERS` dosyasını açın.

## Kontrol noktaları

| # | Ne zaman | Hedef | Kim |
| - | -------- | ----- | --- |
| 0 | Başlangıç + 1 sa | Sözleşme v1 donduruldu, üç klasör scaffold edildi, `main` çalışıyor | herkes |
| 1 | Başlangıç + 3 sa | Backend mock modda ayakta; panel ve mobil fixture yerine gerçek (mock) API'ye bağlı | herkes |
| 2 | Gün 1 akşam | **Uçtan uca**: telefondan foto → gerçek fal pipeline → panelde görünüyor | herkes |
| 3 | Gün 2 öğlen | Dedup, red sebepleri, puanlar, seed verisi; UI cilası | herkes |
| 4 | Teslimden 2 sa önce | Özellik dondurma. Sadece bug fix + demo videosu + README | herkes |

Her kontrol noktasında 10 dakikalık senkron: ne bitti, ne engel, sözleşmede değişiklik var mı.

## Git akışı

```bash
git checkout main && git pull
```

```bash
git checkout -b mobile/report-flow
```

```bash
git add mobile/ && git commit -m "mobile: report flow with camera and GPS"
```

```bash
git pull --rebase origin main && git push -u origin mobile/report-flow
```

Sonra GitHub'da PR aç. Sadece kendi klasörünü değiştiriyorsa kendin merge edebilirsin.
`contract/*` PR'ları bir kişinin onayını bekler. `git add .` yerine `git add <klasörün>/` kullan:
başka klasöre yanlışlıkla dokunmayı engeller.

## Çakışmayı önleyen kurallar (özet)

- Klasör sahipliği: başkasının klasöründe değişiklik gerekiyorsa sahibine yaz, kendin yapma.
- Kökte `package.json` yok; her uygulamanın kendi lockfile'ı var. Kökte `npm install` çalıştırma.
- Sözleşme değişikliği = ayrı küçük PR + grupta duyuru. Alan silme / yeniden adlandırma yok.
- `FAL_KEY` sadece `backend/.env` dosyasında. Panel ve mobilde hiçbir key olmaz.
- Coding agent kullanıyorsan ona çalışacağı klasörü söyle; `AGENTS.md` / `CLAUDE.md` dosyaları onu
  orada tutar.

## Demo akışı (taslak, 5 dk sınırı)

1. Problem: Cyvl gibi araç filoları pahalı; vatandaşlar her sorunu zaten görüyor (30 sn).
2. Canlı: telefondan çukur fotoğrafı → 2–3 sn'de "kabul edildi, şiddet 4, +10 puan" (60 sn).
3. Aynı çukuru başka açıdan çek → "birleştirildi, 2 rapor" ve paneldeki öncelik artıyor (45 sn).
4. Selfie gönder → kibar red (15 sn).
5. Panel: sıralı liste, harita, durum güncelleme, ortalama gecikme ve rapor başı maliyet (60 sn).
6. **Hangi modeller ve neden** (`docs/PIPELINE.md` → Decisions tablosu) (60 sn).
7. Kapanış: maliyet karşılaştırması, sonraki adımlar (30 sn).

## Teslim kontrol listesi (kılavuzdan)

- [ ] Form: tally.so/r/ArBEEz, takım başına bir kez, mekânda duyurulan son tarihten önce.
- [ ] Repo **public** ve gizli pencerede açılıyor.
- [ ] README projeyi nasıl çalıştıracağını anlatıyor; repoda hiçbir API key yok.
- [ ] Demo videosu 5 dakika veya daha kısa (YouTube unlisted, Loom veya Drive), linki gizli pencerede açılıyor.
- [ ] Videoda kullanılan modeller ve seçilme sebepleri söyleniyor.
- [ ] Form açıklamasında: ne yapıyor, hangi problemi çözüyor, hangi modeller/araçlar.
