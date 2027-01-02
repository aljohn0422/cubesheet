# Changelog

The menu shows the version in `package.json` and the deployed commit. Raise the version in every change that visitors can see:

- **Major:** the site becomes something else, like the redesign or the first timer
- **Minor:** a new page, tool, algorithm set or feature
- **Patch:** a fix or an adjustment

`npm version minor --no-git-tag-version` updates both package files. Versions before 3.6.0 were assigned afterwards from the merge history.

| Version | Date | What changed |
| --- | --- | --- |
| 3.30.0 | 2027-01-02 | Timer: single, ao5, ao12 and ao100, each with the current and the best one, stand in a small table at the bottom right of the main screen. On phones a press on it starts the timer like the rest of the screen, and the arrow at the bottom opens the results. Times are set in Inter Tight, whose zero has no slash; scrambles keep their font. In the results table a full date no longer touches the best time |
| 3.29.1 | 2027-01-02 | Timer: 3x3x3 and one-handed scrambles are evenly spaced and centred again instead of standing in columns, and still take two lines on a phone, or three when set larger than 100% |
| 3.29.0 | 2027-01-02 | Timer: with a smart cube connected, the 3x3x3 and one-handed scramble is followed like the text in a typing test. Turns still to make are pale, right ones turn dark, a caret slides to the next one, and after a wrong one its place shows in red the turn that takes it back |
| 3.28.2 | 2027-01-01 | Timer: in 3x3x3 and one-handed scrambles every turn takes the same width, so the turns stand in columns, 11 to a row, and a long scramble no longer takes a third line on a phone. Set larger than 100% there, they stand 7 to a row in three lines |
| 3.28.1 | 2026-12-31 | ZBLL Pi 6: brackets in the formulas of Pi 62, 67, 69, 70 and 72, and Pi 71 is now the same seven moves twice with U' between them; its previous formula stays on the card. The animation turns U2' counterclockwise, as written, also in every other formula, and reads U'2 as the same turn |
| 3.28.0 | 2026-12-31 | A hidden text edit mode: seven taps on the version in the menu, then a tap on any text to change it, and one button that copies all changes |
| 3.27.0 | 2026-12-31 | ZBLL: a tap on the name of a case in the note goes to its card below, and the name on a card goes back to its cell in the note. The cell or card a link leads to has no border |
| 3.26.0 | 2026-12-31 | Timer results: the overview opens with the number of solves, the overall average, today's count and one table of current and best times with their days. Each day's solves stand in a box of their own, the filters moved behind a button, and the charts start with the same average as the overview. Opening a time while another was closing no longer fails |
| 3.25.0 | 2026-12-31 | Timer: the number of solves in the session stands beside its name on the main screen, as #128 |
| 3.24.1 | 2026-12-30 | ZBLL Pi 71 uses the second listed formula and Pi 72 the third, in the Pi 6 note and first on their cards; the previous ones stay below them |
| 3.24.0 | 2026-12-30 | Timer: a csTimer file, also one from CubeTime, can go into a session that is here already. The import asks for each session in the file, reads copied text from the clipboard with one tap, has a step back everywhere, opens the session the solves went to, and can be undone. The focus ring is grey instead of gold |
| 3.23.1 | 2026-12-30 | Timer: a Square-1 scramble no longer takes seconds now and then, about 1 in 7,000 did, and Face Turning Octahedron scrambles are made a third faster |
| 3.23.0 | 2026-12-30 | The timer can be installed as an app, T Perm, and works without a network once it has been opened: scrambles of every event, results and settings. Its fonts now come from this site |
| 3.22.0 | 2026-12-30 | Small animations where things used to jump: the results sheet slides out and follows the finger, a deleted time leaves to the left and undo brings it back, dialogs and the session menu fade in, and the tick on a solved memory card draws itself |
| 3.21.0 | 2026-12-30 | Timer: swipe left on the scramble for the next one; the refresh button stays only on computers, where N does the same. A tap still copies the scramble, and now says 已複製 on top of it |
| 3.20.1 | 2026-12-30 | Scrambles of every event come from our own scrambler. The first 4x4x4 scramble appears in about half a second instead of 3, and Square-1 and Face Turning Octahedron no longer make you wait between solves |
| 3.20.0 | 2026-12-30 | Timer: while a scramble is still being made, a loader turns in its place, the time is pale and the clock cannot be started. The next scramble of each event is saved on the device, so the timer opens with one ready |
| 3.19.1 | 2026-12-30 | Timer on phones: a finger that drifts a little while it holds no longer cancels the start, with and without inspection |
| 3.19.0 | 2026-12-30 | Timer: the pencil beside a session changes its event as well as its name. A 3x3x3 session from CubeTime with BLD or OH in its name comes in as that event |
| 3.18.0 | 2026-12-30 | Timer: 匯入成績 takes the text CubeTime copies, pasted in, and its CSV files, dates included. It tells the event from the scrambles and asks which session the solves go to. The csTimer file CubeTime exports now keeps its event, where every session came in as 3x3x3 |
| 3.17.0 | 2026-12-30 | Timer: scrambles for 15 more events, from 2x2x2 to 7x7x7, one-handed, blindfolded, Clock, Megaminx, Pyraminx, Skewb, Square-1 and Face Turning Octahedron. Each session has its event, picked by its WCA icon when it is made; a csTimer import brings these events too |
| 3.16.0 | 2026-12-30 | New home page: one cube solved in four steps, every chapter with a picture, and the current ao5 beside the timer; 記號說明 has its own page |
| 3.15.1 | 2026-12-30 | ZBLS: larger cube diagrams, so that they look the size of the ZBLL ones |
| 3.15.0 | 2026-12-30 | Timer settings: the scramble and the time each have their own size, 70% to 160%, and all other text keeps one size |
| 3.14.0 | 2026-12-29 | The timer sets its numbers and scrambles in Google Sans Code. Settings: text size from 14 to 20, and Martian Mono for those who prefer it |
| 3.13.0 | 2026-12-29 | Timer: 15 seconds of inspection and a hidden time while solving, both off until switched on in the settings; deleting by swipe no longer brings the old scramble back. Timer results: a tap on a best or current average shows its solves at once, each with its scramble, with 歷次紀錄 beside a best |
| 3.12.1 | 2026-12-29 | Timer on phones: the results sheet lines up with the results page, with the best times in gold |
| 3.12.0 | 2026-12-29 | Timer results: an overview with the current ao100 and its line, records with their history, and one row per day. Timer: a larger scramble that stays in place, the last time survives a reload, and a stray touch is no longer a record |
| 3.11.0 | 2026-12-29 | Timer: swipe on a touch screen right for the next scramble, left to delete, up for the results; a settings page shows the swipes and changes them; a skipped scramble can be brought back |
| 3.10.0 | 2026-12-29 | Timer results: best and current single, ao5, ao12 and ao100 on top of the list, a tap shows the solves behind an average and copies them; ao100 in the charts |
| 3.8.5 | 2026-12-29 | Timer on phones: the screen stays on during a solve, leaving mid-solve asks first, deleting the solve just made brings its scramble back, naming a session no longer zooms |
| 3.8.4 | 2026-12-29 | The phone status bar takes the colour of the timer |
| 3.8.3 | 2026-12-29 | No flashcard button in the player dialog |
| 3.8.2 | 2026-12-29 | Formula pages open faster, above all ZBLL on a phone |
| 3.8.1 | 2026-12-29 | Quieter timer: the screen no longer turns black, red and green digits show when to let go, a shorter hold starts it |
| 3.8.0 | 2026-12-29 | Flashcards: collect formulas in a basket, save them as a deck, practise them |
| 3.7.0 | 2026-12-29 | Smart cube: practise from memory (自己轉), mistakes shown on the cube |
| 3.6.0 | 2026-12-29 | Version number in the menu |
| 3.5.1 | 2026-12-29 | Denser timer results page (#24) |
| 3.5.0 | 2026-12-29 | ZBLS and VHLS, new case diagrams |
| 3.4.0 | 2026-12-28 | Timer: lights out, records, import and backup, shortcuts (#23) |
| 3.3.0 | 2026-12-28 | ZBLL recognition notes |
| 3.2.0 | 2026-12-28 | Timer results page with a list and charts (#22) |
| 3.1.0 | 2026-12-28 | Smart cube practice (#21) |
| 3.0.1 | 2026-12-13 to 19 | Phone layouts for the timer and the cross trainer (#18, #19, #20) |
| 3.0.0 | 2026-12-13 | Full-screen timer (#17) |
| 2.5.0 | 2026-12-04 | XCross and easier solutions first in the cross trainer (#14) |
| 2.4.0 | 2026-12-03 | Cross trainer (#12, #13) |
| 2.3.0 | 2026-11-29 | Documentation-style layout, reworked cross +1 (#11) |
| 2.2.0 | 2026-11-23 | ZBLL library and cross +1 (#4) |
| 2.1.0 | 2026-11-18 | Blindfold practice (#2, #3) |
| 2.0.0 | 2026-11-18 | Redesign as a cheat sheet (#1) |
| 1.0.0 | 2025-03 | OLL, PLL and F2L pages |
