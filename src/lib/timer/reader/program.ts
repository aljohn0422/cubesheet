import programUrl from "./cuberec.wasm?url";

interface Exports {
    memory: WebAssembly.Memory;
    floats(count: number): number;
    bytes(count: number): number;
    open_eyes(width: number, height: number, fps: number): void;
    picture(width: number, height: number): number;
    taken(): void;
    again(): void;
    begin_batch(count: number, atRest: number): number;
    outline_input(): number;
    outline_output(): void;
    follow_path(): void;
    edges(): number;
    sticker_input(index: number): number;
    sticker_output(index: number): number;
    end_batch(): void;
    begin(solve: number, width: number, height: number, fps: number, startsAt: number): void;
    stickers(number: number, at: number, count: number): void;
    cancel(): void;
    answer(length: number): number;
}

export type Program = Exports & {
    read(count: number): Float32Array<ArrayBuffer>;
    write(values: Float32Array): void;
    ask(text: string): string;
};

export async function loadProgram(): Promise<Program> {
    const bytes = await (await fetch(programUrl)).arrayBuffer();
    return startProgram(await WebAssembly.compile(bytes));
}

export async function startProgram(module: WebAssembly.Module): Promise<Program> {
    const it = (await WebAssembly.instantiate(module, {})).exports as unknown as Exports;
    return {
        ...it,
        read(count) {
            const at = it.floats(count);
            return new Float32Array(it.memory.buffer, at, count).slice() as Float32Array<ArrayBuffer>;
        },
        write(values) {
            const at = it.floats(values.length);
            new Float32Array(it.memory.buffer, at, values.length).set(values);
        },
        ask(text) {
            const asked = new TextEncoder().encode(text);
            const at = it.bytes(asked.length);
            new Uint8Array(it.memory.buffer, at, asked.length).set(asked);
            const length = it.answer(asked.length);
            return new TextDecoder().decode(new Uint8Array(it.memory.buffer, it.bytes(0), length));
        },
    };
}
