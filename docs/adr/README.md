# Architecture Decision Records

These record non-obvious decisions. Code comments are banned ([0001](0001-no-code-comments.md)), so a "why" that the code cannot say for itself goes here. Visual rules go in [`DESIGN.md`](../../DESIGN.md).

| # | Decision |
| --- | --- |
| [0001](0001-no-code-comments.md) | No comments in source code; enforced by `npm run lint:comments` with a ratchet |
| [0002](0002-cube-orientation-and-case-setup.md) | Yellow-top orientation; how `setup`, `case` and each line's start state relate |
| [0003](0003-cubingjs-twisty-player-integration.md) | How the 3D player is used: state, custom sticker masks, current-move styling (superseded by 0019) |
| [0004](0004-client-side-2d-diagrams.md) | 2D diagrams drawn in the browser by sr-visualizer with VisualCube parameters (superseded by 0019) |
| [0005](0005-cross-plus-one-example-pipeline.md) | Cross +1 examples: fetching and analysing reco.nz, and playback |
| [0006](0006-site-structure-and-shared-ui.md) | Anchors, site title, index navigation, subgrid case cells, dialog focus |
| [0007](0007-blindfold-trainer-model.md) | Blindfold trainer: cube model, Speffz rules, recognition rotation |
| [0008](0008-browser-only-dependencies.md) | Dependencies that load only in the browser, and the ES worker format |
| [0009](0009-cross-trainer.md) | Cross trainer: optimal cross solver, playback and pair stickers |
| [0010](0010-cross-trainer-pair-reveal.md) | Cross trainer: one cell per F2L pair, hidden 3D cube revealed on demand |
| [0011](0011-cross-trainer-rotation-ranking.md) | Cross trainer: best `y` rotation per solution, ranked by an ergonomic cost |
| [0012](0012-cross-trainer-xcross.md) | Cross trainer: optimal XCross for each pair, built after the first scramble |
| [0013](0013-test-runner-and-solver-tests.md) | vitest as the test runner; the cross solver and the alg sets tested in node |
| [0014](0014-timer-data-model.md) | Timer: versioned records with UUIDs, tombstones and last-writer-wins, stored in IndexedDB |
| [0015](0015-cross-trainer-phone-training-loop.md) | Cross trainer on a phone: pair checkboxes under the cube, floating 換一組, keyboard shortcuts |
| [0016](0016-smart-cube-connection.md) | Smart cube: QiYi over Web Bluetooth, how the address is found, and the test page |
| [0017](0017-smart-cube-view.md) | Smart cube view: gyro, finding the hold from a scramble, and the stickerless WebGL cube |
| [0018](0018-smart-cube-alg-practice.md) | Practising an algorithm with a smart cube: checking each turn, undoing mistakes, one shared connection |
| [0019](0019-own-diagrams-and-animations.md) | Our own case diagrams and 3D animations, from one model of the cube |
| [0020](0020-zbll-group-notes.md) | ZBLL subgroup notes: one chart for recognising cases and for how their algorithms are related |
| [0021](0021-zbls-library.md) | ZBLS and VHLS: one library for the last F2L pair with the yellow cross |
| [0022](0022-library-layout-and-formula-font.md) | Layout of ZBLS and ZBLL, the tabs in the top bar, and the formula font |
| [0023](0023-flashcard-decks.md) | Flashcard decks: picking cases while browsing, saving them as a deck and practising it |
| [0024](0024-fast-formula-pages.md) | Fast formula pages: one dialog per case, made on the first tap, and groups drawn over several frames |
| [0025](0025-rust-scrambler.md) | Our own scrambler in Rust, compiled to WebAssembly |
| [0026](0026-timer-app.md) | The timer as an installable app that works offline |
| [0028](0028-text-edit-mode.md) | Hidden text edit mode: marking wording to fix on the page and copying the list |

## Adding one

Copy the shape of an existing record: a title, then Status, Date and the files it replaces comments in, then Context, Decision and Consequences. Number it next in sequence. To change a decision, write a new record that supersedes the old one, and mark the old one `Superseded by NNNN`.
