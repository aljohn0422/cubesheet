# 0027. Stage times from a smart cube

- Status: Accepted
- Date: 2026-12-30
- Files: `src/lib/smart-cube/solve-recorder.ts`, `src/lib/timer/stages.ts`, `src/lib/components/timer/{cube-button,stage-times}.svelte`

## Context

The user solves with CFOP and wants to know how long Cross, each of the four F2L pairs, OLL and PLL take. The cube should only watch: the clock starts and stops as with any other cube.

## Decision

- **The cube never touches the clock.** Holding, releasing and pressing work as in [0014](0014-timer-data-model.md). The connection is the one of [0016](0016-smart-cube-connection.md), shared with the other pages.
- **A stage ends the first time its goal is reached.** Goals are read from the state of the cube, not from the moves, so any algorithm counts. Putting in a pair takes the cross and other pairs apart for a moment; that does not undo a stage. Pairs are numbered in the order they were solved, not by slot.
- **The cross may have any colour.** All six faces are followed. The right one is known only afterwards: the face whose first two layers were done first.
- **A skipped stage takes 0.00**, such as the first pair of an XCross or an OLL skip.
- **Turns are timed when they arrive**, on the same clock as the key or finger that starts the solve. The cube has a clock of its own, but its unit is not documented and it would have to be matched to ours. All turns are late by about the same Bluetooth delay, so the times between them hold.
- **PLL lasts until the clock stops**, including the AUF and putting the cube down, so the stages add up to the time. The end of the last turn is stored too. A `+2` is not part of any stage.
- **The last turn may arrive after the stop.** For half a second a cube that is not solved yet may still complete the stages, at most at the time on the clock.
- **`Solve.stages`** holds up to seven ends in whole milliseconds from the start. Fewer than seven means the cube was not solved. It is `null` when no cube was connected, the cube was solved at the start (another cube was used), or the connection was lost during the solve.
- Only 3x3x3 and 3x3x3 One-Handed have stages. Blindfolded solves have none of these goals.

## Consequences

- Other methods than CFOP give times that mean little.
- The state comes from the cube, so one whose own idea of its state is wrong never finishes a stage.
- Safari and an app on the iPhone home screen have no Web Bluetooth, so the button does not show there. Bluefy has it, but keeps its own records.
- `solve-recorder.test.ts` runs whole solves. The timing on the real cube is checked by hand.
