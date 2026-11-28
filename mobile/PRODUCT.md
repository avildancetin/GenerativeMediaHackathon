# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Residents of Turkish cities. They see a pothole, a broken sidewalk, a blocked drain or a dead
streetlight while walking or getting out of a car, and want to report it in about 30 seconds with
one hand, then forget the app until they hear back. Municipality staff are NOT users of this app;
they work in a separate web dashboard (`dashboard/`).

## Product Purpose

Turn a phone photo into a useful municipal work item. Each photo goes through a fal vision pipeline
that verifies it, classifies the problem, estimates severity (1–5) and merges duplicates by location
and visual similarity. The citizen gets an instant verdict (accepted, merged into an existing report,
or rejected with a reason) and can follow the issue until it is fixed. Success: a report takes under
a minute, the verdict arrives in a few seconds, and citizens come back to report again.

## Positioning

Crowdsourcing replaces expensive sensor-equipped vehicle fleets (e.g. Cyvl). The AI pipeline is what
makes crowdsourced reports trustworthy: wrong categories, blurry photos and ten duplicates of one
pothole are handled before the municipality sees them. A duplicate report is not wasted: it raises
the issue's priority.

## Operating Context

Outdoors, often in sunlight, one-handed, short attention. Main flow: open app → photo → confirm
location → optional note → send → result in ~2–4 s. Secondary: a public map of open issues nearby,
issue detail with status, and the citizen's own reports with their status. Citizens sign in with
their phone number (SMS code) before reporting. Data comes from `backend/` (API contract in
`docs/API_CONTRACT.md`); an on-device mock is used only when asked for or when no backend address is
known, and the app then says so on screen.

## Capabilities and Constraints

- Expo SDK 58, React Native, Expo Router, runs in Expo Go on iOS and Android. One codebase.
- Native modules available: camera/gallery (expo-image-picker), location (expo-location), maps
  (react-native-maps: Apple Maps on iOS, Google Maps on Android), image resize, AsyncStorage.
- Categories: pothole, sidewalk, drainage, streetlight, road_sign, fallen_tree, garbage, other, public_property (damaged street furniture; replaced graffiti).
- Issue statuses: open, in_progress, resolved, dismissed. Verdicts: accepted, merged, rejected.
- No gamification: no points, badges, levels or leaderboards in the UI (user decision; the API's
  `pointsEarned` / `ReporterProfile` fields are ignored).
- No AI "after repair" preview, and the AI's assessment (rationale, confidence) is not shown to
  citizens: it is for the municipality. Citizens see category, severity and status only.

## Brand Commitments

- All user-facing text in Turkish.
- Light theme only; never dark mode.
- Name: "Mahal" (chosen by the team; "mahalle", the neighbourhood).
- Official public service, but not boring: citizens should enjoy using it.
- User-provided style reference: soft off-white background, thin geometric sans, generous
  whitespace, hairline-separated lists, black pill buttons, photos and avatars forward, segmented
  controls; coloured buttons are allowed. Style only, not a grid of widget cards.

## Evidence on Hand

No real photos, users, testimonials or municipal partners yet. Mock data has issues around
Vadistanbul (Sarıyer, İstanbul) with no photos. Do not invent partner municipalities, statistics
or user counts.

## Product Principles

1. Reporting is the hero: the camera is one tap away from everywhere.
2. Every report gets an answer: show the verdict and what happens next, never a silent submit.
3. Duplicates feel good: confirming a neighbour's report is a contribution, not a rejection.
4. Plain outcomes: show category, severity and status plainly; the AI's reasoning stays with the
   municipality.
5. Respect the moment: outdoors, one hand, seconds. Big targets, short copy.
