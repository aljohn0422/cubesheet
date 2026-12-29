<script lang="ts">
    import { picking } from "$lib/cards/picking.svelte";

    let { held }: { held: boolean } = $props();
</script>

{#if picking.on}
    <span
        class="pointer-events-none absolute inset-0.5 z-30 rounded-[10px] border-[3px] print:hidden {held
            ? 'border-brand'
            : 'border-transparent [@media(hover:hover)]:group-hover/pick:border-line'}"
        aria-hidden="true"
    ></span>
{/if}
