# 0016. Smart cube connection (QiYi)

- Status: Accepted
- Date: 2026-12-28

## Context

We want a smart cube to drive the site. The cube at hand is a QiYi M Pro V3 AI, advertised as `QY-MProV3-i-2625`. QiYi publishes no protocol. What is known comes from community reverse engineering and from csTimer, which is GPL-3.0, so the code here is written from the protocol facts and not copied. `cubing/bluetooth` does not cover this cube.

## Decision

- **Start with a connection test page** (`/smart-cube`). It shows state, turns, battery and a log that can be copied. Nothing else uses the cube until the connection is proven on the real one.
- **Protocol** (`qiyi-protocol.ts`, pure and tested in node): service `fff0`, characteristic `fff6` for both writes and notifications. Frames are `fe`, length, content, CRC-16/MODBUS (low byte first), zero-padded to 16 bytes and encrypted with AES-128-ECB under one key shared by all cubes. The key is public and protects nothing.
- **`@noble/ciphers`** does the AES, because WebCrypto has no ECB mode.
- **The cube only answers a hello that carries its own Bluetooth address**, which browsers hide. It is looked for in this order:
  1. the manufacturer data (company `0x0504`) of an advertisement, where the browser offers `watchAdvertisements`. Bluefy hands over a `DataView` that starts with the company id;
  2. a guess from the name: its last four hex digits are the end of the address, and known cubes start with `CC:A2:00:00`, `CC:A3:00:00`, `CC:A3:00:01` or `CC:A6:00:00` depending on model and batch. `CC:A3:00:00` is tried first, then every other `CC:A?:00:00` and `CC:A?:00:01`, one second each. An address that is already known gets four seconds, because a late reply would be credited to the next guess and saved;
  3. an address typed by the user.
- **Every hello reply and state message is acknowledged** with its opcode and timestamp. A state message also lists earlier turns, and those newer than the last timestamp seen are recovered. A resent message has the same timestamp and adds no turn.
- **Cubes that have connected are saved** (`saved-cubes.ts`, `localStorage`) with their name, a label, the address and the gyro mount. The Bluetooth name identifies a cube, since browsers can change `device.id`. Connecting to a saved cube skips the search for its address. Where the browser has `getDevices`, it also skips the device picker; elsewhere the picker lists only that cube. Chrome may refuse such a device after a restart until it has seen the cube, so a refused connection waits for an advertisement and tries once more. Removing a cube also gives back the browser's Bluetooth permission where it can.
- Writes are queued, because Web Bluetooth rejects overlapping GATT operations.

The connection now lives in `session.svelte.ts` and outlives the test page. See [0018](0018-smart-cube-alg-practice.md).

## Consequences

- Saved cubes belong to one browser and one site address, so each Vercel preview address starts with an empty list.
- On desktop Chrome, `watchAdvertisements` needs the flag `enable-experimental-web-platform-features`. The page explains how to turn it on when it is missing.
- Needs HTTPS or localhost, and Chrome or Edge on a computer or Android, or Bluefy on iOS. Safari and Firefox have no Web Bluetooth.
- The cube accepts one connection at a time, so the phone app must be closed.
- The real M Pro V3 (`QY-MProV3-i-2625`) connects with this version of the page. In the first try it did not answer `CC:A3:00:00` or the `CC:A0` to `CC:AC` guesses with `00:00`. Which prefix it uses has not been recorded.
