import { loadAndCompile, loadLiteRt, supportsFeature, Tensor } from "@litertjs/core";
import compatGlue from "@litertjs/core/wasm/litert_wasm_compat_internal.js?url";
import compatWasm from "@litertjs/core/wasm/litert_wasm_compat_internal.wasm?url";
import glue from "@litertjs/core/wasm/litert_wasm_internal.js?url";
import wasm from "@litertjs/core/wasm/litert_wasm_internal.wasm?url";
import outlineUrl from "./outline.tflite?url";
import stickersUrl from "./stickers.tflite?url";

export const OUTLINE = { size: 3 * 256 * 256, shape: [1, 3, 256, 256] };
export const STICKERS = { size: 9 * 384 * 384, shape: [1, 9, 384, 384] };

export type Network = (input: Float32Array<ArrayBuffer>) => Promise<Float32Array>;

export interface Networks {
    outline: Network;
    stickers: Network;
    onGpu: boolean;
}

type Scope = { importScripts: (url: string) => void; Module?: { locateFile: () => string } };

async function loadRuntime() {
    const [glueUrl, wasmUrl] = (await supportsFeature("relaxedSimd")) ? [glue, wasm] : [compatGlue, compatWasm];
    const text = await (await fetch(glueUrl)).text();
    const scope = self as unknown as Scope;
    scope.importScripts = () => (0, eval)(text);
    scope.Module = { locateFile: () => wasmUrl };
    await loadLiteRt(glueUrl);
}

async function hasGpu() {
    const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return Boolean(await gpu?.requestAdapter().catch(() => null));
}

export async function loadNetworks(): Promise<Networks> {
    const [onGpu] = await Promise.all([hasGpu(), loadRuntime()]);
    const open = async (url: string, { size, shape }: typeof OUTLINE): Promise<Network> => {
        const compiled = await loadAndCompile(url, { accelerator: onGpu ? "webgpu" : "wasm", gpuOptions: { precision: "fp32" } });
        if (onGpu && !compiled.isFullyAccelerated) console.warn(`${url} runs partly without the graphics card`);
        const run: Network = async (input) => {
            const x = new Tensor(input, shape);
            const [y] = await compiled.run(x);
            const back = onGpu ? await y.moveTo("wasm") : y;
            const values = (back.toTypedArray() as Float32Array).slice();
            x.delete();
            back.delete();
            return values;
        };
        const tried = await run(new Float32Array(size));
        if (!tried.some((value) => value > 0)) throw new Error(`${url} gives nothing`);
        return run;
    };
    return { outline: await open(outlineUrl, OUTLINE), stickers: await open(stickersUrl, STICKERS), onGpu };
}
