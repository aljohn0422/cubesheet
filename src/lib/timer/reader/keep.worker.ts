import type { Picture } from "./eyes";
import { isMark, Waiting, type Mark } from "./waiting";

export type ToKeep = { type: "connect" } | { type: "picture"; at: number; frame: VideoFrame; width: number; height: number } | Mark;

interface Kept {
    at: number;
    width: number;
    height: number;
    pixels?: Uint8ClampedArray<ArrayBuffer>;
    packed?: Promise<Blob>;
}

type Sheet = OffscreenCanvasRenderingContext2D;

const MOST_UNPACKED = 30;
const QUALITY = 0.95;

const todo = new Waiting<Kept>();
const sheets: { taken?: Sheet; unpacked?: Sheet } = {};
let eyes: MessagePort | null = null;
let wanted = 0;
let busy = false;

function drawn(on: keyof typeof sheets, image: CanvasImageSource, width: number, height: number): Sheet | null {
    let sheet = sheets[on] ?? null;
    if (sheet?.canvas.width !== width || sheet.canvas.height !== height)
        sheet = new OffscreenCanvas(width, height).getContext("2d", { alpha: false, willReadFrequently: true });
    if (sheet) sheets[on] = sheet;
    sheet?.drawImage(image, 0, 0, width, height);
    return sheet;
}

const read = (sheet: Sheet, width: number, height: number) => sheet.getImageData(0, 0, width, height).data as Uint8ClampedArray<ArrayBuffer>;

function keep({ at, frame, width, height }: Extract<ToKeep, { type: "picture" }>) {
    const sheet = drawn("taken", frame, width, height);
    frame.close();
    if (!sheet) return;
    const kept: Kept = { at: at / 1000, width, height };
    if (todo.length < MOST_UNPACKED) kept.pixels = read(sheet, width, height);
    else {
        kept.packed = sheet.canvas.convertToBlob({ type: "image/jpeg", quality: QUALITY });
        kept.packed.catch(() => null);
    }
    todo.picture(kept);
}

async function unpack({ at, width, height, pixels, packed }: Kept): Promise<Picture | null> {
    if (pixels) return { at, width, height, pixels };
    if (!packed) return null;
    const image = await createImageBitmap(await packed);
    const sheet = drawn("unpacked", image, width, height);
    image.close();
    return sheet && { at, width, height, pixels: read(sheet, width, height) };
}

async function hand() {
    if (busy) return;
    busy = true;
    while (wanted > 0 && todo.length) {
        const next = todo.next();
        if (!next) break;
        const item = isMark(next) ? next : await unpack(next).catch(() => null);
        if (!item) continue;
        wanted--;
        eyes?.postMessage(item, isMark(item) ? [] : [item.pixels.buffer as ArrayBuffer]);
    }
    busy = false;
}

self.onmessage = ({ data, ports }: MessageEvent<ToKeep>) => {
    if (data.type === "connect") {
        eyes = ports[0];
        eyes.onmessage = ({ data: more }: MessageEvent<number>) => {
            wanted += more;
            hand();
        };
        return;
    }
    if (data.type === "picture") keep(data);
    else todo.mark(data);
    hand();
};
