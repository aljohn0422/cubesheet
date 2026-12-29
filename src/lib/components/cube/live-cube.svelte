<script lang="ts">
    import { onMount } from "svelte";
    import MistakeSign, { type Mistake } from "./mistake-sign.svelte";
    import { CubeRenderer, type Pose } from "$lib/cube/cube-renderer";
    import type { Part } from "$lib/cube/alg-steps";
    import type { Quat } from "$lib/cube/orientation";

    let {
        initialFacelets,
        label,
        mistake = null,
        onframe,
    }: { initialFacelets: string; label: string; mistake?: Mistake | null; onframe?: (now: number) => void } = $props();

    const PIXEL_RATIO = 2;

    let canvas: HTMLCanvasElement;
    let renderer: CubeRenderer | null = null;
    let failed = $state(false);

    export function orient(quat: Quat) {
        renderer?.aim(quat, performance.now());
    }

    export function show(next: string, moves: string[]) {
        renderer?.show(next, moves, performance.now());
    }

    export function demonstrate(facelets: string, hold: Quat, parts: Part[], speed: number, back: boolean) {
        renderer?.demonstrate(facelets, hold, parts, speed, back, performance.now());
    }

    export function hold(facelets: string, pose: Pose) {
        renderer?.hold(facelets, pose);
    }

    onMount(() => {
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
        let cube: CubeRenderer;
        try {
            if (!gl) throw new Error("No WebGL2");
            cube = new CubeRenderer(gl, initialFacelets, calm);
        } catch (error) {
            console.error(error);
            failed = true;
            return;
        }
        renderer = cube;
        const keepContext = (event: Event) => event.preventDefault();
        const restore = () => cube.setUp();
        canvas.addEventListener("webglcontextlost", keepContext);
        canvas.addEventListener("webglcontextrestored", restore);
        const observer = new ResizeObserver(() => cube.resize(canvas.clientWidth, PIXEL_RATIO));
        observer.observe(canvas);
        let request = requestAnimationFrame(function draw(now) {
            onframe?.(now);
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

<div class="relative">
    <div role="img" aria-label={label}>
        <canvas bind:this={canvas} class="mx-auto block aspect-square w-full max-w-[26rem]" aria-hidden="true"></canvas>
    </div>
    <div class="pointer-events-none absolute inset-x-0 top-0 flex justify-center" role="status" data-testid="mistake">
        {#if mistake}
            <MistakeSign {...mistake} />
        {/if}
    </div>
</div>
{#if failed}
    <p class="text-center text-sm text-fg-2">這個瀏覽器無法顯示立體方塊。</p>
{/if}
