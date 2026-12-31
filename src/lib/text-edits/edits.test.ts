import { describe, expect, it } from "vitest";
import { editsAsText, parseEdits, tidyRevision, withBrackets, withEdit, type TextEdit } from "./edits";

const formula: TextEdit = {
    path: "/333cfop/oll",
    url: "/333cfop/oll",
    page: "OLL",
    place: "二段 › OLL27",
    formula: true,
    original: "R U R' U R U2 R'",
    revised: "(R U R' U) R U2 R'",
};
const menu: TextEdit = { path: "", url: "/timer", page: "計時器", place: "目錄", formula: false, original: "智能魔方", revised: "" };

describe("text edits", () => {
    it("undoes what a phone keyboard does to a formula", () => {
        expect(tidyRevision("（R U R’ U） \n R U2 R‘", formula)).toBe("(R U R' U) R U2 R'");
        expect(tidyRevision("它’（好）", menu)).toBe("它’（好）");
    });

    it("keeps one edit per spot and drops one that changes nothing", () => {
        const once = withEdit([menu], formula);
        const twice = withEdit(once, { ...formula, revised: "R U R'" });
        expect(twice.map((edit) => edit.revised)).toEqual(["", "R U R'"]);
        expect(withEdit(twice, { ...formula, revised: ` ${formula.original} ` })).toEqual([menu]);
    });

    it("puts brackets around the selection or at the caret", () => {
        expect(withBrackets("R U R' U'", 0, 3, true)).toEqual({ text: "(R U) R' U'", caret: 5 });
        expect(withBrackets("R U", 3, 3, true)).toEqual({ text: "R U()", caret: 4 });
        expect(withBrackets("一二三", 1, 2, false).text).toBe("一（二）三");
        expect(withBrackets("R  U", 1, 3, true).text).toBe("R  ()U");
    });

    it("writes the edits by page, with place, old and new text", () => {
        const inGroup = { ...formula, path: "/333advanced/zbll", page: "ZBLL", url: "/333advanced/zbll?set=T&group=T1" };
        expect(editsAsText([formula, menu, inGroup], "v1")).toBe(`網頁文字修正，共 3 處（網站版本 v1）

【OLL】/333cfop/oll
1. 位置：二段 › OLL27 › 公式
   原文：R U R' U R U2 R'
   改成：(R U R' U) R U2 R'

【每一頁共用】
2. 位置：目錄
   原文：智能魔方
   改成：（整段刪除）

【ZBLL】/333advanced/zbll
3. 位置：二段 › OLL27 › 公式
   網址：/333advanced/zbll?set=T&group=T1
   原文：R U R' U R U2 R'
   改成：(R U R' U) R U2 R'`);
    });

    it("reads back what was saved and drops what is broken", () => {
        expect(parseEdits(JSON.stringify({ on: true, edits: [formula, { path: 1 }, null] }))).toEqual({ on: true, edits: [formula] });
        expect(parseEdits("{")).toEqual({ on: false, edits: [] });
        expect(parseEdits(null)).toEqual({ on: false, edits: [] });
    });
});
