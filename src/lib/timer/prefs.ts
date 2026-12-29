import { DEFAULT_SWIPES, parseSwipes, type SwipeMap } from "./swipe";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export interface Prefs {
    sessionId: string | null;
    theme: Theme;
    swipes: SwipeMap;
    inspection: boolean;
    hideTime: boolean;
}

export interface PrefStorage {
    read(): Prefs;
    write(prefs: Prefs): void;
}

export const DEFAULT_PREFS: Prefs = { sessionId: null, theme: "system", swipes: DEFAULT_SWIPES, inspection: false, hideTime: false };

export function parsePrefs(raw: string | null): Prefs {
    try {
        const o = JSON.parse(raw ?? "{}");
        return {
            sessionId: typeof o.sessionId === "string" ? o.sessionId : null,
            theme: THEMES.includes(o.theme) ? o.theme : DEFAULT_PREFS.theme,
            swipes: parseSwipes(o.swipes),
            inspection: o.inspection === true,
            hideTime: o.hideTime === true,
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
