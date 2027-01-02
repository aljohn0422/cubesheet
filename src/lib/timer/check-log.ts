export interface CheckRow {
    at: number;
    version: string;
    camera: string;
    size: string;
    angle: string;
    found: boolean;
    steps: number;
    off: number;
}

export interface CheckGroup {
    version: string;
    size: string;
    angle: string;
    right: number;
    solves: number;
    steps: number;
    off: number;
}

const KEY = "cubesheet.timer.camera.checks";
const MOST = 2000;

const isRow = (row: unknown): row is CheckRow => typeof row === "object" && row !== null && "off" in row && "steps" in row && "version" in row;

export function loadChecks(): CheckRow[] {
    try {
        const rows: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
        return Array.isArray(rows) ? rows.filter(isRow) : [];
    } catch {
        return [];
    }
}

export function addCheck(row: CheckRow): CheckRow[] {
    const rows = [...loadChecks(), row].slice(-MOST);
    try {
        localStorage.setItem(KEY, JSON.stringify(rows));
    } catch {
        return rows;
    }
    return rows;
}

export function grouped(rows: CheckRow[]): CheckGroup[] {
    const groups = new Map<string, CheckGroup>();
    for (const { version, size, angle, steps, off } of [...rows].reverse()) {
        const key = [version, size, angle].join("|");
        const group = groups.get(key) ?? { version, size, angle, right: 0, solves: 0, steps: 0, off: 0 };
        group.solves++;
        group.right += off === 0 ? 1 : 0;
        group.steps += steps;
        group.off += Math.min(off, steps);
        groups.set(key, group);
    }
    return [...groups.values()];
}
