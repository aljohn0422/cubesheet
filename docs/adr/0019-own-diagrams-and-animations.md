# 0019. Draw the case diagrams and the 3D animations ourselves

- Status: Accepted
- Date: 2026-12-28
- Supersedes: [0003](0003-cubingjs-twisty-player-integration.md), [0004](0004-client-side-2d-diagrams.md)

## Context

Cases were drawn by two libraries: sr-visualizer for the 2D diagram and cubing.js `<twisty-player>` for the animation. They disagreed on orientation and colours, the diagrams had to be repainted after drawing, and the player was about 210 KB that had to load in the background. The smart cube pages already had their own 3D cube ([0017](0017-smart-cube-view.md)), so the same case looked different in the animation and in practice.

## Decision

- **One model of the cube** (`$lib/cube/cube-state.ts`) feeds both. `stickersAfter(alg)` says which sticker is at each of the 54 places, and `turnPieces` turns the 26 pieces for the 3D cube. Moves are read by `readPart`, which the smart cube practice also uses.
- **One start state per line.** `presentCase` gives every line a `setup`: `x2`, then the case's own setup or the inverse of that line. The diagram and the animation both start from it, so there is no anchor any more.
- **What is hidden is one string of 54 letters**, a colour for each sticker of the solved cube or `X` for grey (`stageStickers`, `crossStickers`). It follows the pieces. The yellow centre is always shown, now also in F2L diagrams.
- **Diagrams are plain SVG** (`diagram.ts`, `case-diagram.svelte`), one path per colour, and are part of the server-rendered page. The top view has no dark body: it only reached the nine middle stickers and looked like a stray frame, so the gaps are plain and equally wide.
- **F2L diagrams use the same flat stickers as OLL and PLL**, seen from the front corner of the cube. They were first drawn like the 3D cube, with solid pieces, a dark body and light per face, but the user found that hard to read: dark grey pieces next to dark seams weighed as much as the pair. An earlier try with loose stickers had failed because white was hard to tell from grey, so white now has a dark edge and hidden stickers are a light grey. Solved pieces keep their full colour. It is SVG and not a rendered picture, so it is sharp at any size, is part of the page before scripts load, and follows the algs.
- **Hidden stickers are a light grey (`#dcdee2`) and yellow is a deep one (`#FBC40A`)**, chosen by the user from side by side pictures. Hidden stickers used to be a dark grey that was stronger than the yellow, so OLL was hard to read. Leaving out the grey side stickers was tried, but the user preferred the whole outline. Square stickers with a dark line around each were easy to read, but the user found them ugly, like toy bricks. A lighter grey disappears on the Soft Panel of the library pages. The yellow is the site's cube yellow, so diagrams and animations match.
- **The animation is the smart cube's 3D cube** (`alg-cube.svelte`), posed by `Playback`. `Playback` holds the whole timeline: where it is, where it is going, the speed and the view angle. A quarter turn takes 1 second and a half turn 1.5 at speed 1. While playing, a move ends and the next one starts at 0.6 of the average speed, so the cube does not stop between moves; only the first move eases in and the last one eases out. A single step still comes to rest. Pressing a step quickly several times counts every press. Dragging turns the cube, up to looking straight down or almost straight up, and reset puts it back.
- **No hint stickers.** The floating stickers beside the cube were not needed, by the user's choice. Hidden sides are seen by dragging.
- **Every formula on a case card, in the player and in practice is drawn by one component** (`alg-text.svelte`), above the cube in both dialogs. The next move is marked in yellow, brackets are not. Tapping a move jumps to just before it. Bracketed groups used to be inline blocks, which broke inside themselves with uneven line heights; now the text wraps as one paragraph and only short groups are kept whole.
- **One playback row** (`playback-bar.svelte`) serves the player and both cross pages.
- One finger on the cube turns it and two fingers still zoom the page (`touch-action: pinch-zoom`).
- The cube is always drawn at twice the CSS size. At 1× thin seams showed on grey pieces.

## Checks

`cube-state.test.ts` compares every move, every line of every alg set and every cross example with cubing.js, which stays as a dependency for scrambles and the cross solver. When the diagrams were replaced, all 14,160 stickers on the case pages were compared with the old ones; only the 50 F2L centres differ.

## Consequences

- Only 3x3 is supported. The unused `puzzle` option of the case card is gone.
- The animation needs WebGL 2. Without it a short message is shown, and the diagrams still work.
- Each 3D cube on a page uses one WebGL context. The cross trainer can have five.
