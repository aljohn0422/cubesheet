# 0006. Site structure and shared UI conventions

- Status: Accepted
- Date: 2026-11-25
- Replaces comments in: `anchor.ts`, `nav.ts`, `site-index.svelte`, `case-sections.svelte`, `vis2dCard.svelte`, `ui/dialog/dialog-content.svelte`

The visual rules live in `DESIGN.md`. This ADR records the structural decisions behind them that the code cannot explain by itself.

## Decisions

### Section anchors come from the title
`anchorId(title)` is the section title with its whitespace removed, because an HTML `id` cannot contain spaces. `Section` and the index use this one function, so a link and its target cannot disagree. `anchorHref(title, path?)` links to the current page when `path` is left out.

### The page outline is read from the rendered page
Every `Section` marks itself with `data-outline` (its title) and `data-count`. After each navigation the layout calls `collectOutline()`, which reads those sections from `<main>` into one shared state (`outline-state.svelte.ts`). Both outlines (the right column from 1280px wide, and the 本頁目錄 dropdown under the local bar) only render that state, so pages pass no list of their own and a new section appears by itself. One scroll and resize listener, throttled to one update per animation frame, picks the active entry: the last section whose top has reached the page's `scroll-padding-top`. That is the same line an anchor jump lands on, and `app.css` is its only source. At the bottom of the page the last entry is active even if its top never reaches that line. The outline only shows when a page has two or more sections.

### Per-page layout options live in nav.ts
A chapter in `navGroups` can set two optional fields that `+layout.svelte` reads:
- `wide: true` widens the content column from 43rem to 60rem and hides the right outline (十字 +1, whose player and step list sit side by side).
- `lede` replaces the chapter summary under the title with one line of small grey text (盲解練習 shows only its setup there: orientation, lettering scheme, buffers). The home page uses neither; it shows `note`.

### The home page reads the timer only for people who use it
The home page shows the current ao5. Opening the timer store creates a first session and reads every solve, so the page opens it only when the timer has been used in this browser (its prefs name a session), and loads that code on demand.

### Previous and next pages follow the nav order
`Pager` uses `chapterPages` from `nav.ts` (首頁, 記號說明, then every chapter that has a URL, in order) and links the neighbours of the current page. So the learning order in `nav.ts` is also the reading order, and a new chapter joins the chain by being added there.

### The index uses an `onnavigate` callback, not `afterNavigate`
The mobile index sheet has to close when a link is tapped. Same-page anchor links do not fire SvelteKit's `afterNavigate`. So `SiteIndex` calls its `onnavigate` prop on every link click instead.

### Case cells span rows with subgrid
Every cell in a case table spans `1 + (the largest number of alternatives in its section)` rows and uses `grid-template-rows: subgrid`. As a result, cells in the same row share row heights: main rows line up and every alternative row lines up, so the hairlines form one straight line across the table. `CaseSections` works out the span. `Vis2dCard` applies it.

### The dialog can choose which element gets focus first
When the dialog opens, the first element marked `data-autofocus` gets focus (for example the player's play button). Otherwise focus goes to the first focusable element. bits-ui on its own would focus the first button in the content, which is usually a restart or step control. Waiting one frame before looking is tracked in [#10](https://github.com/aljohn0422/cubesheet/issues/10).

## Consequences

- Renaming a section title changes its anchor URL.
- New dialogs pick their first focus by adding `data-autofocus`, not by reordering markup.
