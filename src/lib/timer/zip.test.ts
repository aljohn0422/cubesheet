import { expect, it } from "vitest";
import { crc32, zipped } from "./zip";

it("knows the check value of CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
});

it("stores the files and lists them at the end", async () => {
    const zip = await zipped([["a.txt", new Blob(["hello"])], ["b.json", new Blob(["{}"])]], new Date(2027, 0, 2, 13, 0, 12));
    const bytes = new DataView(await zip.arrayBuffer());
    const end = bytes.byteLength - 22;
    expect(bytes.getUint32(end, true)).toBe(0x06054b50);
    expect(bytes.getUint16(end + 10, true)).toBe(2);
    const list = bytes.getUint32(end + 16, true);
    expect(bytes.getUint32(list, true)).toBe(0x02014b50);
    expect(list + bytes.getUint32(end + 12, true)).toBe(end);
    expect(new TextDecoder().decode(new Uint8Array(bytes.buffer, 30 + 5, 5))).toBe("hello");
});
