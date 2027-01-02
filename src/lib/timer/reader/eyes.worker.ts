import { Eyes, type Picture } from "./eyes";
import { loadNetworks } from "./networks";
import { loadProgram } from "./program";
import { isMark, type Mark } from "./waiting";

export type FromEyes = { type: "ready"; onGpu: boolean } | { type: "edges"; edges: number } | { type: "failed"; why: string };

const GIVE_UP_MS = 2000;
const AHEAD = 2;

const say = (message: FromEyes) => self.postMessage(message);

async function take(eyes: Eyes, item: Picture | Mark) {
    if (!isMark(item)) await eyes.see(item);
    else if (item.type === "start") await eyes.start(item.at / 1000, item.scramble);
    else if (item.type === "stop") eyes.stop(item.at / 1000, item.scramble, item.solve);
    else eyes.cancel();
}

self.onmessage = async ({ ports: [kept, think] }: MessageEvent) => {
    try {
        const [program, networks] = await Promise.all([loadProgram(), loadNetworks()]);
        const eyes = new Eyes(
            program,
            networks,
            (thought) => think.postMessage(thought),
            (edges) => say({ type: "edges", edges }),
        );
        let idle: ReturnType<typeof setTimeout> | undefined;
        let order: Promise<unknown> = Promise.resolve();
        kept.onmessage = ({ data }: MessageEvent<Picture | Mark>) => {
            order = order
                .then(async () => {
                    clearTimeout(idle);
                    await take(eyes, data);
                    if (eyes.stopping) idle = setTimeout(() => eyes.finish(), GIVE_UP_MS);
                })
                .catch((error) => say({ type: "failed", why: String(error) }))
                .then(() => kept.postMessage(1));
        };
        kept.postMessage(AHEAD);
        say({ type: "ready", onGpu: networks.onGpu });
    } catch (error) {
        say({ type: "failed", why: String(error) });
    }
};
