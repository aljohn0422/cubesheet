export interface TextSpot {
    path: string;
    page: string;
    place: string;
    formula: boolean;
    original: string;
}

export interface TextEdit extends TextSpot {
    url: string;
    revised: string;
}

export interface SavedEdits {
    on: boolean;
    edits: TextEdit[];
}

export const EVERY_PAGE = "";

export const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

export function tidyRevision(text: string, { formula, original }: Pick<TextSpot, "formula" | "original">): string {
    let tidy = oneLine(text);
    if (formula || (original.includes("'") && !/[‘’]/.test(original))) tidy = tidy.replace(/[‘’′]/g, "'");
    if (formula) tidy = tidy.replaceAll("（", "(").replaceAll("）", ")");
    return tidy;
}

export const sameSpot = (a: TextSpot, b: TextSpot) => a.path === b.path && a.place === b.place && a.original === b.original;

export function withEdit(edits: TextEdit[], edit: TextEdit): TextEdit[] {
    const next = { ...edit, revised: tidyRevision(edit.revised, edit) };
    if (next.revised === next.original) return edits.filter((other) => !sameSpot(other, next));
    return edits.some((other) => sameSpot(other, next)) ? edits.map((other) => (sameSpot(other, next) ? next : other)) : [...edits, next];
}

export function withBrackets(text: string, start: number, end: number, formula: boolean) {
    const [open, close] = formula ? ["(", ")"] : ["（", "）"];
    const picked = text.slice(start, end);
    const from = start + (picked.length - picked.trimStart().length);
    const to = Math.max(from, end - (picked.length - picked.trimEnd().length));
    const inside = text.slice(from, to);
    return {
        text: `${text.slice(0, from)}${open}${inside}${close}${text.slice(to)}`,
        caret: inside ? to + 2 : from + 1,
    };
}

export function editsAsText(edits: TextEdit[], version: string): string {
    const pages = new Map<string, TextEdit[]>();
    for (const edit of edits) pages.set(edit.path, [...(pages.get(edit.path) ?? []), edit]);

    let number = 0;
    const blocks = [...pages].map(([path, group]) => {
        const items = group.map((edit) =>
            [
                `${++number}. 位置：${[edit.place, edit.formula ? "公式" : ""].filter(Boolean).join(" › ")}`,
                ...(edit.url === path || path === EVERY_PAGE ? [] : [`   網址：${edit.url}`]),
                `   原文：${edit.original}`,
                `   改成：${edit.revised || "（整段刪除）"}`,
            ].join("\n"),
        );
        return [path === EVERY_PAGE ? "【每一頁共用】" : `【${group[0].page}】${path}`, ...items].join("\n");
    });
    return [`網頁文字修正，共 ${edits.length} 處（網站版本 ${version}）`, ...blocks].join("\n\n");
}

function isEdit(value: unknown): value is TextEdit {
    if (typeof value !== "object" || value === null) return false;
    const edit = value as Record<string, unknown>;
    return typeof edit.formula === "boolean" && ["path", "page", "place", "original", "url", "revised"].every((key) => typeof edit[key] === "string");
}

export function parseEdits(text: string | null): SavedEdits {
    try {
        const saved = JSON.parse(text ?? "null");
        return { on: saved?.on === true, edits: Array.isArray(saved?.edits) ? saved.edits.filter(isEdit) : [] };
    } catch {
        return { on: false, edits: [] };
    }
}
