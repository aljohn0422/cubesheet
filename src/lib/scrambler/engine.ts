import { EVENTS, type EventId } from "$lib/timer/schema";

interface Exports extends Record<string, WebAssembly.ExportValue> {
    memory: WebAssembly.Memory;
    scramble: (event: number) => number;
    text: () => number;
}

const drawn = new Uint32Array(256);
let left = 0;

function random(): number {
    if (left === 0) {
        crypto.getRandomValues(drawn);
        left = drawn.length;
    }
    return drawn[--left];
}

export async function startEngine(program: WebAssembly.Module): Promise<(event: EventId) => string> {
    const { exports } = await WebAssembly.instantiate(program, { browser: { random } });
    const { memory, scramble, text } = exports as Exports;
    return (event) => {
        const length = scramble(EVENTS.indexOf(event));
        return new TextDecoder().decode(new Uint8Array(memory.buffer, text(), length));
    };
}
