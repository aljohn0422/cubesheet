# 0003. How the 3D player (cubing.js `<twisty-player>`) is used

- Status: Superseded by [0019](0019-own-diagrams-and-animations.md)
- Date: 2026-11-25
- Replaces comments in: `playerCard.svelte`, `cross/cube-stage.svelte`, `cube/presets.ts`, `data/cross-plus-one.ts`, `app.css`

## Decisions

### Elements register themselves on import
Importing `cubing/twisty` defines the `<twisty-player>` and `<twisty-alg-viewer>` custom elements. Components that render these tags must keep that import even when no binding from it is used.

### Player state comes from the player, through `Playback`
The play/pause button and the enabled state of the step buttons come from the player's own models: `experimentalModel.playingInfo` and `detailedTimelineInfo`. Nothing keeps a separate copy that could drift. So when playback reaches the end, the button flips back to "play" by itself.

Every player with playback controls is driven by one `Playback` (`cube/playback.svelte.ts`). The page or component that draws the buttons creates it, connects it to the player element with `use:playback.connect`, reads `playing`, `atStart` and `atEnd`, and calls `toggle`, `step`, `finish` and `reset`. `CubeStage` takes it as a prop; `PlayerCard` makes its own. `PairCube` has no controls and does not use it.

The workarounds this needs live only in `Playback`, and `playback.test.ts` pins each one:

- "Playing" counts only whole-timeline playback (`untilBoundary === "entire-timeline"`), because `playingInfo.playing` is also true while a single step animates.
- A step passes `autoSkipToOtherEndIfStartingAtBoundary: false`, so pressing it again at an end does not jump to the other end. The options need a cast: `untilBoundary` takes cubing.js's `BoundaryType` enum, which cubing.js does not export.
- `connect` takes an `HTMLElement` and casts it. cubing.js declares `TwistyPlayer` in two type files, and svelte-check gives the `<twisty-player>` tag the other one.
- Toggle follows the button's label: it plays whenever the button shows "play", including during a single step, and at the end it jumps to the start first. `togglePlay()` is not used, because it checks the raw flag and would pause a single step instead.
- `step` and `finish` ignore a press at the end they move towards, so callers only set `aria-disabled`.
- The camera's home position is still read from the player when it connects, so it depends on the camera attributes being set by then. Making it explicit is what remains of [#7](https://github.com/aljohn0422/cubesheet/issues/7).

### Sticker masks are custom orbit strings, not the built-in `"OLL"`/`"PLL"`
The player turns the cube with `x2` to put yellow on top ([0002](0002-cube-orientation-and-case-setup.md)). cubing.js masks follow the pieces, not the screen. So the built-in stickerings would treat the white layer as the last layer. `PLAYER_MASKS` therefore uses `experimental-stickering-mask-orbits` strings:

- Piece order: `EDGES = UF UR UB UL | DF DR DB DL | FR FL BR BL`, `CORNERS = UFR URB UBL ULF | DRF DFL DLB DBR`, `CENTERS = U L F R B D`. These are the pieces' solved positions before `x2`, so the original U layer (white) ends up at the bottom of the screen.
- Letters: `-` normal colours, `O` show only the primary colour (yellow), `I` grey out, `D` dim.
- `f2l`: first two layers in colour, last layer grey. `oll`: first two layers in colour, last layer yellow only.
- `ll` (PLL) has **no** player mask. The animation shows every sticker in its real colour, and `stage` only affects the 2D diagram.
- Masks are written for 3x3 orbits and are only used when `puzzle === "3x3x3"` (DESIGN.md, Don'ts).

Cross +1 builds its masks at runtime (`crossMask`):

- The white cross edges (cubing.js edges 0–3) are always lit, plus whichever F2L pairs are ticked.
- Everything else is light grey.
- Because masks follow the pieces, a lit pair stays lit wherever it moves.

### The current-move highlight reaches into cubing.js's DOM
cubing.js marks the move being played in its light-DOM alg viewer with `.twisty-alg-current-move`. `app.css` applies `filter: grayscale(1)` to that class, so the default blue marker becomes grey (DESIGN.md, Player Dialog). That class is a cubing.js internal, not a public API. Check it whenever cubing is upgraded.

### Dragging the cube
- `app.css` sets `touch-action: pinch-zoom` on `twisty-player`. One finger on the cube only turns the cube and never scrolls the page, and two fingers can still zoom the page, which Modern Web Guidance asks for (`none` would block that too). cubing.js itself only calls `preventDefault` on `touchmove`. To scroll, start the swipe outside the cube.
- cubing.js keeps turning the cube for 500 ms after a drag is released and offers no way to stop it. So `Playback` keeps putting the camera back each frame until 600 ms after the last release. A new drag on the cube cancels this.

## Consequences

- Upgrading cubing.js means re-checking three things: the side-effect element registration, the orbit order of the masks, and the `.twisty-alg-current-move` class name.
