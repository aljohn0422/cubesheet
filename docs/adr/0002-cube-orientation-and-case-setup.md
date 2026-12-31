# 0002. Cube orientation and how a case's start state is defined

- Status: Accepted
- Date: 2026-11-25
- Replaces comments in: `vis2dCard.svelte`, `playerCard.svelte`, `case-tile.svelte`, `zbll/+page.svelte`, `data/types.ts`, `data/zbll.ts`, `scripts/reco/analyze.mjs`

## Context

The site draws every case twice: a 2D diagram and a 3D animation ([0019](0019-own-diagrams-and-animations.md)). The data comes in two shapes:

- **Normal case tables** (F2L, OLL, PLL, …) store only the algorithm. The case is "whatever this algorithm solves".
- **ZBLL** (from the older `solv` project's `zbll.json`) stores a yellow-top scramble state `setup` per case and several algorithms that solve it. Some of those algorithms finish one AUF (a `U` turn) short.

## Decision

1. **The site holds the cube yellow on top, white on the bottom.** Every CFOP and advanced page uses this orientation, including the white-cross Cross +1 examples. The one exception is the blindfold trainer, which uses the WCA scramble orientation (white top, green front), as its page text explains.
2. **Moves are worked out with white on top** (`U` is white), as in cubing.js. Every setup starts with `x2`, which puts yellow on top.
3. **Every line has one `setup`**, the moves from a solved cube to its start state:
   - Without a setup in the data, it is `x2` and the inverse of the line. Doing the line ends solved.
   - With one (ZBLL), it is `x2` and that setup, for every line of the case. The line may end one AUF away from solved.
4. **The diagram shows the main line's `setup`.** The ZBLL shape and group tiles do the same with the first case of each group.
5. **`AlgCase.setup` is optional and only ZBLL uses it.**
6. **One module owns these rules: `$lib/case-presentation.ts`.** `presentCase(case)` returns each line's setup, move count and bracket groups, and `stageStickers(stage)` says which stickers are grey. `case-card.svelte`, `player-card.svelte` and the ZBLL tiles only render what they return.
7. **`src/lib/case-presentation.test.ts` checks every case in every alg set with cubing.js:** the main line solves the start state, and so does every alternative from its own. An alternative may need a `U` turn first. Sune 1 and Sune 2 in 進階 F2L are like that today.

## Consequences

- New data with a known start state should set `setup`. Data without one leaves it unset.
- A new view of a case gets its start state from `presentCase`, not by prepending `x2` or inverting `setup` itself.
