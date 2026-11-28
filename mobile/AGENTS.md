# mobile/ — Citizen app (Expo)

Owner: **Person 3**. Read the root `AGENTS.md` first. Only edit files inside `mobile/`.

## Who uses it

Residents, on the street, one hand, a few seconds of attention. It has to be **fun and instant**:
snap → send → a satisfying result card. This is where people should enjoy the product.

## Responsibilities

- **Report flow**: take a photo (camera, fallback to gallery) → grab GPS → optional note → send to
  `POST /api/reports` → animated "analysing" state → result card:
  - accepted: category, severity, "+10 points"
  - merged: "7 neighbours reported this too, you raised its priority, +5"
  - rejected: friendly reason + "try again" (blurry, not infrastructure, …)
- **Map** of open issues around the user (public map), tap a pin to see photo and status.
- **Profile / gamification**: points, badges, my reports and their status
  (`GET /api/reporters/:reporterId`). Anonymous device id, no login.
- Optional: show the generative "after repair" preview on an issue when the backend provides it.

## Design guidelines

- Bright, friendly, big touch targets, playful micro-animations (Reanimated ships with the template).
- The wait for the pipeline is part of the experience: show stages ("checking photo… classifying…
  looking for duplicates…") instead of a spinner.
- Resize photos on device to ~1024 px before upload (faster pipeline, cheaper tokens).

## Stack (verified 2026-11-28)

- **Expo SDK 58** (`expo@58.1.0`), Expo Router with `NativeTabs`, React Native 0.88, React 19.3.
- In Expo Go, no native build needed: `expo-image-picker`, `expo-location`, `react-native-maps`,
  `@react-native-async-storage/async-storage` (for the anonymous reporter id).
- Always add packages with `npx expo install <pkg>` (picks SDK-compatible versions), never plain
  `npm install`.

**Expo changes a lot between SDKs; do not trust memory or training data.** Before using an Expo / RN
API, read the versioned docs: `https://docs.expo.dev/versions/v58.0.0/` (append `.md` to any page for
markdown) or the index at `https://docs.expo.dev/llms.txt`.

Scaffold without overwriting this file (the template ships its own AGENTS.md; its key points are
already merged above, so keep ours):

```bash
npx create-expo-app@latest mobile-tmp --template default
```

```bash
rm mobile-tmp/AGENTS.md && cp -rn mobile-tmp/. mobile/ && rm -rf mobile-tmp
```

```bash
cd mobile && npx expo install expo-image-picker expo-location react-native-maps @react-native-async-storage/async-storage
```

`ios/` and `android/` are generated (Continuous Native Generation) and gitignored; configure native
things in `app.json` only.

## Talking to the backend from a phone

`localhost` on the phone is the phone. Use `EXPO_PUBLIC_API_URL` in `mobile/.env`:

- Same Wi-Fi: `http://<laptop-LAN-IP>:8787` (venue Wi-Fi may block device-to-device traffic).
- Otherwise a tunnel on the backend laptop (e.g. `cloudflared tunnel --url http://localhost:8787`)
  and put the https URL here. Safest choice for the demo.

`EXPO_PUBLIC_*` values are bundled into the app: never put a key there.

## Working without the backend

Until the backend's mock mode is up, fake `POST /api/reports` with a 2 s delay and a fixture copied
from `docs/API_CONTRACT.md`, behind a single flag in the API client.

## Done when

- [ ] Runs in Expo Go on a real phone (`npx expo start`, scan QR).
- [ ] Photo → result card in a few seconds against the real backend.
- [ ] Map shows open issues; profile shows points after a report.
- [ ] Rejected photo shows a friendly reason.
- [ ] No API keys anywhere in this folder.
