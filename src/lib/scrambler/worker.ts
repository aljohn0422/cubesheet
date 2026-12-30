import type { EventId } from "$lib/timer/schema";
import { startEngine } from "./engine";
import programUrl from "./scrambler.wasm?url";

export type Request = { id: number; event: EventId };
export type Reply = { id: number; scramble: string } | { id: number; error: string };

const engine = fetch(programUrl)
    .then((response) => response.arrayBuffer())
    .then((bytes) => WebAssembly.compile(bytes))
    .then(startEngine);

self.onmessage = async ({ data: { id, event } }: MessageEvent<Request>) => {
    let reply: Reply;
    try {
        reply = { id, scramble: (await engine)(event) };
    } catch (error) {
        reply = { id, error: String(error) };
    }
    self.postMessage(reply);
};
