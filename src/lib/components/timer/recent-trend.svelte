<script lang="ts">
    import { dotPath, linePath } from "$lib/timer/plot";
    import { recentCurve } from "$lib/timer/recent";
    import type { Solve } from "$lib/timer/schema";
    import { result } from "$lib/timer/stats";

    let { solves }: { solves: readonly Solve[] } = $props();

    const WIDTH = 1000;
    const HEIGHT = 200;
    const PLOT = 150;

    const curve = $derived(recentCurve(solves.slice(-72).map(result), WIDTH, PLOT));
    const line = $derived(curve ? linePath(curve.line) : "");
</script>

{#if curve}
    <svg viewBox="0 0 {WIDTH} {HEIGHT}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <linearGradient id="recent-trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="var(--trend)" stop-opacity="0.22" />
                <stop offset="1" stop-color="var(--trend)" stop-opacity="0" />
            </linearGradient>
        </defs>
        <path d="{line}V{HEIGHT}H0Z" fill="url(#recent-trend-fill)" />
        <path d={dotPath(curve.dots)} class="dots" />
        <path d={line} class="line" />
    </svg>
{/if}

<style>
    svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
    }

    .dots,
    .line {
        fill: none;
        stroke: var(--trend);
        stroke-linecap: round;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
    }

    .dots {
        stroke-width: 4;
        opacity: 0.28;
    }

    .line {
        stroke-width: 2.5;
        opacity: 0.75;
    }
</style>
