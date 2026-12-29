import { describe, expect, it, vi } from "vitest";
import { ScreenAwake } from "./wake-lock";

const fakeLock = () => ({ release: vi.fn(async () => {}) });

describe("ScreenAwake", () => {
    it("holds the lock until it is released", async () => {
        const lock = fakeLock();
        const awake = new ScreenAwake(async () => lock);
        await awake.keep();
        expect(lock.release).not.toHaveBeenCalled();
        awake.release();
        expect(lock.release).toHaveBeenCalledOnce();
    });

    it("lets go of a lock that arrives after the solve ended", async () => {
        const lock = fakeLock();
        const awake = new ScreenAwake(async () => lock);
        const asked = awake.keep();
        awake.release();
        await asked;
        expect(lock.release).toHaveBeenCalledOnce();
    });

    it("replaces the lock when it is asked again", async () => {
        const locks = [fakeLock(), fakeLock()];
        let n = 0;
        const awake = new ScreenAwake(async () => locks[n++]);
        await awake.keep();
        await awake.keep();
        expect(locks[0].release).toHaveBeenCalledOnce();
        expect(locks[1].release).not.toHaveBeenCalled();
    });

    it("stays quiet when the browser refuses or has no wake lock", async () => {
        const refused = new ScreenAwake(async () => {
            throw new Error("NotAllowedError");
        });
        await expect(refused.keep()).resolves.toBeUndefined();
        const missing = new ScreenAwake(() => undefined);
        await expect(missing.keep()).resolves.toBeUndefined();
        missing.release();
    });
});
