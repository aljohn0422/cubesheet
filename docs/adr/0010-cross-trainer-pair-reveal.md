# 0010. Cross trainer: guessing where each F2L pair ends up

- Status: Accepted. Where the pair checkboxes sit is superseded by [0015](0015-cross-trainer-phone-training-loop.md): they moved under the playback controls, and the cell header is one reveal button.
- Date: 2026-12-03
- Supersedes: the pair checkbox row in [0009](0009-cross-trainer.md)
- Replaces comments in: `cross1/pair-cube.svelte`, `lib/cross/pairs.ts`, `333advanced/cross-trainer/+page.svelte`

## Context

The cross trainer is for practising where each F2L pair will be once the cross is done. In 0009 the only way to check was ticking a pair's checkbox and jumping the main player to the end, which shows the answer for every ticked pair at once. Each pair needs its own hidden answer that can be opened after guessing.

A flat net of the cube was tried first. It was dropped because a 3D cube matches how the pair is seen in hand.

## Decision

- Under F2L, each pair is a cell in one ruled frame (`.ruled-frame` / `.ruled-grid`, the ruled grid in DESIGN.md). The frame has two columns on phones and one row of four from `md` up. With two columns on desktop, the four mosaics were the largest block on the page, bigger than the main cube, and pushed it out of view; one row keeps the scrambled cube and the pairs on one screen.
- The cell header holds:
  - a checkbox, labelled by the pair's swatch, that lights the pair on the main cube, as in 0009. Its accessible name says so, because the old group label went away with the row;
  - an eye button in a fixed place at the right. It toggles the answer. Its label stays the same and `aria-pressed` carries the state.
- The cell body is a square mosaic. Clicking the mosaic or the eye button shows a still 3D cube (`PairCube`) at the end of the selected cross. Only the cross and that pair are lit. The cube can be dragged, and floating hint stickers show the hidden sides.
  - The mosaic is a fixed decorative pattern in low-contrast greys, not a blurred copy of the answer, so it gives nothing away and does not read as a broken image.
  - Revealed cubes are hidden again on a new scramble and when another solution is picked, so each one can be guessed first.
- A pair's player is created the first time it is shown and then kept. Hiding puts the mosaic back over it, and a new scramble or solution changes its setup in place. cubing.js 0.54 never releases a removed player's scene or `ResizeObserver`, so recreating it on every reveal would leak one player per click.
- `PairCube` takes the same camera distance as the main player (`CAMERA_DISTANCE` on the page), so both cubes look the same.
- `pairName(pair)` in `lib/cross/pairs.ts` builds the pair's name for both the swatch's screen-reader text and the labels in the cell.

## Consequences

- Up to five 3D players can be alive at once: the main one and four pair cubes.
- On a phone, two revealed cubes span most of the width. A swipe that starts on one turns the cube instead of scrolling the page.
