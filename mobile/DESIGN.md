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
  signal: "#FFD21F"
  signal-pressed: "#F2C200"
  on-signal: "#141414"
  on-ink: "#FFFFFF"
  red: "#D23A2A"
  amber: "#C97A00"
  green: "#2F7D4E"
typography:
  display:
    fontFamily: "Urbanist_300Light, Urbanist, sans-serif"
    fontSize: "40px"
    fontWeight: 300
    lineHeight: "44px"
    letterSpacing: "-1px"
  title:
    fontFamily: "Urbanist_300Light, Urbanist, sans-serif"
    fontSize: "30px"
    fontWeight: 300
    lineHeight: "36px"
    letterSpacing: "-0.6px"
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
  button-signal:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.on-signal}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "56px"
  button-signal-pressed:
    backgroundColor: "{colors.signal-pressed}"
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
  report-block:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.on-signal}"
    rounded: "{rounded.hero}"
    padding: "32px 24px 24px"
  segmented-track:
    backgroundColor: "{colors.sunken}"
    rounded: "{rounded.pill}"
    padding: "4px"
  segmented-option-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "44px"
  segmented-floating-track:
    backgroundColor: "{colors.surface}"
  segmented-floating-option-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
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
  map-panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "16px"
  points-pill:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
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

The app is a pale, calm street: an off-white ground, ink type, hairline rows and a lot of air. On that street stands exactly one bright thing, a signal-yellow sign that says "report it". Everything a citizen does other than reporting or sending is set in black pills and plain rows, so the yellow never has to compete. The second idea comes from the road itself: lane markings. Severity is five painted dashes, progress and status are a centre line whose travelled stretch is solid paint and whose road ahead is still dashed.

Density is low and one-handed. Screens are a single column inside a 20px gutter, type is large (17px body, 40px light display), every target is at least 44pt (48dp on Android), and lists are rows separated by hairlines, never a grid of cards. Depth is flat: surfaces sit on the ground by tone alone, and a shadow appears only on things that float over the map. The voice is a serious public service that is still pleasant to use: thin geometric type, generous whitespace, no ornament.

The user rejected a card grid of widgets ("style only, not widget cards"), and the direction contract rejects the category default of a grey municipal form wizard with a blue header.

**Key Characteristics:**
- Warm off-white ground with white raised panels and a warm grey sunken tone; no borders on containers.
- One signal colour (yellow with black text) for reporting and sending only; black pills for every other primary action.
- Urbanist throughout: light at display sizes, regular body, semibold labels.
- Road-marking signatures: five severity dashes and the dashed centre line.
- Hairline-separated lists, flat surfaces, shadows only over the map.
- Large pill and soft-rounded shapes (14 / 24 / 28 / pill).

## Colors

A near-neutral warm street palette with one loud traffic-sign yellow and three quiet status colours.

### Primary
- **Roadworks Signal Yellow** (signal): the report and send action, and nothing else. The Home report block, the map's "Sorun bildir" pill, "Gönder", "Ben de gördüm", "Tekrar çek", and the "you are here" location pin. Always carries black text (on-signal). Pressed state darkens to signal-pressed.
- **Asphalt Ink** (ink): all text, the black pill for every non-reporting primary action, the selected map marker, the floating segmented thumb, the verdict mark, travelled centre-line paint, and severity dashes 1 to 3. Pressed state lifts to ink-pressed.

### Neutral
- **Pale Asphalt Ground** (ground): every screen background, the tab bar, sticky footers.
- **Paper White** (surface): raised panels on the ground: the result ticket, the map panel, the points pill, the note input, round icon buttons, the floating segmented track.
- **Kerb Grey** (sunken): thumbnail tiles, empty severity dashes, the segmented track, quiet pills, disabled pills, photo placeholders.
- **Hairline** (hairline): the 0.5px row dividers, the ticket's perforation dashes, the empty photo frame's dashed outline, quiet-pill pressed fill.
- **Muted Kerb** (muted): secondary text and sub-lines, section text actions, inactive segmented labels (6.1:1 on ground).
- **Faint Kerb** (faint): meta, placeholders, inactive tab labels and icons, disabled text, dismissed status (4.8:1 on ground).
- **Unpainted Line** (road): the dashed road ahead on the centre line and its empty step nodes (3:1 on ground, non-text only).

### Status
- **Hazard Red** (red): severity 4 to 5 (dashes, marker dot, severity word on issue detail) and rejected reports.
- **Works Amber** (amber): in-progress status.
- **Resolved Green** (green): resolved status and accepted verdicts.

### Named Rules
**The One Sign Rule.** Signal yellow means "report or send" and nothing else. If a yellow element does not start or submit a report, it is wrong. Every other primary action is an ink pill; secondary actions are quiet pills.

**The Colour Is Never Alone Rule.** Status and severity always carry a non-colour reading: status is a dot plus its word, severity is the count of filled dashes (plus a word where there is room). Red appears only for severity 4 to 5 and rejection.

## Typography

**Display Font:** Urbanist Light (300)
**Body Font:** Urbanist Regular (400), Medium (500)
**Label Font:** Urbanist SemiBold (600)

**Character:** One geometric sans with a full Turkish set, used thin and large for titles so the street feels quiet, and semibold only where a word must act (buttons, tabs, figures). Text renders only through the `AppText` variants.

### Hierarchy
- **Display** (300, 40/44px, -1px): one per screen, the screen's title ("Mahallen", "Bildirimlerim", "İnceleniyor", the verdict).
- **Title** (300, 30/36px, -0.6px): a secondary large title: the report block's question, the issue name on detail, empty-state titles.
- **Headline** (400, 21/26px, -0.3px): section heads ("Yakınında", "Konum", "Not").
- **Body** (400, 17/23px): running copy and the note input; **Body Medium** (500) for row titles and the current lane step.
- **Label** (600, 16/20px): pill and tab labels, text actions; 15px inside small pills and segmented controls.
- **Sub** (400, 15/20px): the second line of a row.
- **Meta** (500, 13/17px, +0.1px): status words, step details, timing notes.
- **Figure** (600, 15/20px, +0.6px, tabular figures): tracking numbers on the ticket.

### Named Rules
**The Thin Title Rule.** Display and title sizes are always Light (300) with negative tracking; weight never carries hierarchy at large sizes, size does.

**The No Kicker Rule.** No small label sits above a heading. A qualifier goes inline after the head ("Not  isteğe bağlı"), never as an eyebrow.

## Layout

Single column, 20px side gutter on every screen, on a 4pt spacing grid (steps 4, 8, 12, 16, 20, 24, 32, 40, 48). Screen content stacks with large gaps between groups: 40px on Home, 32px in the report form and issue detail, 24px on My reports and the result. Inside a group, 4 to 12px. Scroll content ends with 96px bottom padding so the tab bar or sticky footer never covers the last row.

Primary actions sit at the bottom: the report form, result and issue detail pin their pills in a ground-coloured footer at the thumb's reach, stacked full width with 8px between them. On Home the yellow report block owns the upper half of the first viewport. The map is full-bleed with floating controls inset by the gutter: a segmented filter at the top, a row of round locate button and yellow report pill, then the selected-issue panel above the tab bar.

Navigation is the platform's native tab bar (three sections: Ana sayfa, Harita, Bildirimlerim). Reporting is an action, not a tab. Photos are 4:3 at full width; a missing photo becomes a 16:9 sunken tile with the category symbol.

## Elevation & Depth

Flat by default. Surfaces are told apart by tone: paper white on pale ground, kerb grey sunken into it, with hairlines between rows and no borders on containers. Shadows exist only for things floating over the map, where tone alone cannot separate a control from map tiles.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 2px 6px rgba(20,20,20,0.06), 0 12px 32px rgba(20,20,20,0.10)`): the map's segmented filter, locate button, report pill and selected-issue panel.
- **Thumb lift** (`box-shadow: 0 1px 3px rgba(20,20,20,0.10)`): the white thumb of the default segmented control, so the selected option reads as raised out of its sunken track.

### Named Rules
**The Map-Only Float Rule.** A shadow means "this floats over the map". Nothing on the ground casts one; map markers carry none either (Android snapshots marker views and drops shadows).

## Shapes

Soft, large, rounded. Four radii only: tile (14px) for thumbnails, the location map box and the note input; panel (24px) for the ticket and map panel; hero (28px) for the report block and full-width photos; pill (fully round) for every button, the points pill, segmented tracks and thumbs, round icon buttons and map markers. Dashes are tiny rounded bars (radius half their thickness). Lane-step nodes are rounded squares (3px radius), echoing road studs rather than dots. The empty photo frame is a 2px dashed hairline outline, the one dashed border in the system. Row dividers are 0.5px hairlines that start after the thumbnail, never full bleed.

## Components

### Buttons
Big, round, confident; colour says what kind of action it is.
- **Shape:** full pill, 56px tall large (24px side padding), 44px small (16px side padding, 15px label). Optional leading platform icon (18px / 15px) with 8px gap.
- **Signal:** yellow with ink label, only for reporting and sending.
- **Ink:** black with white label, every other primary action ("Takip et", "Fotoğraf çek" inside the block).
- **Quiet:** kerb grey with ink label, secondary actions ("Tamam", "Değiştir").
- **Pressed:** fill shifts one step (signal-pressed, ink-pressed, hairline). **Disabled:** sunken fill, faint label.
- **PillLabel:** the same look without its own button, used inside a larger pressable (the report block) so there is one button for assistive tech.

### Report Block (signature)
The roadworks sign. A full-width signal-yellow panel (hero radius, 32px top and 24px side padding) with a light title question, an 80%-opacity body line, and an ink PillLabel with a camera icon. The whole block is one button; pressed darkens to signal-pressed.

### Severity Dashes (signature)
Five road-marking dashes. Small: 9×4px, 3px gaps, beside rows and in the map panel. Large: 22×6px, 5px gaps, on issue detail. Filled dashes are ink, or red at severity 4 to 5; empty dashes are sunken. Accessible label states the value.

### Lane Steps (signature)
A vertical road centre line threading steps. Nodes are 12px rounded squares with a 2px ring: filled with the accent when done, ground with an accent ring when current (the running stage), ground with a road-grey ring when to-do. Every stretch between nodes is the same 56px long, so the lane never jumps as it fills: travelled stretches are a solid 4px line, the road ahead is four 4×11px road-grey dashes. During analysis the current stretch paints itself dash by dash, cutting straight to filled under Reduce Motion. Labels are body (to-do, muted) or body-medium (done and current, ink), with optional meta detail. Used for analysis progress and issue status.

### Ticket (result)
The verdict receipt. A paper-white panel (panel radius) with the photo thumbnail (64px, tile radius) and title, a perforation row of 6×2px hairline dashes, then label/value fact rows (52px, hairline-divided): severity dashes with their word, and the tracking number in the figure style.

### Lists (Issue Row)
Hairline rows, not cards. 76px minimum: 52px thumbnail (photo, or category symbol on a sunken tile), body-medium title and muted sub line, trailing element (severity dashes, status label, chevron). The hairline sits under the text column only and is dropped on the last row. Pressed: 60% opacity. Fact rows on detail screens follow the same pattern at 52px with a muted label left and value right.

### Segmented Control
- **Default:** sunken pill track with 4px inset, options 44pt (48dp on Android) tall, active option a white thumb with thumb lift; labels 15px semibold, ink active, muted inactive.
- **Floating (over the map):** white track with Float, active thumb ink with a white label.

### Status Label
A 7px dot plus the status word in meta: open is ink dot with muted word, in progress amber, resolved green, dismissed faint, rejected red.

### Inputs / Fields
The note field is a paper-white box on the ground, tile radius, 16px padding, 96px minimum height, body type, faint placeholder. No border at rest. No designed focus state ships yet; it relies on the platform caret.

### Navigation
Native tabs (NativeTabs): ground background, inactive icons and labels faint in Urbanist Medium, selected ink in Urbanist SemiBold, Android indicator in sunken. SF Symbols on iOS, Material Symbols on Android, outline at rest and filled when selected. Modal screens close with a 44px white round button.

### Map Markers
A 26px white disc with a 1px soft ring and a 10px dot (red when severe, ink otherwise). The selected issue becomes a 32px ink pill with a ringed dot and the category name in meta. The user's own location is a 28px signal-yellow disc with a 3px ink ring and ink core.

## Do's and Don'ts

### Do:
- **Do** reserve signal yellow (#FFD21F, always with ink text) for starting or sending a report; use ink pills for every other primary action and quiet pills for secondary ones.
- **Do** separate list items with 0.5px hairlines starting after the thumbnail; drop the hairline on the last row.
- **Do** draw severity as five dashes and status as a dot plus a word, so neither relies on colour.
- **Do** use the centre line (solid travelled, dashed ahead) for any sequence of steps or status history.
- **Do** keep all spacing on the 4pt grid and every screen inside the 20px gutter.
- **Do** set display and title sizes in Urbanist Light with negative tracking, through `AppText` variants only.
- **Do** keep touch targets at least 44pt on iOS and 48dp on Android.
- **Do** pin primary actions in a ground-coloured footer at the bottom of task screens.

### Don't:
- **Don't** build card grids or widget tiles; the content is rows on the ground (the user's reference: "style only, not widget cards").
- **Don't** use yellow for decoration, highlights, badges or non-reporting actions.
- **Don't** put a shadow on anything that does not float over the map, and never on map markers.
- **Don't** put a small label or kicker above a heading.
- **Don't** add borders to containers; separate by tone, and by hairlines between rows.
- **Don't** introduce a dark theme or dark surfaces beyond ink pills and the floating segmented thumb.
- **Don't** use red outside severity 4 to 5 and rejection.
