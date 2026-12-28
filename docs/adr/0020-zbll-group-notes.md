# 0020. Notes that make a ZBLL subgroup easier to memorise

- Status: Accepted
- Date: 2026-12-28

## Context

ZBLL has 472 cases in 40 subgroups, listed as plain algorithms. The user had drawn their own note for Pi 5: the same start position for every case, and lines between algorithms that are the inverse or the other hand of each other. All 472 cases were checked for those two relations. They form 163 families: 84 of four cases, 57 of two, and 22 cases alone. In 10 subgroups the relations stay inside the subgroup; in the other 30 some lead to another subgroup, always the same one (U4 with T4, or U1 with U2, L1 and L4).

## Decision

- **A subgroup can have a note**, written by hand in `$lib/data/zbll-notes.ts` and shown above its cases. Pi 5 is the first.
- **One start position.** Every diagram of a note has the same corners in the same colours, so cases differ only in what has to be looked at. `sameColors` picks the `y` that puts those colours in place. The `y` in front of an algorithm is counted from that position.
- **Recognition is two edges**, the ones on the right and front faces, which are the faces a solver sees. Each is one of four colours, named by the corners. The two can never be equal, so the table is 4×4 with an empty diagonal and 12 cases.
- **Algorithms are chosen to follow from each other**, not to be the shortest. Pi 49 uses the inverse of Pi 59; the faster-looking one with `F` stays in the list below.
- **Brackets match across a family**, so an inverse reads as the same blocks backwards.
- **One building block is tinted**: `D' R U R' D` and its variants, in 9 of the 12 algorithms.

## Checks

`zbll-notes.test.ts` checks that a note covers its subgroup once, that each algorithm solves the case it names, that all cases share the guide corners and differ in the two edges, and that each 倒轉 and 反手 is one, move by move.

## Consequences

- The relations can be computed for other subgroups. The recognition step has to be found for each one, and the table only fits a subgroup that is told apart by the right and front edges.
- A family that spans subgroups needs one note for all of them. That is not built.
