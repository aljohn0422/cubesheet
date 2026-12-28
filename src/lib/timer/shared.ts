import { localPrefs } from "./prefs";
import { IndexedDbRepository } from "./repository";
import { openTimerStore } from "./store.svelte";

let opened: ReturnType<typeof openTimerStore> | undefined;

export function sharedTimerStore() {
    return (opened ??= openTimerStore(() => new IndexedDbRepository(), localPrefs).then((result) => {
        if (result.persistent && result.store.liveCount > 0) navigator.storage?.persist?.().catch(() => false);
        return result;
    }));
}
