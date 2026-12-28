# 0017. Smart cube view: gyro, and finding the hold from a scramble

- Status: Accepted
- Date: 2026-12-28

## Context

The connection ([0016](0016-smart-cube-connection.md)) works on the real cube. The page should now show the cube the way the player sees it. The cube reports turns by colour (white is always `U`), whatever way it is held, and its gyro has no fixed idea of where the player sits.

## Decision

- **The hold is found from the scramble** (`scramble-tracker.ts`). A scramble is written from the player's side, the cube answers in colours. All 24 holds are followed at once; each keeps the list of moves still to do. A turn that fits shortens the list by a quarter turn, any other lengthens it, and the hold with the shortest list wins. The first move leaves four, and the first move on another axis leaves one. The view changes only after three finished moves, because two often fit by chance when someone just turns the cube. A wrong turn is put in front of the list as the move that undoes it, so mistakes, half turns and parallel moves in either order need no special cases.
- **A scramble can start at any time.** Counting every turn since connecting made the hold impossible to find after a wake-up turn or a solve. So the tracker starts over whenever the cube is solved, and a solved cube after a finished scramble brings the next one. From any other state, whenever the turns do not fit, the last 40 are searched for a stretch that starts the scramble; it needs five finished moves, because fewer turn up by chance during a solve.
- **What is shown** is `room · gyro · mount`. `room` is where the player sits. It is set each time a scramble turn confirms the hold: taken as is the first time, then blended by 25% per turn, which evens out wobble and follows drift. A button does the same for white up, green front.
- **Level comes from the cube lying still.** The hold from a scramble is taken in the hand, where the front is usually tipped up toward the eyes. Taking that as level showed a cube on the table tipped forward. A cube that moves less than 0.4° for 1.2 seconds is lying on a face, so its top is set to exactly up, and it is turned square to the player if it is within 20°. After that, scrambles only correct the heading. Before the first scramble it is not known which face is really up, so all six directions are kept and the next calibration picks the one nearest to up. A still cube more than 8° off the known level is being held and is ignored. If up follows one of the sensor's own axes it does not depend on where the cube was switched on, so it is saved with the cube and used from the next connection until the first rest checks it.
- **Gyro packets** start with `cc 10` and carry four big-endian int16 at byte 6, read as x, y, z, w. They are not acknowledged.
- **`mount` is how the sensor sits in the cube**, and public implementations disagree about it. The default is the common one (x right, y up, z front). If the picture turns the wrong way, the player holds the cube in four named poses and `solveMount` picks the best of 24 mountings, read normally or inverted. The result is saved with the cube. Reading the parts as w, x, y, z needs no case of its own: that reordering has determinant −1, so it equals the inverted reading with a fixed rotation on each side. Four poses are needed because with three an inverted reading can pass for a normal one.
- **The cube is drawn with plain WebGL 2** (`cube-renderer.ts`), no 3D library. A first version on a 2D canvas, with coloured tiles on a dark body, looked like a cheap stickered cube, and the user asked for a stickerless one whose insides show. It is 26 rounded pieces around a dark core. The shader gives each point of a piece the colour of the nearest outer face. That one rule colours the rounded edges and also splits the hidden sides the way real pieces are glued: a corner shows its three plastics, an edge its two.
- The plastics have their own colours, brighter than `CUBE_COLORS`, because light and shade are added on top. The camera looks 42° down, close to how a cube is held; the user tuned this twice.
- **The finish is a UV coating**: a clear layer that mirrors a drawn studio (one lamp above, one strip at the side), stronger at grazing angles. Its normals bulge slightly, so each piece catches its own highlight. The edge radius is 0.14 of a piece. 0.105 left the reflecting edge too thin, and 0.175 looked like a pillow and opened holes where four pieces meet.
- The new state is drawn at once with the turned layer starting a quarter turn back, so the picture never lags behind the state.
- Gyro samples go straight to the renderer and not through Svelte state, because they arrive many times a second.

## Consequences

- The default mount has not been checked on the M Pro V3. The log records the raw gyro at every calibration, so the right value can be made the default.
- If the first turns are wrong but fit another hold for three moves, that hold is shown until the next turns correct it.
- Turns are matched one face at a time, so a scramble with slices, wide moves or rotations is not supported.
