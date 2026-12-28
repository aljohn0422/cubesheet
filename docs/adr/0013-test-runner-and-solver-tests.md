# 0013. Test runner, and tests for the cross solver

- Status: Accepted
- Date: 2026-12-13

## Context

The repo had no test runner. The cross solver was rewritten heavily in each of its three commits ([0009](0009-cross-trainer.md), [0011](0011-cross-trainer-rotation-ranking.md), [0012](0012-cross-trainer-xcross.md)), and those records cite one-off checks (400, 60, 200 and 300 scrambles) whose scripts were never kept. The solver is pure once it has a KPuzzle, so it can be tested in Node without a browser.

## Decision

### Runner
- **vitest 3.2.** vitest 4 and later need vite 6.4 or newer, and the repo is on vite 6.2.
- The config lives in `vite.config.ts` (`defineConfig` from `vitest/config`), so the `sveltekit()` plugin and the `$lib` alias apply to tests too.
- Tests are `src/**/*.test.ts` and run in the `node` environment. `npm test` runs them once and `npm run test:watch` keeps watching.
- Test files follow [0001](0001-no-code-comments.md): no comments.

### Solver tests (`src/lib/cross/solver.test.ts`)
- They go through the module's interface only (`loadCrossSolver`, `loadXCrossSolver`) and check the answers with cubing.js, not with the solver's own tables. "Solved" means the pieces sit where they sit on a solved cube held the same way (`z2` plus the solution's rotation).
- Scrambles come from a seeded generator, so every run uses the same ones. They are random move sequences, not random-state scrambles. Two are written out:
  - the page's placeholder scramble;
  - `F R' L' F' L' D F L2 D2 U' B' F2 R2 B' L R' U2 F D2 U2`, found by searching for a scramble whose top five would contain two solutions with the same end state if deduplication were removed. Such scrambles are rare (0011), so the seeded ones alone never hit the case.
- On every scramble the tests check:
  - each cross solution solves the cross, has `stm` moves and a rotation from `"" y y' y2`;
  - one to five solutions, sorted by the 0011 cost;
  - each solution is held with its cheapest `y` rotation;
  - no face turned twice in a row, and no two solutions with the same end state;
  - each XCross row solves the cross and its pair at its stated length, is held with its cheapest rotation, and is no shorter than the cross; the four rows cover the four pairs and are sorted by length.
- **Optimal and easiest are checked by brute force, on 4-move scrambles only.** There the optimum is at most 4, so a plain search over all move sequences can list every optimal solution. The tests compare the solver's length to it and the cost of its first solution to the cheapest one found. Longer scrambles would make this search too slow.
- The cost rule (0011) is written out in the test from the ADR's numbers, not imported from the solver. Changing the costs in the code without changing the record makes the tests fail.
- To check that the tests can fail, 12 deliberate bugs were put into the solver one at a time: a sixth solution, B or half turns made free, searching one move too deep, no deduplication, no rotation choice, an unsorted cross list, an unsorted XCross list, an XCross that is not the easiest, a pair edge left out, and `x2` instead of `z2`. Each one failed the run.
- The whole suite takes about a second, most of it building the XCross tables.

### Alg set tests (`src/lib/data/alg-sets.test.ts`)
- Each chapter's 收錄 count in `nav.ts` must equal the number of cases its alg set lists. The test maps each chapter URL to its sections, and fails if a chapter has a count but no registered alg set, or the other way round.
- **ZBLL's count stays a literal in `nav.ts`.** `nav.ts` is imported by the layout, so importing `zbll.json` (162 KB) there would ship it to every page. The test reads the JSON instead, so the literal cannot drift. It replaces the dev-only `console.warn` the ZBLL page used to run.
- Every case has a name, and its algorithm, displayed algorithm, setup and alternatives are text cubing.js can parse. No section lists a case twice.
- Looking a case up by name (`lookup`, and `picker` built on it) throws on a name that does not exist. A typo in a data file or a teaching figure therefore fails when the module loads, and the build fails with it, instead of drawing an empty card and counting it.

### Blindfold tests (`src/lib/blindfold/blindfold.test.ts`)
- The cube model came from another project with no tests ([0007](0007-blindfold-trainer-model.md)). The tests compare it with cubing.js on every turn and on seeded scrambles. The sticker layout and the Speffz letters are written out in the test, not imported, and the results of `R` and `U` are written out by hand so the comparison itself has a fixed point.
- On every scramble a trace must send each sticker to where cubing.js says it belongs, visit each displaced piece once, start at the buffer when the buffer piece is away, and list exactly the pieces that are home but turned.
- The recognition drill must show every sticker from all four angles and never a mirrored corner.

### Every push is checked (`.github/workflows/check.yml`)
GitHub Actions runs lint, the type check, the tests and the build on every push to any branch. A newer push to the same branch cancels the older run. It only reports: nothing blocks a merge unless the repository's branch rules require it.

## Consequences

- Changing the cost rule, `MAX_SOLUTIONS` or the hold rotation means changing the test and the record that decided it.
- The page's own flow (drawing scrambles until one qualifies, dropping overtaken requests) is not covered. It stays in the page until a second caller or the XCross cut-off from 0012 gives it a reason to move.
