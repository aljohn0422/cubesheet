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
    so_far(): number;
    scrambled(length: number): void;
}

export type Program = Exports & {
    read(count: number): Float32Array<ArrayBuffer>;
    write(values: Float32Array): void;
    ask(text: string): string;
    soFar(): string;
    given(scramble: string): void;
};

export async function loadProgram(): Promise<Program> {
    const bytes = await (await fetch(programUrl)).arrayBuffer();
    return startProgram(await WebAssembly.compile(bytes));
}

export async function startProgram(module: WebAssembly.Module): Promise<Program> {
    const it = (await WebAssembly.instantiate(module, {})).exports as unknown as Exports;
    const say = (text: string) => {
        const bytes = new TextEncoder().encode(text);
        const at = it.bytes(bytes.length);
        new Uint8Array(it.memory.buffer, at, bytes.length).set(bytes);
        return bytes.length;
    };
    const said = (length: number) => new TextDecoder().decode(new Uint8Array(it.memory.buffer, it.bytes(0), length));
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
        ask: (text) => said(it.answer(say(text))),
        given: (scramble) => it.scrambled(say(scramble)),
        soFar: () => said(it.so_far()),
    };
}
