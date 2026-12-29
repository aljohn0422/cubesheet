import { localPrefs } from "./prefs";
import { IndexedDbRepository } from "./repository";
import { openTimerStore } from "./store.svelte";

let opened: ReturnType<typeof openTimerStore> | undefined;

export function sharedTimerStore() {
    return (opened ??= openTimerStore(() => new IndexedDbRepository(), localPrefs).then(async (result) => {
        if (import.meta.env.VITE_SAMPLE_SOLVES) await (await import("./samples")).addSamples(result.store).catch(() => {});
        if (result.persistent && result.store.liveCount > 0) navigator.storage?.persist?.().catch(() => false);
        return result;
    }));
}
