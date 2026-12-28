import { onMount } from "svelte";
import { localPrefs, type Theme } from "./prefs";
import type { TimerStore } from "./store.svelte";

export function timerTheme(store: () => TimerStore | undefined) {
    let systemDark = $state(false);
    let saved = $state<Theme>("system");
    const theme = $derived<Theme>(store()?.prefs.theme ?? saved);
    const dark = $derived(theme === "dark" || (theme === "system" && systemDark));

    onMount(() => {
        saved = localPrefs.read().theme;
        const query = matchMedia("(prefers-color-scheme: dark)");
        systemDark = query.matches;
        const follow = (e: MediaQueryListEvent) => (systemDark = e.matches);
        query.addEventListener("change", follow);
        return () => query.removeEventListener("change", follow);
    });

    return {
        get name() {
            return theme;
        },
        get dark() {
            return dark;
        },
        toggle: () => store()?.setTheme(dark ? "light" : "dark"),
    };
}
