<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronUp, Layers, Play, X } from "lucide-svelte";
    import * as Sheet from "$lib/components/ui/sheet/index.js";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";
    import { textEdits } from "$lib/text-edits/store.svelte";

    const DESKTOP = "(min-width: 1280px)";

    let open = $state(false);

    const bottom = $derived(textEdits.on ? "bottom-20" : "bottom-4");
    const beside = $derived(picking.beside);
    const empty = $derived(cards.basket.length === 0 && cards.decks.length === 0);

    function start() {
        picking.on = true;
        picking.beside = matchMedia(DESKTOP).matches;
        open = picking.beside;
    }

    function openChanged(now: boolean) {
        if (!now && beside) picking.on = false;
    }

    onMount(() => {
        cards.prepare();
        return () => (picking.on = false);
    });
</script>

{#if !picking.on}
    <div class="pointer-events-none sticky {bottom} z-20 mt-6 flex justify-end print:hidden">
        <button
            type="button"
            class="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-divider bg-white px-4 text-sm font-semibold shadow-float transition-colors hover:bg-soft"
            onclick={start}
        >
            <Layers class="size-4" aria-hidden="true" />
            記憶卡
            {#if cards.basket.length > 0}
                <span class="tabular-nums text-fg-2">{cards.basket.length}</span>
            {/if}
        </button>
    </div>
{:else if !beside}
    <div class="sticky {bottom} z-40 mx-auto mt-6 flex max-w-md items-center gap-1 rounded-full border border-divider bg-white p-1.5 shadow-float print:hidden">
        <button
            type="button"
            class="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-full pl-4 text-sm font-semibold"
            aria-disabled={empty}
            onclick={() => (open = !empty)}
        >
            記憶卡
            <span class="tabular-nums" aria-live="polite">{cards.basket.length}</span>
            {#if !empty}
                <ChevronUp class="size-4 text-fg-2" aria-hidden="true" />
            {/if}
        </button>
        {#if cards.basket.length > 0}
            <a href="/cards/practice" class="button-brand">
                <Play class="size-4" aria-hidden="true" />
                練習
            </a>
        {/if}
        <button type="button" class="grid size-11 shrink-0 place-items-center rounded-full text-fg-2 hover:text-fg" aria-label="結束挑選" title="結束挑選" onclick={() => (picking.on = false)}>
            <X class="size-5" aria-hidden="true" />
        </button>
    </div>
{/if}

<Sheet.Root bind:open onOpenChange={openChanged}>
    <Sheet.Content
        side={beside ? "right" : "bottom"}
        overlay={!beside}
        trapFocus={!beside}
        preventScroll={!beside}
        interactOutsideBehavior={beside ? "ignore" : "close"}
        class="flex flex-col gap-0 p-0 print:hidden {beside ? 'w-80 rounded-none shadow-float' : 'max-h-[85dvh]'}"
    >
        {#await import("./card-panel.svelte")}
            <Sheet.Title class="px-5 py-4 text-xl font-semibold leading-8">記憶卡</Sheet.Title>
            <div class="min-h-40"></div>
        {:then { default: CardPanel }}
            <CardPanel />
        {/await}
    </Sheet.Content>
</Sheet.Root>
