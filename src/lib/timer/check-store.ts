const NAME = "cubesheet.camera";
const STORE = "checks";

function opened(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export async function keepCheck(name: string, record: object): Promise<void> {
    const db = await opened();
    await new Promise<void>((resolve, reject) => {
        const change = db.transaction(STORE, "readwrite");
        change.objectStore(STORE).put(JSON.stringify(record), name);
        change.oncomplete = () => resolve();
        change.onerror = change.onabort = () => reject(change.error);
    }).finally(() => db.close());
}

export async function keptChecks(): Promise<[name: string, json: string][]> {
    const db = await opened();
    return new Promise<[string, string][]>((resolve, reject) => {
        const store = db.transaction(STORE).objectStore(STORE);
        const names = store.getAllKeys();
        const records = store.getAll();
        records.onsuccess = () => resolve(records.result.map((json: string, i) => [String(names.result[i]), json]));
        records.onerror = () => reject(records.error);
    }).finally(() => db.close());
}
