import { parseDirection, parseMount, type Mount, type Vec3 } from "./orientation";
import { normalizeMac } from "./qiyi-protocol";

export interface SavedCube {
    name: string;
    label: string;
    mac: string;
    mount: Mount | null;
    level: Vec3 | null;
    lastUsed: number;
}

const KEY = "smart-cubes";
export const MAX_LABEL_LENGTH = 30;

const newestFirst = (cubes: SavedCube[]) => [...cubes].sort((a, b) => b.lastUsed - a.lastUsed);

export function parseCubes(text: string | null): SavedCube[] {
    try {
        const list: unknown = JSON.parse(text ?? "[]");
        if (!Array.isArray(list)) return [];
        const cubes = list.flatMap((item): SavedCube[] => {
            const mac = typeof item?.mac === "string" ? normalizeMac(item.mac) : null;
            if (typeof item?.name !== "string" || !mac) return [];
            return [
                {
                    name: item.name,
                    label: typeof item.label === "string" && item.label ? item.label : item.name,
                    mac,
                    mount: parseMount(JSON.stringify(item.mount ?? null)),
                    level: parseDirection(item.level),
                    lastUsed: Number.isFinite(item.lastUsed) ? item.lastUsed : 0,
                },
            ];
        });
        return newestFirst(cubes);
    } catch {
        return [];
    }
}

export function rememberCube(cubes: SavedCube[], name: string, mac: string, now: number): SavedCube[] {
    const known = cubes.find((cube) => cube.name === name);
    const cube = { label: name, mount: null, level: null, ...known, name, mac, lastUsed: now };
    return newestFirst([cube, ...cubes.filter((other) => other !== known)]);
}

export function changeCube(
    cubes: SavedCube[],
    name: string,
    change: Partial<Pick<SavedCube, "label" | "mount" | "level">>,
): SavedCube[] {
    return cubes.map((cube) => (cube.name === name ? { ...cube, ...change } : cube));
}

export function forgetCube(cubes: SavedCube[], name: string): SavedCube[] {
    return cubes.filter((cube) => cube.name !== name);
}

export function loadCubes(): SavedCube[] {
    try {
        return parseCubes(localStorage.getItem(KEY));
    } catch {
        return [];
    }
}

export function storeCubes(cubes: SavedCube[]): boolean {
    try {
        localStorage.setItem(KEY, JSON.stringify(cubes));
        return true;
    } catch {
        return false;
    }
}
