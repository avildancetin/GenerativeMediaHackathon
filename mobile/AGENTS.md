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
- Every report entry opens the **camera directly** (camera only, never the gallery: no old or generated photos), then the form.
- Map: flat camera, pins only; a pin opens `components/map/issue-sheet.tsx`, an in-screen bottom sheet
  (half height, drag down to close, swipe sideways to page; the map follows). Native formSheet was
  tried and rendered blank in Expo Go: do not switch back without testing on device.
- Home: full-bleed hero map (`components/map/hero-map.tsx`) fading into the page, count as headline.
- "Ben de gördüm" joins without a photo (`hooks/use-join-issue.ts`, proposed confirm endpoint).

- Ground `#F3F2EF`, ink `#141414`, hairline-separated lists, no card grids, no nested boxes.
- **Report entry**: emerald-tinted liquid-glass "Bildir" capsule top-right of Home, Map and Bildirimlerim
  (`components/report-button.tsx`) → our own camera screen `app/report/camera.tsx` (expo-camera; no system
  "Retake / Use Photo", no gallery) → form.
- **Glass** (`components/glass.tsx`, expo-glass-effect) only for controls floating over imagery (map, Home hero).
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
| `/` (tab) | `src/app/(tabs)/index.tsx` | Ana sayfa: place, map card of open issues, nearby issues, my recent reports |
| `/map` (tab) | `src/app/(tabs)/map.tsx` | Harita: public map; a pin opens the issue bottom sheet |
| `/reports` (tab) | `src/app/(tabs)/reports.tsx` | Bildirimlerim: my reports with status |
| `/report/camera` | `src/app/report/camera.tsx` | Our camera (first step of every report) |
| `/report` | `src/app/report/index.tsx` | Report form with the photo in place |
| `/report/analyzing` | `src/app/report/analyzing.tsx` | Submits and shows the four pipeline stages on the centre line |
| `/report/result` | `src/app/report/result.tsx` | Verdict + ticket (tracking number, severity) |
| `/issue/[id]` | `src/app/issue/[id].tsx` | Issue detail: photo, title, severity, process tracker, details; "Ben de gördüm" joins without a photo (hidden on own issue) |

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

`localhost` on a phone is the phone itself, so always use a LAN IP or tunnel URL. `EXPO_PUBLIC_*`
values are bundled into the app: never put a key there. Restart `expo start` after editing `.env`.

## Stack (verified 2026-11-28)

- Expo SDK 58 (`expo@58.1.0`), Expo Router (`NativeTabs`), React Native 0.88, React 19.3, TS 6.
- Installed, all work in Expo Go: `expo-image-picker`, `expo-location`, `react-native-maps`,
  `expo-image-manipulator`, `@react-native-async-storage/async-storage`.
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

## Done when

- [ ] Runs in Expo Go on both the iPhone and the Android phone.
- [ ] Photo → result screen in a few seconds against the real backend.
- [ ] Map shows open issues; a pin opens the issue sheet; my report shows up under Bildirimlerim.
- [ ] Rejected photo shows a friendly Turkish reason.
- [ ] No placeholders, no dev buttons, no API keys anywhere in this folder.
