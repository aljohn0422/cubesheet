# 0008. Dependencies that only run in the browser

- Status: Accepted
- Date: 2026-11-25
- Replaces comments in: `vite.config.ts`, `333bld/practice/+page.svelte`, `cube/cubeImage.svelte`

## Context

SvelteKit renders pages on the server first. Two dependencies cannot be evaluated there.

## Decisions

- **cubing.js scramble generator** (`cubing/scramble`) starts a Web Worker. `$lib/scrambles.ts` is the only place that loads it, with a dynamic `import()`, and pages ask for a scramble from `onMount` on. The timer, 智能魔方 and 盲解練習 take theirs from a `ScrambleQueue`, which makes the next one ahead of time. The cross trainer calls `randomScramble333` itself, because it throws away scrambles whose cross is too short.
- **Worker bundle format:** that worker code-splits. Vite's default worker format is `iife`, which cannot code-split. So `vite.config.ts` sets `worker.format: "es"`.
- **sr-visualizer** depends on svg.js, which reads `window` as soon as it is imported. `CubeImage` imports it dynamically inside an `$effect` ([0004](0004-client-side-2d-diagrams.md)).

- **The 3D player in case tables** (`PlayerCard`, which pulls in `cubing/twisty` and three.js, about 210 KB gzipped) is not a static import of `Vis2dCard`. It only shows inside the dialog, and as a static import it delayed hydration, and so every 2D diagram, by about 3 seconds on a slow phone. `Vis2dCard` loads it with `import()` once the page is idle, and the dialog awaits the same promise. If the dialog opens before it has loaded, a 224px placeholder holds the space, and pressing on a case also starts the load. When the player mounts late it moves focus to its play button, because the dialog's own autofocus ran before the button existed. If the import fails, the cached promise is dropped, so the next attempt retries, and the dialog offers a page reload. Only the first card on a page schedules the idle prefetch. The 十字 +1 page still imports its player statically, because the player is on the page from the start.

## Consequences

- Moving either import to the top of a module breaks SSR and the Vercel build.
- Removing `worker.format: "es"` breaks the scramble generator in production builds.
