type Lock = Pick<WakeLockSentinel, "release">;
type Request = () => Promise<Lock> | undefined;

const requestScreen: Request = () => navigator.wakeLock?.request("screen");

export class ScreenAwake {
    private turn = 0;
    private lock: Lock | null = null;

    constructor(private request: Request = requestScreen) {}

    async keep() {
        const turn = ++this.turn;
        this.drop();
        try {
            const lock = await this.request();
            if (!lock) return;
            if (turn === this.turn) this.lock = lock;
            else await lock.release();
        } catch {
            return;
        }
    }

    release() {
        this.turn++;
        this.drop();
    }

    private drop() {
        this.lock?.release().catch(() => {});
        this.lock = null;
    }
}
