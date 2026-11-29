# 0005. Cross +1 examples: where they come from and how they play

- Status: Accepted
- Date: 2026-11-25
- Replaces comments in: `scripts/reco/fetch.mjs`, `scripts/reco/analyze.mjs`, `data/cross-plus-one.ts`, `cross1/cube-stage.svelte`, `cross1/watch.svelte`

## Context

The 十字 +1 page teaches how strong solvers go from the cross into the first two F2L pairs, using real competition solves. These come from reconstructions on reco.nz.

## Decision

### Fetching (`node scripts/reco/fetch.mjs [listPages=6]`)
- The script downloads the raw HTML of official 3x3 CFOP reconstructions (50 per list page) into `.reco-cache/`. That folder is git-ignored and stays on your machine.
- It fetches politely: one request at a time, one second apart. Pages it already has are not fetched again.

### Analysis (`node scripts/reco/analyze.mjs` → `src/lib/data/cross-plus-one.json`)
1. **Parse** each solve: solver, time, scramble, and the moves and label of each step (inspection / cross / 1st pair …). The title comes in two layouts. It is either `Name - 3.40 3x3 solve` on one line, or the solver's name as its own link with `- 3.40 3x3 solve` on the next line.
2. **Replay and verify** each solve with cubing.js:
   - Only white crosses on the bottom are kept, which matches the site's yellow-top orientation ([0002](0002-cube-orientation-and-case-setup.md)).
   - The cross step must leave the cross complete, with the white centre still on the bottom. Checking only the start is not enough: wide moves inside the cross step can move white away and build another colour's cross.
   - After that, every step must place at least one new pair, until at least two pairs are done. Several pairs placed in one step all count.
   - "Solved" always means *relative to the current centres*. The script compares against a solved cube with the same centre layout, so wide moves and rotations do not break the check.
   - **A newly placed pair is identified by its pieces, not by its slot name.** Wide moves (`u`, `d` …) and rotations move already-placed pairs into other slots.
   - The rest of the solve (third pair to PLL) is kept too. A solve is rejected with a printed reason if a step label is unknown, a pair cannot be found, or the cube is not solved at the end (up to rotation).
   - From the third pair on, a step may end with the D layer turned or in the middle of a trigger that cancels into the next step. So pairs are checked with the D layer realigned, looking ahead into the next step's moves until a new pair appears.
   - Move lists are simplified only by merging consecutive turns of the same face (`U U` → `U2`, `U' U` → nothing). Nothing is rewritten across axes, so the solver's actual moves are kept.
3. **Select** clear examples:
   - Fewer rotations and fewer moves for the cross plus two pairs are better.
   - The script takes `PER_GROUP` normal examples (cross, then first pair) and `PER_GROUP` xcross examples, with at most `MAX_PER_SOLVER` per solver.
   - For now the page concentrates on the harder planning cases: a normal example needs a cross of at least `MIN_CROSS_STM` moves (6, so more than 5). xcross examples have no minimum.
   - xxcross solves (two or more pairs finished in the cross step) are a third group. All that pass the clarity limits are listed, without the per-group or per-solver limit, because there are few of them.
4. **Only objective data is stored:** moves, move counts (excluding rotations), and the cubing.js piece ids of each placed pair. The script writes no commentary or interpretation.
   - Each pair is shown as two joined sticker squares, one line per pair. The colour names (綠紅, 綠橘, 藍紅, 藍橘) are only there for screen readers. The colours come from the edge id, so wide moves and rotations do not change them, and a step may place several pairs (a multi-pair step or an xxcross).
   - Piece ids use cubing.js 3x3 numbering (`EDGES UF UR UB UL DF DR DB DL FR FL BR BL`, `CORNERS UFR URB UBL ULF DRF DFL DLB DBR`). The page uses them to choose which stickers to light up ([0003](0003-cubingjs-twisty-player-integration.md)).

### Playback (`CubeStage`, `Watch`)
- Each step plays as its own segment. The player sits at the step's `setup` (the scramble plus every earlier step) and plays only that step's moves when Play is pressed.
- Changing step (or example) pauses, jumps to the start of the new step (which is the end of the previous one) and resets the camera. Clicking the step that is already selected does the same. Nothing plays automatically.
- The default camera looks from above (latitude 32, longitude 24) in every step, the way the solver holds the cube. The white cross on the bottom is then seen only through the hint stickers or by dragging the cube.
- Controls: reset (including the camera) ｜ previous step, step back one move, play, step forward one move, next step. The single-move steps stay inside the current step.
- In the step list you can click any step to jump to it. You can also untick a step's pairs to hide their stickers. By default only the stickers of the cross and the first two pairs are shown. The third and fourth pairs, OLL and PLL start unticked, and switching examples goes back to this. Ticking an OLL step lights only the yellow stickers of the last layer. Ticking PLL (or EPLL, ZBLL) lights all of its colours.

## Consequences

- The JSON is generated and checked in. To refresh it, run fetch and then analyze. Never edit the JSON by hand.
- reco.nz markup changes break parsing in a visible way: solves get rejected rather than producing silently wrong data.
