<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Plus } from "lucide-svelte";
    import type { CardRef } from "$lib/cards/deck";
    import { cards } from "$lib/cards/store.svelte";

    let { card, class: className = "" }: { card: CardRef; class?: string } = $props();

    const added = $derived(cards.holdsFormula(card));

    onMount(() => cards.prepare());
</script>

<button
    type="button"
    class="group inline-flex size-11 shrink-0 items-center justify-center {className}"
    aria-label="{card.name}加入記憶卡"
    title="加入記憶卡"
    aria-pressed={added}
    onclick={() => cards.toggle(card)}
>
    <span
        class="grid size-8 place-items-center rounded-lg border transition-colors {added
            ? 'border-brand bg-brand text-fg'
            : 'border-line bg-white text-fg-2 group-hover:bg-mute group-hover:text-fg'}"
    >
        {#if added}
            <Check class="size-4" strokeWidth={2.5} aria-hidden="true" />
        {:else}
            <Plus class="size-4" aria-hidden="true" />
        {/if}
    </span>
</button>
