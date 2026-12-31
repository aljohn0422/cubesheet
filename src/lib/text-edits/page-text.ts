import { findNav } from "$lib/nav";
import { EVERY_PAGE, oneLine, type TextEdit, type TextSpot } from "./edits";

export const TOOL = "[data-text-tool]";

const SKIPPED = `${TOOL}, .sr-only, script, style, svg, input, textarea, select`;
const FINGER_PX = 6;

const isText = (node: Node): node is Text => node.nodeType === Node.TEXT_NODE;
const ownText = (element: Element) => [...element.childNodes].filter((node) => isText(node) && node.data.trim());
const displayOf = (element: Element) => getComputedStyle(element).display;
const laysOutChildren = (element: Element) => /flex|grid/.test(displayOf(element));

function blockOf(element: Element): Element {
    const formula = element.closest(".alg-text");
    if (formula) return formula;
    let block = element;
    for (let at = element; at.parentElement && displayOf(at).startsWith("inline") && !laysOutChildren(at.parentElement); at = at.parentElement)
        if (ownText(at.parentElement).length > 0) block = at.parentElement;
    return block;
}

function textOf(block: Element): string {
    if (laysOutChildren(block)) return oneLine(ownText(block).map((node) => node.textContent).join(" "));
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let text = "";
    while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest(SKIPPED)) text += walker.currentNode.textContent;
    return oneLine(text);
}

function headingBefore(element: Element): string {
    if (element.closest("h1")) return "頁面標題";
    const before = [...document.querySelectorAll("main h2")].filter(
        (heading) => heading.contains(element) || heading.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    return oneLine(before.at(-1)?.textContent ?? "") || "頁面開頭";
}

function placeOf(element: Element): { place: string; shared: boolean } {
    const nav = element.closest("nav[aria-label]")?.getAttribute("aria-label");
    if (nav) return { place: nav, shared: nav === "目錄" };
    if (element.closest("header") && !element.closest("main, [role=dialog]")) return { place: "頂列", shared: true };

    const dialog = element.closest("[role=dialog]");
    const title = dialog && document.getElementById(dialog.getAttribute("aria-labelledby") ?? "");
    if (dialog) return { place: `視窗「${oneLine(title?.textContent ?? dialog.getAttribute("aria-label") ?? "")}」`, shared: false };

    const section = element.closest<HTMLElement>("[data-outline]")?.dataset.outline ?? element.closest("section[aria-label]")?.getAttribute("aria-label");
    const name = element.closest<HTMLElement>("[data-case]")?.dataset.case;
    return { place: [section ?? headingBefore(element), name].filter(Boolean).join(" › "), shared: false };
}

function spotOf(block: Element): TextSpot {
    const { pathname } = location;
    const { place, shared } = placeOf(block);
    return {
        path: shared ? EVERY_PAGE : pathname,
        page: findNav(pathname)?.item.title ?? "首頁",
        place,
        formula: block.matches(".alg-text, .alg"),
        original: textOf(block),
    };
}

function touches(node: Node, x: number, y: number): boolean {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()].some(
        ({ left, right, top, bottom }) => x >= left - FINGER_PX && x <= right + FINGER_PX && y >= top - FINGER_PX && y <= bottom + FINGER_PX,
    );
}

export function spotAt(x: number, y: number): TextSpot | undefined {
    const stack = document.elementsFromPoint(x, y);
    const dialog = stack[0]?.closest("[role=dialog]");
    const withText = stack.filter(
        (element) => (!dialog || dialog.contains(element)) && !element.closest(SKIPPED) && ownText(element).length > 0,
    );
    const hit = withText.find((element) => ownText(element).some((node) => touches(node, x, y))) ?? withText[0];
    const spot = hit && spotOf(blockOf(hit));
    return spot?.original ? spot : undefined;
}

export function clearPreview() {
    for (const element of document.querySelectorAll<HTMLElement>("[data-revised], [data-revised-beside]")) {
        element.removeAttribute("data-revised");
        element.removeAttribute("data-revised-beside");
        element.style.removeProperty("--revised-size");
        element.style.removeProperty("--revised-line");
        element.style.removeProperty("--revised-gap");
    }
}

function preview(block: HTMLElement, { revised }: TextEdit) {
    if (!revised || laysOutChildren(block)) {
        block.dataset.revisedBeside = revised ? "changed" : "gone";
        return;
    }
    const { fontSize, lineHeight, wordSpacing } = getComputedStyle(block);
    block.style.setProperty("--revised-size", fontSize);
    block.style.setProperty("--revised-line", lineHeight);
    block.style.setProperty("--revised-gap", wordSpacing);
    block.dataset.revised = revised;
}

export function showPreview(edits: TextEdit[]) {
    clearPreview();
    const here = edits.filter(({ path }) => path === EVERY_PAGE || path === location.pathname);
    if (here.length === 0) return;

    const seen = new Set<Element>();
    const found: [HTMLElement, TextEdit][] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const text = oneLine(walker.currentNode.textContent ?? "");
        const parent = walker.currentNode.parentElement;
        if (!text || !parent || !here.some(({ original }) => original.includes(text)) || parent.closest(SKIPPED)) continue;
        const block = blockOf(parent);
        if (seen.has(block)) continue;
        seen.add(block);
        const spot = spotOf(block);
        const edit = here.find(({ path, place, original }) => path === spot.path && place === spot.place && original === spot.original);
        if (edit && block instanceof HTMLElement) found.push([block, edit]);
    }
    for (const [block, edit] of found) preview(block, edit);
}
