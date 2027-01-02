const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let bit = 0; bit < 8; bit++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
    return n >>> 0;
});

export function crc32(bytes: Uint8Array): number {
    let crc = ~0;
    for (const byte of bytes) crc = TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
    return ~crc >>> 0;
}

const UTF8_NAMES = 0x800;

function fields(...parts: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
    const buffer = new ArrayBuffer(parts.reduce((sum, [size]) => sum + size, 0));
    const view = new DataView(buffer);
    let at = 0;
    for (const [size, value] of parts) {
        if (size === 2) view.setUint16(at, value, true);
        else view.setUint32(at, value, true);
        at += size;
    }
    return new Uint8Array(buffer);
}

function dosTime(date: Date): [time: number, day: number] {
    const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
    return [time, ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()];
}

export async function zipped(files: [name: string, content: Blob][], date = new Date()): Promise<Blob> {
    const [time, day] = dosTime(date);
    const parts: BlobPart[] = [];
    const list: BlobPart[] = [];
    let at = 0;
    let listed = 0;
    for (const [title, content] of files) {
        const name = new TextEncoder().encode(title);
        const crc = crc32(new Uint8Array(await content.arrayBuffer()));
        const shared: [2 | 4, number][] = [[2, 20], [2, UTF8_NAMES], [2, 0], [2, time], [2, day], [4, crc], [4, content.size], [4, content.size], [2, name.length], [2, 0]];
        const head = fields([4, 0x04034b50], ...shared);
        const entry = fields([4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]);
        parts.push(head, name, content);
        list.push(entry, name);
        at += head.length + name.length + content.size;
        listed += entry.length + name.length;
    }
    const end = fields([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, listed], [4, at], [2, 0]);
    return new Blob([...parts, ...list, end], { type: "application/zip" });
}

export function download(name: string, blob: Blob) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
