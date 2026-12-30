# Glossary

Domain terms used in code, ADRs and reviews. Page text uses the Chinese names.

- **Case**: one situation an algorithm solves, such as OLL21 or ZBLL U 9. Stored as an `AlgCase`: a name, the main algorithm, optional alternatives, and for ZBLS and ZBLL a `setup` state.
- **Alg set**: the cases of one chapter, grouped into sections (`AlgSection`), such as F2L, OLL, PLL, 進階 F2L, ZBLS or ZBLL. The chapter's 收錄 count is the number of cases in its alg set.
- **Line**: one algorithm shown on a case card: the main line or an alternative (或). Each shows a move count, written `(13)`, that leaves out whole-cube rotations.
- **Diagram**: the 2D picture of a case, drawn from the start state of its main line. `$lib/cube/diagram.ts`, ADR 0019.
- **Case presentation**: what a case card shows, worked out from a case: each line's start state (`setup`, with `x2` in front), bracket groups and move count. `$lib/case-presentation.ts`.
- **Stage**: how much of the cube a diagram or player shows: `f2l` and `oll` grey out the rest, `ls` is `f2l` with the yellow stickers of the top edges, `ll` shows the whole last layer.
- **Note**: how to recognise and memorise one ZBLL subgroup, such as Pi 5. `$lib/data/zbll-notes.ts`, ADR 0020.
- **Chain**: cases in a note whose algorithms follow from one another by 倒轉 (the inverse) or 反手 (every turn the other way, in the same order: a front-back mirror) or 倒序 (the same turns from last to first, which is both of them together). One of them is memorised. Labelled A, B, C on the page, by the user's choice.
- **ZBLS**: putting in the last F2L pair so that the yellow cross is done too. **VHLS** is its easiest part, F2L 1 to 4. ADR 0021.
- **Hold rotation**: the rotation that turns a scrambled cube yellow side up (`z2` in the cross trainer, `x2` for cases). Only the module that owns a view knows its hold rotation.
- **Hold**: how the player holds a smart cube, named by the colours on top and in front, such as 黃上藍前. One of 24. See ADR 0017.
- **Practice step**: one thing the player does while practising an algorithm with a smart cube: a move with any cube rotation before it, or two moves on opposite faces that can be done in either order. `$lib/cube/alg-steps.ts`.
- **Card (記憶卡)**: a case with the one formula to recall for it. **Basket (籃子)**: the cards picked while browsing. **Deck (題組)**: a basket saved under a name. ADR 0023.
- **Solve**: one timed attempt in the timer: its scramble, the raw time in milliseconds, a penalty and a favourite flag. `$lib/timer/schema.ts`.
- **Stage times (分段)**: when each of Cross, the four F2L pairs in the order they were solved, OLL and PLL ended in a solve, as told by a smart cube. `$lib/timer/stages.ts`, ADR 0027. Not the **Stage** of a diagram.
- **Penalty**: `OK`, `+2` (two seconds added) or `DNF` (did not finish). The raw time is kept either way, so a penalty can be undone.
- **Result**: what a solve counts as: its time plus any +2, or DNF.
- **Session**: a named group of solves for one event (`EVENTS` in `$lib/timer/schema.ts`), such as 練習 or 單手. Stats are always per session.
- **ao5 / ao12 / ao100**: the average of the last 5, 12 or 100 results, dropping 5% from each end, rounded up: the best and the worst, or five of each for ao100. A DNF that survives trimming makes it DNF, so ao5 and ao12 are DNF from the second DNF and ao100 from the sixth. ao100 shows only on the results page.
- **New record (最佳)**: the last solve beats the session best single, ao5 or ao12 from before it. Counted from the 13th solve on.
- **下次要 (target)**: the slowest next time, as shown to the hundredth, that would still beat the session best single, ao5 or ao12.
- **Sitting (一輪)**: solves of one session with less than 30 minutes between each and the next. Worked out from `createdAt`, never stored.
- **Tombstone**: a deleted record kept with `deletedAt` set, so a later sync can pass the delete on.
