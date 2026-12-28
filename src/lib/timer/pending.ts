const KEY = "cubesheet.timer.scramble";

export function pendingScramble(storage: () => Storage) {
    return {
        read: (): string | null => {
            try {
                return storage().getItem(KEY) || null;
            } catch {
                return null;
            }
        },
        write: (scramble: string | null) => {
            try {
                if (scramble) storage().setItem(KEY, scramble);
                else storage().removeItem(KEY);
            } catch {
                return;
            }
        },
    };
}

export const tabScramble = pendingScramble(() => sessionStorage);
