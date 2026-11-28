# mobile/ — Mahal citizen app (Expo)

The product is called **Mahal**. The Expo `slug` stays `civiclens` (it is tied to the EAS project id for
push) and so do the on-device storage keys (`civiclens.*`), so existing sessions and saved reports survive.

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
  The headline count and the list below ("<mahalle> çevresinde") are the open issues within 1.5 km of
  the chosen place (or the citizen's position), not the whole city. "Haritada gör"
  opens the map on that place; the map's count chip counts only the issues on screen.
- "Ben de gördüm" joins without a photo (`hooks/use-join-issue.ts`, proposed confirm endpoint). Joined
  issues are stored with a timestamp (`lib/my-reports.ts`) and listed in Bildirimlerim like own reports.
- Result screen has a single "Tamam" (plus "Ayrıntıları gör"): following is automatic, no "Takip et".
- **Voice note** on the note step ("Sesle anlat" in the bottom-right corner of the note box,
  `components/voice-note.tsx`, expo-audio): up to 1 min,
  mono m4a → `POST /api/transcribe` (ElevenLabs Scribe on fal, via the backend) → the text is added to
  the note field and stays editable. The audio is not stored. Mock mode returns a fixed sentence.
- **Photo privacy**: the backend publishes a report photo only after its NSFW and face/plate-blur checks
  (seconds later, `issue.updated` `photo_ready`). Until then `report.photoUrl` / `issue.coverPhotoUrl`
  are "" (`photoStatus: "processing"`; `"withheld"` if a check failed). The result screen shows the
  local photo meanwhile; lists fall back to the category icon, the issue page to the map.
- Bottom sheets that must cover the tab bar use `components/sheet-modal.tsx` (RN Modal + drag to close).
- **Viewing is public, acting needs a citizen** (team decision against spam): the camera button and
  "Ben de gördüm" go through `requireCitizen()` (`lib/auth-flow.ts`); a guest is sent to sign-in and,
  for a report, continues into the camera afterwards. Bildirimlerim and Profil explain this to guests.
- **Sign-in** (`app/auth/`): number → SMS code → name (first time only, `PATCH /api/auth/me`, no swipe
  back). Offered once on first launch ("Şimdi değil"), later from Profil / Bildirimlerim or any gated
  action. Heroes in `components/auth-hero.tsx` (the user's illustrations, cropped to their drawn top,
  fading into the page): `problems` on the number step, `crews` on the code step, `park` on the name step.
  Session in SecureStore (`lib/auth.ts`); everything is credited to `user.id`.
- **Live**: one SSE connection (`lib/live.ts`, react-native-sse) to `/api/events`; screens call
  `useLiveRefresh(reload)`. Mock mode emits the same events locally. The server does not replay
  missed events, so a local `resync` event reloads every screen when the app returns to the
  foreground, when the connection reopens and when a push notification arrives while the app is open.
- **Loading** never shows "Yükleniyor…": screens show grey placeholders in the shape of what is coming
  (`components/skeleton.tsx`: `SkeletonList` rows, `Bone` blocks pulsing together under `SkeletonGroup`).
- **Push** (`lib/push.ts`): registered right after sign-in (citizens with a name only; anonymous = 401),
  unregistered on sign-out; a tap opens the issue. Needs an EAS project id (`npx eas init`); skipped without one and
  in Expo Go on Android (no remote push there).

- Ground `#F3F2EF`, ink `#141414`, hairline-separated lists, no card grids, no nested boxes.
- **Report entry**: the camera button in the middle of the tab bar (`lib/start-report.ts`) → our own camera screen `app/report/camera.tsx` (expo-camera; no system
  "Retake / Use Photo", no gallery; full-bleed preview, no aiming frame, no tray: the controls float
  on the image over a soft bottom shade, like the phone's own camera: zoom disc (about 2×, for a problem
  across the road), white-ringed emerald shutter, torch disc; after the shot "Sorun net görünüyor mu?"
  with "Yeniden çek" / "Fotoğrafı kullan" in the same place) → location → details.
- **Glass** (`components/glass.tsx`, expo-glass-effect) only for controls floating over imagery (map, Home hero).
  Every floating capsule (Geri, Şimdi değil, status, step label, place chip) is liquid glass; only the
  camera screen's use `solid` / opaque white, because glass flips light/dark over the live camera image.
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
| `/auth` | `src/app/auth/index.tsx` | Sign-in step 1: mobile number, "Kod gönder" |
| `/auth/verify` | `src/app/auth/verify.tsx` | Step 2: 6-digit SMS code, auto-verifies, resend countdown |
| `/auth/name` | `src/app/auth/name.tsx` | Step 3, first sign-in only: "Adın ne?" |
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

## Backend (default) and mock mode

The app talks to the **real backend by default**. With `EXPO_PUBLIC_API_URL` empty it uses the
laptop that runs `expo start` (its LAN address from Expo, port 8787), so a backend running on the
same laptop needs no config. Photo URLs the backend builds with `localhost` are rewritten to that
address (`api/http.ts`). The chosen address is logged at start: `[api] backend http://…`.

Run the backend from this repo's `backend/` (it is on `main`). For the shared demo data, put the
team's `DATABASE_URL` in `backend/.env` so the phone and the dashboard read the same database;
without it the backend uses a local JSON file only this laptop sees.

```bash
cd backend && cp .env.example .env && npm install && npm run dev
```

Only run `npm run seed` on an empty or throwaway database: it replaces all reports and issues.
With `expo start --tunnel` or `--localhost` the backend address cannot be guessed: set
`EXPO_PUBLIC_API_URL`. When the app runs on mock data it shows an orange strip at the bottom of every
screen saying so.

In the backend's dev SMS mode the login code is random: it is printed in the backend console.
A backend elsewhere (another laptop, a tunnel): set `EXPO_PUBLIC_API_URL` in `mobile/.env`.

Offline mock data (`src/api/mock`, same `Api` interface, SMS code `123456`): `EXPO_PUBLIC_USE_MOCK=true`.
Steer a mock report with keywords in the note field (same as the backend's mock pipeline):

- category: `çukur`, `kaldırım`, `rögar`, `lamba`, `tabela`, `ağaç`, `çöp`, `bank` / `grafiti` (kent mobilyası; English works too);
  no keyword → random category
- rejected: `selfie`, `bulanık`, `ekran görüntüsü`, `nsfw`, `emin değil`
- merged: send a second report of the same category from the same spot (open issue within 40 m)

Verified against Vildan's backend (`backend/api-mock-pipeline`, mock pipeline, JSON store): issues,
issue detail, submit (multipart), `GET /api/reports?reporterId=` for Bildirimlerim, seed photos.
Live updates (SSE) verified too: a staff status change shows on an open issue page without reload.
Phone login (start → verify → PATCH me) and `POST /api/issues/:id/confirm` verified against the
backend too. Mock mode accepts SMS code `123456`; the backend's dev mode makes a random code (sent as
`devCode`; the code screen shows it under the instructions, and the backend logs it).

`localhost` on a phone is the phone itself, so always use a LAN IP or tunnel URL. `EXPO_PUBLIC_*`
values are bundled into the app: never put a key there. Restart `expo start` after editing `.env`.

## Stack (verified 2026-11-28)

- Expo SDK 58 (`expo@58.1.0`), Expo Router (headless `expo-router/ui` tabs), React Native 0.88, React 19.3, TS 6.
- Installed, all work in Expo Go: `expo-image-picker`, `expo-location`, `react-native-maps`,
  `expo-image-manipulator`, `@react-native-async-storage/async-storage`, `react-native-sse`,
  `expo-secure-store`, `react-native-svg`, `expo-notifications` (remote push: iOS only in Expo Go),
  `expo-audio` (voice note; microphone permission text in `app.json`).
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
- Keep maps from re-rendering while they are dragged: `IssueMap` and `PinMap` are `memo` with a
  stable `initialCamera` (state) and stable handlers (`useCallback`, latest state via a ref). A parent
  update per region change (count chip, pin lift) used to reach the native map mid-gesture.
- Do one-time map work in `onMapReady` behind a ref. The report pin step has no swipe-back gesture
  (iOS 26 content swipe competes with horizontal drags on the map). On iOS the native map stops
  receiving pan and pinch in the report flow's modal stack, and later the Harita tab's map stopped
  moving too (cause not pinned down; no map code had changed). So `PinMap` and `IssueMap` take no gestures themselves:
  `map/use-map-gestures.ts` is a PanResponder layer on top that reads one-finger drags and two-finger
  pinches and moves the camera with `setCamera` (Web Mercator: 360 / (256 · 2^zoom) degrees per point).
  A short touch is a tap: `IssueMap` matches it to the nearest pin on screen (`pointForCoordinate`,
  30 pt) or treats it as a tap on the empty map. Marker `onPress` is not used.
- The stored session is checked at launch (`verifySession()`, GET /api/auth/me): a token the backend
  does not know (e.g. made in mock mode) is dropped. A failed submit says why (401 → sign in,
  403 without a name → name step, any other HTTP error → the backend's own message, no answer →
  "Sunucuya ulaşılamadı" with the address in dev builds). Submit times out after 90 s.
- The global `fetch` is Expo's (SDK 52+): FormData parts must be Blob-like. React Native's
  `{ uri, name, type }` file descriptor fails with "Unsupported FormDataPart implementation"; the photo
  is sent as `new File(uri)` from expo-file-system (`api/http.ts`), the browser preview sends a Blob.
- `lib/push.ts` loads expo-notifications lazily (never at module load): the root layout imports it,
  and a native module failing there leaves Expo Router with no initial state at launch.

## Done when

- [ ] Runs in Expo Go on both the iPhone and the Android phone.
- [ ] Photo → result screen in a few seconds against the real backend.
- [ ] Map shows open issues; a pin opens the issue sheet; my report shows up under Bildirimlerim.
- [ ] Rejected photo shows a friendly Turkish reason.
- [ ] No placeholders, no dev buttons, no API keys anywhere in this folder.
