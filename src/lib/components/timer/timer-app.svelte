<script lang="ts">
    import { dev } from "$app/environment";
    import { onMount } from "svelte";

    onMount(() => {
        if (dev || !("serviceWorker" in navigator)) return;
        navigator.serviceWorker.register("/service-worker.js").catch(console.error);
    });
</script>

<svelte:head>
    <link rel="manifest" href="/timer-app/manifest.webmanifest" crossorigin="use-credentials" />
    <link rel="apple-touch-icon" href="/timer-app/apple-touch-icon.png" />
</svelte:head>
