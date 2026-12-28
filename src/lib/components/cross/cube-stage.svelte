<script lang="ts">
    import "cubing/twisty";
    import type { Playback } from "$lib/components/cube/playback.svelte";

    let {
        playback,
        setup,
        alg = "",
        mask = undefined as string | undefined,
        size = 240,
        distance = 6,
    }: {
        playback: Playback;
        setup: string;
        alg?: string;
        mask?: string;
        size?: number;
        distance?: number;
    } = $props();

    $effect(() => {
        void `${setup}|${alg}`;
        playback.reset();
    });
</script>

<twisty-player
    use:playback.connect
    experimental-setup-alg={setup}
    experimental-setup-anchor="start"
    {alg}
    experimental-stickering-mask-orbits={mask}
    tempo-scale="0.8"
    camera-latitude="32"
    camera-longitude="24"
    camera-distance={distance}
    background="none"
    viewer-link="none"
    control-panel="none"
    style="width: {size}px; height: {size}px;"
></twisty-player>
