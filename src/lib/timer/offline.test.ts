import { describe, expect, it } from "vitest";
import { appFilesIn, within } from "./offline";

describe("appFilesIn", () => {
    it("finds the scripts and styles a page names, once each, from the root of the site", () => {
        const html = `
            <link href="../_app/immutable/assets/0.abc.css" rel="stylesheet">
            <link rel="modulepreload" href="../_app/immutable/entry/start.x-1_.js">
            <link rel="icon" href="../favicon.png">
            <script>import("../_app/immutable/entry/start.x-1_.js")</script>`;
        expect(appFilesIn(html, "https://cube.example/timer/results")).toEqual([
            "/_app/immutable/assets/0.abc.css",
            "/_app/immutable/entry/start.x-1_.js",
        ]);
    });

    it("reads the paths of a page at the top level", () => {
        expect(appFilesIn(`<link href="./_app/immutable/a.js">`, "https://cube.example/timer")).toEqual(["/_app/immutable/a.js"]);
    });

    it("finds the scrambler a script starts, but not the chunks it may import later", () => {
        const script = `new Worker(new URL(""+new URL("../workers/worker-1.js",import.meta.url).href,import.meta.url));import("./cubing.js")`;
        expect(appFilesIn(script, "https://cube.example/_app/immutable/chunks/a.js")).toEqual(["/_app/immutable/workers/worker-1.js"]);
    });
});

describe("within", () => {
    it("passes an answer on", async () => {
        await expect(within(50, Promise.resolve("page"))).resolves.toBe("page");
    });

    it("gives up on a network that does not answer", async () => {
        await expect(within(5, new Promise(() => {}))).rejects.toThrow("no answer");
    });
});
