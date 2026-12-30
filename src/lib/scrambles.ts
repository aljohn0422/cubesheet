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

export class ScrambleQueue {
    private ahead: Promise<string> | null = null;

    constructor(private generate: Generate = randomScramble333) {}

    private start(): Promise<string> {
        const p = this.generate();
        p.catch(() => {
            if (this.ahead === p) this.ahead = null;
        });
        return p;
    }

    prepare() {
        this.ahead ??= this.start();
    }

    take(): Promise<string> {
        const current = this.ahead ?? this.start();
        this.ahead = this.start();
        return current;
    }
}
