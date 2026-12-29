# 0018. Practising an algorithm with a smart cube

- Status: Accepted
- Date: 2026-12-28
- Files: `src/lib/smart-cube/alg-steps.ts`, `alg-practice.ts`, `session.svelte.ts`, `sounds.ts`, `src/lib/components/smart-cube/alg-practice.svelte`, `cube-connector.svelte`, `src/lib/components/cube/case-dialog-body.svelte`

## Context

Children practise algorithms with the cube in their hands. A wrong turn has to be noticed at once, and one mistake should not mean starting over. Some of them cannot read notation. The cube reports quarter turns of its six coloured faces, not slices, wide moves or whole-cube rotations.

## Decision

- **Every line on every case card can be practised.** One button beside the close button switches between the animation and practice. It is a rounded square, not a circle, and stays out of the playback row, because it changes the view and does not control playback. It sits in the shared dialog, so new alg sets get it for free.
- **Notation and a moving cube are always shown together.** A line of words for each step (右邊往上) was tried and removed at the user's request; it is kept only as the cube's label for screen readers. Counts, praise and the hold were also shown as text, and removed for the same reason: only the algorithm, the cube and the controls stay. A finished round has its own sound. The cube shows the real state of the cube in the hand, in a fixed view, and repeats the next step. The gyro is not used here: a fixed picture shows how to hold the cube.
- **Text is only for what the player cannot go on without.** Buttons stay, and so do short errors that need an action. Explanations, connection status, praise and usage dates are left out, here and on the smart cube page. A lost connection or a cancelled picker says nothing, since the connect button is back; both are in the log. The browser flag steps show only when the cube did not answer, and the battery only at 15% or less.
- **Only the turn to do next is animated.** At first the player's own turns were animated too, and it was unclear which movement was an instruction. Now the picture jumps to the state after the turn, then shows the next step, or the way back after a mistake. Halfway through a slice the picture stays on the slice being shown.
- **Algorithms are translated into face turns.** `algSteps` follows the hold through the algorithm. A slice or wide move turns the outer layers against the centres, and then the hold changes. Rotations join the next move, since the cube cannot report them. A test runs every line on the site through cubing.js and compares the two.
- **One mistake makes one sound.** The warning plays when the mistake starts. Further wrong turns, and the turns back, are silent until the player is on track again, which plays the usual right sound.
- **Not everything unexpected is a mistake.** Half turns count either way round. The two sides of a slice, and moves on opposite faces, count in any order. Going back over the last turn asks for it again without the warning sound.
- **A mistake is shown on the cube, without words.** 轉錯了 and the like were text at first, and a young child cannot read them. Signs above the cube (a red cross, a restart arrow, a small cube for the hold) were tried and removed at the user's request: they looked foreign beside the lifelike cube and repeated what the arrow and the restart button already say. Red against black alone does not tell which one is normal, so movement does: the way back blinks, the next step stays still, and the picture shakes once when the mistake starts. The blink is about once a second, well under the three flashes a second that can harm, and stops with reduced motion. Past four turns the cube fades, which leaves the restart button. The scramble on the smart cube page points back in the same way.
- **After a mistake the cube shows how to undo it,** one turn at a time, and practice goes on from the same step. Past four turns it suggests starting over, and the restart button turns yellow.
- **The hold is fixed: yellow up, blue in front.** A choice of front colour, and switching by itself after three turns that fit another hold, were both tried and removed at the user's request. One rule is easier for a child, and every turn can be judged from the first one.
- **An arrow stays on the layer to turn, and the demonstration rests longer than it moves.** The loop used to snap back to the start every two or three seconds, which looked jumpy and was hard to read. Now the turned picture fades into the start and then rests, and the arrow tells the turn without watching the loop. The arrow does not move with the layer, or its head would go round the back. A half turn has two heads. Turning the layer back instead of fading was rejected: it reads as a second instruction.
- **自己轉 hides everything that tells the next step.** With the arrow, a child follows the arrow and does not learn the algorithm. The arrow is not the only cue: the looping demonstration and the marked move say the same, so the eye button hides all three. The formula appears move by move as the player turns, which shows progress without giving the next move away. 提示 shows one step and goes away after it. It never comes by itself, or a child would learn to wait for it. After a mistake the way back is still shown, because practising a wrong turn is worse than seeing help. The choice stays on while moving between formulas. 提示 takes the place of the speed picker, so nothing jumps.
- **Practice does not need the case set up.** It follows the turns from any state, so repeating does not need a solved cube.
- **Choosing a cube looks the same everywhere.** `cube-connector.svelte` is one list: tap a known cube to connect, or 新的魔方 for the browser's own picker. The smart cube page passes `manage`, which adds rename and remove to each row. Before there were two designs, buttons in the dialog and a folded list on the page, and the page showed two ways to connect.
- **One connection for the whole site.** `session.svelte.ts` keeps it across pages, so moving to the next algorithm does not mean connecting again. It ends when the player disconnects or closes the site.

## Consequences

- Rotations inside an algorithm cannot be checked, only shown.
- Nothing about practice is counted or stored, also not the choice of 自己轉 after a reload.
