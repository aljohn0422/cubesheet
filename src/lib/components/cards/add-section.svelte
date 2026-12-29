<script lang="ts">
    import { presentCase } from "$lib/case-presentation";
    import type { SetId } from "$lib/cards/deck";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";
    import type { AlgCase } from "$lib/data/types";
    import AddMark from "./add-mark.svelte";

    let { set, cases }: { set: SetId; cases: AlgCase[] } = $props();

    const refs = $derived(cases.map((item) => ({ set, name: item.name, alg: presentCase(item).main.alg })));
    const missing = $derived(refs.filter((ref) => !cards.holds(ref)));
</script>

{#if picking.on}
    <button
        type="button"
        class="-my-1.5 flex min-h-11 items-center gap-2 pl-3 pr-[1.0625rem] text-sm font-medium text-fg-2 hover:text-fg"
        aria-pressed={missing.length === 0}
        onclick={() => (missing.length > 0 ? cards.add(missing) : cards.remove(refs))}
    >
        全部加入
        <AddMark added={missing.length === 0} />
    </button>
{/if}
