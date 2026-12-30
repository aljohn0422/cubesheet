# 0025. Our own scrambler in Rust for 3x3x3 and 4x4x4

- Status: Accepted
- Date: 2026-12-30

## Context

The first 4x4x4 scramble took about 3 seconds in the browser, because cubing.js builds a large lookup table each time the page opens. The user asked for our own version, written from the WCA Regulations. [4b3](https://www.worldcubeassociation.org/regulations/#4b3) asks for a random state, every state equally likely, at least 2 moves from solved, and a random orientation for blindfolded events.

## Decision

- **`scrambler/` is a Rust crate** that is compiled to WebAssembly. It makes the scrambles for 333, 333oh, 333bf, 444 and 444bf. The other events stay with cubing.js, and so does any of these five if our scrambler fails to load.
- **State first.** The pieces are shuffled with `crypto.getRandomValues`, the state is solved, and the scramble is the solution backwards. Every scramble is played on the model and must reach the state it was made for.
- **3x3x3** is solved by the well-known two-phase method. It stops at the first solution of 21 turns or fewer: the user prefers speed to shorter scrambles. Tables folded by the symmetries of the cube keep them small enough to build on opening. Both phases also have a table of the near positions only (see below). The second phase may take 11 turns: a cap of 10 saves 0.4 turns and takes almost twice as long. As the end of a 4x4x4, the search goes on for 3,000 more positions, which takes about 3 ms and saves half a turn.
- **4x4x4** is reduced to a 3x3x3 first: one pair of opposite centres goes to its axis, then the other centres are sorted and each pair of wings is split over two kinds of places. About 100 such starts are kept, and a depth-first search joins the wings and finishes the centres, longest starts first.
- **Only the near part of the big tables is kept.** The full table of how far wings are from joined has 31 million entries: 8 MB, about 1.5 s to build in csTimer, or a large download. The search spends its time on the last turns, so `near.rs` stores only positions within a few turns and treats the rest as further away. It folds 16 symmetries and adds the parity of the wide turns, which halves the search. The first scramble uses 8 turns (1 MB, about 20 ms); the table for 9 turns (4 MB, about 0.3 s) is built while the second scramble is made. Both phases of 3x3x3 use the same store (`Slots` in `tables.rs`): 6 turns for the first scramble (0.5 MB each), then 7 turns (4 MB each, about 70 ms together), instead of full tables of tens of MB. A clash between two entries can only make the search look a little longer or skip a solution, never make a wrong scramble.
- **A solved 4x4x4 has no fixed way to be held.** When the solution ends with the cube turned over, the scramble is rewritten for that hold (`Turns::hold`). Reading the solution backwards without this gives the drawn state with its colours swapped, which is another state.
- **Blindfolded orientation is written as TNoodle writes it:** wide turns for 3x3x3, with the scramble never ending on the axis of the first one, and `x`, `y`, `z` for 4x4x4.
- **Method, not code, from others.** TNoodle's scramble library is GPL. It was read for the rules it applies and run as a judge, and no code was taken.
- **The `.wasm` file is committed**, because Vercel builds without Rust. `npm run build:scrambler` rebuilds it, `rust-toolchain.toml` pins the compiler, and CI fails if the file does not match the source.
- **It runs in one worker** (`src/lib/scrambler`), which loads 67 KB compressed and uses about 32 MB of memory.

## Checks

- `npm run test:scrambler` covers the turns, the reached states, the 2-move rule, both near tables, the spread of drawn states and the 24 orientations.
- The judge is the official Java library, `org.worldcubeassociation.tnoodle:lib-scrambles` 0.20.2 from Maven Central, run by hand outside this repository. Repeat this after a change to the turns or the solvers:
    - 200 3x3x3 and 300 4x4x4 scrambles made by TNoodle: our scramble for the same state gives an equal cube in TNoodle's own model, every time.
    - 1,000 states per puzzle drawn by us: TNoodle's model shows the drawn state after our scramble, every time.
    - 40,000 draws per puzzle from each side: the colours of pairs of stickers and the number of stickers at home are spread alike (chi-square).
    - TNoodle's own code finds nothing to merge in our scrambles, none within 1 turn of solved, and only its own 24 endings for blindfolded.
- An earlier check against cubing.js accepted swapped colours as the same state and missed a real fault. Compare states only up to how the cube is held (`same_puzzle`).

## Consequences

- In Chromium on a cloud computer, with nothing cached, the first 4x4x4 scramble appears about 0.5 s after opening the timer, from 2.9 s, and the first 3x3x3 one after 0.29 s, as before. Measure this inside the page: `waitForSelector` in Playwright looks only every 500 ms after a while.
- 3x3x3 scrambles average 20.5 turns. TNoodle searches at least 200 ms for each and averages 18.8; the Regulations set no length.
- 4x4x4 scrambles average 45.3 turns. The solver TNoodle uses averages 44. Twice the starts saves about 0.1 turn and takes about a fifth longer. A beam search with learned costs, used before, gave 47 turns in the same time.
- Node, same computer, median of cold starts for the first scramble and an average for the next ones (about 180 for 4x4x4, 200 for 3x3x3). The computer is shared, so read differences under a fifth as equal:

| Library | 3x3x3 first / next | 4x4x4 first / next | Download |
| --- | --- | --- | --- |
| Ours | 104 / 3 ms | 280 / 72 ms | 67 KB |
| @cubingcenter/scrambler | 91 / 1 ms | 381 / 69 ms | 33 MB |
| csTimer | 109 / 4 ms | 1411 / 229 ms | 94 KB |
| cube-kit | 313 / 9 ms | 801 / 212 ms | 58 KB |

- The algorithm and its tables decide the speed more than the language does. @cubingcenter/scrambler is Rust as well and ships exact tables; csTimer builds a table of 31 million entries when it opens.
- Changing the Rust source means rebuilding and committing the `.wasm` file.
