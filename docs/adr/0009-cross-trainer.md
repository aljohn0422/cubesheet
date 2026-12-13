# 0009. Cross trainer: optimal cross solutions

- Status: Accepted. The pair checkbox row is superseded by [0010](0010-cross-trainer-pair-reveal.md); the shape of `solve`'s result, the order of the list and its length by [0011](0011-cross-trainer-rotation-ranking.md); the search and the load time by [0012](0012-cross-trainer-xcross.md).
- Date: 2026-12-02
- Replaces comments in: `lib/cross/solver.ts`, `lib/cross/pairs.ts`, `cross1/pair-swatch.svelte`, `333advanced/cross-trainer/+page.svelte`

## Context

The 十字練習 page gives a random scramble and lists the shortest white crosses. Solvers use it to practise predicting, during inspection, where the four F2L pairs will be once the cross is done. The page does not list those positions. You check your guess by playing the cross on the 3D cube.

Other cross solvers work the same way at heart. csTimer's cross tool, for example, keeps pruning tables over the four cross edges and runs IDA* to find every shortest solution. Those tables cover where the edges are (11,880 ways) and how they are flipped. The state space is small: 4 edges, each in one of 12 places and one of 2 flips. The longest optimal cross is 8 moves (face turns).

## Decision

### Orientation
- The scramble is a WCA random-state scramble (`cubing/scramble`, loaded in the browser as in [0008](0008-browser-only-dependencies.md)). It is applied with white on top and green in front.
- Only scrambles whose shortest cross is at least `MIN_CROSS_STM` (5) moves are used. The page draws random-state scrambles until one qualifies. In a sample of 400 scrambles, 94% qualified (3 moves: 2, 4: 21, 5: 89, 6: 211, 7: 77), so a second try is rare.
- Then `z2` turns the cube over: yellow on top, white on the bottom, green still in front. All solutions are in this frame. The site's other pages also hold yellow on top ([0002](0002-cube-orientation-and-case-setup.md)). `z2`, unlike `x2`, keeps green in front, which is how cross solvers usually present a bottom cross.
- Only the solver knows the hold rotation. The page gets the player's start position from `startAlg(scramble)`, which is just the hold rotation before the first scramble arrives.

### Solver (`createCrossSolver(kpuzzle)`)
- Each white edge has a *spot*: place × 2 + flip, 24 values. A state is the four spots packed in base 24 (24⁴ = 331,776 entries). Some entries are unreachable, but this layout makes no permutation ranking necessary.
- Move tables come from the cubing.js KPuzzle transformations of the 18 face turns. They are not written by hand, so piece numbering and flip conventions match the rest of the site. Each move is a 24-entry spot table, so applying a move is four lookups and allocates nothing.
- One breadth-first search from the solved cross fills a distance table (`Uint8Array`, once per page load). It runs on the main thread: about 15 ms on a desktop, and 55–140 ms with the CPU slowed 4× to stand in for a mid-range phone. An earlier version built arrays on every move and took about 380 ms there, which froze the page while it loaded.
- Superseded by [0012](0012-cross-trainer-xcross.md): solutions come from a depth-first walk that only takes moves which lower the distance by exactly one. So every solution found is optimal, and all optimal ones are found.
- Duplicate solutions are pruned: no two turns of the same face in a row, and turns of opposite faces (`U D`, `R L`, `F B`) only in one fixed order.
- Superseded by [0011](0011-cross-trainer-rotation-ranking.md): all optimal solutions are listed, with no cap. A count over all 190,080 reachable cross states found at most 508 (on 8-move crosses). Among states of 5 moves or more, 62 have over 200 solutions. A list that long is still cheap to find and render.
- Superseded by [0011](0011-cross-trainer-rotation-ranking.md): `solve` returns `{ stm, moves }`. Every solution has the same length, so the length is stored once.
- `loadCrossSolver()` builds the solver once per session at module level, so coming back to the page does not rebuild the table. If the import fails, the cached promise is dropped so a later call can retry.

### Shared pair data
- The F2L pairs (corner and edge ids), the cross edges, the pair colours and the sticker mask live in `lib/cross/pairs.ts`. They are facts about the cube, not about the reco.nz examples. Both this page and 十字 +1 use them, and `PairSwatch` draws the two-colour swatch for both.

### Page
- While the first scramble is generated, an invisible scramble of typical length holds the scramble block at its final height, so the cube below does not jump when the real one arrives.
- The scramble is shown only after the solver is ready, because the solver decides whether it is kept. Both load in parallel when the page opens.
- Each 換一組 request gets a number. Only the latest one may show its result, and an older one stops drawing scrambles once it is overtaken. Retries take a variable number of tries, so without this an earlier click could finish last and replace a newer scramble.
- If loading fails, the page says so and offers a reload link. Chrome caches a failed dynamic import, so retrying in place does not help ([0008](0008-browser-only-dependencies.md)).
- The left side has the 3D player and playback controls, like 十字 +1 ([0005](0005-cross-plus-one-example-pipeline.md)). It starts from the scrambled cube and plays the selected solution. Controls: reset (including the camera), step back, play, step forward, and jump to the end of the cross. The last one is for checking a guess without watching the moves. Clicking the selected solution again resets the player.
- The camera is 6.67 away instead of cubing.js's default 6 for a 3x3, so the cube looks about 10% smaller and the hint stickers around it have more room. `CubeStage` takes this as `distance`. The smaller cube was asked for on this page only, so 十字 +1 keeps the default.
- Superseded by [0010](0010-cross-trainer-pair-reveal.md): each pair has a checkbox (under 貼紙) that lights its stickers on the cube. This uses the same mask as 十字 +1: the cross edges and centres are always lit. All four pairs start unticked, so at first only the cross is lit. The choice is kept across scrambles.

## Consequences

- Only the white cross is covered. Another cross colour would need a different `z2`-style rotation and different cross edge ids.
- The list shows only optimal solutions. Showing near-optimal ones as well would need a search that allows moves which do not lower the distance, and the list would grow much longer.
