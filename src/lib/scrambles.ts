import { ownScramble } from "./scrambler/client";
import { isOwnEvent } from "./scrambler/engine";
import type { EventId } from "./timer/schema";

export type Generate = () => Promise<string>;

async function cubingScramble(event: EventId): Promise<string> {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    const scramble = (await randomScrambleForEvent(event)).toString();
    return event === "sq1" ? compactSquare1(scramble) : scramble;
}

export function randomScramble(event: EventId): Promise<string> {
    if (!isOwnEvent(event)) return cubingScramble(event);
    return ownScramble(event).catch((error) => {
        console.error(error);
        return cubingScramble(event);
    });
}

export const randomScramble333: Generate = () => randomScramble("333");

export function compactSquare1(scramble: string): string {
    return scramble.replaceAll(", ", ",").replaceAll(" /", "/");
}

export type Spare = { read: () => string | null; write: (text: string | null) => void };

const NO_SPARE: Spare = { read: () => null, write: () => {} };

export class ScrambleQueue {
    private ahead: Promise<string> | null = null;
    private aheadIsSpare = false;

    constructor(
        private generate: Generate = randomScramble333,
        private spare: Spare = NO_SPARE,
    ) {}

    private start(): Promise<string> {
        const p = this.generate();
        p.catch(() => {
            if (this.ahead === p) this.ahead = null;
        });
        return p;
    }

    private startAhead() {
        const p = this.start();
        this.ahead = p;
        this.aheadIsSpare = false;
        p.then(
            (text) => {
                if (this.ahead !== p || this.spare.read()) return;
                this.spare.write(text);
                this.aheadIsSpare = this.spare.read() === text;
            },
            () => {},
        );
    }

    prepare() {
        if (this.ahead) return;
        const kept = this.spare.read();
        if (!kept) return this.startAhead();
        this.ahead = Promise.resolve(kept);
        this.aheadIsSpare = true;
    }

    private takeSpare(): Promise<string> {
        const kept = this.spare.read();
        this.spare.write(null);
        return kept ? Promise.resolve(kept) : this.start();
    }

    take(): Promise<string> {
        const current = this.ahead && !this.aheadIsSpare ? this.ahead : this.takeSpare();
        this.startAhead();
        return current;
    }
}
