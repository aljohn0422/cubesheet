---
version: 1
slug: "src-routes"
primary_target: "src/routes"
related_targets: []
---

# Surface brief: cubesheet site shell and chapter pages

Scope: every route (home, chapter pages, error). Mode: Read.
Audience/job: family and public cubers; follow the learning order, scan cases, replay one with a cube in hand.
Constraints: keep the case card + tap-to-animate model and the VisualCube diagram style; must stay extensible to more puzzles and methods (user-confirmed). Light only (user: 只做亮色). Brand colour yellow (user: 黃色如何), echoing the yellow-on-top orientation. Home keeps the same shell, but its body is a picture index: one cube filled in over four steps, then every other chapter with the same cube (the user chose this over the chapter tables on 2026-12-30).
Decision history: reference-manual direction rejected; then 「公式速查表」 ink-on-paper world built and used; on 2026-11-29 the user replaced it with framework-documentation style.
Unresolved: remaining 33 OLL cases.

## Direction contract

THESIS: The notebook reads like a framework's documentation site: you always know where you are in the learning order and where to go next. It refuses the printed-cheat-sheet ink frame and any hero landing.
OWN-WORLD: VitePress default theme, light: white ground, #f6f6f7 soft panels and sidebar, #e2e2e3 dividers, #3c3c43 text with a lighter secondary tone; Inter with Noto Sans TC; algorithms set as code in a mono face on a soft code chip; brand yellow #facc15 as fills and markers, amber #a16207 for brand text and links; 12px rounded panels, pill buttons, tab rows with a 2px yellow underline, tinted tip blocks.
STORY: The reader picks a chapter from the left sidebar tree, reads the guide prose, jumps via the right outline, taps a case to play it, and moves on with the previous/next links.
FIRST VIEWPORT: 64px top bar with the site name; left sidebar on a soft panel grouped by puzzle; content column about 688px for prose with an h1 at 32px and its summary; right "本頁目錄" outline from 1280px with a sliding active marker; under 1280px a sticky local bar with 選單 and 本頁目錄. Primary action: tapping a case.
FORM: seed: none (pinned) — 「其實我比較喜歡我常看到的那種programming framework技術文件(doc)的風格，例如https://vuejs.org/guide/introduction.html」 Signature: the outline marker that tracks the section in view, and prev/next pager cards carrying the learning order.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
