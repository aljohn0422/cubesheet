import {
    addCards,
    cardKey,
    EMPTY,
    MAX_DECK_NAME,
    parseSaved,
    removeCards,
    writeSaved,
    type CardRef,
    type Deck,
    type Saved,
} from "./deck";
import { newId } from "$lib/timer/schema";

const KEY = "cards";

class CardStore {
    #saved = $state.raw<Saved>(EMPTY);
    ready = $state(false);
    failed = $state(false);
    #algs = $derived(new Map(this.#saved.basket.map((card) => [cardKey(card), card.alg])));

    get basket(): CardRef[] {
        return this.#saved.basket;
    }

    get decks(): Deck[] {
        return this.#saved.decks;
    }

    prepare() {
        if (this.ready) return;
        this.#read();
        this.ready = true;
        window.addEventListener("storage", (event) => {
            if (event.key === KEY || event.key === null) this.#read();
        });
    }

    #read() {
        try {
            this.#saved = parseSaved(localStorage.getItem(KEY));
        } catch {
            this.failed = true;
        }
    }

    #keep(change: Partial<Saved>) {
        this.prepare();
        this.#saved = { ...this.#saved, ...change };
        try {
            localStorage.setItem(KEY, writeSaved(this.#saved));
            this.failed = false;
        } catch {
            this.failed = true;
        }
    }

    holds(card: Pick<CardRef, "set" | "name">): boolean {
        return this.#algs.has(cardKey(card));
    }

    holdsFormula(card: CardRef): boolean {
        return this.#algs.get(cardKey(card)) === card.alg;
    }

    add(cards: CardRef[]) {
        this.#keep({ basket: addCards(this.basket, cards) });
    }

    remove(cards: Pick<CardRef, "set" | "name">[]) {
        this.#keep({ basket: removeCards(this.basket, cards) });
    }

    toggle(card: CardRef) {
        if (this.holdsFormula(card)) this.remove([card]);
        else this.add([card]);
    }

    clear() {
        this.#keep({ basket: [] });
    }

    deck(id: string | null): Deck | undefined {
        return this.decks.find((deck) => deck.id === id);
    }

    saveBasket(name: string) {
        const deck = { id: newId(), name: name.trim().slice(0, MAX_DECK_NAME), cards: this.basket, createdAt: Date.now() };
        this.#keep({ basket: [], decks: [deck, ...this.decks] });
    }

    addBasketTo(id: string) {
        const { basket } = this;
        this.#keep({
            basket: [],
            decks: this.decks.map((deck) => (deck.id === id ? { ...deck, cards: addCards(deck.cards, basket) } : deck)),
        });
    }

    change(id: string, change: Partial<Pick<Deck, "name" | "cards">>) {
        this.#keep({ decks: this.decks.map((deck) => (deck.id === id ? { ...deck, ...change } : deck)) });
    }

    removeDeck(id: string) {
        this.#keep({ decks: this.decks.filter((deck) => deck.id !== id) });
    }
}

export const cards = new CardStore();
