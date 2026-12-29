<script lang="ts">
    let { dark }: { dark: boolean } = $props();
</script>

<svelte:head>
    <meta name="theme-color" content={dark ? "#23282d" : "#f4f5f6"} />
</svelte:head>
