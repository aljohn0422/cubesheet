<script lang="ts">
    import type { Snippet } from "svelte";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import type { CardRef } from "$lib/cards/deck";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";

    let { card, label, class: className, children }: { card?: CardRef; label?: string; class: string; children?: Snippet } = $props();
</script>

{#if picking.on && card}
    <button type="button" class={className} aria-label={label} aria-pressed={cards.holdsFormula(card)} onclick={() => cards.toggle(card)}>
        {@render children?.()}
    </button>
{:else}
    <Dialog.Trigger class={className} aria-label={label}>
        {@render children?.()}
    </Dialog.Trigger>
{/if}
