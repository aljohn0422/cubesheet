import { localPrefs } from "./prefs";
import { IndexedDbRepository } from "./repository";
import { openTimerStore } from "./store.svelte";

let opened: ReturnType<typeof openTimerStore> | undefined;

export function sharedTimerStore() {
    return (opened ??= openTimerStore(() => new IndexedDbRepository(), localPrefs));
}
