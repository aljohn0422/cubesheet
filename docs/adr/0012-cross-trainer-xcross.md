# 0012. Cross trainer: XCross for each pair

- Status: Accepted
- Date: 2026-12-04
- Replaces comments in: `lib/cross/solver.ts`, `333advanced/cross-trainer/+page.svelte`

## Context

An XCross solves the cross and one F2L pair together. Whether one is worth it depends on how many moves it adds to the cross. The page should show, for the current scramble, how long the XCross for each of the four pairs is, so the cuber can judge whether any of them is reasonable. Long ones are listed too for now, so a cut-off can be chosen later from real examples.

## Decision

- A new XCross section sits last, below F2L. Predicting the pairs is the page's main task, so F2L stays right under the cross; the XCross list also arrives later than the rest. It has one row per pair: the pair's colours, the optimal length, how many moves that adds to the optimal cross (`+2`), the rotation and the moves. Rows are sorted by length; ties keep the pair order.
- Each pair shows one solution: the easiest under the same `y` rotation and cost ranking as the cross (0011), deduplicated by end state.
- Clicking a row plays it on the main cube like a cross solution, and ticks that pair's checkbox so its stickers are lit. Clicking the active row resets the player. The page keeps the chosen solution object itself, so a cross row and an XCross row with identical moves (when the XCross adds nothing) are still told apart. Both lists share one row snippet. The tick stays after another solution or a new scramble is chosen, like a tick made by hand.
- The search is IDA* over the four cross edges plus the pair's corner and edge. The estimate is the largest of three distance tables: the cross table, and two tables over the pair's corner and edge with two of the cross edges each (24⁴ states, the same size as the cross table). The cross now goes through the same search with only its own table, which is exact, so its results are unchanged. Corners get 24-entry spot tables too (place × 3 + twist). The search builds a new spot array at each node, which is fast enough at these depths.
- Smaller tables (the pair with one cross edge) build in 76 ms instead of 236 ms, but the slowest scramble then took 110 ms to search instead of 16 ms. The larger tables were kept.
- The eight pair tables take about 250 ms to build on a desktop. Superseding the timing in 0009, they are built only after the first scramble is shown, one table per task with a `setTimeout` between them, so the page stays responsive. `loadXCrossSolver()` caches them like the cross solver and retries after a failure. If only the XCross part fails, only its section shows "—"; the scramble and the cross list stay. The solver returns the list already sorted by length.
- Checked on 300 scrambles (1,200 XCrosses): every shown solution solves the cross and its pair at the stated length. All four pairs took at most 16 ms per scramble (up to 40 ms in a later run). Lengths ranged from 4 to 9 moves; the added moves were 0 (1.5%), 1 (19%), 2 (47%), 3 (28%), 4 (4%), 5 and 6 (under 1%).

## Consequences

- Every pair is listed however long its XCross is. A later decision may hide the ones that add too many moves.
- The main cube's camera faces the front-right slot, so an XCross into a back slot has to be turned to be seen.
