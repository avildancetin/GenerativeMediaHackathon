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

## Direction contract

THESIS: Reporting a street problem should feel like putting up a roadworks sign: one bright, unmistakable action on a calm, quiet street. Refuses the category default of a grey municipal form wizard with a blue header and a card grid.

OWN-WORLD: Off-white asphalt-pale ground (#F3F2EF), ink #141414, hairline rows. Signal yellow #FFD21F with black text is the only "do it" colour (report, send). Black pills for every other primary action. Severity drawn as road-marking dashes (5 short bars) in ink, red only at 4–5. Urbanist, light display and regular body.

STORY: The citizen sees what is broken nearby, taps the yellow action, photographs it, confirms where, sends, watches the analysis run along a dashed centre line, and gets a ticket-like verdict with a tracking number and points; later sees its status move.

FIRST VIEWPORT: Home: large light title with neighbourhood name, points pill top right; a full-width yellow report block (headline + black "Fotoğraf çek" pill) in the upper half; below, hairline list "Yakınında" with severity dashes on the right. Primary action: the yellow block.

FORM: pinned look + road-marking signature (grounded list position 3: roadworks signage and lane markings). seed:e7e17967eac588eb. Signature move: the dashed centre line, which fills segment by segment during analysis and draws issue status timelines.
Raises: from the boarding-pass challenger, every report carries a segmented receipt with a tracking number set in fixed-width figures; from the Crouwel challenger, one spacing grid (8 pt) visibly held across every screen.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
