# 0022. Layout of the large sets, and the formula font

- Status: Accepted
- Date: 2026-12-29

## Context

A layout review of the library pages found that ZBLS and ZBLL showed fewer than five cases per desktop screen, that the picker was out of reach after scrolling, and that a phone opened a link without showing which group was chosen. The user also disliked the formula font, which was the monospace of whatever device showed the page.

## Decision

- **ZBLS and ZBLL use the wide column**, and a card with several formulas puts its diagram beside them when the grid is at least 52rem wide. A container query decides, not the screen width, because the same card also sits in the narrow column. Three columns were tried: more formulas broke in two and the page was longer.
- **On a phone the card stays stacked.** Side by side, almost twice as many formulas broke in two.
- **The picker is large tiles in a grid.** The first tiles were 72px wide with a 48px diagram, and the user found them small. They now fill the column, and a phone shows four per row instead of a strip that scrolls sideways. The tabs in the top bar are 16px and mark the choice with the same yellow chip. The formulas in the list stay 14px: at 15px the U set wraps 96 formulas instead of 59 at 1440px.
- **The picker hands its tabs to the layout** through `page-bar.svelte.ts`, which draws them in a bar that was already there. Choosing one scrolls back to the start of the cases. These pages have no outline on a desktop, because the tabs list the same groups.
- **The button of a card lies over the whole card and the other formulas lie above it**, so the subgrid rows are direct children and no button has to be a grid.
- **Formulas are set in Inter**, like the rest of the site, at medium weight with 0.14em of extra space between moves. The user chose it from eight faces shown on real formulas, over JetBrains Mono, which was tried first. It is the same on every device and adds no download.
- **The line under a case is 2px and darker, the lines between its formulas are fainter.** They were the same hairline, and the user could not see at a glance which formulas belong together. An 8px strip was as clear but took more room.
- **Case names are in the amber text colour**, by the user's wish to tell a name from a formula at a glance. Grey was too close to the formula and blue is a cube colour.

## Consequences

- With the wide page, the formulas of ZBLL U that break in two went from 143 to 59 of 279, and the page is 36% shorter at 1440px.
