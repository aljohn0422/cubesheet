<script lang="ts">
    import { onMount } from "svelte";
    import { CubeRenderer } from "$lib/smart-cube/cube-renderer";
    import type { Quat } from "$lib/smart-cube/orientation";

    let { facelets, label }: { facelets: string; label: string } = $props();

    let canvas: HTMLCanvasElement;
    let renderer: CubeRenderer | null = null;

    export function orient(quat: Quat) {
        if (renderer) renderer.orientation = quat;
    }

    export function show(next: string, move: string | null) {
        renderer?.show(next, move, performance.now());
    }

    onMount(() => {
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const cube = new CubeRenderer(canvas, facelets, calm);
        renderer = cube;
        const observer = new ResizeObserver(() => cube.resize(canvas.clientWidth, devicePixelRatio));
        observer.observe(canvas);
        let request = requestAnimationFrame(function draw(now) {
            cube.frame(now);
            request = requestAnimationFrame(draw);
        });
        return () => {
            cancelAnimationFrame(request);
            observer.disconnect();
            renderer = null;
        };
    });
</script>

<div role="img" aria-label={label}>
    <canvas bind:this={canvas} class="mx-auto block aspect-square w-full max-w-[26rem]" aria-hidden="true"></canvas>
</div>
