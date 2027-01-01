import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const TO = "static/speed-test/lib";
const ORT = "node_modules/onnxruntime-web/dist";
const LITERT = "node_modules/@litertjs/core";
const UTILS = "node_modules/@litertjs/wasm-utils/dist";

const FILES = [
    ...["ort.webgpu.bundle.min.mjs", "ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"].map((f) => [`${ORT}/${f}`, `onnx/${f}`]),
    [`${LITERT}/dist/index.js`, "litert/core/index.js"],
    [`${UTILS}/index.js`, "litert/wasm-utils/index.js"],
    ...["internal", "threaded_internal", "compat_internal"].flatMap((k) => ["js", "wasm"].map((e) => [`${LITERT}/wasm/litert_wasm_${k}.${e}`, `litert/wasm/litert_wasm_${k}.${e}`])),
];

if (process.argv[2] === "copy") {
    for (const [from, to] of FILES) {
        mkdirSync(`${TO}/${to}`.replace(/[^/]+$/, ""), { recursive: true });
        copyFileSync(from, `${TO}/${to}`);
    }
} else {
    const path = ".vercel/output/config.json";
    if (existsSync(path)) {
        const config = JSON.parse(readFileSync(path, "utf8"));
        config.routes.unshift({
            src: "/speed-test/.*",
            headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
            continue: true,
        });
        writeFileSync(path, JSON.stringify(config));
    }
}
