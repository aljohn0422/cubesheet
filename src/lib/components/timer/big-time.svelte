<script lang="ts">
    let { text }: { text: string } = $props();

    const plus = $derived(text.endsWith("+"));
    const parts = $derived((plus ? text.slice(0, -1) : text).split(/([.:])/));
</script>

{#each parts as part, i (i)}{#if i % 2}<span class="point">{part}</span>{:else}{part}{/if}{/each}{#if plus}<span class="plus">+</span>{/if}

<style>
    .point {
        margin-inline: calc(-0.14em * var(--times-tight));
    }

    .plus {
        margin-left: 0.05em;
        font-size: 0.45em;
        line-height: 0;
        vertical-align: 0.9em;
    }
</style>
