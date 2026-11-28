# mobile/ — Citizen app (Expo)

Owner: **Kamil Berkay Çetin** (@kbc0). Read the root `AGENTS.md` first. Only edit files inside `mobile/`.

## Who uses it

Residents, on the street, one hand, a few seconds of attention: snap → send → clear result.
The app should feel like a **trustworthy public service**, not a game.

## Product rules (decided by the team)

- **UI language: Turkish.** Every user-facing string lives in `src/i18n/tr.ts`; screens never
  hard-code text. Informal "sen" address throughout.
- **Light theme only, never dark mode.** `app.json` has `"userInterfaceStyle": "light"`.
- **Must work on both iPhone and Android** (we demo on both). Test every screen on both in Expo Go.
- Product truth for design work: `PRODUCT.md`. Visual direction contract: `.impeccable/surfaces/src-app.md`.
  Design work goes through the Impeccable skill (`/impeccable`); read both files first.

## Visual system (shipped)

- **No gamification** (no points, badges) and **no AI assessment / AI preview** shown to citizens.
- Every report entry opens the **camera directly** (camera only, never the gallery: no old or generated photos).
  Report flow, three steps; `FlowHeader` (components/flow-steps.tsx): back/close on the left, a
  text-only "Adım n/3 · …" capsule on the right: photo (shoot + confirm on the camera screen) →
  location (map moves under a fixed pin; pin more than `MAX_PIN_DISTANCE_M` = 100 m from the phone's
  GPS cannot be confirmed) → note + "Belediyeye bildir".
- Tab bar (`components/app-tabs.tsx`, expo-router/ui headless tabs, same on every platform): floating
  white bar with Ana sayfa, Harita, [emerald camera button set into the bar], Bildirimlerim, Profil.
  The camera button is the only report entry. Scrolling screens pad their end with `useTabBarSpace()`.
- Map: flat camera, pins only; a pin opens `components/map/issue-sheet.tsx`, an in-screen bottom sheet
  (half height, drag down to close, swipe sideways to page; the map pans to follow but never changes
  the citizen's zoom). The sheet pages only through the issues on screen when it opened, so the count
  chip and the number of cards agree; swiping past the last card wraps to the first. Its height fits
  the content and clears the tab bar's camera button (`useTabBarClearance()`). Native formSheet was
  tried and rendered blank in Expo Go: do not switch back without testing on device.
- Home: the hero map (`components/map/hero-map.tsx`) is fixed behind the scroll view and runs under the
  status bar; the page scrolls up over it. The glass place chip opens `components/place-picker.tsx`
  (İl | İlçe fields, search, neighbourhood list; demo data in `lib/locations.ts`, choice in `lib/place.ts`;
  each district has an approximate centre used until/unless the geocoder resolves the neighbourhood).
  The list below is "<mahalle> çevresinde" (open issues within 1.5 km of the chosen place). "Haritada gör"
  opens the map on that place; the map's count chip counts only the issues on screen.
- "Ben de gördüm" joins without a photo (`hooks/use-join-issue.ts`, proposed confirm endpoint). Joined
  issues are stored with a timestamp (`lib/my-reports.ts`) and listed in Bildirimlerim like own reports.
- Result screen has a single "Tamam" (plus "Ayrıntıları gör"): following is automatic, no "Takip et".
- Bottom sheets that must cover the tab bar use `components/sheet-modal.tsx` (RN Modal + drag to close).
- **Sign-in** (`app/auth/`): optional, phone + SMS code, name and number on one screen, 6-box code
  screen with SMS autofill; offered once on first launch ("Şimdi değil" closes it), later from Profil.
  Hero `components/auth-hero.tsx`: the illustrated neighbourhood with pinned problems
  (`assets/images/auth-hero.webp`, the user's image cropped to its drawn top), fading into the page;
  the code screen adds an incoming-SMS card on top.
  Session in SecureStore (`lib/auth.ts`); signed in, reports are credited to `user.id`.
- **Live**: one SSE connection (`lib/live.ts`, react-native-sse) to `/api/events`; screens call
  `useLiveRefresh(reload)`. Mock mode emits the same events locally.
- **Push** (`lib/push.ts`): permission asked after the first accepted report or after sign-in, never
  on launch; a tap opens the issue. Needs an EAS project id (`npx eas init`); skipped without one and
  in Expo Go on Android (no remote push there).

- Ground `#F3F2EF`, ink `#141414`, hairline-separated lists, no card grids, no nested boxes.
- **Report entry**: the camera button in the middle of the tab bar (`lib/start-report.ts`) → our own camera screen `app/report/camera.tsx` (expo-camera; no system
  "Retake / Use Photo", no gallery) → location → details.
- **Glass** (`components/glass.tsx`, expo-glass-effect) only for controls floating over imagery (map, Home hero).
  `solid` for controls over a moving image (camera, report steps, issue hero): liquid glass flips light/dark there.
- **Emerald `#0F7B54`** marks send / join actions ("Gönder", "Ben de gördüm", "Tekrar çek"). Every other primary action is a **black pill**; secondary is `quiet`.
- Severity = five road-marking dashes (`SeverityDashes`): ink, red at 4–5. Status = dot + word (`StatusLabel`).
- Signature: the road centre line (`LaneSteps`) for analysis progress and issue status; travelled = solid paint.
- Type: Urbanist. Screen title = `display` (SemiBold 30), big in-screen statements = `title` (Light 26),
  section titles = `headline` (SemiBold 18), loaded in `app/_layout.tsx`; use `AppText` variants only.
- Tokens in `src/constants/theme.ts`: `Space` (4 pt grid), `Gutter` 20, `Radius` 14 / 24 / 28 / pill.
  Shadows (`Float`) only for things floating over the map.
- Never put a small label/kicker above a heading. Touch targets ≥ 44 pt (iOS) / 48 dp (Android).

## Routes

| Route | File | Screen |
| ----- | ---- | ------ |
| `/` (tab) | `src/app/(tabs)/index.tsx` | Ana sayfa: hero map under the status bar, place picker, open count, issues around the chosen place |
| `/map` (tab) | `src/app/(tabs)/map.tsx` | Harita: public map; a pin opens the issue bottom sheet |
| `/profile` (tab) | `src/app/(tabs)/profile.tsx` | Profil: account (or anonymous id + sign-in), own counts, neighbourhood, permissions, how it works, sign out |
| `/reports` (tab) | `src/app/(tabs)/reports.tsx` | Bildirimlerim: my reports and joined issues, filter tabs with counts, mini process line per row |
| `/auth` | `src/app/auth/index.tsx` | Sign-in: name + mobile number, "Kod gönder" |
| `/auth/verify` | `src/app/auth/verify.tsx` | 6-digit SMS code, auto-verifies, resend countdown |
| `/report/camera` | `src/app/report/camera.tsx` | Step 1: our camera, then confirm the still ("Yeniden çek" / "Fotoğrafı kullan") |
| `/report/location` | `src/app/report/location.tsx` | Step 2: fixed pin over a movable map, address, distance check |
| `/report/details` | `src/app/report/details.tsx` | Step 3: optional note, photo + place summary, "Belediyeye bildir" |
| `/report/analyzing` | `src/app/report/analyzing.tsx` | Submits; the photo and a four-step checklist |
| `/report/result` | `src/app/report/result.tsx` | Photo with verdict badge, rows (issue, severity, tracking number), "Tamam" |
| `/issue/[id]` | `src/app/issue/[id].tsx` | Issue detail: photo (or map of the spot) as hero, page slides over it; severity, three numbers, Süreç, Konum; "Ben de gördüm" footer (hidden on own issue) |

Report hand-off state: `src/lib/report-session.ts`. "My reports" ids are kept on device (`src/lib/my-reports.ts`)
because the contract has no list endpoint.

## Run it

```bash
cd mobile && npm install
```

```bash
npx expo start
```

Install **Expo Go** (latest, SDK 58) on the phone. iPhone: scan the QR with the Camera app.
Android: scan it from inside Expo Go. If the venue Wi-Fi blocks phone ↔ laptop traffic:

```bash
npx expo start --tunnel
```

Other checks: `npm run typecheck`, `npx expo-doctor`. A browser preview (`npm run web`) works for
layout checks, but camera, GPS and maps only work on a phone.

## Mock mode (until Vildan's backend is up)

On by default. `src/api/mock` implements the same `Api` interface as the real client, in memory, with
~2 s fake pipeline latency. Steer a test report with keywords in the note field. These are **the same
keywords as the backend's mock mode**, so tests behave identically after switching:

- category: `çukur`, `kaldırım`, `rögar`, `lamba`, `tabela`, `ağaç`, `çöp`, `grafiti` (English works too);
  no keyword → random category
- rejected: `selfie`, `bulanık`, `ekran görüntüsü`, `nsfw`, `emin değil`
- merged: send a second report of the same category from the same spot (open issue within 40 m)

Switch to the real backend in `mobile/.env` (copy `.env.example`):

```
EXPO_PUBLIC_API_URL=http://<laptop-LAN-IP>:8787   # or the backend's tunnel URL
EXPO_PUBLIC_USE_MOCK=false
```

Verified against Vildan's backend (`backend/api-mock-pipeline`, mock pipeline, JSON store): issues,
issue detail, submit (multipart), `GET /api/reports?reporterId=` for Bildirimlerim, seed photos.
Live updates (SSE) verified too: a staff status change shows on an open issue page without reload.
Still missing on the backend (proposed, see `src/api/types.ts`): `POST /api/issues/:id/confirm`
("Ben de gördüm") and `POST /api/auth/phone/start` + `/verify` (SMS login). Until they exist, those
show a friendly error against the real backend; both work in mock mode (SMS code `123456`).

`localhost` on a phone is the phone itself, so always use a LAN IP or tunnel URL. `EXPO_PUBLIC_*`
values are bundled into the app: never put a key there. Restart `expo start` after editing `.env`.

## Stack (verified 2026-11-28)

- Expo SDK 58 (`expo@58.1.0`), Expo Router (headless `expo-router/ui` tabs), React Native 0.88, React 19.3, TS 6.
- Installed, all work in Expo Go: `expo-image-picker`, `expo-location`, `react-native-maps`,
  `expo-image-manipulator`, `@react-native-async-storage/async-storage`, `react-native-sse`,
  `expo-secure-store`, `react-native-svg`, `expo-notifications` (remote push: iOS only in Expo Go).
- Add packages only with `npx expo install <pkg>` (SDK-compatible versions), never plain `npm install`.
- `ios/` and `android/` are generated (Continuous Native Generation) and gitignored; configure native
  things in `app.json` only. iOS permission texts are already set there, in Turkish.

**Expo changes a lot between SDKs; do not trust memory or training data.** Before using an Expo / RN
API, read the versioned docs: `https://docs.expo.dev/versions/v58.0.0/` (append `.md` to any page for
markdown) or the index at `https://docs.expo.dev/llms.txt`.

## Gotchas

- **Never call `toUpperCase()` / `toLowerCase()` on Turkish UI text**: JS does not map i ↔ İ and
  ı ↔ I ("GELIŞTIRICI" instead of "GELİŞTİRİCİ"). Write uppercase strings directly in `tr.ts`.
- `react-native-maps` does not render on web. `components/map/issue-map.web.tsx` is a flat
  stand-in for layout checks only; judge the real map on a phone.
- Custom marker views are snapshotted: keep `tracksViewChanges` on until they render (see `IssuePin`).
- react-native-maps (Fabric) re-sends `initialRegion` / `region` / `camera` on every render and applies
  them before the view has a size (city-wide zoom, maps snapping back). Use a stable `initialCamera`
  (`streetCamera()` in `map/location-preview.tsx`) plus `setCamera` in `onMapReady`; move with `animateCamera`.

## Done when

- [ ] Runs in Expo Go on both the iPhone and the Android phone.
- [ ] Photo → result screen in a few seconds against the real backend.
- [ ] Map shows open issues; a pin opens the issue sheet; my report shows up under Bildirimlerim.
- [ ] Rejected photo shows a friendly Turkish reason.
- [ ] No placeholders, no dev buttons, no API keys anywhere in this folder.
