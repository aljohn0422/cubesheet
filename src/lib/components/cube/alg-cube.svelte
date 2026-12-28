<script lang="ts">
    import { untrack } from "svelte";
    import LiveCube from "./live-cube.svelte";
    import type { Playback } from "$lib/cube/playback.svelte";

    let {
        playback,
        setup,
        alg = "",
        stickers,
    }: { playback: Playback; setup: string; alg?: string; stickers: string } = $props();

    let cube = $state<LiveCube>();
    let last: { pointer: number; x: number; y: number } | null = null;

    $effect.pre(() => {
        void `${setup}|${alg}`;
        untrack(() => playback.load(setup, alg));
    });
    $effect(() => cube?.hold(stickers, playback.pose));

    function grab(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0) return;
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        last = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    }

    function turn(event: PointerEvent) {
        if (last?.pointer !== event.pointerId) return;
        playback.drag(event.clientX - last.x, event.clientY - last.y);
        last = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
    }

    function letGo() {
        last = null;
    }
</script>

<div
    class="w-full cursor-grab touch-pinch-zoom select-none active:cursor-grabbing"
    role="presentation"
    onpointerdown={grab}
    onpointermove={turn}
    onpointerup={letGo}
    onpointercancel={letGo}
>
    <LiveCube bind:this={cube} initialFacelets={stickers} label="立體方塊" onframe={(now) => playback.tick(now)} />
</div>
