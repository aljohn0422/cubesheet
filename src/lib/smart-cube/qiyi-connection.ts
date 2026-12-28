import {
    decodeFrame,
    encodeFrame,
    guessMacs,
    helloContent,
    parseGyro,
    parseMessage,
    type CubeMessage,
} from "./qiyi-protocol";

const SERVICE = "0000fff0-0000-1000-8000-00805f9b34fb";
const CHARACTERISTIC = "0000fff6-0000-1000-8000-00805f9b34fb";
const COMPANY_ID = 0x0504;
const ADVERTISEMENT_TIMEOUT = 5000;
const REPLY_TIMEOUT = 1000;
const KNOWN_REPLY_TIMEOUT = 4000;

export interface QiyiEvents {
    onmessage(message: CubeMessage): void;
    ongyro(raw: [number, number, number, number]): void;
    ondisconnect(): void;
    onlog(line: string): void;
}

async function findGrantedCube(name: string): Promise<BluetoothDevice | null> {
    if (typeof navigator.bluetooth.getDevices !== "function") return null;
    const devices = await navigator.bluetooth.getDevices().catch(() => []);
    return devices.find((device) => device.name === name) ?? null;
}

export async function requestQiyiCube(savedName: string | null): Promise<BluetoothDevice> {
    const granted = savedName && (await findGrantedCube(savedName));
    if (granted) return granted;
    return navigator.bluetooth.requestDevice({
        filters: savedName ? [{ name: savedName }] : [{ namePrefix: "QY-" }, { namePrefix: "XMD-" }],
        optionalServices: [SERVICE],
        optionalManufacturerData: [COMPANY_ID],
    });
}

export async function revokeCube(name: string): Promise<void> {
    const device = await findGrantedCube(name);
    await device?.forget?.();
}

function toHex(bytes: Uint8Array): string {
    return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join(" ");
}

function viewBytes(view: DataView): Uint8Array {
    return new Uint8Array(view.buffer, view.byteOffset, view.byteLength).slice();
}

function macFromManufacturerData(data: BluetoothManufacturerData | DataView): string | null {
    const isBluefy = data instanceof DataView;
    const view = isBluefy ? data : data.get(COMPANY_ID);
    if (!view) return null;
    const bytes = viewBytes(view).slice(isBluefy ? 2 : 0);
    if (bytes.length < 6) return null;
    return toHex(bytes.slice(0, 6).reverse()).replaceAll(" ", ":").toUpperCase();
}

export function canReadAdvertisements(): boolean {
    const deviceClass: unknown = Reflect.get(globalThis, "BluetoothDevice");
    return typeof deviceClass === "function" && "watchAdvertisements" in deviceClass.prototype;
}

function readAdvertisedMac(device: BluetoothDevice): Promise<string | null> {
    if (typeof device.watchAdvertisements !== "function") return Promise.resolve(null);
    const abort = new AbortController();
    return new Promise((resolve) => {
        const finish = (mac: string | null) => {
            clearTimeout(timer);
            device.removeEventListener("advertisementreceived", onAdvertisement);
            abort.abort();
            resolve(mac);
        };
        const onAdvertisement = (event: BluetoothAdvertisingEvent) => {
            const mac = event.manufacturerData && macFromManufacturerData(event.manufacturerData);
            if (mac) finish(mac);
        };
        const timer = setTimeout(() => finish(null), ADVERTISEMENT_TIMEOUT);
        device.addEventListener("advertisementreceived", onAdvertisement);
        device.watchAdvertisements({ signal: abort.signal }).catch(() => finish(null));
    });
}

export class QiyiConnection {
    #device: BluetoothDevice;
    #events: QiyiEvents;
    #characteristic: BluetoothRemoteGATTCharacteristic | null = null;
    #writes: Promise<void> = Promise.resolve();
    #lastTimestamp = 0;
    #replied = false;
    #closed = false;
    #settleReply: (() => void) | null = null;

    constructor(device: BluetoothDevice, events: QiyiEvents) {
        this.#device = device;
        this.#events = events;
    }

    async open(savedMac: string | null): Promise<string | null> {
        const name = this.#device.name ?? "";
        this.#events.onlog(`裝置：${name}`);
        const known = savedMac ?? (await this.#readMac());
        if (this.#closed) return null;

        this.#device.addEventListener("gattserverdisconnected", this.#onDisconnected);
        const server = await this.#connectGatt();
        this.#events.onlog("GATT 已連上");
        const service = await server.getPrimaryService(SERVICE);
        const characteristic = await service.getCharacteristic(CHARACTERISTIC);
        characteristic.addEventListener("characteristicvaluechanged", this.#onValue);
        await characteristic.startNotifications();
        this.#characteristic = characteristic;
        this.#events.onlog("已訂閱 fff6 通知");

        const answered = known && (await this.handshake([known], KNOWN_REPLY_TIMEOUT));
        return answered || this.handshake(guessMacs(name).filter((mac) => mac !== known));
    }

    async #connectGatt(): Promise<BluetoothRemoteGATTServer> {
        try {
            return await this.#device.gatt!.connect();
        } catch (error) {
            if (this.#closed || typeof this.#device.watchAdvertisements !== "function") throw error;
            this.#events.onlog(`連不上，等魔方出現再試一次：${error}`);
            await readAdvertisedMac(this.#device);
            if (this.#closed) throw error;
            return this.#device.gatt!.connect();
        }
    }

    async #readMac(): Promise<string | null> {
        this.#events.onlog(`瀏覽器能讀廣播：${canReadAdvertisements() ? "可以" : "不行"}`);
        const advertised = await readAdvertisedMac(this.#device);
        this.#events.onlog(advertised ? `廣播裡的 MAC：${advertised}` : "讀不到廣播裡的 MAC，改用名稱推算");
        return advertised;
    }

    async handshake(macs: string[], timeout = REPLY_TIMEOUT): Promise<string | null> {
        for (const mac of macs) {
            if (!this.#device.gatt?.connected) throw new Error("魔方在交握途中斷線");
            this.#events.onlog(`送出 hello，MAC ${mac}`);
            const reply = this.#waitForReply(timeout);
            await this.#send(helloContent(mac));
            await reply;
            if (this.#replied) return mac;
        }
        return null;
    }

    close() {
        this.#closed = true;
        this.#characteristic?.removeEventListener("characteristicvaluechanged", this.#onValue);
        this.#characteristic = null;
        this.#device.removeEventListener("gattserverdisconnected", this.#onDisconnected);
        this.#device.gatt?.disconnect();
        this.#settleReply?.();
    }

    #waitForReply(timeout: number): Promise<void> {
        return new Promise((resolve) => {
            const timer = setTimeout(resolve, timeout);
            this.#settleReply = () => {
                clearTimeout(timer);
                resolve();
            };
        });
    }

    #send(content: number[]): Promise<void> {
        const write = this.#writes.then(() => this.#characteristic?.writeValue(encodeFrame(content)));
        this.#writes = write.catch(() => undefined);
        return write;
    }

    #onValue = (event: Event) => {
        const value = (event.target as BluetoothRemoteGATTCharacteristic).value;
        if (!value) return;
        const encrypted = viewBytes(value);
        const frame = decodeFrame(encrypted);
        if (!frame) {
            this.#events.onlog(`解不開的封包：${toHex(encrypted)}`);
            return;
        }
        const gyro = parseGyro(frame);
        if (gyro) {
            this.#events.ongyro(gyro);
            return;
        }
        this.#events.onlog(`收到：${toHex(frame)}`);
        const message = parseMessage(frame, this.#lastTimestamp);
        if (!message) return;
        this.#lastTimestamp = message.timestamp;
        this.#replied = true;
        this.#settleReply?.();
        this.#send(message.ack).catch((error) => this.#events.onlog(`ACK 失敗：${error}`));
        this.#events.onmessage(message);
    };

    #onDisconnected = () => {
        this.#events.onlog("魔方斷線");
        this.close();
        this.#events.ondisconnect();
    };
}
