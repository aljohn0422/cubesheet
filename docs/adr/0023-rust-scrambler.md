# 0023. Our own scrambler in Rust for 3x3x3 and 4x4x4

- Status: Accepted
- Date: 2026-12-30

## Context

The first 4x4x4 scramble took about 3 seconds in the browser, because cubing.js builds a large lookup table each time the page opens. The user asked for our own version, written from the WCA Regulations. [4b3](https://www.worldcubeassociation.org/regulations/#4b3) asks for a random state, every state equally likely, at least 2 moves from solved, and a random orientation for blindfolded events.

## Decision

- **`scrambler/` is a Rust crate** that is compiled to WebAssembly. It makes the scrambles for 333, 333oh, 333bf, 444 and 444bf. The other events stay with cubing.js, and so does any of these five if our scrambler fails to load.
- **State first.** The pieces are shuffled with `crypto.getRandomValues`, the state is solved, and the scramble is the solution backwards. Every scramble is played on the model and must reach the state it was made for.
- **3x3x3** is solved by the well-known two-phase method.
- **4x4x4** is reduced to a 3x3x3 first: one pair of opposite centres goes to its axis, then the other centres are sorted and each pair of wings is split over two kinds of places, and then a beam search joins the wings and finishes the centres. Keeping the 8,000 most promising positions per step replaces the large table that makes other solvers slow to start. The end is found by meeting a set of all positions within 5 turns of the goal.
- **The beam's judgement is learned.** `src/pair_cost.bin` holds a cost for each way two pairs of wings can lie, fitted on random walks from the goal by `cargo run --release --example learn_pair_cost`. It only affects speed and length: a wrong cost cannot make a wrong scramble.
- **Method, not code, from others.** TNoodle is AGPL. Its 4x4x4 method, reduction and then a two-phase finish, was read in the description of Chen Shuang's solver. No code was taken.
- **The `.wasm` file is committed**, because Vercel builds without Rust. `npm run build:scrambler` rebuilds it, `rust-toolchain.toml` pins the compiler, and CI fails if the file does not match the source.
- **It runs in one worker** (`src/lib/scrambler`), which loads 61 KB compressed.

## Checks

- `npm run test:scrambler` covers the turns, the reached states, the 2-move rule, the spread of drawn states and the 24 orientations.
- Before release, 1,600 3x3x3 and 1,000 4x4x4 scrambles were played on the cube models of cubing.js. Every one reached the drawn state, and the pieces were spread evenly.

## Consequences

- In Chromium on a cloud computer the first 4x4x4 scramble appears about 0.9 s after opening the timer, from 2.9 s. 3x3x3 hardly changes.
- 4x4x4 scrambles average 46 turns. The solver TNoodle uses averages 44.
- Scrambles after the first take longer to make than in most libraries, which `ScrambleQueue` hides.
- Changing the Rust source means rebuilding and committing the `.wasm` file.
