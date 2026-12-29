export type Generate = () => Promise<string>;

export async function randomScramble333(): Promise<string> {
    const { randomScrambleForEvent } = await import("cubing/scramble");
    return (await randomScrambleForEvent("333")).toString();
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
