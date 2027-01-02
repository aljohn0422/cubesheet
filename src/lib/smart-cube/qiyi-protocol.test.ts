import { ecb } from "@noble/ciphers/aes.js";
import { describe, expect, it } from "vitest";
import {
    crc16Modbus,
    decodeFrame,
    encodeFrame,
    guessMacs,
    helloContent,
    normalizeMac,
    parseGyro,
    parseMessage,
} from "./qiyi-protocol";

const SOLVED = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
const AFTER_R = "UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB";

function packFacelets(facelets: string): number[] {
    const codes = [...facelets].map((c) => "LRDUFB".indexOf(c));
    return Array.from({ length: 27 }, (_, i) => codes[i * 2] | (codes[i * 2 + 1] << 4));
}

const uint32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

function stateContent(ts: number, facelets: string, move: number, history: [number, number][]): number[] {
    const slots = Array.from({ length: 11 }, () => [0, 0, 0, 0, 0]);
    history.forEach(([at, code], i) => (slots[slots.length - 1 - i] = [...uint32(at), code]));
    return [3, ...uint32(ts), ...packFacelets(facelets), move, 88, ...slots.flat(), 1];
}

describe("framing", () => {
    it("matches the CRC-16/MODBUS check value", () => {
        expect(crc16Modbus(new TextEncoder().encode("123456789"))).toBe(0x4b37);
    });

    it("encrypts the hello as AES-128-ECB with the address reversed", () => {
        const content = helloContent("CC:A3:00:00:26:25");
        expect(content.slice(-6)).toEqual([0x25, 0x26, 0, 0, 0xa3, 0xcc]);
        const frame = [0xfe, 21, ...content];
        const crc = crc16Modbus(frame);
        const plain = new Uint8Array(32);
        plain.set([...frame, crc & 0xff, crc >> 8]);
        const key = Uint8Array.from("57b1f9abcd5ae8a79cb98ce7578c5108".match(/../g)!, (byte) => parseInt(byte, 16));
        expect(encodeFrame(content)).toEqual(ecb(key, { disablePadding: true }).encrypt(plain));
    });

    it("rejects damaged and partial packets", () => {
        const packet = encodeFrame(stateContent(10, SOLVED, 4, []));
        expect(decodeFrame(packet)).not.toBeNull();
        expect(decodeFrame(packet.slice(0, 20))).toBeNull();
        packet[40] ^= 1;
        expect(decodeFrame(packet)).toBeNull();
    });
});

describe("messages", () => {
    const parse = (content: number[], since: number) => parseMessage(decodeFrame(encodeFrame(content))!, since)!;

    it("reads the hello reply", () => {
        const message = parse([2, ...uint32(0xf0000001), ...packFacelets(SOLVED), 0, 77], 0);
        expect(message).toMatchObject({ timestamp: 0xf0000001, facelets: SOLVED, battery: 77, moves: [] });
        expect(message.ack).toEqual([2, 0xf0, 0, 0, 1]);
    });

    it("reads a turn and recovers missed ones in order", () => {
        const message = parse(stateContent(300, AFTER_R, 4, [[200, 7], [150, 9], [100, 1]]), 100);
        expect(message.facelets).toBe(AFTER_R);
        expect(message.moves).toEqual(["F'", "U'", "R"]);
        expect(message.agoMs).toEqual([93.75, 62.5, 0]);
    });

    it("does not repeat the turn when a packet is resent", () => {
        expect(parse(stateContent(300, AFTER_R, 4, [[200, 7]]), 300).moves).toEqual([]);
    });
});

describe("gyro", () => {
    it("reads a unit quaternion and is not mistaken for a turn", () => {
        const frame = [0xcc, 0x10, 3, 0, 9, 1, 0x02, 0xc3, 0, 0, 0xfd, 0x3d, 0, 0];
        const crc = crc16Modbus(frame);
        const bytes = Uint8Array.from([...frame, crc & 0xff, crc >> 8]);
        const [a, b, c, d] = parseGyro(bytes)!;
        expect(a).toBeCloseTo(Math.SQRT1_2);
        expect(b).toBe(0);
        expect(c).toBeCloseTo(-Math.SQRT1_2);
        expect(d).toBe(0);
        expect(parseMessage(bytes, 0)).toBeNull();
    });
});

describe("addresses", () => {
    it("guesses from the end of the name, most likely first", () => {
        const guesses = guessMacs("QY-MProV3-i-2625\0");
        expect(guesses[0]).toBe("CC:A3:00:00:26:25");
        expect(guesses).toContain("CC:A3:00:01:26:25");
        expect(new Set(guesses).size).toBe(32);
        expect(guessMacs("QY-Timer")).toEqual([]);
    });

    it("normalizes typed addresses", () => {
        expect(normalizeMac(" cc-a3-00-00-26-25 ")).toBe("CC:A3:00:00:26:25");
        expect(normalizeMac("CC:A3:00")).toBeNull();
    });
});
