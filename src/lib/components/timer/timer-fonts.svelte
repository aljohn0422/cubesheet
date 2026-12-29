<script lang="ts">
    import type { Font } from "$lib/timer/prefs";

    let { font }: { font: Font } = $props();
</script>

<svelte:head>
    <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Martian+Mono:wght@500;600;700&display=swap"
    />
    {#if font === "google"}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Google+Sans+Code:wght@500;600;700&display=swap" />
    {/if}
</svelte:head>
