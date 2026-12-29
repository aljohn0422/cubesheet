<script lang="ts">
    import { ArrowLeft, Pencil, Play, Plus, Trash2 } from "lucide-svelte";
    import * as Sheet from "$lib/components/ui/sheet/index.js";
    import { cards } from "$lib/cards/store.svelte";
    import CardTiles from "./card-tiles.svelte";
    import NameForm from "./name-form.svelte";

    let deckId = $state<string | null>(null);
    let saving = $state(false);
    let renaming = $state(false);
    let removing = $state(false);

    const picked = $derived(cards.basket.length);
    const deck = $derived(cards.deck(deckId));

    $effect(() => {
        if (picked > 0) deckId = null;
    });

    const practiceUrl = (id: string) => `/cards/practice?deck=${id}`;

    function show(id: string | null) {
        deckId = id;
        saving = renaming = removing = false;
    }

    function saveAs(name: string) {
        cards.saveBasket(name);
        saving = false;
    }

    function addTo(id: string) {
        cards.addBasketTo(id);
        saving = false;
    }

    function removeDeck(id: string) {
        show(null);
        cards.removeDeck(id);
    }
</script>

<div class="flex min-h-[4.25rem] shrink-0 items-center gap-1 pl-5 pr-16">
    {#if deck}
        <button type="button" class="-ml-3 grid size-11 shrink-0 place-items-center text-fg-2 hover:text-fg" aria-label="所有題組" title="所有題組" onclick={() => show(null)}>
            <ArrowLeft class="size-5" aria-hidden="true" />
        </button>
    {/if}
    <Sheet.Title class="min-w-0 truncate text-xl font-semibold leading-8">{deck?.name ?? "記憶卡"}</Sheet.Title>
    {#if deck || picked > 0}
        <span class="badge ml-1 shrink-0">{deck ? deck.cards.length : picked}</span>
    {/if}
</div>

<div class="-mt-1 min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
    {#if cards.failed}
        <p class="mb-4 text-sm text-errata" role="alert">瀏覽器不讓這個網頁儲存資料</p>
    {/if}

    {#if deck}
        {#if renaming}
            <NameForm
                value={deck.name}
                onsave={(name) => {
                    cards.change(deck.id, { name });
                    renaming = false;
                }}
                oncancel={() => (renaming = false)}
            />
        {:else if removing}
            <div class="flex gap-2">
                <button type="button" class="button-alt text-errata" onclick={() => removeDeck(deck.id)}>刪除</button>
                <button type="button" class="button-alt" onclick={() => (removing = false)}>取消</button>
            </div>
        {:else}
            <div class="flex items-center">
                {#if deck.cards.length > 0}
                    <a href={practiceUrl(deck.id)} class="button-brand">
                        <Play class="size-4" aria-hidden="true" />
                        練習
                    </a>
                {/if}
                <button type="button" class="ml-auto grid size-11 place-items-center text-fg-2 hover:text-fg" aria-label="改名" title="改名" onclick={() => (renaming = true)}>
                    <Pencil class="size-5" aria-hidden="true" />
                </button>
                <button type="button" class="-mr-3 grid size-11 place-items-center text-fg-2 hover:text-fg" aria-label="刪除題組" title="刪除題組" onclick={() => (removing = true)}>
                    <Trash2 class="size-5" aria-hidden="true" />
                </button>
            </div>
        {/if}
        <div class="mt-4">
            <CardTiles refs={deck.cards} onremove={(ref) => cards.change(deck.id, { cards: deck.cards.filter((card) => card !== ref) })} />
        </div>
    {:else}
        {#if picked === 0 && cards.decks.length === 0}
            <div class="grid grid-cols-2 gap-2" aria-hidden="true">
                <span class="h-[5.75rem] rounded-xl border border-dashed border-line"></span>
            </div>
        {/if}
        {#if cards.basket.length > 0}
            {#if saving}
                <NameForm onsave={saveAs} oncancel={() => (saving = false)} />
            {:else}
                <div class="flex flex-wrap gap-2">
                    <a href="/cards/practice" class="button-brand">
                        <Play class="size-4" aria-hidden="true" />
                        練習
                    </a>
                    <button type="button" class="button-alt" onclick={() => (saving = true)}>存成題組</button>
                    <button type="button" class="button-alt" onclick={() => cards.clear()}>清空</button>
                </div>
                <div class="mt-4">
                    <CardTiles refs={cards.basket} onremove={(ref) => cards.remove([ref])} />
                </div>
            {/if}
        {/if}

        {#if cards.decks.length > 0}
            <h3 class="mb-2 text-base font-semibold leading-6 {cards.basket.length > 0 ? 'mt-6' : ''}">{saving ? "加進題組" : "題組"}</h3>
            <ul class="divide-y divide-divider overflow-hidden rounded-xl border border-divider">
                {#each cards.decks as saved (saved.id)}
                    <li class="flex items-center">
                        <button
                            type="button"
                            class="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 text-left hover:bg-soft"
                            onclick={() => (saving ? addTo(saved.id) : show(saved.id))}
                        >
                            {#if saving}
                                <Plus class="size-4 shrink-0 text-fg-2" aria-hidden="true" />
                            {/if}
                            <span class="min-w-0 flex-1 truncate font-semibold">{saved.name}</span>
                            <span class="text-sm tabular-nums text-fg-2">{saved.cards.length}</span>
                        </button>
                        {#if !saving && saved.cards.length > 0}
                            <a href={practiceUrl(saved.id)} class="icon-button mx-2 shrink-0" aria-label="練習 {saved.name}" title="練習">
                                <Play class="size-5" aria-hidden="true" />
                            </a>
                        {/if}
                    </li>
                {/each}
            </ul>
        {/if}
    {/if}
</div>
