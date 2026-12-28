# 0015. Cross trainer: one training rep on a phone

- Status: Accepted
- Date: 2026-12-19
- Supersedes: where the pair checkboxes sit, in [0010](0010-cross-trainer-pair-reveal.md)

## Context

A design review of the page (`.impeccable/critique/`) walked one rep as a cuber with the cube in hand and a phone beside it: scramble, inspect, do the cross, check the pairs, next scramble. On a 390×844 phone the main cube sits at y≈356–676, the F2L checkboxes at y≈1150 and the XCross rows at y≈1640. Ticking a pair or picking an XCross row changed a cube that was off screen, and 換一組 was only at the top, so every rep began with a long scroll back up. The page had no keyboard shortcuts, unlike 盲解練習 and 計時器, and never said what the drill was or which cross the pair answers follow.

Three layouts were weighed: a small cube pinned to the top while scrolling, a bottom action bar, and moving the pair checkboxes next to the cube. The user chose the last.

## Decision

- **The pair checkboxes sit under the playback controls**, one per pair with its swatch, as a group labelled 「在方塊上亮出 F2L 的貼紙」. They change the main cube, so they belong beside it. Ticking one shows the change on a cube that is already in view, on every screen size.
- **Each F2L cell does one thing: show its answer.** The cell header is a single button (swatch and eye) that toggles the reveal, with the same label and `aria-pressed` as before. The mosaic carries 「點一下看答案」 once a cross is chosen.
- **The F2L heading says which cross the answers follow**: 「解法 N 做完後」, or 「綠紅 XCross 做完後」 after an XCross row is picked. One line under it states the drill: 「先猜十字做完後四組各在哪，再點格子對答案。」
- **Picking a cross or XCross row brings the main cube into view** if it is not fully on screen (`scrollIntoView`, centred, smooth unless reduced motion is set). Picking a row means "play this", so the jump is expected.
- **A floating 換一組 appears once the scramble bar scrolls out of view.** It is a 56px yellow icon button (shuffle) with the Float shadow, bottom right in the thumb zone. It draws a new scramble and scrolls back to the top. It is `inert` while hidden. The review had suggested a bottom bar with play and step as well, but those are useless while the cube is out of view, and picking a row already brings the cube back.
- **Keyboard shortcuts**, shown under the controls only on devices with a fine pointer:
  - Space: 換一組 (as on 盲解練習);
  - Enter: play or pause;
  - ← / →: step;
  - 1–4: show or hide a pair's answer, in the order of the F2L cells.
  - Space and Enter are left to the browser when focus is on a link, button or label, so they keep pressing what is focused. All shortcuts are ignored in form fields and dialogs, and with Cmd, Ctrl or Alt held.

## Consequences

- The floating button can cover the right end of the pager cards at the bottom of the page; their text is on the left.
- Shortcut hints are hidden on touch screens, so a tablet with a keyboard does not see them.
- The scramble orientation wording, a way to see every sticker of the scrambled cube, and the playback position were left for a later pass.
