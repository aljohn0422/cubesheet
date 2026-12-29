<script lang="ts">
    import type { Snippet } from "svelte";
    import type { CardRef } from "$lib/cards/deck";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";

    let {
        card,
        label,
        class: className,
        onopen,
        children,
    }: { card?: CardRef; label?: string; class: string; onopen: () => void; children?: Snippet } = $props();

    const picked = $derived(picking.on ? card : undefined);
</script>

<button
    type="button"
    class={className}
    aria-label={label}
    aria-haspopup={picked ? undefined : "dialog"}
    aria-pressed={picked && cards.holdsFormula(picked)}
    onclick={() => (picked ? cards.toggle(picked) : onopen())}
>
    {@render children?.()}
</button>
