<script lang="ts">
    import { Playback } from "$lib/cube/playback.svelte";
    import AlgCube from "$lib/components/cube/alg-cube.svelte";

    let { setup, stickers }: { setup: string; stickers: string } = $props();

    const playback = new Playback();
</script>

<AlgCube {playback} {setup} {stickers} />
