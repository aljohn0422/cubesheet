import { canReadAdvertisements, QiyiConnection, requestQiyiCube, revokeCube } from "./qiyi-connection";
import { parseMount, type Face, type Mount, type Quat } from "./orientation";
import { normalizeMac, type CubeMessage } from "./qiyi-protocol";
import { changeCube, forgetCube, loadCubes, rememberCube, storeCubes, type SavedCube } from "./saved-cubes";

export type Status = "idle" | "connecting" | "need-mac" | "connected";

export interface SessionListener {
    onturn?(message: CubeMessage, before: string): void;
    ongyro?(raw: Quat): void;
    onconnect?(): void;
    ondisconnect?(): void;
}

const MAX_LOG = 500;
const OLD_MOUNT_KEY = "smart-cube-mount";

export const SOLVED = [..."URFDLB"].map((face) => face.repeat(9)).join("");
export const COLOR_NAMES: Record<Face, string> = { U: "白", R: "紅", F: "綠", D: "黃", L: "橘", B: "藍" };
export const holdName = (up: Face, front: Face) => `${COLOR_NAMES[up]}上${COLOR_NAMES[front]}前`;

function oldMount(): Mount | null {
    try {
        return parseMount(localStorage.getItem(OLD_MOUNT_KEY));
    } catch {
        return null;
    }
}

class SmartCubeSession {
    supported = $state<boolean | null>(null);
    readsAdvertisements = $state(true);
    status = $state<Status>("idle");
    problem = $state("");
    name = $state("");
    mac = $state("");
    battery = $state<number | null>(null);
    facelets = $state(SOLVED);
    log = $state.raw<string[]>([]);
    cubes = $state.raw<SavedCube[]>([]);

    #connection: QiyiConnection | null = null;
    #attempt = 0;
    #listeners = new Set<SessionListener>();

    get current(): SavedCube | undefined {
        return this.cubes.find((saved) => saved.name === this.name);
    }

    get label(): string {
        return this.current?.label ?? this.name;
    }

    prepare() {
        if (this.supported !== null) return;
        this.supported = "bluetooth" in navigator;
        this.readsAdvertisements = canReadAdvertisements() || /Bluefy/i.test(navigator.userAgent);
        this.cubes = loadCubes();
    }

    listen(listener: SessionListener): () => void {
        this.#listeners.add(listener);
        return () => this.#listeners.delete(listener);
    }

    write(line: string) {
        const time = new Date().toISOString().slice(11, 23);
        this.log = [...this.log, `${time} ${line}`].slice(-MAX_LOG);
    }

    #keep(next: SavedCube[]) {
        this.cubes = next;
        if (!storeCubes(next)) this.problem = "瀏覽器不讓這個網頁儲存資料，下次要重新連線。";
    }

    change(name: string, change: Parameters<typeof changeCube>[2]) {
        this.#keep(changeCube(this.cubes, name, change));
    }

    remove(name: string) {
        if (this.status !== "idle" && name === this.name) this.disconnect();
        this.#keep(forgetCube(this.cubes, name));
        revokeCube(name).catch((error) => this.write(`瀏覽器的藍牙授權沒有清掉：${error}`));
    }

    disconnect() {
        this.#attempt++;
        this.#connection?.close();
        this.#connection = null;
        this.status = "idle";
        for (const listener of this.#listeners) listener.ondisconnect?.();
    }

    async connect(saved: SavedCube | null) {
        const attempt = ++this.#attempt;
        this.problem = "";
        this.battery = null;
        this.mac = "";
        this.log = [];
        this.status = "connecting";
        try {
            const device = await requestQiyiCube(saved?.name ?? null);
            if (attempt !== this.#attempt) return;
            this.name = device.name ?? "未命名";
            this.#connection = new QiyiConnection(device, {
                onmessage: (message) => this.#receive(message),
                ongyro: (raw) => {
                    for (const listener of this.#listeners) listener.ongyro?.(raw);
                },
                onlog: (line) => this.write(line),
                ondisconnect: () => {
                    if (this.status === "connecting") return;
                    this.disconnect();
                    this.problem = "魔方斷線了。";
                },
            });
            const found = await this.#connection.open((saved ?? this.current)?.mac ?? null);
            if (attempt === this.#attempt) this.#finishHandshake(found);
        } catch (error) {
            if (attempt === this.#attempt) this.#fail(error);
        }
    }

    async tryMac(text: string) {
        const typed = normalizeMac(text);
        if (!typed) {
            this.problem = "MAC 是 12 個十六進位字元，例如 CC:A3:00:00:26:25。";
            return;
        }
        this.problem = "";
        this.status = "connecting";
        const attempt = this.#attempt;
        try {
            const found = await this.#connection!.handshake([typed]);
            if (attempt === this.#attempt) this.#finishHandshake(found);
        } catch (error) {
            if (attempt === this.#attempt) this.#fail(error);
        }
    }

    #receive(message: CubeMessage) {
        const before = this.facelets;
        this.battery = message.battery;
        this.facelets = message.facelets;
        if (message.moves.length > 0) this.write(`轉動：${message.moves.map((m) => m.move).join(" ")}`);
        for (const listener of this.#listeners) listener.onturn?.(message, before);
    }

    #finishHandshake(found: string | null) {
        if (!found) {
            this.status = "need-mac";
            this.write("魔方沒有回應任何 MAC");
            return;
        }
        this.mac = found;
        this.write(`交握成功，MAC ${found}`);
        const isNew = !this.current;
        const remembered = rememberCube(this.cubes, this.name, found, Date.now());
        this.#keep(isNew ? changeCube(remembered, this.name, { mount: oldMount() }) : remembered);
        this.status = "connected";
        for (const listener of this.#listeners) listener.onconnect?.();
    }

    #fail(error: unknown) {
        this.write(`錯誤：${error}`);
        this.disconnect();
        this.problem =
            error instanceof DOMException && error.name === "NotFoundError"
                ? "沒有選到魔方。轉一下魔方喚醒它，再按一次連線。"
                : `連線失敗：${error instanceof Error ? error.message : error}`;
    }
}

export const smartCube = new SmartCubeSession();
