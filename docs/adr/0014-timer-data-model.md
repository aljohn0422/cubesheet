# 0014. Timer: records ready for cloud sync

- Status: Accepted
- Date: 2026-12-13

## Context

The 計時器 page records solves. Today they stay on one device, but the records should later sync to a server without a data migration. The records must hold what the results page (成績) needs: the scramble, the raw time, penalties and favourites.

## Decision

### Two record types, one version
- `Session` and `Solve` (`$lib/timer/schema.ts`) both carry `schemaVersion: 1` and the same sync fields: `id`, `createdAt`, `updatedAt`, `deletedAt`.
- `id` is a random UUID made on the device, so records made offline never collide and need no server to get an id.
- Times are whole epoch milliseconds. `Solve.timeMs` is the raw time in whole milliseconds; the penalty is kept apart (`"OK" | "+2" | "DNF"`), so +2 and DNF can be undone and the raw time is never lost.
- `Solve` repeats its session's `event`, so a solve still makes sense on its own when a server stores it in one table.
- `newSolve` applies the same time rule as `parseSolve` (`checkTimeMs`), so nothing is written that could not be read back. A solve over a day (`MAX_TIME_MS`, a clock left running overnight) is stored as a DNF at exactly a day instead of being refused.
- Every field is checked when a record is read (`parseSession`, `parseSolve`): wrong types, an unknown penalty or event, a non-positive or fractional time, or `updatedAt` before `createdAt` throw a `SchemaError` that names the field. Unknown fields are dropped. On load a broken record is skipped and counted (`TimerStore.rejected`), and left in storage untouched.
- A later shape gets `schemaVersion: 2` and a reader that upgrades version 1. Nothing reads a record without parsing it.

### Changes are last-writer-wins per record
- Each change goes through one function (`editSolve`, `renameSession`, `deleteRecord`) that sets `updatedAt` to now, and always at least one millisecond later than before, even if the device clock went back.
- Deleting sets `deletedAt` (a tombstone) instead of removing the record. Otherwise a sync could not tell "deleted here" from "never seen here". Deleting a session also tombstones its solves.
- `newerOf(a, b)` decides between two copies of one record: the later `updatedAt` wins, and on a tie the delete wins. A tie that is still left is broken by comparing the two records serialised with sorted keys, so both devices pick the same copy whichever one runs the merge.
- So a sync needs only "send what changed since the last sync, take what the server changed, keep `newerOf`". Both stores have an `updatedAt` index for the first half.
- The clock is the device's. Two devices editing the same solve within their clock difference may keep the wrong edit; for one person's solves that is accepted.

### Storage
- Records live in IndexedDB (`cubesheet-timer`, stores `sessions` and `solves`, keyed by `id`). localStorage would rewrite every solve on every save and has a ~5 MB cap.
- `TimerRepository` is the seam: `IndexedDbRepository` in the browser, `MemoryRepository` in tests. A syncing repository can wrap the IndexedDB one later.
- Device-only settings (the chosen session, which window's solves are shown, light or dark) are not records. They live in localStorage under `cubesheet.timer.prefs` and never sync.
- A failed save keeps its records pending and sends them again with the next save. `saveFailed` turns on when a save fails and off only when nothing is pending, so a later success cannot hide an earlier loss. Records still pending when the page closes are lost.
- If IndexedDB cannot be opened or read, `openTimerStore` falls back to a `MemoryRepository`: the timer works, nothing is kept, and the page says so.
- Reading and writing the prefs never throws; blocked or full localStorage means default prefs.

### Stats
- `result` is the raw time plus 2 s for +2, or DNF. ao5 and ao12 drop 5% from each end, rounded up (one each), as csTimer and the WCA do; a DNF counts as the worst. A DNF left after trimming makes the average DNF.
- Singles are shown truncated to hundredths, averages are rounded to the nearest hundredth, as the WCA does.
- The results page derives everything from the solves on each change (`$lib/timer/history.ts`): rolling averages, filters, days, bins, the share under a goal and the warm-up curve. Nothing derived is stored, so a penalty or a delete can never leave a stale average.
- The timer and the results page share one open store (`sharedTimerStore`), so a solve whose save is still pending is on both.
- Standard deviation is the sample one (n − 1) over the finished solves.

### Timer
- `step(phase, input)` (`machine.ts`) is a pure state machine: rest → holding → ready (after 500 ms, `HOLD_MS`; 300 ms felt too quick) → running → stopping → rest. The stopping state waits for the key or finger that stopped the clock to lift, so that release cannot start a new hold.
- A release after `HOLD_MS` starts the clock even if the "ready" tick never arrived. Browsers pause `requestAnimationFrame` in hidden tabs, and a timeout can fire late.
- Times come from the events' `timeStamp`, not from when the handler runs.
- While running, any key or any press anywhere stops the clock.
- When a hold that began with a touch turns ready, `tap()` (`haptics.ts`) gives a short vibration. Android has `navigator.vibrate`. iOS Safari has no vibration API, so on iOS 18 and later the page clicks a hidden `<input type="checkbox" switch>`, whose toggle plays the system haptic; older iOS gives nothing. Keyboard holds never vibrate: on a desktop browser without `vibrate` the hidden switch would be clicked for nothing.
- Scrambles are WCA random-state from `cubing/scramble` ([0008](0008-browser-only-dependencies.md)). `ScrambleQueue` (`$lib/scrambles.ts`) keeps the next one ready while you solve.

### Testing runes
- `TimerStore` uses getters with a small cache instead of `$derived` fields. vitest compiles `.svelte.ts` for the server, where a `$derived` field is computed once and never updates, so a store built on `$derived` cannot be tested in node.

### The page and its parts
- The page owns the timing: the phase machine, the keyboard and touch input, the scramble and the shown solve. The session menu, the stat grid and the recent solves are components in `$lib/components/timer`. The last two are for wide screens; the sheet on a phone has its own table. The results page (`/timer/results`) uses the same session menu and solve buttons.
- The page handles Escape and calls the menu's `back()`. With a key listener of its own in the menu, the two would depend on which one ran first.
- `.muted`, `.tool-button` and `.text-button` are shared by the page and its components, so `$lib/timer/theme.css` declares them, with the colours, as `:where(.timer-theme) …`. `:where` keeps their specificity low, so a component's own rule still wins.

## Consequences

- A sync backend needs: a table per record type keyed by `id`, an upsert that keeps `newerOf`, and a "changed since" query on `updatedAt`. No client migration is needed.
- New events need a new value in `EVENTS` and a scramble generator; old records stay valid.
- The page itself (keys, pointer capture, timing on real devices) is tested by hand, not by vitest.
