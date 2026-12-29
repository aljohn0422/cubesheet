export const SET_IDS = ["f2l", "oll", "pll", "advanced-f2l", "zbls", "zbll"] as const;
export type SetId = (typeof SET_IDS)[number];

export interface CardRef {
    set: SetId;
    name: string;
    alg: string;
}

export interface Deck {
    id: string;
    name: string;
    cards: CardRef[];
    createdAt: number;
}

export interface Saved {
    basket: CardRef[];
    decks: Deck[];
}

export const MAX_DECK_NAME = 30;
export const EMPTY: Saved = { basket: [], decks: [] };

export const cardKey = ({ set, name }: Pick<CardRef, "set" | "name">) => `${set}:${name}`;

export function addCards(cards: CardRef[], more: CardRef[]): CardRef[] {
    const byKey = new Map(cards.map((card) => [cardKey(card), card]));
    for (const card of more) byKey.set(cardKey(card), card);
    return [...byKey.values()];
}

export function removeCards(cards: CardRef[], gone: Pick<CardRef, "set" | "name">[]): CardRef[] {
    const keys = new Set(gone.map(cardKey));
    return cards.filter((card) => !keys.has(cardKey(card)));
}

export function shuffled<T>(items: T[], random: () => number = Math.random): T[] {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const listOf = (value: unknown): any[] => (Array.isArray(value) ? value : []);

function parseCards(value: unknown): CardRef[] {
    const cards = listOf(value).flatMap((item): CardRef[] =>
        SET_IDS.includes(item?.set) && isText(item.name) && isText(item.alg)
            ? [{ set: item.set, name: item.name, alg: item.alg }]
            : [],
    );
    return addCards([], cards);
}

export function parseSaved(text: string | null): Saved {
    try {
        const saved = JSON.parse(text ?? "{}");
        return {
            basket: parseCards(saved?.basket),
            decks: listOf(saved?.decks).flatMap((item): Deck[] =>
                isText(item?.id) && isText(item.name)
                    ? [
                          {
                              id: item.id,
                              name: item.name,
                              cards: parseCards(item.cards),
                              createdAt: Number.isFinite(item.createdAt) ? item.createdAt : 0,
                          },
                      ]
                    : [],
            ),
        };
    } catch {
        return EMPTY;
    }
}

export const writeSaved = (saved: Saved) => JSON.stringify({ version: 1, ...saved });
