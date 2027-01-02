---
name: 給老婆小孩的魔術方塊筆記
description: A framework-documentation notebook for cube formulas. White ground, soft grey panels, a left chapter tree and a right outline; brand yellow marks where you are, cube stickers are the only other colour.
colors:
  brand: "#facc15"
  brand-hover: "#eab308"
  brand-text: "#a16207"
  brand-deep: "#854d0e"
  brand-soft: "#fef6d2"
  text: "#3c3c43"
  text-2: "#67676c"
  text-3: "#929295"
  ground: "#ffffff"
  soft: "#f6f6f7"
  mute: "#ebebef"
  divider: "#e2e2e3"
  line: "#c2c2c4"
  errata: "#c4301a"
typography:
  headline-page:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 600
    lineHeight: "2.5rem"
    letterSpacing: "-0.02em"
  headline-page-phone:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: "2.25rem"
    letterSpacing: "-0.02em"
  headline-section:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.02em"
  title-dialog:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: "2rem"
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.75rem"
  label:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: "1.5rem"
  caption:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
  alg:
    fontFamily: "Inter, \"Noto Sans TC\", \"PingFang TC\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 500
    lineHeight: "1.5rem"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
  nav: "64px"
  sidebar: "272px"
  aside: "224px"
  measure: "688px"
  measure-wide: "960px"
components:
  button-brand:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-brand-hover:
    backgroundColor: "{colors.brand-hover}"
  button-alt:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-alt-hover:
    backgroundColor: "{colors.mute}"
  icon-button:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    size: "44px"
  icon-button-play:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    width: "56px"
    height: "44px"
  tab:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    padding: "0 12px"
    height: "44px"
  tab-active:
    textColor: "{colors.text}"
  code-chip:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
    typography: "{typography.alg}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  inline-code:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text-2}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "0 10px"
    height: "24px"
  tip:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  search-input:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "0 12px 0 36px"
    height: "44px"
  sidebar-link:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
    height: "32px"
  sidebar-link-active:
    textColor: "{colors.brand-text}"
  table-row-selected:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-deep}"
  pager-card:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  dialog:
    backgroundColor: "{colors.ground}"
    rounded: "{rounded.lg}"
    padding: "16px 24px"
    width: "448px"
---

# Design System: 給老婆小孩的魔術方塊筆記

## Overview

**Creative North Star: "The Framework Guide"**

The notebook reads like a programming framework's documentation site, the VitePress default theme in light mode. A reader always knows where they are in the learning order and where to go next. The left sidebar tree lists every chapter grouped by puzzle, the right outline tracks the section in view, and previous/next pager cards at the foot of each page carry the learning order. The content itself is guide prose followed by case tables. There is no decorative imagery. The home page is a picture index of every chapter (see Home).

Density is reference-grade but calm. One 688px reading column, generous section breaks (48px), hairline dividers in place of boxes, and soft grey panels in place of shadows. Algorithms are treated as code: medium weight, evenly spaced, on a soft code chip, so they read like the code samples in a framework guide. Brand yellow is a marker and a fill. It shows where you are (outline marker, active tab underline, selected row tint) and what to press (play, primary pill). It never carries text.

The world is light only. The retired ink-on-paper cheat-sheet world (black frame, display-size notation, Schibsted Grotesk) does not apply and none of its rules carry over.

**Key Characteristics:**
- White ground, #f6f6f7 soft panels (sidebar, code chips, table heads), #e2e2e3 hairline dividers.
- Inter with Noto Sans TC for all text, formulas too; formulas are medium weight with wide gaps between the moves.
- Brand yellow as fill and marker only; amber for brand-voice text.
- 12px panels, 8px cells and chips, pill buttons, tab rows with a 2px yellow underline.
- Left chapter tree, right sliding outline marker, prev/next pager cards.
- WCA sticker colours are the only chroma besides the brand.

## Colors

A neutral VitePress grey ladder on white, with one yellow brand family split into a fill side and a text side.

### Primary
- **Brand Yellow** (brand): the fill and marker colour. Used for the outline's active marker, the 2px active-tab underline, the play button, the primary pill button, the logo's stickers and the skip link. Never used for text and never as text background behind small type except as the button fill under #3c3c43 labels.
- **Pressed Yellow** (brand-hover): hover state of every yellow fill, and the checkbox `accent-color`.
- **Amber Ink** (brand-text): the brand's text voice. Links (with a 40% amber underline that goes solid on hover), the active sidebar item, heading `#` anchors, pager titles, the selected case-tile border, input focus border, and the global `:focus-visible` outline (2px, 2px offset).
- **Deep Amber** (brand-deep): text on the yellow tint. Selected table rows, the active step in the step list, tip titles, text selection.
- **Yellow Tint** (brand-soft): the selected-row, active-step and tip background, and the `::selection` background.

### Neutral
- **Ground White** (ground): page body, top bar, dialogs, the outline popover, the sticky local bar (95% with backdrop blur).
- **Text Grey** (text): primary text, headings, labels on yellow fills.
- **Secondary Grey** (text-2): summaries, captions, counts, idle sidebar and tab labels, table-head text, step counts.
- **Disabled Grey** (text-3): disabled icon buttons only.
- **Soft Panel** (soft): sidebar and mobile sheet ground, code chips, inline code, badges, table heads, icon buttons, alt buttons, search input at rest, hover fill on cases and rows, the divider strip between case groups, image loading placeholder.
- **Pressed Panel** (mute): hover on soft-filled controls, active (pressed) fill on case cells.
- **Hairline** (divider): every border by default (`*` border colour), section top rules, table rules, ruled case grids.
- **Strong Hairline** (line): hovered border of an idle case tile, the line under a listed case, scrollbar thumb.
- **Errata Red** (errata): mistakes only: the way-back arrow on a smart cube, the wrong move in the formula, errors that need an action, and the 「圖片無法顯示」 fallback. Not a general emphasis colour.

### Named Rules
**The Yellow Is a Marker Rule.** #facc15 is only ever a fill, marker or underline. Any text in the brand voice uses Amber Ink on white or Deep Amber on Yellow Tint; yellow on white fails contrast and is never used for type.

**The Sticker Exception Rule.** Cube stickers (`STICKER_COLORS`, case diagrams, the 3D cube, the pair swatches in the step list) stay standard WCA colours and are the only other chroma on any page. Interface colour never imitates or competes with them, and every sticker colour is backed by text (case names, `sr-only` colour names).

## Typography

**Display Font:** none; the page title is the top of the hierarchy.
**Body Font:** Inter (with Noto Sans TC, PingFang TC, system sans)
**Label/Mono Font:** the system monospace, only for keyboard keys, device addresses and the letters of blind practice

**Character:** Plain documentation type. Inter carries the Latin and numerals, Noto Sans TC carries the Traditional Chinese; medium weight with a wide word gap marks anything you turn on a cube.

### Hierarchy
- **Page headline** (600, 28px on phones, 32px from 640px, -0.02em, balanced): the chapter title rendered by the layout from `navGroups`, followed by its summary in Secondary Grey and a 收錄 N 個 badge.
- **Section headline** (600, 24px/32px, -0.02em): each `Section` title, with an optional count badge and a hover-revealed amber `#` anchor.
- **Dialog title** (600, 20px/32px, -0.01em): case name at the top of the player dialog.
- **Body** (400, 16px/28px): guide prose in a 688px column.
- **Label** (500 to 700, 14px/24px): sidebar links, tabs, table text, case names (600), sidebar group titles (700), buttons (600).
- **Caption** (400, 12px/16px): counts, move counts written `(13)` without 步 (the user's choice), 上一頁/下一頁 labels, badges (500). Numbers are always `tabular-nums`.
- **Alg** (Inter 500, 0.14em extra word spacing, 15px/24px): scrambles and the step list; it is the same size as the site name in the top bar. In a case cell the main formula is 16px/26px and alternatives are 14px/24px. In the player dialog it is 18px/32px, and 20px/36px on phones. The notation symbols are 14px (the label size). Brackets are regular weight in Secondary Ink, and lines are balanced. A bracketed group of up to 8 moves stays on one line from 360px wide; longer groups and loose moves wrap between moves, and a bracket never leaves its move.

**Timer exception:** the full-screen timer (`/timer` and `/timer/results`) has its own type. Inter Tight carries the times everywhere (500, `clamp(72px, 12.5vw, 196px)`, and `clamp(44px, 14vw, 56px)` up to 600px wide, where the scramble is `clamp(17px, 5.1vw, 20px)`; the user found 94px and then 64px digits too big on a phone; -0.06em), and its labels and buttons; Google Sans Code carries the scrambles (500). Both load only on the timer pages, from this site, so they are there without a network. The user first picked Martian Mono over thin faces and the system mono, asked for a lighter weight than 700, and then chose Google Sans Code after trying both. Later the user asked for a zero without a slash and picked Inter Tight from six faces for the times, while the scrambles kept theirs. Martian Mono stays as a choice in the settings, for both. The tracking values are written for Martian Mono, and `--tight` (0.35) loosens them for Google Sans Code, which is narrower. Times use `--times` and `--times-tight` (0.1 for Inter Tight, whose tabular figures need almost no tracking), scrambles `--mono` and `--tight`. With Martian Mono, two changes keep the big times from looking like code: the point and colon of a time from 28px up are pulled in by 0.14em on each side, and the zero has no slash. Martian Mono has no plain zero, so `src/lib/timer/zero/timer-zero.woff2` holds one glyph, its capital O mapped to 0 (same width), and stands first in `--mono`. The digits keep one width, so a running time does not shift.

### Named Rules
**The Brackets Are Given Rule.** Brackets in a formula come from the user or its source. Never add, move or remove one, and never cut a formula into groups by line breaks; how to group moves is a matter of the hands. A formula without brackets is shown without.

**The Formula Is Code Rule.** Every algorithm, scramble and notation symbol is set in Inter at medium weight with 0.14em of extra word spacing (`.alg-text`, `.alg`). The user chose Inter over a monospace face, and 500 over 600.

## Layout

A three-column documentation shell. A 64px top bar carries the logo and full site name. From 1024px the left sidebar (272px, growing to centre the layout past 1440px) sits fixed on the Soft Panel; below that it moves into a left sheet opened from 選單 in a 48px sticky local bar. The content column is centred in a 73rem frame with 48px between columns. From 1280px a 224px right outline sticks below the bar; under 1280px the same outline opens as a popover from 本頁目錄 in the local bar.

Side gutters are 24px on phones, 32px from 768px, 48px from 1280px. Pages start 32px below the bar (48px from 1024px) and end with 96px of space after the pager.

**The One Measure Rule.** Every page uses one 43rem (688px) column. A page opts into the 60rem (960px) column only with page data `wide: true` (十字練習 and 十字 +1, which need a cube stage beside a list, and the large sets ZBLS and ZBLL), and a wide page hides the right outline. On ZBLS and ZBLL the choice of set and group moves into the empty strip of the top bar (the local bar on phones) as 16px tabs, the chosen ones on a Brand Yellow chip, once the picker tiles have scrolled away, so it costs no height.

Sections are separated by 48px and a hairline top rule with 24px above the heading. Case grids are one column on phones and two from 768px. The picker tiles on ZBLS and ZBLL are four per row on phones.

## Elevation & Depth

Flat by default. Depth comes from tone (white over Soft Panel) and hairline dividers, not shadows. One shadow exists and belongs to things that float over the page.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 12px 32px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.08)`): the player dialog and the mobile outline popover. Nothing resting in the page flow takes a shadow.

Dialog and sheet overlays dim the page with black at 50%.

### Named Rules
**The Only Floaters Cast Shadows Rule.** If it scrolls with the page, it is flat. Cards, tables, tips and pager cards are drawn with tone or a hairline, never a shadow.

## Shapes

Soft, consistent corners in three steps plus the pill. 12px for framed panels (ruled case grids, case tiles, the step list, dialogs, the outline popover, the mobile sheet's open edge); 8px for cells and chips inside them (data tables, code chips, tips, pager cards, inputs, step rows); 4px for inline code. Every button and badge is a full pill. Borders are 1px hairlines; the only 2px strokes are the tab underline, the outline marker and the focus ring, and those strokes are themselves rounded.

**The Full Tint Rule.** No one-sided bars on rounded boxes. A tip is a full Yellow Tint fill with a Deep Amber title, never a left border stripe.

**The Ruled Grid Rule.** Case collections sit in one 12px frame divided by hairlines into cells, not in separate cards with gaps.

## Components

### Buttons
- **Shape:** full pill (9999px), at least 44px tall; icon buttons are 44px circles.
- **Primary (button-brand):** Brand Yellow fill, Text Grey 14px semibold label, 20px side padding; hover goes to Pressed Yellow.
- **Alt (button-alt):** Soft Panel fill, hover Pressed Panel.
- **Icon button:** Soft Panel circle with a 20px Lucide icon; disabled uses `aria-disabled` with Disabled Grey and no pointer events.
- **Icon or words:** an action with a widely known sign (restart, sound, back, shuffle, rename, remove, close) is an icon button with the same words in `aria-label` and `title`. Words stay for the first step of a flow (連線), for confirming a removal, and for actions no icon explains (校正).
- **View switch:** a 32px rounded square with a hairline, in a 44px hit area, beside the close button of the player dialog. It switches between the animation and smart cube practice. Circles are for playback only.
- **Play button:** the one yellow icon button in a control row, widened to 56px; it takes initial focus in the dialog.
- **Focus:** global 2px Amber Ink outline at 2px offset.

### Speed picker
- **Style:** a row of 44px text buttons. The chosen speed sits on a Brand Yellow chip, like the current move in smart cube practice. No underline and no bottom rule. Used under both the animation and the practice cube.

### Tabs (filter and segmented rows)
- **Style:** a row of 44px-tall text tabs on a hairline bottom rule. Idle Secondary Grey, hover Text Grey.
- **Active:** `aria-pressed="true"`, Text Grey label and a 2px rounded Brand Yellow underline that overlaps the rule. Tabs may carry a 12px count.

### Chips
- **Code chip:** Soft Panel, 8px corners, medium alg type; holds scrambles and step formulas.
- **Inline code:** Soft Panel, 4px corners, 0.875em mono for keys; the notation table uses the formula type in it.
- **Badge:** Soft Panel pill, 12px medium Secondary Grey, tabular numerals; counts and 未收錄.

### Cards / Containers
- **Case cell (CaseCard):** a cell in a ruled 12px grid, 16px padding, an 80px cube diagram (stickers in the site's cube colours with slightly rounded corners on a near-black body `#1c1d21`, which shows as thin black grid lines and a softly rounded outline; hidden stickers are dark grey `#5b5f69`, so every cell stays visible and yellow stands out; F2L shows the cube from its front corner on the same body, with hidden stickers in `#a9adb7`, because blue is hard to see beside a dark grey; on ZBLS the diagram is 92px, because a cube seen from its corner fills less of its square and looked smaller than the ZBLL diagrams) beside one line with the case name (16px semibold in Amber Ink, so it is told apart from the formula at a glance) and, at the right edge, the move count, then the formula. The name starts at the top of the diagram whatever the length of the formula, so names and counts line up across a row. Hover Soft Panel, pressed Pressed Panel; the whole cell opens the player dialog. In a section where cases have several formulas, the diagram and name take a Soft Panel row of their own (Pressed Panel on hover), which marks where a case begins, and every formula, the main one first, is an equal 44px row of 14px type with a faint line (Pressed Panel grey) inset to the cell padding between them, while a 2px Strong Hairline ends each case and its count at the right edge; rows align across the section with subgrid. From 52rem of grid width (the wide pages on a desktop) the Soft Panel is a 96px column at the left instead, with the name under the diagram, and the formulas fill the rest; this shows about 60% more cases per screen. Group breaks inside a grid are an 8px Soft Panel strip.
- **Tip:** full Yellow Tint, 8px corners, 12px by 16px padding, 14px semibold Deep Amber title over body text.
- **Figure:** a ruled 12px frame of two cells with a 14px Secondary Grey caption below.
- **Pager card:** 8px hairline card, 12px caption over a 14px semibold Amber Ink title; the border turns Amber Ink on hover. Previous left, next right-aligned, two columns from 640px.

- **Note chart (ZBLL 筆記):** one ruled 12px frame that holds every case once. Each row starts with a Pressed Panel head, a 56px diagram where the top face, the yellow stickers, the right side and the front corner keep their colour and the other side stickers are grey, with no caption (the user found the words unneeded; they stay for screen readers), and then three cells: the diagram from above with the formula right under it, balanced over its lines, and centred above it the group letter (A, B, C, the same in every cell of a chain) on a 4px chip before the name in semibold Amber Ink (the chip is Brand Yellow on a cell to memorise, Hairline grey on the others). From 52rem of chart width everything grows with the cell, so that it does not float in empty space: 96px diagrams, a 64px head, 16px names and formulas. Below that the diagrams are 80px and the text 14px. Cells to memorise are white and the others are Soft Panel, so they step back; no tint, because yellow behind yellow stickers made both harder to see. A small white pill with a Strong Hairline border sits on the line between two cells and names how one follows from the other; when the two cannot be neighbours, the pill sits in the top right corner (under the diagram below 52rem), starts with the other case (`L 54 倒轉`, or `U 38 倒轉` in the T4 chart), is in Amber Ink and links to that cell. A case that is shown again from its other side has a Soft Panel cell with the same letter. The chart stands alone, straight under the group picker, with no heading, instructions or key (the user does not need them); only screen readers get the name 筆記. The name of a case links to its card below, and the name on the card links back to the cell. The name is underlined on hover. The target of a link gets no border, by the user's choice. While cards are picked the names are not links, so that a tap anywhere picks. The cards below a chart use its colours and list its formula first, so a case looks the same in both. The head sits level with the diagrams of its row. Under 768px it is the same chart, only smaller, because the place of a cell carries meaning: a 40px head with a 32px diagram, 52px diagrams, 12px names and formulas, 11px pills, and 12px of the page margin on each side.

**The Cell Is the Frame Rule.** Inside a case cell the cell itself is the code frame, so formulas are bare with no chip. A chip there would vanish on hover, because the cell's hover fill is the same Soft Panel grey. The player dialog is bare for the same reason: the dialog is the frame. Everywhere else (scramble, step list, home notation table) formulas sit on the code chip or inline code.

### Home
The user did not want the chapter tables, which repeated the sidebar, and chose this from three mockups. It uses the wide column, with no outline and no pager.
- **四步:** one cube, seen from its front corner, filled in step by step: 十字, F2L, OLL, PLL. Stickers that are not solved yet are `#a9adb7`, as in the F2L diagrams. Four across from 768px, two by two on phones. Title 20px semibold Amber Ink, one short line below it with the count. 十字 has no chapter, so it leads to 十字練習.
- **再往前走:** a ruled 12px grid, three across from 768px and two on phones, with the same cube at 56px (48px on phones), the title, its count and one short line.
- **拿起方塊:** the tools, with a 24px icon, in the same ruled frame. The timer shows the current ao5 on the right for people who have used it.

**The One Cube Rule.** Every picture on the home page is the same corner cube (`ProgressCube`). Do not mix in other diagrams.

### Data Tables
- **Style:** 8px hairline frame, Soft Panel head with 14px semibold Secondary Grey labels, 14px body rows with hairline rules and tabular numerals.
- **Growing collections:** a filter tab row with counts, a search input, sortable headers (buttons with up/down/neutral arrows and `aria-sort`), a height-capped scroll (`min(25rem, 60dvh)`) with a sticky head, an empty-state row, and columns that drop away on narrow screens.
- **Selected row:** Yellow Tint with Deep Amber text; hover Soft Panel.

**The Table Scales Rule.** Collections that will keep growing use a data table, not a wall of cards. In the user's words: 「這些以後都會持續擴充，所以介面設計就要用能夠支援未來大量資料的設計」.

### Inputs / Fields
- **Search:** 44px tall, Soft Panel fill, hairline border, 8px corners, a 16px search icon inset left, Secondary Grey placeholder.
- **Focus:** fill turns white, border Amber Ink, plus a 2px Brand Yellow ring.
- **Checkbox:** native, 20px, in a 44px hit area, accent Pressed Yellow.

### Navigation
- **Top bar:** 64px, logo (an authored 3x3 of yellow stickers outlined in Text Grey) and the full site name at 15px semibold; a hairline under the content side only.
- **Sidebar tree:** Soft Panel. 首頁 and 記號說明 (`/notation`) first, then one section per `navGroups` group under a hairline, with a 14px bold group title. Links are 14px medium Secondary Grey (32px, 44px on coarse pointers) with a right-aligned count; the current page is semibold Amber Ink. Under the last section, 版本, the version in `package.json` and the deployed commit, as in v3.6.0 (f012b6d) (12px Secondary Grey), so a visitor can tell whether a new deployment has reached them.
- **Right outline:** 本頁目錄 heading, links on a 1px left hairline. The active section is Text Grey medium and is tracked by a 2px Brand Yellow marker that slides between links (300ms, `cubic-bezier(0.16, 1, 0.3, 1)`, off under reduced motion). Under 1280px it becomes a floating popover.
- **Mobile:** 48px sticky local bar (選單 left, 本頁目錄 right), sheet slides from the left, closes on navigation.

### Case Player Dialog (signature)
A 448px white dialog with 12px corners and the Float shadow. It and the dimmed page fade in over 0.15 s and out over 0.1 s, like every dialog, and at once with Reduce Motion on. Under 640px it fills the screen width less 16px, the cube fills the dialog as far as the height allows, and the formula grows to 20px, since the phone often stands beside the cube. From top to bottom: the case name, the bare formula (centred, like everything under it), the 3D cube (up to 288px on a desktop), one control row (restart, step back, yellow play, step forward, skip to the end) and the speed picker (0.5× to 2×). The next move is marked in yellow, done moves fade to Secondary Ink, and tapping a move jumps to it. Smart cube practice keeps the name, formula and cube in the same places, so switching does not make them jump. Its eye button turns on 自己轉: the arrow, the demonstration and the moves still to come are hidden, and a yellow 提示 pill takes the place of the speed picker. A mistake is shown on the cube itself, with no words and no sign floating above it: the picture shakes once, like a head saying no, and a red arrow with a thicker white edge blinks about once a second on the layer to turn back. The arrow for the next step is black and never blinks. Past four wrong turns the cube fades and only the yellow restart button is lit. On the smart cube page the scramble fades until the cube is solved. The words stay for screen readers. The two cross pages use the same control row.

### Case Tile Picker
Two rows of white tiles that fill the column: as many columns as there are sets from 768px, four on a phone so every choice shows without sideways scrolling. A 76px diagram (56px on a narrow column, 52px on a phone; on ZBLS 66px, and 60px on a phone, for the same visual size) over a 16px semibold label (14px when narrow), 12px hairline corners. Hover Strong Hairline border on Soft Panel. Selected: a 2px Amber Ink border and the label on a Brand Yellow chip; the tile stays white, because yellow behind yellow stickers made them harder to see. The rows have no caption. 「全部」 is an authored blank 3x3 drawing.

### Flashcards
- **At rest:** the formula pages carry no controls for cards. A white 記憶卡 pill floats at the bottom right, with the count when cards are picked. The player dialog has no control for cards either.
- **Picking:** the pill turns picking on, and it stays on between groups and formula pages. A tap anywhere on a case then picks it instead of opening the player, and where a case lists several formulas, a tap on one picks that one. A 24px box takes the place of the move count, so nothing moves. Picked is a 3px Brand Yellow frame, rounded and 2px inside the cell so neighbours stay apart, and a tick on yellow. With a mouse, the case under the pointer has a 3px line-grey frame. 全部加入 shows in section headings only now, above the column of boxes.
- **Panel:** from 1280px it stands at the right, 20rem wide, while picking is on; the page makes room for it, and closing it ends picking. On smaller screens a floating bar has the count, 練習 and a cross that ends picking; the count opens the panel from the bottom over a dimmed page.
- **Practice:** full screen, without the site's bars. The picture is above, the answer below it behind frosted glass that fades in a quarter of a second. A case solved on the smart cube is marked by a tick that draws itself, the same one as beside 已複製 on the timer. What shows through the glass is made-up moves, the same for every card. On a phone held sideways the two stand side by side. Position, previous and next are the only other things on screen, and start over once a smart cube is connected.
- **Solved with a smart cube:** a dark tick on the picture, the answer opens, and the next case follows after 1.1 s.

### Text edit mode
Hidden behind seven taps on the version in the menu, which then shows 修改網頁文字. A white floating pill at the bottom centre holds 修改 and 瀏覽 (the chosen one on Brand Yellow), 清單 with its count, and a cross; the 記憶卡 pill moves up to make room. Changed text stands on Yellow Tint with a Brand Yellow underline, deleted text is struck through. The form opens at the top of the screen, clear of a phone keyboard, with the original above the field. The list shows old text struck through above the new, with 複製全部 as its one yellow button.

### Timer (full-screen tool)
`fullscreen: true` in `navGroups` drops the top bar, sidebar and pager. Its idea is **quiet**: the ground never changes, and starting a solve leaves only the time. It replaced **lights out**, where every solve dimmed the screen, turned it black and lit it again; over many solves the user found that awkward, and picked this one after timing solves on three playable versions (the third moved a larger scramble and the last five times next to the digits). The colours are its own: neutral greys, one gold, and the red and green of the start lights. They follow the system setting until the sun/moon button beside 首頁 is pressed; from then on this device remembers light or dark. Each colour is written once as `light-dark(light, dark)`, and the button only sets `color-scheme` on the page. The phone status bar takes the ground colour too: `theme-color` (`bar-colour.svelte`) covers Chrome and older Safari, and the ground on `html` and `body` covers Safari from iOS 26, which ignores `theme-color`:

| Role | Light | Dark |
| --- | --- | --- |
| Ground | #F4F5F6 | #23282D |
| Ink | #15181B | #D5DADE |
| Muted labels | #5E666D | #9AA3AB |
| Hairline | #DFE2E4 | #3A4147 |
| Menu panel | #FFFFFF | #1B1F23 |
| Gold text (best, record) | #8A5C00 | #F4BE48 |
| Focus ring | #5E666D | #9AA3AB |
| Favourite star, best mark in charts | #B37A00 | #F4BE48 |
| Delete / warning text | #CA1243 | #E88A92 |
| Digits while holding | #D3202F | #FF6B6B |
| Digits when ready | #0B7F3A | #45D483 |

Gold means only the best or a favourite. The focus ring was gold too until the user asked for one without colour; the name field shows focus by a darker border alone, and the other controls in the session menu by a 1px line on their own edge, because a second ring around a frame looked ugly to the user. The start red and green appear only on the digits, between the press and the release.

At rest the page shows the session name with its number of solves (#36, 13px in the muted grey; the user asked for no Chinese where it can be avoided), the scramble, the digits and, at the bottom right, a small table: single, ao5, ao12 and ao100 down the side, now and best across, the current ones in ink and the best muted. The user asked for it after a photo of another timer; three columns in the middle, and one line with ao5 and ao12 on phones, stood there before. There is no help text. That holds for every timer page: no sentence explains a chart, counts down to a feature or comments on progress (再 6 次就有 ao12, 比一開始快 7.40 秒, 上面平均，下面次數 were all removed). A value without data is —. Only errors, imports and deletes use sentences. The recent solves, the eyes and the count that used to sit at the bottom made it too busy; the user then asked for the count back, and it stands beside the session name instead.
- **Hold and start:** the digits sit at the exact centre, and the whole screen is the press target. The digits work like the lights of a Stackmat timer, which the user asked for: red while holding, green when ready, back to ink once the clock runs. Holding changes nothing else, so a stray tap only blinks the digits and the scramble can still be read. After 300ms they read 0.00 in green, everything else fades out in 200ms, a touch-started hold gives a short vibration, and the release starts the clock. No state rests on hue alone: 0.00 and the empty screen also say ready. After the stop the rest fades back in 320ms.
- **Inspection (off by default):** a tap starts it, then the usual hold and release starts the clock. The digits count down whole seconds from 15 to 1 in ink, then read +2, and DNF after 17 s; the solve gets that penalty, which the buttons can take away again. Everything else is hidden, as during a solve. The countdown goes on while the digits are red or green, because the penalty depends on the release, so here green has no 0.00 beside it. Escape or a swipe leaves it, and so does a minute without a solve, after a stray tap. A tap within 400 ms of a stop does not start it. No sound or vibration at 8 and 12 s: a vibration means ready.
- **Hidden time (off by default):** the running digits are a — until the clock stops.
- **Nothing between the digits and the stats:** a faded ao12 curve of the recent solves was tried there, then a hill of recent times, a gap to the average and five bars. The user chose the empty page over all of them. Charts belong to the results page.
- **Scramble:** big enough to read with the cube in hand and the device on the table: 17 to 20px on phones, 24 to 32px on tablets, up to 24px on a computer. Its box always has room for three lines on phones and two elsewhere, so the row under it, for the undo arrow, never moves. A phone on its side keeps one 15px line. Longer scrambles are set smaller the longer they are, down to 70% for 7×7, in a wider column, and never under 12px on a phone on its side. 3×3 and one-handed scrambles always take two lines, centred, with one even space between turns. Cells of one width, which left gaps after turns without ′ or 2, came first, and the user found them odd. A line is as wide as 11 turns of two characters, and on phones the text shrinks to fit that at 100% (19px at 390px wide); set larger, a line is as wide as 7 such turns and the scramble takes three lines. Blindfolded 3×3 keeps its loose text, since its wide turns are longer. An invisible scramble of the longest usual length holds their room, so that row stays put between them too. Megaminx keeps its seven lines, left-aligned so the turns stand in columns, and shrinks to the width of the screen rather than break one. On a phone the size setting stops growing the scrambles from 5×5 up once they would push the time off the screen. While a scramble is still being made (the first 4×4 takes seconds), a loader turns in the middle of the scramble's room, the digits go pale, and a press does nothing, as the user asked: the timer must look as unavailable as it is. It shows only after 0.3 s, so a scramble that is ready at once never blinks. When making one fails or takes over 20 s, the page says so and the timer can be used without.
- **Scramble with a smart cube (3×3 and one-handed):** it reads like the text in a typing test, which the user asked for after a first version with green lines and a red block. Turns still to make are muted, finished ones are ink, and a 2px caret in the green of the ready digits slides to the next one in 0.12 s. In the middle of a double turn it stands between the letter and the 2. After a wrong turn the caret and the turn beside it go red, and that turn is the one that takes the mistake back, one at a time. It lies over the turn it stands in for, so nothing moves. Once all are made the caret is gone. No sentence explains it. Without a cube, with one that is not solved before the first turn, or when more than four turns have to be taken back because the cube is turned for something else, the scramble is plain ink.
- **Swipes (touch only):** left on the scramble, or beside it, takes the next one, whatever the settings say; the user asked for this in place of the refresh button, which stays only where a mouse is the main pointer. The scramble follows the finger to the left; let go, it flies out and only then the next one comes in from the right (0.3 s in all), so the two never lie over each other, or it settles back. The undo arrow plays this backwards. After a solve the scramble changes without moving, and with Reduce Motion on nothing moves but what the finger drags. Elsewhere right takes the next scramble, left deletes the time on screen and leaves the scramble alone, up opens the results sheet (phones only), and down on the top of the sheet closes it. The user chose these. Nothing on the timer shows them, not even while a finger slides: labels and then icons around the digits were tried and the user turned both down for the settings page. A swipe happens on release; sliding back or to a diagonal cancels. A deleted time leaves to the left before 0.00 fades in, however it was deleted, and undo brings it back from there; the clock can be started meanwhile. The results sheet follows a finger that pulls its top down, and settles back when let go too early. Every swipe can be undone: an undo arrow under the scramble brings back a skipped scramble until the next solve is ready, and the one after a delete shows under the digits on phones too. The user asked for icons wherever one will do; each has its name for screen readers. Swipes never vibrate, because on this page a vibration means ready.
- **Digits** never change size or place between states.
- **After a solve:** +2, DNF, a star and a trash can, all borderless, under the digits (in the results sheet on phones). A +2 shows as the new time with a small raised +. Deleting swaps the row for an undo arrow until another solve is picked, the sheet closes or the next hold turns ready, so a tap that just misses the arrow does not lose it. It has no time limit: the arrow sits where the trash was, and when it ran out after 4 s a slow tap deleted a second solve. A pressed +2 or DNF is ink, semibold and underlined; off is the muted grey. A favourite's star fills in yellow.
- **New record:** the digits of a new best single turn gold and settle into place (0.7 s) with a soft gold glow behind, and one line under them says by how much (最佳單次 −0.42). It lasts until the next solve starts, a penalty takes the record away, or the page is changed. A best ao5 or ao12 alone gets only the gold line, so the big moment stays rare. Nothing shows for the first 12 solves, when nearly every solve is a record, or for a single under half the previous best, which is a stray touch. With Reduce Motion on the gold appears without moving.
- **Keys:** 2 for +2, D for DNF, Delete or Backspace to delete, Ctrl+Z or ⌘Z to undo, on the timer for the time on screen and on the results list for the picked solve. N takes the next scramble on the timer, as the refresh button does; on touch screens that button is there only for screen readers. They rest for 400 ms after the clock stops, because a hand that slams the keyboard hits several keys. Nothing on the page explains them; the buttons carry them as tooltips.
- **Icons** on the timer pages are 20px with a 2-unit stroke, small chevrons 14px and 16px with the same stroke.
- **+2 on large digits** (28px and up) is a raised + at 0.45em (`big-time.svelte`). In lists and tables it stays full size.
- **Phones on their side** (over 600px wide, under 500px high): 72px digits, a 15px scramble with the undo arrow beside it, the record line above the digits, and the table beside the buttons.
- **Phones (up to 600px wide):** under the digits stand only the table, at 15px, and an up chevron at the bottom centre. With the stats, the recent solves and the action row as buttons, a thumb could press only about two thirds of the lower half of the screen, so the table lets a press through to the timer and only the 64 by 44px chevron does not. Tapping the chevron opens the results sheet, so a penalty costs one extra tap; the digits fade out while it is open. The sheet is a modal `<dialog>`: the chevron, a press outside or Escape closes it, and it slides out in 0.18 s, and none of them starts the clock.
- **Results sheet (phones):** the picked solve comes first, its number and time beside +2, DNF, star and trash. It is the last solve until another is tapped, so any listed solve can be corrected. Then 單次, ao5 and ao12 as three columns against 目前, 最佳 (gold) and 下次要, the slowest next time that still beats the session best (— when there is none to give). Tapping an average lists the 5 or 12 solves behind it, trimmed ones in parentheses and muted. Table and solves stand on four left-aligned columns, without rules, but at 15px and with the picked time at 28px: the sheet covers half a screen, and at the 17px and 34px 總覽 had then the user found the numbers too large, and the parenthesis hangs outside the digits. The first version had right-aligned columns between four hairlines over a left-aligned list; the user found it bad.
- **Way to the results page:** 總覽 and 圖表 at the top left of the sheet, the same words and place as the tabs they lead to. On wide screens the table opens the list and a chart icon beside the sun/moon button opens the charts: with only the count to tap, the user could not find them.
- **Coming back:** the scramble stays until it is solved or skipped, and the last time is still on screen, also after a reload in the same tab, so a look at the results costs nothing.
- **Taps that do not start the clock:** the scramble (a tap copies it; for 1.5 s the scramble fades back and a tick draws itself beside 已複製 on top of it, where the finger is, in words because the user wants to be sure it was copied; 無法複製 when the browser refuses) and the table of averages (the chevron on phones). During a solve every tap stops the clock.
- **No selection:** nothing on the page can be selected, long-pressed for the system menu, dragged or double-tap zoomed, so a stray hold on the scramble or the stats never highlights text. The session name field is the one exception; its text is 16px, because iOS Safari zooms into a smaller field.
- **Session menu:** a 288px popover that fades in under the session name in 0.15 s, with the session list, each led by the icon of its event, then 新增 session with a plus in the same icon column. The current session has a tinted row and carries its own pencil and trash can, because editing and deleting act on it alone. Under one hairline stand 備份成績 and 匯入成績, each with an icon, in two equal halves. The five actions stood there as loose words in two uneven rows before, which the user found ugly. Rows are 36px with 4px around them, an exception to 44px controls: at 44px with a line between every group the user found it too loose. 匯入成績 has two rows like those of the menu, icon first, with a muted line that says what each takes: 選檔案, first because a file keeps dates that copied text does not have, and 貼上, which reads the clipboard at once. A field to paste into appears only when the browser refuses that, without a frame, under a hairline. A filled button over a boxed field came first, and the user found both ugly. ⌘V works on this step without the row. What cannot be read is answered under the rows. Then 要放進哪個 session？ over a muted line with the source (555 · 1,109 次成績, and 1/2 when a csTimer file has more sessions to ask for), the sessions that fit, the one it came into before or of the same name first, and 新增 session, or 新增「555」 when the file names it. Without a session that fits, copied text goes straight to the form of a new one and a csTimer file is imported. 其餘照原檔匯入 leaves the other sessions as they are in the file. Each step has 上一步, as does Escape, and choices already made stay. A backup asks nothing. For a CSV both steps say that +2 and DNF are missing from it, before anything is added. An import shows its progress in the same box, then how many solves were added and to which session, which is then the one on screen, and how many were already there, of an event the timer does not have or unreadable. 復原 beside 好 takes the import back, since one tap on a session is enough to start it. Hover colours apply only with a mouse: on a phone they stayed on whatever stood under the last tap and looked like a second choice. 新增 is a 4 by 4 grid of the event icons with the name of the chosen one above it, starting from the current event, and one required field for a name, with the placeholder “Megaminx session” after the chosen event. A name another session has, whatever its case or spaces, is refused with 已經有這個名稱了 beside the buttons, in 編輯 too, which is the same form filled in with the event and name of the session. An import may still bring a second one. A native select over a field with the same words in it came first, and the user found it ugly and asked for the WCA icons. Names are the official English ones of the WCA; the icon stands for the event everywhere else, also beside the session name in the header, and its name is there for screen readers. It is a plain disclosure: Escape steps back from the name field to the list, then closes and returns focus to the session name; tabbing out closes it.

### Timer app
Installed, the timer opens at `/timer` in a window of its own, named T Perm. Its icon is that case as cubers draw it, without the arrows (the user's choice): the yellow face from above, with the side stickers around it, on the dark timer ground. The user wanted a classic PLL that also gives the app its name, after trying the nine stickers of the logo and a Square-1, solved and scrambled. `icon.svg` is the source of the PNG files (`static/timer-app`): rounded for computers, full-bleed for Android and iOS, which cut their own shape. The page itself has no install button; the browser offers it. Without a network the timer looks the same as with one, and a notebook page opened from it says 沒有網路 with a button back to the timer.

### Timer settings (`/timer/settings`)
A `subpages` entry like the results page, reached by the gear on the timer. 計時 holds two switches, 觀察 15 秒 and 解題時隱藏時間, ink when on because gold has its own meaning. 文字 holds two steppers, 打亂字級 and 時間字級, each 70% to 160% of the design size in steps of 10, and 數字字型. The user first asked for one base size and then for these two, with all other text fixed. A sample scramble and time below show both sizes and the font as they look on a phone. On the timer the time also shrinks to fit the width and the height of the screen, and moves down when a large scramble needs the room. From 150% the scramble keeps room for four lines on a phone, so the time does not move from one scramble to the next. Fields stay at least 16px because of iOS. 手勢 shows only where there is a touch screen. Compact, as the user asked: the four directions in two rows of two 44px cells, at most 360px wide, each only an arrow and a native select with what it does (無, 換打亂, 刪除, 成績, +2, DNF). A choice is saved at once, for this device. The select's text is 16px, because iOS Safari zooms into a smaller field.

### Timer results (`/timer/results`)
A `subpages` entry of the timer in `navGroups`: full screen, its own title, not in the index or pager. It shares the timer's colours and controls (`$lib/timer/theme.css`), session menu and solve buttons. Two views, 總覽 and 圖表, in one 1120px column that also holds the header. Only the chosen view is underlined; every other choice (range, ao5 / ao12 / ao100) shows by ink and semibold against muted, so the page has one underline at a time.
- **Keeping the place:** the address holds the view, the list's choice, the open day, the chart's range, average and goal, and the picked solve, so a reload, a bookmark and the back button all return to the same spot. Changing view, 看這一次 and 看這天 are steps back can undo; other choices only rewrite the address.
- **The 總覽 / 圖表 row** sticks to the top. Once the header has scrolled away, a timer icon at its right end leads back to the timer.
- **Key numbers first:** 總覽 opens with how many solves in all and today (#504, #36) and 總平均, then one table: 單次, ao5, ao12 and ao100 down the side, 目前 and 最佳 across, the best in gold with its day. All of it fits a phone without scrolling. It replaced a page that opened with one large ao100: the user found it hard to read, with the key numbers missing.
- **Trend:** below the table, ao100 from 200 solves on, before that ao12, then ao5, as one ink line with a dot at its end, and in words only the first value with its day and the current one. A # stands for a count or the number of a solve wherever one is shown, because the user wants no Chinese where a sign will do; screen readers still get the words. No axis, band or dots per solve: the user found them messy. An average lost to a DNF is bridged, so the line has no holes. The charts start with the same average.
- **Records:** a tap on a 目前 or 最佳 number opens the solve, or the solves behind that average. 歷次紀錄 beside a best leads on to its history: one line per day that brought a new best, with the gain and the date, 複製 at the top. A line opens what is behind it; closing that returns to the history. Opening the history first was tried, and the user missed the solves behind the ao5. A best average counts as a record from the 12th solve on.
- **An average:** a tap on a number in the table, on a line of the history or on an average under a picked solve lists the solves behind it in the same panel, one row each: its place in the average, the time and the scramble, as on the score sheets cubers know. Trimmed times are muted and in parentheses, which hang outside the digits. A long list scrolls inside the panel. Four times to a row without scrambles came first; the user asked for the three columns. A solve there opens it in the list. 複製 copies the average, its day, and every time with its scramble as text. While an average is open the 2, D and Delete keys rest, because no single solve is shown.
- **Days:** one row per day with the count under # (35/36 when one was a DNF), 平均 and 最快, and a chevron. The latest day is open on arrival, a tap opens another, one at a time, and its solves stand below it, newest first. A day starts at 04:00, so a late session is not cut in two. Solves without a date stand under a dash.
- **Solves:** only the times, at 14px in a box of the panel colour under their day. They used to share the size and the columns of the day rows, so a single solve under 平均 read like an average. Gold is only the best solve, a favourite has its star, a + hangs outside the digits. Speed is not shaded. Rows are 32px under a mouse and 36px on touch, the one exception to 44px controls (a miss only opens the neighbouring solve). 每天, 最快, 最愛 and +2 / DNF sit in a menu behind a filter icon, because the user seldom needs them; the title beside it names the choice. The last three list solves without days. The first version was a table with ao5 and ao12 on every row under five layers of controls and labels; the user found it messy.
- **One solve:** a tap shows its number, date, time, buttons, scramble and averages, in a panel that slides up from the bottom in 0.22 s and out in 0.18 s like the results sheet, or from 1040px under the table on the left, in the place of the trend. The table stays in view there while the days scroll. The list does not move, except to keep the picked cell clear of the panel. An edited solve keeps its place until another is opened, even when it no longer fits the choice.
- **Delete:** a bar with 復原 for 6 s. Deletes in a row add up and come back together. The bar stays while 復原 has keyboard focus, and becomes the top strip of the panel when one is open, a hairline between them.
- **Charts:** one long page: the current average as the large number, the trend, three figures (#, 平均, 標準差), then the smaller charts in pairs. From 700px the figures stand at the right of the large number, on its baseline. Steps are 8px from a title to its chart, 24px to the figures on a phone and 40px between groups; with 44 to 72px the user found the page too loose. The trend is 300px high on wide screens so the first pair of small charts fits a 900px window. An earlier version put every control on top and packed the charts together; the user found it uncomfortable to read.
- **Marks:** pale, small dots (`--dot`) are solves and stay in the background, the ink line (2px, 2.5px on wide charts) is the average, gold is only ever the best solve, × at the top is a DNF. No legend. Numbers stand on the few marks that matter, with a 4px edge in the ground colour so no line runs through them, and svg widths follow the window so the text stays 12px.
- **Per day** uses the same days from 04:00, leaves out solves without a date, and becomes per week, then per month, when the days no longer fit at 3px each. The first period is counted whole even when the chosen range starts inside it. It needs two periods, the distribution five times. A held day has 看這天 beside its figures, which opens the list at that day.
- **低於 N 秒:** the share of the last 100 solves under a goal, a DNF counting as a miss. The goal starts at the whole second below the recent median, with two choices either side (5 s apart from 30 s up). Needs 200 solves.
- **暖身:** each five solves of a sitting against that sitting's own median, averaged over the sittings with at least 25 finished solves. Needs ten of them, or it is mostly noise. Both practice charts use every solve, whatever range is chosen above.
- **Picking a solve:** hovering previews and a click holds it; a second click, Escape or a press elsewhere lets go. A finger picks by a tap or a sideways drag, never while scrolling. The arrow keys work too. The large number then shows that solve, with 看這一次 to open it in the list.
- **When the records cannot be read** the page says only that, with 重新整理, never 還沒有成績.

## Do's and Don'ts

### Do:
- **Do** keep every page in the 688px column, and reach for `wide: true` only when a page needs a stage beside a list or is a large set.
- **Do** use Brand Yellow (#facc15) only as a fill, marker or underline; set brand-voice text in Amber Ink (#a16207) or Deep Amber (#854d0e) on Yellow Tint (#fef6d2).
- **Do** set every formula in Inter at medium weight with the wide word gap: bare inside a case cell and the player dialog, on the Soft Panel code chip everywhere else.
- **Do** show growing collections as a data table with filter tabs and counts, search, sortable headers with `aria-sort`, and a height-capped scroll with a sticky head.
- **Do** keep every control at least 44px (the times in the results list are the exception) and every count in tabular numerals.
- **Do** add pages through `navGroups` so the sidebar, home page, pager and `<title>` stay in sync.

### Don't:
- **Don't** set text in #facc15 or put a yellow fill behind anything but Text Grey.
- **Don't** put a one-sided border bar on a rounded box; tips are a full tint.
- **Don't** put a code chip inside a case cell.
- **Don't** add shadows to anything that scrolls with the page.
- **Don't** add a landing banner or decorative imagery; every picture on the home page leads to a chapter.
- **Don't** introduce interface chroma beyond the yellow family, or alter the WCA sticker colours.
- **Don't** bring back the ink-on-paper cheat-sheet frame, display-size notation or Schibsted Grotesk.

## Extending the site

1. **New chapter:** add an item to the right group in `navGroups` (`src/lib/nav.ts`) with `title`, `url`, `summary` and `extent`, plus `note` (one short line) and `cube` (how much of the cube is solved) for the home page, and create the route at that URL. The sidebar tree, its counts, the home page, the pager order, the page headline with its summary and 收錄 badge, and `<title>` all update themselves. A step without a page of its own has `leadsTo` instead of `url` and shows only on the home page.
2. **New puzzle or method:** add a `NavGroup` (for example 「二階」「四階」). On the home page the first group is the four steps and later chapters with a `cube` join 再往前走. Groups with no listed chapter stay out of the sidebar.
3. **Page body:** a teaching `Section` of `Paragraph`s, `Figure`s and `Tip`s first, then case groups through `CaseSections` (one `Section` per group with its count badge, each wrapping a ruled `CaseGrid` of `CaseCard`s). Every `Section` registers itself in the right outline.
4. **Large sets (ZBLL, ZBLS):** a library for advanced solvers, so no teaching section on the whole set. A subgroup can have a note (`zbll-notes.ts`), shown above its cases when that subgroup is picked: one chart, read across to recognise a case and along its pills to memorise it. Two rows of `CaseTile` pickers (`subset-picker.svelte`), filtering by shape (yellow-only `oll` diagram) and by subgroup (full-colour `ll` diagram of the group's first case, plus 「全部」). ZBLS filters by F2L group and F2L case instead, both with the `f2l` diagram, and draws its cases like F2L with the yellow stickers of the top edges. On phones each row is a single snap scroller bleeding to the screen edges, and starts with the chosen tile in the middle. The choice lives in the URL query (`?set=Pi&group=Pi 1`) so it can be linked, and only one shape renders at a time. Cases that come with a scramble state set `setup` on `AlgCase`: the diagram and the player both start from that state, and the alg may finish one AUF short. When a set grows past what tiles can browse, move it to a data table.
5. **Full-screen tools:** set `fullscreen: true` on the chapter; the layout then renders only the page. The page owns its own exit link back to 首頁.
6. **Other puzzles:** the diagrams and the 3D cube only draw 3x3 (ADR 0019).
