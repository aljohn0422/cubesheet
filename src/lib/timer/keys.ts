export type SolveKey = "+2" | "DNF" | "delete" | "undo";

type Pressed = Pick<KeyboardEvent, "key" | "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

export function isNextScrambleKey(e: Pressed): boolean {
    return e.code === "KeyN" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
}

export function solveKey(e: Pressed): SolveKey | null {
    if (e.repeat || e.altKey) return null;
    if (e.ctrlKey || e.metaKey) return !e.shiftKey && (e.key.toLowerCase() === "z" || e.code === "KeyZ") ? "undo" : null;
    if (e.code === "Digit2" || (e.code === "Numpad2" && e.key === "2")) return "+2";
    if (e.code === "KeyD") return "DNF";
    return e.key === "Delete" || e.key === "Backspace" ? "delete" : null;
}
