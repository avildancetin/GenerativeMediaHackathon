# mobile/ — Citizen app (Expo)

Owner: **Kamil Berkay Çetin** (@kbc0). Read the root `AGENTS.md` first. Only edit files inside `mobile/`.

## Who uses it

Residents, on the street, one hand, a few seconds of attention: snap → send → clear result.
The app should feel like a **trustworthy public service**, not a game.

## Product rules (decided by the team)

- **UI language: Turkish.** Every user-facing string lives in `src/i18n/tr.ts`; screens never
  hard-code text. Map API enums (category, status, verdict, reject reason) to labels there instead of
  showing backend text.
- **Light theme only, never dark mode.** `app.json` has `"userInterfaceStyle": "light"`; do not read
  `useColorScheme()`. All colours come from `src/constants/theme.ts`.
- **Serious visual tone:** neutral, slightly cool greys and one ink colour (`Colors.ink`) for text and
  primary actions. Only two signal colours exist, both for severity: amber (medium) and red (high);
  low severity is grey (`severityTier()` + `TierColors`). Severity is always colour **and** text.
- **Typography:** Public Sans (made for government interfaces, full Turkish glyphs), loaded in
  `app/_layout.tsx`. Use `AppText` variants only; never set `fontWeight` (custom fonts pick weight by
  family, see `Fonts`).
- **Must work on both iPhone and Android** (we demo on both). Test every screen on both in Expo Go.

## Design rules (Impeccable anti-slop checklist, applied)

The UI follows the [Impeccable](https://impeccable.style/slop) anti-pattern catalog. In practice:

- Floating surfaces over the map: `Elevation.floating` shadow and **no border**. In-page cards: a
  hairline border and **no shadow**. Never both on one surface.
- No cards inside cards, no small label above a heading, no glassmorphism/blur panels, no gradients,
  no pulsing dots, no bounce/elastic motion, no emoji in UI, no decorative icons.
- Radius scale is `Radius` (8 / 12 / 18); keep big radii for big surfaces only.
- Scrolling rows get the same inset as their container (no content flush against the edge).
- Group by spacing: tighter inside a group than between groups.
- Copy says one thing once, in plain Turkish. No marketing tone.

## Status

Structure, navigation, theme, Turkish strings and the data layer (with an offline mock) are in place.
**Harita is designed** (v1, awaiting device feedback). The other screens are placeholders with a
"YAPILACAK" card listing what they will contain.

Harita: full-bleed map (iOS Apple Maps `mutedStandard` + 3D buildings at 45° pitch; Android Google
Maps with a light grey style; POIs hidden), one floating header with the severity filter, quiet pins
that turn into an ink pill when selected, a swipeable card per issue synced with the map, and a
locate button. Files: `src/app/(tabs)/index.tsx`, `src/components/map/*`.
`TabBarOverlap` in `theme.ts` is an estimate: tune it after checking the bottom spacing on both phones.

| Route | File | Screen |
| ----- | ---- | ------ |
| `/` (tab) | `src/app/(tabs)/index.tsx` | Harita: open issues around the user |
| `/report` (tab) | `src/app/(tabs)/report.tsx` | Bildir: camera → GPS → note → submit |
| `/profile` (tab) | `src/app/(tabs)/profile.tsx` | Profil: points, badges, my reports |
| `/issue/[id]` | `src/app/issue/[id].tsx` | Sorun detayı (stack screen) |
| `/result` | `src/app/result.tsx` | Bildirim sonucu (modal) |

## Layout

```
src/
  app/                 Expo Router routes only (every file is a screen)
    _layout.tsx        root Stack, forced light theme, Turkish header titles
    (tabs)/            the three tabs
  api/
    index.ts           exports `api` = mock or real client (screens only import this)
    types.ts           mirror of docs/API_CONTRACT.md (swap for @shared later)
    http.ts            real backend client
    mock/              offline backend: seed issues around Vadistanbul, fake pipeline
  components/          AppText, Screen, Card, Button, Icon, Placeholder, DevStatus, app-tabs(.web)
    map/               IssueMap (+ .web stand-in), IssueMarker, IssueCard, MapHeader
  constants/theme.ts   colours, severity/status colours, spacing, radius, typography
  hooks/               use-async (data loading), use-user-location (permission + position)
  i18n/tr.ts           all Turkish strings + enum → label maps
  lib/
    config.ts          EXPO_PUBLIC_* env
    photo.ts           resize to 1024 px + JPEG before upload
    reporter-id.ts     anonymous device id (AsyncStorage)
    format.ts          distance ("120 m", "1,2 km") and age ("6 gün önce")
```

Navigation: native tab bar on iOS/Android (`components/app-tabs.tsx`, SF Symbols on iOS via `sf`,
Material Symbols on Android via `md`); `app-tabs.web.tsx` is only a browser fallback.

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
- `DevStatus` (now on Profil) and the "önizle" buttons are development aids: remove before the demo.

## Done when

- [ ] Runs in Expo Go on both the iPhone and the Android phone.
- [ ] Photo → result screen in a few seconds against the real backend.
- [ ] Map shows open issues; profile shows points after a report.
- [ ] Rejected photo shows a friendly Turkish reason.
- [ ] No placeholders, no dev buttons, no API keys anywhere in this folder.
