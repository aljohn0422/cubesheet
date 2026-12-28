# 0020. Notes that make a ZBLL subgroup easier to memorise

- Status: Accepted
- Date: 2026-12-28

## Context

ZBLL has 472 cases in 40 subgroups, listed as plain algorithms. The user had drawn their own note for Pi 5: the same start position for every case, and lines between algorithms that are the inverse or the other hand of each other. All 472 cases were checked for those two relations. They form 163 families: 84 of four cases, 57 of two, and 22 cases alone. In 10 subgroups the relations stay inside the subgroup; in the other 30 some lead to another subgroup, always the same one (U4 with T4, or U1 with U2, L1 and L4).

## Decision

- **A subgroup can have a note**, written by hand in `$lib/data/zbll-notes.ts` and shown above its cases. So far T3, T5, Pi 5 and Pi 6.
- **One chart does both jobs.** The row is the right edge and the cell is the front edge, the two faces a solver sees. The rows and cells are ordered so that every related pair of cases is next to each other, and a pill on the line between them says 倒轉 or 反手. Six cells are tinted: those are memorised, the rest follow from a neighbour.
- **Pi 6 fits the same chart.** Its start position has the two right corners in opposite colours, where Pi 5 has them in the same colour. All its algorithms were already on the site; the ones chosen are those whose 倒轉 and 反手 are also listed. Where an algorithm is a palindrome, so that both relations give the same one, the pill says 反手, the easier of the two to do.
- **T3 and T5 fit it too**, held like Pi 5 with the two right corners in the same colour. A case on its own keeps the formula the site already listed first.
- **Chains are lettered A, B, C** in the order of the chart, by the user's choice (not 甲乙丙). The letters are in the text face and formulas in the mono face, so `B`, `D` and `F` do not read as moves.
- **One start position.** Every diagram has the same corners in the same colours. `sameColors` picks the `y` that puts those colours in place. The `y` in front of an algorithm is counted from that position. The cards below the chart are drawn from it too, so where the site drew a group from another side (T3 and T5), the `y` in front of every other formula on the card is worked out again.
- **Algorithms are chosen to follow from each other**, not to be the shortest. Pi 49 uses the inverse of Pi 59; the one with `F` stays in the list below.
- **Brackets are only the user's.** Pi 5 has the ones from the user's own note; Pi 49 and the other notes have none. An earlier version cut every algorithm into three lines with new brackets, so that an inverse read as the same lines backwards. The user rejected it: grouping follows the hands, not the symmetry.
- **On a phone the cells are one column in chain order**, because three columns of formulas do not fit. Related cases stay next to each other and the row heads are left out.

## Tried and dropped

- Two sections, 怎麼認 (a 4×4 table of the two edges) and 怎麼背 (cards per family, named 甲 to 己). Each case appeared twice, and the names were a detour between the picture and the algorithm.
- Diagrams from the angle of the hand. The user found that the arrangement was the problem, not the single picture.

## Checks

`zbll-notes.test.ts` checks that a note covers its subgroup once, that each algorithm solves the case it names, that rows and cells are told apart by the two edges, that each 倒轉 and 反手 is one, move by move, and that related cases are neighbours in the chart.

## Consequences

- The relations can be computed for other subgroups, but the order of the chart has to be found for each one, and another subgroup may not have one where every related pair is adjacent.
- A chain that spans subgroups needs one note for all of them. That is not built.
