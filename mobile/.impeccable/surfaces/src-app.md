---
version: 1
slug: "src-app"
primary_target: "src/app"
related_targets: []
---

# Citizen app (all screens)

Scope: Home, Map, Report flow (photo+details, analysing, result), Issue detail, My reports. Mode: Operate.
Audience/task: a resident on the street reports a problem in ~30 s one-handed, then follows it.
Constraints: Turkish UI, light only, Expo (iOS + Android, native tabs, platform icons).
Pinned look (user's reference, quoted: "soft off-white, thin geometric type, black pill buttons, hairline lists; style only, not widget cards"; later: "farklı renkte butonlar da kullanabilirsin").

## Revisions

- Round 2 (user feedback): yellow replaced by emerald; report entry moved from the Home block to the
  tab bar bottom accessory; no points/badges; no AI preview or AI assessment for citizens; smaller
  titles; map rebuilt (flat camera, no filter, pin opens a swipeable bottom sheet, locate control).

- Round 3 (user feedback): emerald #0F7B54 replaces cobalt; the report accessory is a solid emerald
  capsule; map sheet rises above the accessory, attribution tucked under the tab bar; "Ben de gördüm"
  joins without a photo (proposed confirm endpoint); issue detail order: title, severity, process
  (full-width tracker), details; new reports empty state.

- Round 4 (user feedback): report entry is a green "Bildir" pill top-right of each main screen (iOS
  compose spot), camera opens directly, no gallery; map issue view is a native half-height bottom
  sheet with "Ben de gördüm" instead of directions; reports empty state shows nearby issues.

- Round 5 (user feedback): report entry redrawn as a camera shutter (Home viewfinder + top-right
  shutter); stronger title hierarchy; process tracker flush with the page (no card); reports empty
  state is a ghost ticket; native sheet given an explicit height (formSheet collapsed `flex: 1`).

- Round 6 (user feedback: "too plain"): own camera screen (expo-camera), keyboard-aware form, in-screen
  bottom sheet (native formSheet rendered blank), Home hero = full-bleed map with liquid-glass controls,
  report button = emerald-tinted liquid-glass capsule.
- Round 7: Home map runs under the status bar (fixed map behind the scroll view, glass chips just below
  the status bar); the place chip opens a neighbourhood picker sheet (İl | İlçe field pair, search,
  hairline list); analyzing = photo with a scan band + checklist; result = photo with a glass verdict
  badge, flush rows, one "Tamam" (the "Takip et" button is gone: following is automatic); map pin opens
  its own sheet page; Bildirimlerim rows carry a mini process line, joined issues ("Ben de gördüm")
  are listed with your reports without a separate tag; filter = text tabs with counts on a hairline.

- Round 8: report flow split into three steps (photo confirm on the camera, Uber-style pin placement
  with a 100 m on-the-spot check, note + "Belediyeye bildir"); camera controls in one glass tray with
  an aiming frame; no scan band on analyzing; Home drops the severity line and "Son bildirimlerin",
  list follows the chosen neighbourhood; map count = issues on screen; map sheet tracker titled "Süreç".
- Round 9: custom tab bar (four tabs + emerald camera button set into the bar, per the user's
  reference) replaces the per-screen "Bildir" capsules; Profil tab; the map sheet pages only through
  the issues on screen and panning no longer resets zoom; "Haritada gör" opens the chosen neighbourhood.
- Round 10: report progress = thin line across the top + plain "Adım n / 3" text; solid (non-adaptive)
  controls over the camera; map sheet wraps and hugs the tab bar; issue detail rebuilt as hero + page
  sliding over it with a three-number row; Süreç shows only the track and one meaning line; tab dot removed.
- Round 11: step indicator back to a top-right capsule, text only ("Adım 1/3 · Fotoğraf"); location
  address no longer flickers (jitter ignored, debounced geocoder, last address kept dimmed); sheet
  pages resolve their join action up front; map previews use a street-level camera instead of a region.
- Round 12: step label in ink; analyzing drops the pill on the photo (the checklist says it);
  issue detail keeps "Geri" and the status as two equal fixed capsules with a ground bar fading in
  behind them on scroll; all maps use a stable initial camera (street level, pin can move again).
- Round 13 (backend): phone + SMS sign-in screens on a dotted-city background fading into the page;
  live updates over SSE; push after the first report or sign-in; Profil shows the account.
- Round 14: the dotted background read as noise; sign-in now shows Turkey with city pins and two
  example report cards, the code screen an incoming-SMS card over the dimmed map.
- Round 15: sign-in = number → code → name on the user's illustrations; reporting and "Ben de gördüm"
  gated to signed-in citizens; floating capsules unified as liquid glass (camera excepted).

## Direction contract

THESIS: Reporting a street problem should feel like putting up a roadworks sign: one bright, unmistakable action on a calm, quiet street. Refuses the category default of a grey municipal form wizard with a blue header and a card grid.

OWN-WORLD: Off-white asphalt-pale ground (#F3F2EF), ink #141414, hairline rows. Emerald #0F7B54 with white text is the only "do it" colour (report, send). Black pills for every other primary action. Severity drawn as road-marking dashes (5 short bars) in ink, red only at 4–5. Urbanist, light display and regular body.

STORY: The citizen sees what is broken nearby, taps "Sorun bildir" in the tab bar accessory, photographs it, confirms where, sends, watches the analysis run along a dashed centre line, and gets a ticket-like verdict with a tracking number; later sees its status move.

FIRST VIEWPORT: Home: neighbourhood name (28 pt), a map card of open issues around the citizen with a count; the report action lives in the native tab bar accessory, not on the page (headline + black "Fotoğraf çek" pill) in the upper half; below, hairline list "Yakınında" with severity dashes on the right. Primary action: the yellow block.

FORM: pinned look + road-marking signature (grounded list position 3: roadworks signage and lane markings). seed:e7e17967eac588eb. Signature move: the dashed centre line, which fills segment by segment during analysis and draws issue status timelines.
Raises: from the boarding-pass challenger, every report carries a segmented receipt with a tracking number set in fixed-width figures; from the Crouwel challenger, one 4 pt spacing grid visibly held across every screen.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
