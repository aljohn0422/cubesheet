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
- `Solve.stages` came later and is optional: a version 1 record without it reads as `null` ([0027](0027-solve-stages.md)). An added field with a safe default does not need a new version, because an older page drops it and still reads the solve.
- Any other later shape gets `schemaVersion: 2` and a reader that upgrades version 1. Nothing reads a record without parsing it.

### Changes are last-writer-wins per record
- Each change goes through one function (`editSolve`, `editSession`, `deleteRecord`) that sets `updatedAt` to now, and always at least one millisecond later than before, even if the device clock went back.
- Deleting sets `deletedAt` (a tombstone) instead of removing the record. Otherwise a sync could not tell "deleted here" from "never seen here". Deleting a session also tombstones its solves.
- `newerOf(a, b)` decides between two copies of one record: the later `updatedAt` wins, and on a tie the delete wins. A tie that is still left is broken by comparing the two records serialised with sorted keys, so both devices pick the same copy whichever one runs the merge.
- So a sync needs only "send what changed since the last sync, take what the server changed, keep `newerOf`". Both stores have an `updatedAt` index for the first half.
- The clock is the device's. Two devices editing the same solve within their clock difference may keep the wrong edit; for one person's solves that is accepted.

### Storage
- Records live in IndexedDB (`cubesheet-timer`, stores `sessions` and `solves`, keyed by `id`). localStorage would rewrite every solve on every save and has a ~5 MB cap.
- `TimerRepository` is the seam: `IndexedDbRepository` in the browser, `MemoryRepository` in tests. A syncing repository can wrap the IndexedDB one later.
- Device-only settings (the chosen session, light or dark, what each swipe does, inspection, hidden time, font, scramble size and time size) are not records. They live in localStorage under `cubesheet.timer.prefs` and never sync.
- A failed save keeps its records pending and sends them again with the next save. `saveFailed` turns on when a save fails and off only when nothing is pending, so a later success cannot hide an earlier loss. Records still pending when the page closes are lost.
- If IndexedDB cannot be opened or read, `openTimerStore` falls back to a `MemoryRepository`: the timer works, nothing is kept, and the page says so.
- The scramble on screen is kept in sessionStorage until it is solved or skipped. Otherwise a visit to the results page would replace it, and a cube already scrambled would be saved under the wrong scramble. The id of the solve on screen is kept there too, so a reload does not turn the last time into 0.00. Deleting the solve just made brings its scramble back, so an accidental start does not cost the scramble already on the cube; 復原 returns to the next one. A delete by swipe keeps the scramble on screen, as the user asked: only the trash can and the Delete key bring the old one back. Once a scramble is skipped by hand, a delete no longer changes it. The last skipped scramble can be brought back until the next solve is ready.
- Reading and writing the prefs never throws; blocked or full localStorage means default prefs.

### Backup and import
- 備份 (`$lib/timer/transfer.ts`) is one JSON file with every live session and solve, marked `app: "cubesheet-timer"` and `format: 1`. Deleted records are left out.
- 匯入 reads that file or a csTimer export. From csTimer it takes the sessions whose scramble type is one of our events (`csTimerEvent`), with time, penalty, scramble and date; comments and splits are dropped. Other types, such as PLL training, are counted and skipped. Until 3.17.0 `333oh` and `333ni` came in as 3×3. Importing the same file again keeps the event the session already has, and its new solves follow it.
- 匯入 also reads the text CubeTime copies (`$lib/timer/cubetime.ts`): one line per solve, `time:<tab>scramble`, newest first, so it is turned around. It has no dates, so its solves are undated like the csTimer ones below, after any undated ones the session has. `12.34+` is the raw time with +2 to be added. A DNF comes without its time, which a record needs, so it is counted and left out.
- That text does not name the event. `eventsLike` (`$lib/timer/scramble-event.ts`) guesses it from the scrambles, and only offers sessions it could belong to: a one-handed scramble is a 3x3x3 one, so the user has the last word.
- CubeTime's CSV (`Time,Comment,Scramble,Date`) has the raw seconds and a UTC date in no order, so it is sorted. It does not say which solves were +2 or DNF, and the menu warns of that before the import. Only the comment is quoted, so a row is matched as a whole: a Square-1 scramble has commas and a Megaminx one line breaks. The file is named after the session, which gives the name and tells 3x3x3 Blindfolded or One-Handed from 3x3x3.
- Ids of text solves are hashed from the time and scramble, so a longer copy adds only what is new. CSV solves get the ids the csTimer file would give them. A solve already here with the same scramble and hundredths counts as known, whichever way it came. A dated solve that comes after its undated copy takes its place, whichever session that one was in, and keeps its star and, unless it brings one, its penalty.
- Sessions of a csTimer file can go into sessions that are here already (`rehouse`). Only sessions of an event with the same scrambles are offered (`alikeEvents`). A solve already in another session stays there and is counted for the report, because moving it could undo a sorting done by hand; deleting that session first lets its solves come back in the chosen one.
- 復原 after an import (`undoImport`) deletes what it added and puts back what it changed, as newer versions, so a sync would follow. It is kept in memory for the last import only, and offered only in the report.
- A new session whose solves are all here already is not made. Until then the csTimer file after the CSV left an empty one.
- CubeTime's csTimer file writes the event as `scrType` directly in the session data and calls every session `CubeTime Export - name`. Its session numbers change with what was selected, so those session ids are hashed from event and name instead. A blindfolded or one-handed session is often kept as 3x3 there, so its name may turn 3x3x3 into one of the two (`namedEvent`).
- csTimer sessions from before it kept dates have none. Their solves are stamped from 1 ms after the epoch, in order, instead of with the time of the import, which would have shown years of solves as today. `isDated` treats the first day of 1970 as no date; the page shows a dash and leaves them out of the per-day charts.
- An import only adds. A record already here stays unless the file has a newer version. A record deleted here comes back, as a newer version: a backup is what people reach for after deleting by mistake. This differs from `newerOf`, which a sync should still use.
- Ids of csTimer solves are hashed from the date, time and scramble, so the same or a longer export can be imported again without doubles.
- Records are written 1,000 at a time and shown only once all are stored. Chrome needs 13 to 40 s for 50,000 records, and a page closed before the end would have lost what it already showed. An import cut short is completed by running it again.
- A record edited while an import is being stored is saved once more at the end, so the older copy from the file cannot replace it.
- An empty 練習 session is removed when an import brings solves, so a new device does not end up with a spare one.
- With solves stored, the page asks the browser to keep its storage (`navigator.storage.persist`). Safari can still clear a site that has not been opened for a while, so the backup file is the real safeguard.

### Sample solves on test sites
- A Vercel preview opens the timer with two sessions of made-up solves (`$lib/timer/samples.ts`), because an empty timer hides most of what a change should be checked against. `vite.config.ts` turns `VERCEL_ENV === "preview"` into a build constant, so the production build does not contain the samples at all.
- They come once per browser and preview address, in sessions of their own (示範 雙手, 示範 單手) beside any solves already there, and the first one is opened. A tester who deletes them does not get them again. Every preview address has its own storage, apart from the real site.
- To see them locally: `VERCEL_ENV=preview npm run dev`.

### Stats
- `result` is the raw time plus 2 s for +2, or DNF. ao5 and ao12 drop 5% from each end, rounded up (one each), as csTimer and the WCA do; a DNF counts as the worst. A DNF left after trimming makes the average DNF.
- A single is cut to hundredths before anything is worked out from it, and averages are rounded to the nearest hundredth, as the WCA and csTimer do. Averaging the raw milliseconds could differ by 0.01 from the times on screen. The raw milliseconds stay in the record.
- The results page derives everything from the solves on each change (`$lib/timer/history.ts`): rolling averages, filters, days, bins, the share under a goal and the warm-up curve. Nothing derived is stored, so a penalty or a delete can never leave a stale average.
- The timer and the results page share one open store (`sharedTimerStore`), so a solve whose save is still pending is on both.
- A day of practice starts at 04:00 local time (`practiceDate`), so solves after midnight belong to the evening before. Records, day rows and the per-day chart share it.
- ao100 is rolled along a sorted window (`rollingAverage`) instead of sorting each hundred again, because it is worked out for every solve on each change and an import can bring 50,000.
- Standard deviation is the sample one (n − 1) over the finished solves.

### Timer
- `step(phase, input)` (`machine.ts`) is a pure state machine: rest → holding → ready (after 300 ms, `HOLD_MS`; it was 500 ms until the user tried both side by side and chose the shorter one) → running → stopping → rest. The stopping state waits for the key or finger that stopped the clock to lift, so that release cannot start a new hold.
- With inspection on, a press and release (`touched`) goes to `inspecting` first. `holding` and `ready` then carry the moment inspection began, so a hold that is too short or cancelled returns to the countdown. The penalty is fixed at the release: +2 after 15 s, DNF after 17 s, as in the WCA rules. It is stored as an ordinary penalty; the inspection time itself is not kept.
- A release after `HOLD_MS` starts the clock even if the "ready" tick never arrived. Browsers pause `requestAnimationFrame` in hidden tabs, and a timeout can fire late.
- Times come from the events' `timeStamp`, not from when the handler runs.
- While running, any key or any press anywhere stops the clock. Repeats of a held key count for nothing: with two hands on the keyboard, the second key would stop the clock as soon as the space bar let it start.
- Leaving the window, or a touch the system takes over, ends a hold and the wait after a stop, because the release may never arrive. A running clock goes on.
- When a hold that began with a touch turns ready, `tap()` (`haptics.ts`) gives a short vibration. Android has `navigator.vibrate`. iOS Safari has no vibration API, so on iOS 18 and later the page clicks a hidden `<input type="checkbox" switch>`, whose toggle plays the system haptic; older iOS gives nothing. Keyboard holds never vibrate: on a desktop browser without `vibrate` the hidden switch would be clicked for nothing.
- A touch that moves 32 px (`SLIDE_PX`, `swipe.ts`) before `HOLD_MS` cancels the hold and becomes a swipe, so it can no longer start the clock. The same goes for the tap that starts the inspection and the hold during it. It was 16 px until the user found that a finger settling on a real phone cancelled the start; much more would let a slow swipe start the clock. After `HOLD_MS` movement counts for nothing, because a thumb drifts while it waits. A swipe needs 48 px, mostly in one direction.
- The touch that stops the clock, and any touch in the 400 ms after it, is never a swipe: a hand that slaps the screen slides, and would otherwise delete the solve. A second finger also ends a swipe.
- While the clock runs, the page holds a screen wake lock (`wake-lock.ts`), because a phone would otherwise lock itself in a long solve. The browser drops the lock when the page is hidden, so it is asked for again when the page is back. A refusal is ignored.
- Leaving while the clock runs asks first: our own question for a move inside the site, the browser's for a reload or a closed tab. Browsers may skip theirs, above all on iOS.
- **Events:** a session has one event, chosen when it is made. It could not be changed at first, so that solves and averages always compare, but an import can guess wrong, so 編輯 changes it for the session and all its solves at once. The list is the WCA events that are timed solve by solve, plus FTO, which becomes official in 2027. Fewest moves (scored in moves) and multi-blind (many cubes, one time) need another kind of result and are left out.
- Event icons are the SVG files of `cubing/icons` (MIT, licence beside them in `$lib/timer/event-icons`), copied in because we need 16 of them and the package ships them all as one font. A new event needs its file there too.
- Event names and their order come from the WCA website (`config/locales/en.yml` and `lib/static_data/events.json` in `thewca/worldcubeassociation.org`).
- The event of the scramble on screen is kept in sessionStorage beside it (`tabEvent`), so a session chosen on the results page gets a scramble of its own event. A change between two sessions of one event keeps the scramble.
- The first scramble of an event waits for its tables: 3 to 5 s for 4×4 with cubing.js, well under 1 s with our own; the ones after it are ready ahead of time. Until a scramble is there the clock cannot be started; before 3.20.0 such a solve was saved with an empty scramble.
- Square-1 scrambles are rewritten from `(0, 5) / ` to the WCA form `(0,5)/ `, which breaks only between turns. A Megaminx scramble keeps its line breaks in the record; where it wraps, `unbroken` keeps `D--` from being split at its hyphens.
- Inspection is skipped for blindfolded events, where memorising is part of the time.
- Scrambles are WCA random-state (random-move for 5×5 and up and Megaminx, as in the WCA) from our own scrambler ([0025](0025-rust-scrambler.md)), with `cubing/scramble` as the fallback ([0008](0008-browser-only-dependencies.md)). `ScrambleQueue` (`$lib/scrambles.ts`) keeps the next one ready while you solve. The timer also saves that one per event in localStorage (`spareScramble`), so a later visit shows a scramble at once while the tables are built behind it; only an event's first use on a device still waits. A tab that shows the saved scramble removes it first, so two tabs do not get the same one.

### Testing runes
- `TimerStore` uses getters with a small cache instead of `$derived` fields. vitest compiles `.svelte.ts` for the server, where a `$derived` field is computed once and never updates, so a store built on `$derived` cannot be tested in node.

### The page and its parts
- The page owns the timing: the phase machine, the keyboard and touch input, the scramble and the shown solve. The session menu and the stat grid are components in `$lib/components/timer`. The stat grid is for wide screens; the sheet on a phone has its own table. The results page (`/timer/results`) uses the same session menu and solve buttons.
- The page has the only key listener. It calls the menu's `back()` for Escape and passes the rest to the results list's `handleKey()`. With listeners of their own, they would depend on which one ran first, and a key meant for the open menu could delete a solve behind it.
- On the timer a running clock takes a key before the menu does: an import can finish, and open its report, in the middle of a solve.
- The results page keeps its state in the address (`$lib/timer/place.ts`) and its scroll position in a SvelteKit snapshot. The address is written 300 ms after the last change, because Safari limits how often a page may do so.
- `.muted`, `.tool-button` and `.text-button` are shared by the page and its components, so `$lib/timer/theme.css` declares them, with the colours, as `:where(.timer-theme) …`. `:where` keeps their specificity low, so a component's own rule still wins.

## Consequences

- A sync backend needs: a table per record type keyed by `id`, an upsert that keeps `newerOf`, and a "changed since" query on `updatedAt`. No client migration is needed.
- New events need a new value in `EVENTS`, a label and room for the scramble in `events.ts`, a generator in `scrambler/` and one in cubing.js; old records stay valid.
- The page itself (keys, pointer capture, timing on real devices) is tested by hand, not by vitest.
