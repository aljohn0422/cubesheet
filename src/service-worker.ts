/// <reference lib="webworker" />
import { build, prerendered, version } from "$service-worker";
import { APP_FILES, appFilesIn, within } from "$lib/timer/offline";

const worker = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `timer ${version}`;
const ERROR_PAGE_AND_FONTS = /\/nodes\/1\.|\.woff2$/;
const PATIENCE_MS = 3000;

async function save() {
    const cache = await caches.open(CACHE);
    const seen = new Set<string>();

    async function keep(path: string): Promise<unknown> {
        if (seen.has(path)) return;
        seen.add(path);
        const response = await fetch(path, { cache: "no-cache" });
        if (!response.ok) throw new Error(`${path}: ${response.status}`);
        const names = path.endsWith(".js") || prerendered.includes(path) ? appFilesIn(await response.clone().text(), response.url) : [];
        await cache.put(path, response);
        return Promise.all(names.map(keep));
    }

    await Promise.all([...prerendered, ...build.filter((file) => ERROR_PAGE_AND_FONTS.test(file))].map(keep));
}

async function dropOldVersions() {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
}

async function openPage(request: Request, path: string): Promise<Response> {
    const saved = await caches.match(path);
    if (!saved) return fetch(request);
    try {
        const fresh = await within(PATIENCE_MS, fetch(request));
        return fresh.status >= 500 ? saved : fresh;
    } catch {
        return saved;
    }
}

async function openFile(request: Request): Promise<Response> {
    return (await caches.match(request.url)) ?? fetch(request);
}

function openStyle(request: Request): Promise<Response> {
    return within(PATIENCE_MS, fetch(request)).catch(() => new Response("", { headers: { "content-type": "text/css" } }));
}

worker.addEventListener("install", (event) => event.waitUntil(save()));
worker.addEventListener("activate", (event) => event.waitUntil(dropOldVersions()));
worker.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;
    const { origin, hostname, pathname } = new URL(request.url);
    if (hostname === "fonts.googleapis.com") event.respondWith(openStyle(request));
    if (origin !== location.origin) return;
    if (request.mode === "navigate" && prerendered.includes(pathname)) event.respondWith(openPage(request, pathname));
    else if (pathname.startsWith(APP_FILES)) event.respondWith(openFile(request));
});
