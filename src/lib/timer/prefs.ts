export const WINDOWS = ["none", "ao5", "ao12"] as const;
export type RecentWindow = (typeof WINDOWS)[number];

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export interface Prefs {
    sessionId: string | null;
    window: RecentWindow;
    theme: Theme;
}

export interface PrefStorage {
    read(): Prefs;
    write(prefs: Prefs): void;
}

export const DEFAULT_PREFS: Prefs = { sessionId: null, window: "ao5", theme: "system" };

export function parsePrefs(raw: string | null): Prefs {
    try {
        const o = JSON.parse(raw ?? "{}");
        return {
            sessionId: typeof o.sessionId === "string" ? o.sessionId : null,
            window: WINDOWS.includes(o.window) ? o.window : DEFAULT_PREFS.window,
            theme: THEMES.includes(o.theme) ? o.theme : DEFAULT_PREFS.theme,
        };
    } catch {
        return { ...DEFAULT_PREFS };
    }
}

const KEY = "cubesheet.timer.prefs";

export function storagePrefs(storage: () => Storage): PrefStorage {
    return {
        read: () => {
            try {
                return parsePrefs(storage().getItem(KEY));
            } catch {
                return { ...DEFAULT_PREFS };
            }
        },
        write: (prefs) => {
            try {
                storage().setItem(KEY, JSON.stringify(prefs));
            } catch {
                return;
            }
        },
    };
}

export const localPrefs: PrefStorage = storagePrefs(() => localStorage);

export function memoryPrefs(initial: Prefs = DEFAULT_PREFS): PrefStorage & { value: Prefs } {
    const store = {
        value: { ...initial },
        read: () => ({ ...store.value }),
        write: (prefs: Prefs) => {
            store.value = { ...prefs };
        },
    };
    return store;
}
