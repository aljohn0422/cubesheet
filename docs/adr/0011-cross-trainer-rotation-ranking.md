# 0011. Cross trainer: inspection rotation and ranking by ease

- Status: Accepted
- Date: 2026-12-04
- Replaces comments in: `lib/cross/solver.ts`, `333advanced/cross-trainer/+page.svelte`

## Context

0009 lists every optimal cross solution for the cube held yellow up, green front. Many of them lean on B, D or L turns, which are slow to execute. In a real solve the cuber picks how to hold the cube during inspection, so the same solution can often be done with friendlier faces after a `y`, `y'` or `y2`.

Other tools handle this in different ways. or18's cross solver takes a fixed rotation prefix and a restricted move set, with no ranking ([documentation](https://or18.github.io/RubiksSolverDemo/documentation.html)). CubeCue ranks moves with a comfort cost: HTM plus 2 per rotation, 2 per B, 1 per D, 0.35 per F and 0.15 per L ([README](https://github.com/prod1gle/rubiks-cube-ai-coach)). Trangium's movecount coefficient adds 0.65 per half turn.

## Decision

- Only `y` rotations are considered. `x` and `z` would take the cross off the bottom, which CFOP does not do.
- Every optimal solution is tried under no rotation, `y`, `y'` and `y2`, and the cheapest is kept. A rotation is free, since it happens during inspection.
- Cost per move: 1, plus 0.65 for a half turn, plus a face cost of U 0, R 0, L 0.15, F 0.35, D 1, B 2. These follow CubeCue and Trangium. The code counts in hundredths (100 per move) so the sums are whole numbers: adding 0.15 and 0.65 in a different order gave different floating-point totals, which broke ties at random.
- Rotating does not change the length, so every solution shown is still optimal. They are sorted by cost, so the easiest comes first and is picked by default.
- At most 5 are shown (`MAX_SOLUTIONS`). The page is for predicting the pairs, not for comparing every cross, and the full list could run to 508.
- Solutions that leave the whole cube in the same state are shown once, keeping the easiest. The states are compared before the rotation, since a `y` also turns the centres and would make the same state held two ways look different. Reorderings such as `R L` / `L R` are already pruned by the search (0009). This also catches different move sequences that happen to end in the same state, for example `y R' D' R F D2 R` and `y D2 F L D' L' R`. That happens about 3 times in 10,000 solutions. Both give the same pairs, so the second would be the same question twice.
- The badge shows only the length, since the count would no longer match the list.
- A rotated solution's faces are found from the puzzle itself: face `g` is the move whose transformation equals `r⁻¹ f r`. This avoids a hand-written table. Checked on 60 scrambles: all 641 solutions solve the cross and have the optimal length.
- `solve` now returns `{ stm, solutions }`, each solution being `{ rotation, moves }`. `solutionAlg` joins them for the player. Over 200 scrambles a call took at most 1 ms, and no shown solution had the same end state as another. A later check over 300 scrambles, comparing states before the rotation, also found none.
- The list shows the rotation in its own column. The main player and the pair cubes play the rotation first, so after a `y2` the pair cubes show the cube as it is held, with blue in front.
- Solutions one move longer than optimal are not offered. The page trains predicting the pairs after the cross, not finding the most comfortable cross.

## Consequences

- The cost is a fixed rule of thumb. It ignores regrips and how one move flows into the next.
- Ties keep the order the search found them in, preferring no rotation.
