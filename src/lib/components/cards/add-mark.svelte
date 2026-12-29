<script lang="ts">
    import { Check } from "lucide-svelte";

    let { added }: { added: boolean } = $props();
</script>

<span class="grid size-6 shrink-0 place-items-center rounded-md {added ? 'bg-brand text-fg' : 'border-2 border-line bg-white'}">
    {#if added}
        <Check class="size-4" strokeWidth={3} aria-hidden="true" />
    {/if}
</span>
