import type { EventId } from "$lib/timer/schema";
import type { Reply, Request } from "./worker";

type Waiting = { resolve: (scramble: string) => void; reject: (error: Error) => void };

let worker: Worker | null = null;
let lastId = 0;
const waiting = new Map<number, Waiting>();

function giveUp(message: string) {
    worker?.terminate();
    worker = null;
    for (const { reject } of waiting.values()) reject(new Error(message));
    waiting.clear();
}

function start(): Worker {
    const made = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    made.onmessage = ({ data }: MessageEvent<Reply>) => {
        const asked = waiting.get(data.id);
        waiting.delete(data.id);
        if ("scramble" in data) asked?.resolve(data.scramble);
        else {
            asked?.reject(new Error(data.error));
            giveUp(data.error);
        }
    };
    made.onerror = (event) => giveUp(event.message || "scrambler did not start");
    return made;
}

export function ownScramble(event: EventId): Promise<string> {
    return new Promise((resolve, reject) => {
        const id = ++lastId;
        waiting.set(id, { resolve, reject });
        worker ??= start();
        worker.postMessage({ id, event } satisfies Request);
    });
}
