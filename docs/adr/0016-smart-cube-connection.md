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
  2. a guess from the name: its last four hex digits are the end of the address, and known cubes start with `CC:A3:00:00`. The other `CC:A?:00:00` prefixes are tried after it, two seconds each;
  3. an address typed by the user.
- **Every hello reply and state message is acknowledged** with its opcode and timestamp. A state message also lists earlier turns, and those newer than the last timestamp seen are recovered. A resent message has the same timestamp and adds no turn.
- Writes are queued, because Web Bluetooth rejects overlapping GATT operations.

## Consequences

- Needs HTTPS or localhost, and Chrome or Edge on a computer or Android, or Bluefy on iOS. Safari and Firefox have no Web Bluetooth.
- The cube accepts one connection at a time, so the phone app must be closed.
- The prefix guesses beyond `CC:A3` are unverified, and so is the M Pro V3 itself until it is tried on the real cube.
