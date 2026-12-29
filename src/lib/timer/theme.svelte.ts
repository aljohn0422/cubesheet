import { onMount } from "svelte";
import { DEFAULT_PREFS, localPrefs, type Theme } from "./prefs";
import type { TimerStore } from "./store.svelte";

export function timerTheme(store: () => TimerStore | undefined) {
    let systemDark = $state(false);
    let saved = $state.raw(DEFAULT_PREFS);
    const prefs = $derived(store()?.prefs ?? saved);
    const theme = $derived<Theme>(prefs.theme);
    const dark = $derived(theme === "dark" || (theme === "system" && systemDark));

    onMount(() => {
        saved = localPrefs.read();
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
        get font() {
            return prefs.font;
        },
        get scrambleSize() {
            return prefs.scrambleSize;
        },
        get timeSize() {
            return prefs.timeSize;
        },
        toggle: () => store()?.setTheme(dark ? "light" : "dark"),
    };
}
