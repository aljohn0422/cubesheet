# 0024. Fast formula pages

- Status: Accepted
- Date: 2026-12-29
- Files: `src/lib/components/case-sections.svelte`, `src/lib/components/cube/case-dialog.svelte`, `vis2dCard.svelte`, `alg-text.svelte`, `src/lib/components/cards/case-trigger.svelte`, `src/lib/zbll/note.ts`

## Context

Opening ZBLL from the menu froze a phone. One set is 72 cases with 279 formulas, all drawn in one go. In Chromium with the processor slowed six times, the page took 2.15 s to appear, with one block of 1.8 s. Downloads were not the cause.

## Decision

- **A case makes its player dialog on the first tap,** and one dialog serves all formulas of the case. Before, every formula set up its own dialog, whether it was opened or not. The dialog stays after closing, so focus and page scrolling go back in the normal way.
- **A formula that is only read is plain text.** The element for each move is only needed when a move is marked or can be tapped.
- **After a tap on a link the first group is drawn at once, the others one by one in the next frames.** All group headings are there from the start, so the outline is complete. A page from the server, a step back and a link to a place on the page draw everything at once, because the scroll position needs the full height.
- **The picture of a case in a ZBLL note is worked out when it is first drawn,** not for all notes when the page loads.

## Consequences

- ZBLL now appears in about 0.6 s under the same conditions, and the longest block is 0.3 to 0.4 s. The other formula pages gain from the first two points as well.
- For a moment after opening, the page is shorter than it will be.
