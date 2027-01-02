import { Eyes, type Picture } from "./eyes";
import { loadNetworks } from "./networks";
import { loadProgram } from "./program";

export type ToEyes =
    | { type: "connect"; think: MessagePort }
    | { type: "picture"; at: number; frame: VideoFrame; width: number; height: number }
    | { type: "start"; at: number }
    | { type: "stop"; at: number; scramble: string; solve: number }
    | { type: "cancel" };
export type FromEyes = { type: "ready"; onGpu: boolean } | { type: "failed"; why: string } | { type: "waiting"; pictures: number };

const GIVE_UP_MS = 2000;
const MOST_WAITING = 120;

const todo: (Picture | Exclude<ToEyes, { type: "picture" | "connect" }>)[] = [];
let eyes: Eyes | null = null;
let busy = false;
let idle: ReturnType<typeof setTimeout> | undefined;
let sheet: OffscreenCanvasRenderingContext2D | null = null;

const say = (message: FromEyes) => self.postMessage(message);

function pixels({ at, frame, width, height }: Extract<ToEyes, { type: "picture" }>): Picture | null {
    if (sheet?.canvas.width !== width || sheet.canvas.height !== height)
        sheet = new OffscreenCanvas(width, height).getContext("2d", { alpha: false, willReadFrequently: true });
    sheet?.drawImage(frame, 0, 0, width, height);
    frame.close();
    const data = sheet?.getImageData(0, 0, width, height).data;
    return data ? { at: at / 1000, width, height, pixels: data } : null;
}

async function work() {
    if (busy || !eyes) return;
    busy = true;
    clearTimeout(idle);
    try {
        for (let next = todo.shift(); next; next = todo.shift()) {
            if (!("type" in next)) await eyes.see(next);
            else if (next.type === "start") await eyes.start(next.at / 1000);
            else if (next.type === "stop") eyes.stop(next.at / 1000, next.scramble, next.solve);
            else eyes.cancel();
            say({ type: "waiting", pictures: todo.length });
        }
        if (eyes.stopping) idle = setTimeout(() => eyes?.finish(), GIVE_UP_MS);
    } catch (error) {
        say({ type: "failed", why: String(error) });
    }
    busy = false;
}

self.onmessage = async ({ data }: MessageEvent<ToEyes>) => {
    if (data.type === "connect") {
        try {
            const [program, networks] = await Promise.all([loadProgram(), loadNetworks()]);
            eyes = new Eyes(program, networks, (thought) => data.think.postMessage(thought));
            say({ type: "ready", onGpu: networks.onGpu });
        } catch (error) {
            say({ type: "failed", why: String(error) });
        }
        return;
    }
    if (data.type === "picture") {
        if (todo.length >= MOST_WAITING) return data.frame.close();
        const picture = pixels(data);
        if (picture) todo.push(picture);
    } else todo.push(data);
    work();
};
