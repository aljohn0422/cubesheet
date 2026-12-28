<script lang="ts">
    import { onMount } from "svelte";
    import { CubeRenderer } from "$lib/smart-cube/cube-renderer";
    import type { Part } from "$lib/smart-cube/alg-steps";
    import type { Quat } from "$lib/smart-cube/orientation";

    let { facelets, label }: { facelets: string; label: string } = $props();

    const MAX_RATIO = 2;

    let canvas: HTMLCanvasElement;
    let renderer: CubeRenderer | null = null;
    let failed = $state(false);

    export function orient(quat: Quat) {
        renderer?.aim(quat, performance.now());
    }

    export function place(quat: Quat) {
        renderer?.place(quat);
    }

    export function show(next: string, moves: string[]) {
        renderer?.show(next, moves, performance.now());
    }

    export function demonstrate(parts: Part[], speed: number) {
        renderer?.demonstrate(parts, speed, performance.now());
    }

    onMount(() => {
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
        if (!gl) {
            failed = true;
            return;
        }
        const cube = new CubeRenderer(gl, facelets, calm);
        renderer = cube;
        const keepContext = (event: Event) => event.preventDefault();
        const restore = () => cube.setUp();
        canvas.addEventListener("webglcontextlost", keepContext);
        canvas.addEventListener("webglcontextrestored", restore);
        const observer = new ResizeObserver(() => cube.resize(canvas.clientWidth, Math.min(devicePixelRatio, MAX_RATIO)));
        observer.observe(canvas);
        let request = requestAnimationFrame(function draw(now) {
            cube.frame(now);
            request = requestAnimationFrame(draw);
        });
        return () => {
            cancelAnimationFrame(request);
            observer.disconnect();
            canvas.removeEventListener("webglcontextlost", keepContext);
            canvas.removeEventListener("webglcontextrestored", restore);
            renderer = null;
            cube.release();
        };
    });
</script>

<div role="img" aria-label={label}>
    <canvas bind:this={canvas} class="mx-auto block aspect-square w-full max-w-[26rem]" aria-hidden="true"></canvas>
</div>
{#if failed}
    <p class="text-center text-sm text-fg-2">這個瀏覽器沒有開啟 WebGL，無法顯示立體方塊。</p>
{/if}
