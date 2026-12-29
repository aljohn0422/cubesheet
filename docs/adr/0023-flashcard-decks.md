# 0023. Flashcard decks

- Status: Accepted
- Date: 2026-12-29
- Files: `src/lib/cards/`, `src/lib/components/cards/`, `src/routes/cards/`

## Context

Formulas are learnt by seeing a case and recalling what to turn. The user wants to pick cases while browsing, like filling a shopping basket, keep the pick as a named set, and practise it later, with or without a smart cube.

## Decision

- **A card is a case with one formula.** It is stored as set, case name and formula. The picture is worked out from the site's data, so a corrected diagram reaches saved decks. A case is in a deck once; adding another formula of it replaces the first.
- **A card shows the case the way the page does.** ZBLL notes turn some cases to another side, with another formula. `catalog.ts` reads the cases through the notes, so picture and formula stay a pair.
- **Picking is a mode.** The pages are read far more often than cards are picked, and a plus on every case made them busy and covered names in the ZBLL notes on a phone. In the mode the whole case is the target. The price is one more tap for a single card. The player dialog had a plus for that at first; it was removed at the user's request, so there is one way to add cards.
- **A deck is only a saved list.** No scores, no wrong counts and no history, at the user's request.
- **Basket and decks live in localStorage** under `cards`. They are a few kilobytes, unlike the solves of the timer. Broken entries are dropped when read. A card whose case no longer exists is not shown.
- **There is no flashcard page.** Basket and decks are a panel on every formula page, at the user's request, so picking cards and managing decks never leaves the formulas. The panel is loaded when first opened, because it needs the data of all sets. Only practice has its own address, `/cards/practice`, outside the menu; closing it goes back to the formula page at the same place.
- **The question is the picture, the answer is behind frosted glass** that clears with a tap. The shapes behind the glass are made up, so they give nothing away. The formula is not in the page before that, so a screen reader does not give it away. The arrows of a PLL picture also wait for the answer.
- **A smart cube is judged by the result, not by the formula.** `CaseAttempt` keeps a virtual cube in the state of the case and applies the player's turns to it. The cube in the hand can be in any state, so cases follow each other without setting them up. The goal is the picture of a finished stage: OLL is yellow on top, F2L ignores the last layer, and a last layer that is still turned counts as done.
- **Yellow has to be on top, but any side may be in front.** Four holds are followed at once, because the picture does not say which colour faces the player.
- **Nothing says "wrong".** Half way through a formula the cube looks as unfinished as after a mistake. The player starts the case again or opens the answer.

## Consequences

- A test runs every formula on the site through `CaseAttempt`. No case starts finished, and all of them end finished.
- Decks stay on one device and in one browser.
