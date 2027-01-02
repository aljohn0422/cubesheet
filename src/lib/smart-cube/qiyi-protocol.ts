import { ecb } from "@noble/ciphers/aes.js";

const KEY = Uint8Array.from([
    0x57, 0xb1, 0xf9, 0xab, 0xcd, 0x5a, 0xe8, 0xa7, 0x9c, 0xb9, 0x8c, 0xe7, 0x57, 0x8c, 0x51, 0x08,
]);
const BLOCK = 16;
const FRAME_START = 0xfe;
const GYRO_START = 0xcc;
const GYRO_LENGTH = 16;
const GYRO_AT = 6;
const HELLO_PREFIX = [0x00, 0x6b, 0x01, 0x00, 0x00, 0x22, 0x06, 0x00, 0x02, 0x08, 0x00];

const OP_HELLO = 0x02;
const OP_STATE = 0x03;

const FACELETS_AT = 7;
const FACELET_BYTES = 27;
const MOVE_AT = 34;
const BATTERY_AT = 35;
const HISTORY_AT = 36;
const HISTORY_END = 91;
const HISTORY_ENTRY = 5;

const TICKS_PER_MS = 1.6;

const FACE_CODES = "LRDUFB";

export interface CubeMessage {
    timestamp: number;
    facelets: string;
    battery: number;
    moves: string[];
    agoMs: number[];
    ack: number[];
}

export function crc16Modbus(data: ArrayLike<number>): number {
    let crc = 0xffff;
    for (let i = 0; i < data.length; i++) {
        crc ^= data[i];
        for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
    }
    return crc;
}

export function encodeFrame(content: number[]): Uint8Array<ArrayBuffer> {
    const frame = [FRAME_START, content.length + 4, ...content];
    const crc = crc16Modbus(frame);
    frame.push(crc & 0xff, crc >> 8);
    const padded = new Uint8Array(Math.ceil(frame.length / BLOCK) * BLOCK);
    padded.set(frame);
    return new Uint8Array(ecb(KEY, { disablePadding: true }).encrypt(padded));
}

export function decodeFrame(encrypted: Uint8Array): Uint8Array | null {
    if (encrypted.length === 0 || encrypted.length % BLOCK !== 0) return null;
    const plain = ecb(KEY, { disablePadding: true }).decrypt(encrypted);
    const length = plain[1];
    if ((plain[0] !== FRAME_START && plain[0] !== GYRO_START) || length < 5 || length > plain.length) return null;
    const frame = plain.slice(0, length);
    return crc16Modbus(frame) === 0 ? frame : null;
}

export function helloContent(mac: string): number[] {
    const bytes = mac.split(":").map((byte) => parseInt(byte, 16));
    return [...HELLO_PREFIX, ...bytes.reverse()];
}

function readUint32(frame: Uint8Array, at: number): number {
    return ((frame[at] << 24) | (frame[at + 1] << 16) | (frame[at + 2] << 8) | frame[at + 3]) >>> 0;
}

function decodeMove(code: number): string | null {
    const face = FACE_CODES[(code - 1) >> 1];
    if (!face) return null;
    return code % 2 === 1 ? `${face}'` : face;
}

function decodeFacelets(frame: Uint8Array): string {
    let facelets = "";
    for (let i = 0; i < FACELET_BYTES * 2; i++) {
        const byte = frame[FACELETS_AT + (i >> 1)];
        facelets += FACE_CODES[i % 2 === 0 ? byte & 0xf : byte >> 4] ?? "?";
    }
    return facelets;
}

function decodeMoves(frame: Uint8Array, timestamp: number, since: number) {
    if (timestamp === since) return [];
    const codes = [{ code: frame[MOVE_AT], at: timestamp }];
    if (frame.length >= HISTORY_END) {
        for (let at = HISTORY_END - HISTORY_ENTRY; at >= HISTORY_AT; at -= HISTORY_ENTRY) {
            const made = readUint32(frame, at);
            if (made <= since) break;
            codes.push({ code: frame[at + 4], at: made });
        }
    }
    return codes.reverse().flatMap(({ code, at }) => {
        const move = decodeMove(code);
        return move ? [{ move, agoMs: (timestamp - at) / TICKS_PER_MS }] : [];
    });
}

export function parseGyro(frame: Uint8Array): [number, number, number, number] | null {
    if (frame[0] !== GYRO_START || frame.length !== GYRO_LENGTH) return null;
    const view = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    const parts = [0, 2, 4, 6].map((offset) => view.getInt16(GYRO_AT + offset));
    const length = Math.hypot(...parts);
    if (length === 0) return null;
    return parts.map((part) => part / length) as [number, number, number, number];
}

export function parseMessage(frame: Uint8Array, since: number): CubeMessage | null {
    if (frame[0] !== FRAME_START) return null;
    const op = frame[2];
    if ((op !== OP_HELLO && op !== OP_STATE) || frame.length <= BATTERY_AT) return null;
    const timestamp = readUint32(frame, 3);
    const made = op === OP_STATE ? decodeMoves(frame, timestamp, since) : [];
    return {
        timestamp,
        facelets: decodeFacelets(frame),
        battery: frame[BATTERY_AT],
        moves: made.map(({ move }) => move),
        agoMs: made.map(({ agoMs }) => agoMs),
        ack: [...frame.slice(2, 7)],
    };
}

export function normalizeMac(text: string): string | null {
    const digits = text.replace(/[\s:-]/g, "").toUpperCase();
    return /^[0-9A-F]{12}$/.test(digits) ? digits.match(/../g)!.join(":") : null;
}

export function guessMacs(name: string): string[] {
    const tail = /-([0-9A-F]{2})([0-9A-F]{2})$/i.exec(name.replace(/\0/g, "").trim());
    if (!tail) return [];
    const variants = [3, ...Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== 3)];
    return ["00", "01"].flatMap((batch) =>
        variants.map((n) => `CC:A${n.toString(16)}:00:${batch}:${tail[1]}:${tail[2]}`.toUpperCase()),
    );
}
