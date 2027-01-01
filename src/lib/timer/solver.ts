export const SOLVER_URL = "ws://127.0.0.1:8470";
const AGAIN_MS = 4000;
const TOO_FAR_BEHIND = 60_000_000;

type SolverEvent = { type: "start"; at: number } | { type: "stop"; at: number; scramble: string; solve: number };

export interface Answer {
    found: boolean;
    sure: boolean;
    hold?: string;
    solution?: string[];
    same?: boolean | null;
}

export type Reading = { state: "away" | "warming" | "ready" } | { state: "watching" | "working" } | { state: "done"; answer: Answer } | { state: "failed" };

export function picture(takenAt: number, jpeg: ArrayBuffer): Uint8Array<ArrayBuffer> {
    const out = new Uint8Array(8 + jpeg.byteLength);
    new DataView(out.buffer).setFloat64(0, takenAt, true);
    out.set(new Uint8Array(jpeg), 8);
    return out;
}

export function heard(text: string, solve: number): Reading | null {
    const said = JSON.parse(text);
    if (said.type === "ready") return { state: "ready" };
    if (said.solve !== solve) return null;
    if (said.type === "failed") return { state: "failed" };
    if (said.type === "answer") return said.found ? { state: "done", answer: said } : { state: "failed" };
    return null;
}

export function solutionText(answer: Answer): string {
    return [answer.hold, ...(answer.solution ?? [])].filter(Boolean).join(" ");
}

export function verdict(answer: Answer): string {
    if (answer.same === false) return "和這次的打亂對不上，解法可能有錯";
    return answer.sure ? "" : "不太確定，解法可能有錯";
}

export class SolverLink {
    #socket: WebSocket | null = null;
    #again: ReturnType<typeof setTimeout> | undefined;
    #order: Promise<unknown> = Promise.resolve();
    #closed = false;
    #solve = 0;

    constructor(
        private readonly onreading: (reading: Reading) => void,
        private readonly url = SOLVER_URL,
    ) {
        this.#connect();
    }

    get open() {
        return this.#socket?.readyState === WebSocket.OPEN;
    }

    #connect() {
        if (this.#closed) return;
        const socket = new WebSocket(this.url);
        this.#socket = socket;
        socket.onopen = () => this.onreading({ state: "warming" });
        socket.onmessage = (e) => {
            const reading = heard(e.data, this.#solve);
            if (reading) this.onreading(reading);
        };
        socket.onclose = () => {
            if (this.#socket !== socket || this.#closed) return;
            this.onreading({ state: "away" });
            this.#again = setTimeout(() => this.#connect(), AGAIN_MS);
        };
    }

    start(at: number) {
        this.#solve++;
        this.#event({ type: "start", at });
    }

    stop(at: number, scramble: string) {
        this.#event({ type: "stop", at, scramble, solve: this.#solve });
    }

    #event(event: SolverEvent) {
        this.#inOrder(async () => JSON.stringify(event));
    }

    picture(takenAt: number, jpeg: Promise<Blob | null>) {
        this.#inOrder(async () => {
            const blob = await jpeg;
            return blob && picture(takenAt, await blob.arrayBuffer());
        });
    }

    get behind() {
        return (this.#socket?.bufferedAmount ?? 0) > TOO_FAR_BEHIND;
    }

    #inOrder(make: () => Promise<string | Uint8Array<ArrayBuffer> | null>) {
        const made = make();
        this.#order = this.#order.then(async () => {
            const message = await made.catch(() => null);
            if (message && this.open) this.#socket?.send(message);
        });
    }

    close() {
        this.#closed = true;
        clearTimeout(this.#again);
        this.#socket?.close();
    }
}
