<script lang="ts">
    import { RECENT_SOLVES, recentCurve, smoothPath } from "$lib/timer/recent";
    import type { Solve } from "$lib/timer/schema";
    import { result } from "$lib/timer/stats";

    let { solves }: { solves: readonly Solve[] } = $props();

    const WIDTH = 1000;
    const HEIGHT = 200;
    const PLOT = 110;
    const ROOM = 6;

    const curve = $derived(recentCurve(solves.slice(-RECENT_SOLVES).map(result), WIDTH, PLOT));
    const line = $derived(curve ? smoothPath(curve) : "");
</script>

{#if curve}
    <svg viewBox="0 {-ROOM} {WIDTH} {HEIGHT + ROOM}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
            <linearGradient id="recent-trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="var(--trend-fill)" />
                <stop offset="0.75" stop-color="var(--star)" stop-opacity="0" />
            </linearGradient>
        </defs>
        <path d="{line}V{HEIGHT}H0Z" fill="url(#recent-trend-fill)" />
        <path d={line} class="line" />
    </svg>
{/if}

<style>
    svg {
        display: block;
        width: 100%;
        height: 100%;
        mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
    }

    .line {
        fill: none;
        stroke: var(--star);
        stroke-linecap: round;
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;
        stroke-width: 1.5;
        opacity: 0.6;
    }
</style>
