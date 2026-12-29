import { DEFAULT_SWIPES, parseSwipes, type SwipeMap } from "./swipe";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const FONTS = ["google", "martian"] as const;
export type Font = (typeof FONTS)[number];

export const SIZES = [70, 80, 90, 100, 110, 120, 130, 140, 150, 160] as const;
export type Size = (typeof SIZES)[number];

export interface Prefs {
    sessionId: string | null;
    theme: Theme;
    swipes: SwipeMap;
    inspection: boolean;
    hideTime: boolean;
    font: Font;
    scrambleSize: Size;
    timeSize: Size;
}

export interface PrefStorage {
    read(): Prefs;
    write(prefs: Prefs): void;
}

export const DEFAULT_PREFS: Prefs = { sessionId: null, theme: "system", swipes: DEFAULT_SWIPES, inspection: false, hideTime: false, font: "google", scrambleSize: 100, timeSize: 100 };

export function parsePrefs(raw: string | null): Prefs {
    try {
        const o = JSON.parse(raw ?? "{}");
        return {
            sessionId: typeof o.sessionId === "string" ? o.sessionId : null,
            theme: THEMES.includes(o.theme) ? o.theme : DEFAULT_PREFS.theme,
            swipes: parseSwipes(o.swipes),
            inspection: o.inspection === true,
            hideTime: o.hideTime === true,
            font: FONTS.includes(o.font) ? o.font : DEFAULT_PREFS.font,
            scrambleSize: SIZES.includes(o.scrambleSize) ? o.scrambleSize : DEFAULT_PREFS.scrambleSize,
            timeSize: SIZES.includes(o.timeSize) ? o.timeSize : DEFAULT_PREFS.timeSize,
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
