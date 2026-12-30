# 0008. Dependencies that only run in the browser

- Status: Accepted
- Date: 2026-11-25
- Replaces comments in: `vite.config.ts`, `333bld/practice/+page.svelte`, `cube/cubeImage.svelte`

## Context

SvelteKit renders pages on the server first. The scramble generator cannot be evaluated there.

## Decisions

- **cubing.js scramble generator** (`cubing/scramble`) starts a Web Worker. `$lib/scrambles.ts` is the only place that loads it, with a dynamic `import()`, for the events our own scrambler does not make ([0025](0025-rust-scrambler.md)), and pages ask for a scramble from `onMount` on. The timer, 智能魔方 and 盲解練習 take theirs from a `ScrambleQueue`, which makes the next one ahead of time. The timer keeps one queue per event. The cross trainer calls `randomScramble333` itself, because it throws away scrambles whose cross is too short.
- **Worker bundle format:** that worker code-splits. Vite's default worker format is `iife`, which cannot code-split. So `vite.config.ts` sets `worker.format: "es"`.
- The 2D diagrams and the 3D animation need no lazy loading any more ([0019](0019-own-diagrams-and-animations.md)): the diagrams are drawn on the server, and the 3D cube only touches the browser when it is mounted. Smart cube practice still loads when it is opened.

## Consequences

- Moving that import to the top of a module breaks SSR and the Vercel build.
- Removing `worker.format: "es"` breaks the scramble generator in production builds.
