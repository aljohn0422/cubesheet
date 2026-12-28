# Glossary

Domain terms used in code, ADRs and reviews. Page text uses the Chinese names.

- **Case**: one situation an algorithm solves, such as OLL21 or ZBLL U 9. Stored as an `AlgCase`: a name, the main algorithm, optional alternatives, and for ZBLL a `setup` state.
- **Alg set**: the cases of one chapter, grouped into sections (`AlgSection`), such as F2L, OLL, PLL, 進階 F2L or ZBLL. The chapter's 收錄 count is the number of cases in its alg set.
- **Line**: one algorithm shown on a case card: the main line or an alternative (或). Each shows a move count (步) that leaves out whole-cube rotations.
- **Diagram**: the 2D picture of a case (sr-visualizer). It takes the algorithm that solves the case, so a case with a `setup` is drawn from `invert(setup)`. See ADR 0002.
- **Case presentation**: what a case card shows, worked out from a case and its section's stage: the diagram, how the 3D player starts (`x2`, setup, anchor, mask), and each line's move count. `$lib/case-presentation.ts`.
- **Stage**: how much of the cube a diagram or player shows: `f2l` and `oll` grey out the rest, `ll` shows the whole last layer.
- **Hold rotation**: the rotation that turns a scrambled cube yellow side up (`z2` in the cross trainer, `x2` for the 3D player). Only the module that owns a view knows its hold rotation.
- **Hold**: how the player holds a smart cube, named by the colours on top and in front, such as 黃上藍前. One of 24. See ADR 0017.
- **Practice step**: one thing the player does while practising an algorithm with a smart cube: a move with any cube rotation before it, or two moves on opposite faces that can be done in either order. `$lib/smart-cube/alg-steps.ts`.
- **Solve**: one timed attempt in the timer: its scramble, the raw time in milliseconds, a penalty and a favourite flag. `$lib/timer/schema.ts`.
- **Penalty**: `OK`, `+2` (two seconds added) or `DNF` (did not finish). The raw time is kept either way, so a penalty can be undone.
- **Result**: what a solve counts as: its time plus any +2, or DNF.
- **Session**: a named group of solves for one event (3×3 for now), such as 練習 or 單手. Stats are always per session.
- **ao5 / ao12**: the average of the last 5 or 12 results, dropping the best and the worst (5% from each end, rounded up). A DNF that survives trimming makes it DNF, so ao5 and ao12 are DNF from the second DNF.
- **Tombstone**: a deleted record kept with `deletedAt` set, so a later sync can pass the delete on.
