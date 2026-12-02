<script lang="ts">
    import { pairColors } from "$lib/cross/pairs";

    let { pair }: { pair: { edge: number } } = $props();

    const colors = $derived(pairColors(pair));
</script>

<span class="inline-flex divide-x overflow-hidden rounded-sm border divide-fg/30 border-fg/30" aria-hidden="true">
    {#each colors as color (color.name)}
        <span class="size-3.5" style="background-color: {color.hex}"></span>
    {/each}
</span>
<span class="sr-only">{colors.map((c) => c.name).join("")}</span>
