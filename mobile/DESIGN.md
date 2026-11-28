---
name: CivicLens (citizen app)
description: A calm, pale street with one roadworks sign on it. Report a street problem in seconds, then watch it move.
colors:
  ground: "#F3F2EF"
  surface: "#FFFFFF"
  sunken: "#E9E8E4"
  hairline: "#DEDCD7"
  ink: "#141414"
  ink-pressed: "#2E2E2E"
  muted: "#62605B"
  faint: "#6F6D67"
  road: "#A9A69F"
  action: "#0F7B54"
  action-pressed: "#0A6542"
  on-action: "#FFFFFF"
  on-ink: "#FFFFFF"
  red: "#D23A2A"
  amber: "#C97A00"
  green: "#2F7D4E"
typography:
  display:
    fontFamily: "Urbanist_400Regular, Urbanist, sans-serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: "34px"
    letterSpacing: "-0.5px"
  title:
    fontFamily: "Urbanist_300Light, Urbanist, sans-serif"
    fontSize: "26px"
    fontWeight: 300
    lineHeight: "32px"
    letterSpacing: "-0.4px"
  headline:
    fontFamily: "Urbanist_400Regular, Urbanist, sans-serif"
    fontSize: "21px"
    fontWeight: 400
    lineHeight: "26px"
    letterSpacing: "-0.3px"
  body:
    fontFamily: "Urbanist_400Regular, Urbanist, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "23px"
  body-medium:
    fontFamily: "Urbanist_500Medium, Urbanist, sans-serif"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: "23px"
  label:
    fontFamily: "Urbanist_600SemiBold, Urbanist, sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "20px"
  sub:
    fontFamily: "Urbanist_400Regular, Urbanist, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: "20px"
  meta:
    fontFamily: "Urbanist_500Medium, Urbanist, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: "17px"
    letterSpacing: "0.1px"
  figure:
    fontFamily: "Urbanist_600SemiBold, Urbanist, sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20px"
    letterSpacing: "0.6px"
    fontFeature: "tnum"
rounded:
  tile: "14px"
  panel: "24px"
  hero: "28px"
  pill: "999px"
spacing:
  "0.5": "4px"
  "1": "8px"
  "1.5": "12px"
  "2": "16px"
  "2.5": "20px"
  "3": "24px"
  "4": "32px"
  "5": "40px"
  "6": "48px"
  gutter: "20px"
components:
  button-action:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-action-pressed:
    backgroundColor: "{colors.action-pressed}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-ink-pressed:
    backgroundColor: "{colors.ink-pressed}"
  button-quiet:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-quiet-pressed:
    backgroundColor: "{colors.hairline}"
  button-small:
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  button-disabled:
    backgroundColor: "{colors.sunken}"
    textColor: "{colors.faint}"
  segmented-track:
    backgroundColor: "{colors.sunken}"
    rounded: "{rounded.pill}"
    padding: "4px"
  segmented-option-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "44px"
  issue-row:
    textColor: "{colors.ink}"
    height: "76px"
  issue-thumb:
    backgroundColor: "{colors.sunken}"
    rounded: "{rounded.tile}"
    size: "52px"
  ticket:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "8px 20px 4px"
  issue-sheet:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "8px 16px 16px"
    height: "212px"
  report-accessory-lens:
    backgroundColor: "{colors.action}"
    textColor: "{colors.on-action}"
    rounded: "{rounded.pill}"
    size: "36px"
  map-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
  map-count-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  map-locate-control:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.action}"
    rounded: "{rounded.tile}"
    size: "48px"
  input-note:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.tile}"
    padding: "16px"
    height: "96px"
---

# Design System: CivicLens (citizen app)

## Overview

**Creative North Star: "The Roadworks Sign on a Quiet Street"**

The app is a pale, calm street: an off-white ground, ink type, hairline rows and a lot of air. On that street stands exactly one bright thing, a emerald sign that says "report it". It lives in the native tab bar's bottom accessory, so it is one tap away on every tab without occupying any page. Everything a citizen does other than reporting or sending is set in black pills and plain rows, so the emerald never has to compete. The second idea comes from the road itself: lane markings. Severity is five painted dashes, progress and status are a centre line whose travelled stretch is solid paint and whose road ahead is still dashed.

Density is low and one-handed. Screens are a single column inside a 20px gutter, type is large (17px body, 28px display), every target is at least 44pt (48dp on Android), and lists are rows separated by hairlines, never a grid of cards. Depth is flat: surfaces sit on the ground by tone alone, and a shadow appears only on things that float over the map. The voice is a serious public service that is still pleasant to use: geometric type that never goes bold at large sizes, generous whitespace, no ornament, no game.

The user rejected a card grid of widgets ("style only, not widget cards"), points and badges, and a yellow report block on Home; the direction contract rejects the category default of a grey municipal form wizard with a blue header.

**Key Characteristics:**
- Warm off-white ground with white raised panels and a warm grey sunken tone; no borders on containers.
- One action colour (emerald with white text) for reporting and sending only; black pills for every other primary action.
- Report entry in the native tab bar bottom accessory, never as a block on a page.
- Urbanist throughout: regular display, light title, regular body, semibold labels.
- Road-marking signatures: five severity dashes and the dashed centre line.
- Hairline-separated lists, flat surfaces, shadows only over the map.
- Large pill and soft-rounded shapes (14 / 24 / 28 / pill).

## Colors

A near-neutral warm street palette with one saturated emerald sign and three quiet status colours.

### Primary
- **Signal Emerald** (action): the report and send action, and nothing else: the tab bar accessory's camera lens, "Gönder", "Ben de gördüm", "Tekrar çek", "Tekrar dene" on a failed analysis, the empty-state report pill on Bildirimlerim. It also marks the citizen's own position: the report location pin and the map's locate icon. Always carries white text (on-action, 5.6:1). Pressed state deepens to action-pressed.
- **Asphalt Ink** (ink): all text, the black pill for every non-reporting primary action ("Takip et", "Detayları gör"), the selected map marker, the verdict mark, travelled centre-line paint, and severity dashes 1 to 3. Pressed state lifts to ink-pressed.

### Neutral
- **Pale Asphalt Ground** (ground): every screen background, the tab bar, sticky footers.
- **Paper White** (surface): raised panels on the ground and over the map: the result ticket, the Home map card, the issue sheet, the map count chip and locate control, the note input, round icon buttons.
- **Kerb Grey** (sunken): thumbnail tiles, empty severity dashes, the segmented track, quiet pills, disabled pills, photo and map placeholders, pressed map controls.
- **Hairline** (hairline): the 0.5px row dividers, the ticket's perforation dashes, the sheet grabber, the empty photo frame's dashed outline, quiet-pill pressed fill.
- **Muted Kerb** (muted): secondary text and sub-lines, section text actions, the accessory hint, inactive segmented labels (6.1:1 on ground).
- **Faint Kerb** (faint): meta, placeholders, inactive tab labels and icons, chevrons, disabled text, dismissed status (4.8:1 on ground).
- **Unpainted Line** (road): the dashed road ahead on the centre line and its empty step nodes (3:1 on ground, non-text only).

### Status
- **Hazard Red** (red): severity 4 to 5 (dashes, marker dot, severity word, the "serious nearby" line on Home) and rejected reports.
- **Works Amber** (amber): in-progress status.
- **Resolved Green** (green): resolved status and accepted verdicts.

### Named Rules
**The One Sign Rule.** Emerald means "report or send" (and, as a small mark, the citizen's own place on the map) and nothing else. If a emerald fill does not start or submit a report, it is wrong. Every other primary action is an ink pill; secondary actions are quiet pills.

**The Colour Is Never Alone Rule.** Status and severity always carry a non-colour reading: status is a dot plus its word, severity is the count of filled dashes (plus a word where there is room). Red appears only for severity 4 to 5 and rejection.

## Typography

**Display Font:** Urbanist Regular (400)
**Title Font:** Urbanist Light (300)
**Body Font:** Urbanist Regular (400), Medium (500)
**Label Font:** Urbanist SemiBold (600)

**Character:** One geometric sans with a full Turkish set, kept modest in size and never heavy at large sizes so the street stays quiet; semibold only where a word must act (buttons, tabs, figures). Text renders only through the `AppText` variants.

### Hierarchy
- **Display** (400, 28/34px, -0.5px): one per screen, the screen's title (the neighbourhood name on Home, "Bildirimlerim", "İnceleniyor", the verdict).
- **Title** (300, 26/32px, -0.4px): a secondary large title: the issue name on detail, empty-state titles.
- **Headline** (400, 21/26px, -0.3px): section heads ("Yakınında", "Konum", "Not"), the open-issue count on the Home map card, the issue name in the map sheet and on the ticket.
- **Body** (400, 17/23px): running copy and the note input; **Body Medium** (500) for row titles and the current lane step.
- **Label** (600, 16/20px): pill and tab labels, text actions, the accessory title, the map count chip; 15px inside small pills and segmented controls.
- **Sub** (400, 15/20px): the second line of a row.
- **Meta** (500, 13/17px, +0.1px): status words, step details, timing notes, the accessory hint, the sheet's "1 / 5" position.
- **Figure** (600, 15/20px, +0.6px, tabular figures): tracking numbers on the ticket.

### Named Rules
**The Quiet Title Rule.** Large sizes never go above Regular (400): display is Regular, title is Light, both with negative tracking. Size carries hierarchy, weight does not.

**The No Kicker Rule.** No small label sits above a heading. A qualifier goes inline after the head ("Not  isteğe bağlı"), never as an eyebrow.

## Layout

Single column, 20px side gutter on every screen, on a 4pt spacing grid (steps 4, 8, 12, 16, 20, 24, 32, 40, 48). Screen content stacks with large gaps between groups: 32px on Home, in the report form and issue detail, 24px on My reports and the result. Inside a group, 4 to 12px. Scroll content ends with 96px bottom padding so the tab bar, its accessory or a sticky footer never covers the last row.

Primary actions sit at the bottom: the report form, result and issue detail pin their pills in a ground-coloured footer at the thumb's reach, stacked full width with 8px between them. Home opens on the neighbourhood name in display, a full-width map card of open issues (176px map, then the count and "Haritayı gör"), then the "Yakınında" list and recent reports. The report action is not on the page.

The map is full-bleed with a flat, top-down camera (no pitch, no 3D buildings, muted base map on iOS) and no filter. Floating controls sit inside the gutter: the open-issue count chip top left, the locate control top right. Tapping a pin raises the issue sheet from the bottom, 12px above the safe-area inset; tapping the empty map or swiping down puts it away. Native tabs already include the tab bar and accessory in the bottom safe-area inset, so no extra overlap is added on top of it.

Navigation is the platform's native tab bar (three sections: Ana sayfa, Harita, Bildirimlerim) with the report accessory above it. Reporting is an action, not a tab. Photos are 4:3 at full width; a missing photo becomes a 16:9 sunken tile with the category symbol.

## Elevation & Depth

Flat by default. Surfaces are told apart by tone: paper white on pale ground, kerb grey sunken into it, with hairlines between rows and no borders on containers. The Home map card is a white panel on the ground with no shadow. Shadows exist only for things floating over the map, where tone alone cannot separate a control from map tiles.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 2px 6px rgba(20,20,20,0.06), 0 12px 32px rgba(20,20,20,0.10)`): the map's count chip, locate control and issue sheet.
- **Thumb lift** (`box-shadow: 0 1px 3px rgba(20,20,20,0.10)`): the white thumb of the segmented control, so the selected option reads as raised out of its sunken track.

### Named Rules
**The Map-Only Float Rule.** A shadow means "this floats over the map". Nothing on the ground casts one; issue markers carry none either (Android snapshots marker views and drops shadows).

## Shapes

Soft, large, rounded. Four radii only: tile (14px) for thumbnails, the location map box, the note input and the square locate control; panel (24px) for the ticket, the Home map card and the issue sheet; hero (28px) for full-width photos; pill (fully round) for every button, the count chip, the segmented track and thumb, the accessory lens, round icon buttons and map markers. Dashes are tiny rounded bars (radius half their thickness). Lane-step nodes are rounded squares (3px radius), echoing road studs rather than dots. The empty photo frame is a 2px dashed hairline outline, the one dashed border in the system. Row dividers are 0.5px hairlines that start after the thumbnail, never full bleed.

## Components

### Buttons
Big, round, confident; colour says what kind of action it is.
- **Shape:** full pill, 56px tall large (24px side padding), 44px small (16px side padding, 15px label). Optional leading platform icon (18px / 15px) with 8px gap.
- **Action:** emerald with white label, only for reporting and sending.
- **Ink:** black with white label, every other primary action ("Takip et", "Detayları gör").
- **Quiet:** kerb grey with ink label, secondary actions ("Tamam", "Değiştir", "Yol tarifi").
- **Pressed:** fill shifts one step (action-pressed, ink-pressed, hairline). **Disabled:** sunken fill, faint label.

### Report Accessory (signature)
The roadworks sign, in the native tab bar's bottom accessory on every tab. Regular placement: a 36px emerald "lens" disc with a white camera, the "Sorun bildir" label with a muted meta hint beneath, and a faint chevron; pressed drops to 60% opacity. Inline placement (folded into the tab bar while scrolling): a 24px lens and a short label, centred. Both open the report form straight into the camera.

### Severity Dashes (signature)
Five road-marking dashes. Small: 9×4px, 3px gaps, beside rows and in the issue sheet. Large: 22×6px, 5px gaps, on issue detail. Filled dashes are ink, or red at severity 4 to 5; empty dashes are sunken. Accessible label states the value.

### Lane Steps (signature)
A vertical road centre line threading steps. Nodes are 12px rounded squares with a 2px ring: filled with the accent when done, ground with an accent ring when current (the running stage), ground with a road-grey ring when to-do. Every stretch between nodes is the same 56px long, so the lane never jumps as it fills: travelled stretches are a solid 4px line, the road ahead is four 4×11px road-grey dashes. During analysis the current stretch paints itself dash by dash, cutting straight to filled under Reduce Motion. Labels are body (to-do, muted) or body-medium (done and current, ink), with optional meta detail. Used for analysis progress and issue status.

### Ticket (result)
The verdict receipt. A paper-white panel (panel radius) with the photo thumbnail (64px, tile radius) and title, a perforation row of 6×2px hairline dashes, then label/value fact rows (52px, hairline-divided): severity dashes with their word, and the tracking number in the figure style. No points line.

### Lists (Issue Row)
Hairline rows, not cards. 76px minimum: 52px thumbnail (photo, or category symbol on a sunken tile), body-medium title and muted sub line, trailing element (severity dashes, status label, chevron). The hairline sits under the text column only and is dropped on the last row. Pressed: 60% opacity. Fact rows on detail screens follow the same pattern at 52px with a muted label left and value right.

### Home Map Card
One white panel (panel radius, clipped): a 176px static, non-interactive map with a dot per open issue (an 18px white ring around a 10px dot, red when severe), then a footer with the count in headline, an optional red "serious nearby" sub line, and a "Haritayı gör" label with chevron. The whole card is one button to the map tab; pressed drops to 70% opacity.

### Issue Sheet (map)
A 212px paper-white panel with Float, inset by the gutter, rising 280ms ease-out from the bottom when a pin is tapped. A 36×5px hairline grabber, a 72px thumbnail beside the category in headline with its "1 / 5" position in meta and a two-line sub description, a facts row (small dashes, severity word, distance · reports · age, status label), then a small ink "Detayları gör" pill (flexes) and a small quiet "Yol tarifi" pill. Pages horizontally through open issues ordered nearest first; swipe down past 80px (or fast) or tap the map to dismiss (200ms ease-in).

### Map Controls
- **Count chip:** a 44px white pill with Float: an 8px dot and the open-issue count in label.
- **Locate control:** a 48px white square (tile radius) with Float and a 20px emerald locate icon; pressed fills sunken.

### Segmented Control
Sunken pill track with 4px inset, options 44pt (48dp on Android) tall, active option a white thumb with thumb lift; labels 15px semibold, ink active, muted inactive. Used on Bildirimlerim.

### Status Label
A 7px dot plus the status word in meta: open is ink dot with muted word, in progress amber, resolved green, dismissed faint, rejected red.

### Inputs / Fields
The note field is a paper-white box on the ground, tile radius, 16px padding, 96px minimum height, body type, faint placeholder. No border at rest. No designed focus state ships yet; it relies on the platform caret.

### Navigation
Native tabs (NativeTabs): ground background, inactive icons and labels faint in Urbanist Medium, selected ink in Urbanist SemiBold, Android indicator in sunken. SF Symbols on iOS, Material Symbols on Android, outline at rest and filled when selected. The report accessory sits above the tabs. Modal screens close with a 44px white round button.

### Map Markers
A 26px white disc with a 1px soft ring and a 10px dot (red when severe, ink otherwise). The selected issue becomes a 32px ink pill with a ringed dot and the category name in meta. The citizen's chosen report location is a 28px emerald disc with a 3px white ring and a white core.

## Do's and Don'ts

### Do:
- **Do** reserve emerald (#0F7B54, always with white text) for starting or sending a report; use ink pills for every other primary action and quiet pills for secondary ones.
- **Do** keep the report entry in the tab bar bottom accessory, reachable from every tab.
- **Do** separate list items with 0.5px hairlines starting after the thumbnail; drop the hairline on the last row.
- **Do** draw severity as five dashes and status as a dot plus a word, so neither relies on colour.
- **Do** use the centre line (solid travelled, dashed ahead) for any sequence of steps or status history.
- **Do** keep all spacing on the 4pt grid and every screen inside the 20px gutter.
- **Do** set display in Urbanist Regular and title in Urbanist Light with negative tracking, through `AppText` variants only.
- **Do** keep touch targets at least 44pt on iOS and 48dp on Android.
- **Do** pin primary actions in a ground-coloured footer at the bottom of task screens.

### Don't:
- **Don't** build card grids or widget tiles; the content is rows on the ground (the user's reference: "style only, not widget cards").
- **Don't** put a report block, banner or second report button on a page; the accessory is the entry.
- **Don't** use emerald for decoration, highlights, links or non-reporting actions.
- **Don't** show points, badges, scores or any other game layer.
- **Don't** put a shadow on anything that does not float over the map, and never on map markers.
- **Don't** put a small label or kicker above a heading.
- **Don't** add borders to containers; separate by tone, and by hairlines between rows.
- **Don't** introduce a dark theme or dark surfaces beyond ink pills and the selected map marker.
- **Don't** use red outside severity 4 to 5 and rejection.
- **Don't** tilt the map or show 3D buildings; the camera stays flat and top-down.
