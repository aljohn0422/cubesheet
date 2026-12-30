# 給老婆小孩的魔術方塊筆記

A Rubik's cube notebook for the family: CFOP algorithms with 2D diagrams and 3D playback, cross and blindfold trainers, a timer, and practice with a QiYi Bluetooth smart cube. Built with SvelteKit and deployed on Vercel.

## Run it

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run check` | Type check |
| `npm run lint` | Fails on code comments ([why](docs/adr/0001-no-code-comments.md)) |
| `npm run build` | Production build |
| `npm run test:scrambler` | Tests of the Rust scrambler (needs [Rust](https://rustup.rs)) |
| `npm run build:scrambler` | Rebuilds `scrambler.wasm` after a change in `scrambler/` |

GitHub Actions runs all of them on every push.

Smart cubes need a browser with Web Bluetooth, such as Chrome on Android or a computer.

## Where things are

| Path | Contents |
| --- | --- |
| `src/routes` | One folder per page |
| `src/lib/nav.ts` | The chapter list: menu, home page and reading order |
| `src/lib/data` | Algorithm sets and cross +1 examples |
| `src/lib/{cross,blindfold,timer,smart-cube}` | The logic of each tool, with its tests |
| `src/lib/scrambles.ts` | Random scrambles, shared by the tools |
| `scrambler` | The 3x3x3 and 4x4x4 scrambler in Rust ([why](docs/adr/0025-rust-scrambler.md)) |
| `src/lib/components` | Shared and per-tool components |
| `scripts/reco` | Rebuilds the cross +1 examples ([how](docs/adr/0005-cross-plus-one-example-pipeline.md)) |

## Before changing something

- [`PRODUCT.md`](PRODUCT.md): who it is for
- [`DESIGN.md`](DESIGN.md): visual rules
- [`GLOSSARY.md`](GLOSSARY.md): terms
- [`docs/adr`](docs/adr/README.md): why things are the way they are
- [`CHANGELOG.md`](CHANGELOG.md): versions, and when to raise them
