import { parseEdits, sameSpot, withEdit, type SavedEdits, type TextEdit, type TextSpot } from "./edits";

const KEY = "text-edits";

class TextEditStore {
    #saved = $state.raw<SavedEdits>({ on: false, edits: [] });
    unlocked = $state(false);
    failed = $state(false);

    get on(): boolean {
        return this.#saved.on;
    }

    get edits(): TextEdit[] {
        return this.#saved.edits;
    }

    prepare() {
        this.#read();
        const reread = (event: StorageEvent) => {
            if (event.key === KEY || event.key === null) this.#read();
        };
        window.addEventListener("storage", reread);
        return () => window.removeEventListener("storage", reread);
    }

    #read() {
        try {
            this.#saved = parseEdits(localStorage.getItem(KEY));
            this.unlocked ||= this.#saved.on;
        } catch {
            this.failed = true;
        }
    }

    #keep(change: Partial<SavedEdits>) {
        this.#saved = { ...this.#saved, ...change };
        try {
            localStorage.setItem(KEY, JSON.stringify(this.#saved));
            this.failed = false;
        } catch {
            this.failed = true;
        }
    }

    turn(on: boolean) {
        this.#keep({ on });
    }

    keep(edit: TextEdit) {
        this.#keep({ edits: withEdit(this.edits, edit) });
    }

    replaceAll(edits: TextEdit[]) {
        this.#keep({ edits });
    }

    drop(spot: TextSpot) {
        this.#keep({ edits: this.edits.filter((edit) => !sameSpot(edit, spot)) });
    }

    at(spot: TextSpot): TextEdit | undefined {
        return this.edits.find((edit) => sameSpot(edit, spot));
    }
}

export const textEdits = new TextEditStore();
