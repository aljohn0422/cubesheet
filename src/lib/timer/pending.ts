import type { EventId } from "./schema";

export function tabText(key: string, storage: () => Storage) {
    return {
        read: (): string | null => {
            try {
                return storage().getItem(key) || null;
            } catch {
                return null;
            }
        },
        write: (text: string | null) => {
            try {
                if (text) storage().setItem(key, text);
                else storage().removeItem(key);
            } catch {
                return;
            }
        },
    };
}

export const spareScramble = (event: EventId) => tabText(`cubesheet.timer.spare.${event}`, () => localStorage);

export const tabScramble = tabText("cubesheet.timer.scramble", () => sessionStorage);
export const tabEvent = tabText("cubesheet.timer.event", () => sessionStorage);
export const tabShown = tabText("cubesheet.timer.shown", () => sessionStorage);
