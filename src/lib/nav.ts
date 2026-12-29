import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lSections } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import { sumAlgs } from "$lib/data/util";

export interface Chapter {
    title: string;
    url?: string;
    summary?: string;
    extent?: number;
    wide?: boolean;
    lede?: string;
    fullscreen?: boolean;
    cards?: boolean;
    subpages?: { title: string; url: string; }[];
}

export interface NavGroup {
    title: string;
    ordered?: boolean;
    items: Chapter[];
}

export const SITE_TITLE = "給老婆小孩的魔術方塊筆記";

export const navGroups: NavGroup[] = [
    {
        title: "三階 CFOP",
        ordered: true,
        items: [
            {
                title: "白色十字",
                summary: "先用自己會的方法完成底面的白色十字。",
            },
            {
                title: "F2L",
                url: "/333cfop/f2l",
                cards: true,
                summary: "一次完成前兩層，大多可以靠理解，不用硬背。",
                extent: sumAlgs(f2lSections),
            },
            {
                title: "OLL",
                url: "/333cfop/oll",
                cards: true,
                summary: "把頂面翻成全黃。",
                extent: sumAlgs(ollSections),
            },
            {
                title: "PLL",
                url: "/333cfop/pll",
                cards: true,
                summary: "最後把頂層排到正確位置。",
                extent: sumAlgs(pllSections),
            },
        ],
    },
    {
        title: "三階 進階",
        items: [
            {
                title: "十字練習",
                url: "/333advanced/cross-trainer",
                summary: "隨機打亂、最短十字，猜十字做完後四組 F2L 在哪。",
                wide: true,
                lede: "黃色朝上、綠色朝前（打亂後 z2）",
            },
            {
                title: "十字 +1",
                url: "/333advanced/cross-plus-one",
                summary: "跟比賽高手學：十字做完怎麼順順接到前兩組 F2L。",
                wide: true,
            },
            {
                title: "進階 F2L",
                url: "/333advanced/f2l",
                cards: true,
                summary: "Sune 系列。",
                extent: sumAlgs(advancedF2lSections),
            },
            {
                title: "ZBLS",
                url: "/333advanced/zbls",
                cards: true,
                wide: true,
                summary: "放最後一組 F2L，同時完成頂層十字。",
                extent: 302,
            },
            {
                title: "ZBLL",
                url: "/333advanced/zbll",
                cards: true,
                wide: true,
                extent: 472,
            },
        ],
    },
    {
        title: "三階 盲解",
        items: [
            {
                title: "盲解練習",
                url: "/333bld/practice",
                lede: "白色朝上、綠色朝前（WCA 打亂方向）・代號 Speffz・緩衝：邊塊 UF、角塊 UFR",
            },
        ],
    },
    {
        title: "工具",
        items: [
            {
                title: "計時器",
                url: "/timer",
                summary: "按住空白鍵或螢幕，放開開始計時。",
                fullscreen: true,
                subpages: [
                    { title: "成績", url: "/timer/results" },
                    { title: "設定", url: "/timer/settings" },
                ],
            },
            {
                title: "智能魔方",
                url: "/smart-cube",
                summary: "用藍牙連上奇藝智能魔方，畫面跟著你手上的魔方轉。",
            },
        ],
    },
];

const offMenu: NavGroup = {
    title: "工具",
    items: [{ title: "記憶卡", url: "/cards/practice", fullscreen: true }],
};

export const chapterPages = [
    { title: "首頁", url: "/" },
    ...navGroups.flatMap((g) => g.items.flatMap((item) => (item.url ? [{ title: item.title, url: item.url }] : []))),
];

export function findNav(pathname: string) {
    for (const group of [...navGroups, offMenu]) {
        for (const item of group.items) {
            if (item.url === pathname) return { group, item };
            const subpage = item.subpages?.find((page) => page.url === pathname);
            if (subpage) return { group, item: { ...item, ...subpage } };
        }
    }
    return undefined;
}
