# 0020. Notes that make a ZBLL subgroup easier to memorise

- Status: Accepted
- Date: 2026-12-28

## Context

ZBLL has 472 cases in 40 subgroups, listed as plain algorithms. The user had drawn their own note for Pi 5: the same start position for every case, and lines between algorithms that are the inverse or the other hand of each other. All 472 cases were checked for those two relations. They form 163 families: 84 of four cases, 57 of two, and 22 cases alone. In 10 subgroups the relations stay inside the subgroup; in the other 30 some lead to another subgroup, always the same one (U4 with T4, or U1 with U2, L1 and L4).

## Decision

- **A subgroup can have a note**, written by hand in `$lib/data/zbll-notes.ts` and shown above its cases. All 10 subgroups that are closed have one: U3, U5, L5, L6, T3, T5, H3, H4, Pi 5 and Pi 6.
- **One chart does both jobs.** The row is the right edge and the cell is the front edge, the two faces a solver sees. The rows and cells are ordered so that every related pair of cases is next to each other, and a pill on the line between them says 倒轉 or 反手. Six cells are tinted: those are memorised, the rest follow from a neighbour.
- **Pi 6 fits the same chart.** Its start position has the two right corners in opposite colours, where Pi 5 has them in the same colour. All its algorithms were already on the site; the ones chosen are those whose 倒轉 and 反手 are also listed. Where an algorithm is a palindrome, so that both relations give the same one, the pill says 反手, the easier of the two to do.
- **T3 and T5 fit it too**, held like Pi 5 with the two right corners in the same colour. A case on its own keeps the formula the site already listed first.
- **H3 and H4 show four cases twice.** These subgroups have 8 cases, and H looks the same after half a turn, so four of them can be met from either side. Both views have a cell, which fills all 12, with the same letter and the same moves after another `y`.
- **L5 and L6 have two relations each that no order can put side by side** (every order of rows and cells was tried). On a wide screen the pill then stands beside the name and says which case it follows from, such as `L 54 倒轉`. On a phone the related cases are always next to each other.
- **Five formulas are new** (U 27, U 55, L 53, L 55, L 59): the site had none that match their partner, so they are the 倒轉 or 反手 of a listed one. The listed formulas stay on the cards below. F moves have no 反手 here, because the mirror of `F` is `B'`, so those pairs use 倒轉.
- **A subgroup whose relations lead to another one still has its own chart**, because a solver first sees which subgroup it is. U4–T4 and U6–T6 are done: 7 of the 24 cases in each pair are memorised, all in the U subgroup. A T4 cell says which U4 case it is the 倒轉 of, in a pill that links to that cell, and a chain has the same letter in both charts. Every T4 cell sits where the U4 case with the same number sits, and likewise in T6 and U6.
- **S2 and AS1 are each other's other hand.** Both 反手 and 倒轉 lead from S2 to AS1 and back, so the AS1 chart is the S2 chart done with 反手: the same cell, the same letter, and a pill that names the S2 case. Two cells say 倒轉 instead, because their short formulas have `F` moves. Inside S2, doing both 反手 and 倒轉 gives the same moves from last to first. Four pairs follow from each other that way, and the pill says 倒序. So 8 of the 24 cases are memorised. No order of the rows puts all four pairs side by side, so S 24 has its pill beside the name. S6 and AS6 are the same kind of pair, with `R` and `U` moves only, so every AS6 cell says 反手; there S 65 has its pill beside the name. S5 and AS5 are too, but 9 cases are memorised, because only three pairs follow from each other in S5; four AS5 cells say 倒轉, and S 56 has its pill beside the name.
- **Chains are lettered A, B, C** in the order of the chart, by the user's choice (not 甲乙丙). The letters are in the text face and formulas in the mono face, so `B`, `D` and `F` do not read as moves.
- **One start position.** Every diagram has the same corners in the same colours. `sameColors` picks the `y` that puts those colours in place. The `y` in front of an algorithm is counted from that position. The cards below the chart are drawn from it too, so where the site drew a group from another side (T3 and T5), the `y` in front of every other formula on the card is worked out again.
- **Algorithms are chosen to follow from each other**, not to be the shortest. Pi 49 uses the inverse of Pi 59; the one with `F` stays in the list below.
- **Brackets are only the user's.** Pi 5 has the ones from the user's own note; Pi 49 and the other notes have none. An earlier version cut every algorithm into three lines with new brackets, so that an inverse read as the same lines backwards. The user rejected it: grouping follows the hands, not the symmetry.
- **On a phone the cells are one column in chain order**, because three columns of formulas do not fit. Related cases stay next to each other and the row heads are left out.

## Tried and dropped

- Two sections, 怎麼認 (a 4×4 table of the two edges) and 怎麼背 (cards per family, named 甲 to 己). Each case appeared twice, and the names were a detour between the picture and the algorithm.
- Diagrams from the angle of the hand. The user found that the arrangement was the problem, not the single picture.

## Checks

`zbll-notes.test.ts` checks that a note covers its subgroup once, that each algorithm solves the case it names, that the 12 cells are told apart by the two edges, that each 倒轉, 反手 and 倒序 is one, move by move, that related cases follow each other in a chain, and that every case leads back to one that is memorised.

## Consequences

- The other 20 subgroups with relations to another one do not have a note yet.
