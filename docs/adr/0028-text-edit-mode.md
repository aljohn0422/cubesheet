# 0028. Text edit mode

- Status: Accepted
- Date: 2026-12-31
- Files: `src/lib/text-edits/`, `src/lib/components/text-edits/`

## Context

The user finds wording to fix and brackets to add while reading the site, mostly on a phone. Describing each spot in a chat takes longer than the fix. The user asked for a hidden way to change text on the page and to copy all changes at once, to paste to Claude, who changes the code.

## Decision

- **It changes nothing on the site.** Edits live in localStorage under `text-edits`, in one browser. The copied text is the only thing that leaves it.
- **Seven taps on the version number** in the menu show the button that starts it. Until then nothing points to it. It is hidden from readers, not protected; there is nothing to protect.
- **The spot is a page, a place and the original text**, not a selector. A person and Claude can both find it: section, case name, old and new text. The menu and the top bar belong to every page. Two spots with the same three are one spot.
- **A tap is matched by where the text is drawn**, because buttons lie over many formulas. While 修改 is on, the page gets no taps or keys, so a tap neither opens the player nor starts the timer. 瀏覽 gives them back, to reach another page or a dialog.
- **The page's own text nodes stay as Svelte made them.** The preview is an attribute drawn by CSS over the hidden original, so the page can still update and nothing has to be put back. In a flex or grid box that holds loose text the change is only marked, not drawn.
- **Curly quotes and full-width brackets in a formula become plain ones**, because phone keyboards insert them.
- **The form and the list are native `<dialog>` elements.** They stand above the player dialog without closing it or fighting over focus.
- **The tool loads only when it is on.** Every visitor gets only the store and the version line.

## Consequences

- An edit stays in the list after it is made on the site, until the user clears it.
- A component that shows a case sets `data-case`, or its name is missing from the copied text.
