# 0021. ZBLS: the last F2L pair with the yellow cross

- Status: Accepted
- Date: 2026-12-29

## Context

The user asked for the algorithms that put in the last F2L pair and leave the yellow cross done, which is the step before ZBLL. Two sets do this. VHLS has 32 cases and needs the pair to be one insert from solved. ZBLS has 302 and starts from any F2L case.

## Decision

- **One page has both**, because VHLS is the part of ZBLS that belongs to F2L 1 to 4. That part comes first and is what the page opens on. The other F2L cases follow in the groups A to G of the F2L page, without the first four, so no case is listed twice.
- **The algorithms are from `@moishy/algsets` 1.2.0** (MIT), which copied them from the community ZBLS sheet by Chad Batten and Tao Yu. `zbls.json` keeps their order and has no brackets. Its F2L numbers are the ones this site uses; a test checks that.
- **Three algorithms got a first turn that the sheet left out**: `U'` in F2L 26-6 and 37-5, `U2` in F2L 34-3. Without it they solve the same case only after another turn of the top.
- **A case is named after its F2L case**, such as `F2L 1-3`.
- **The `ls` stage** draws the cube from the corner, like F2L, and also shows the yellow stickers of the top edges. The top corners stay grey, because this step does not look at them.
- **Every case has a `setup`** with the open slot at the front right and the same colours, so an algorithm that starts with `y` is drawn from the same side as the others.
- **`subset-picker.svelte`** holds the two rows of tiles that the ZBLS and ZBLL pages share.

## Consequences

- The count in `nav.ts` is a plain 302. Importing the data there would load it on every page. A test checks the number.
