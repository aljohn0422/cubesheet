<script lang="ts">
    import { dayLabel, isTime, sizeName, type Trend } from "$lib/timer/history";
    import { linePath } from "$lib/timer/plot";
    import { isDated } from "$lib/timer/schema";
    import { formatResult } from "$lib/timer/stats";

    let { trend }: { trend: Trend } = $props();

    const EDGE = 8;
    const END = 4;
    const LEAST_SPAN = 0.1;

    let width = $state(350);
    let height = $state(96);

    const curve = $derived.by(() => {
        const times = trend.line.filter(isTime);
        if (times.length < 2) return null;
        const low = times.reduce((a, b) => Math.min(a, b));
        const high = times.reduce((a, b) => Math.max(a, b));
        const least = times[times.length - 1] * LEAST_SPAN;
        const span = Math.max(high - low, least);
        const bottom = (low + high - span) / 2;
        const x = (i: number) => 1 + (i / (trend.line.length - 1)) * (width - END - 1);
        const y = (v: number) => height - EDGE - ((v - bottom) / span) * (height - 2 * EDGE);
        return {
            line: linePath(trend.line.flatMap((v, i) => (isTime(v) ? [{ x: x(i), y: y(v) }] : []))),
            end: isTime(trend.value) ? { x: x(trend.line.length - 1), y: y(trend.value) } : null,
        };
    });
    const since = $derived(isDated(trend.first.at) ? dayLabel(trend.first.at) : "");
</script>

{#if curve}
    <section>
        <h2>{sizeName(trend.n)} 走勢</h2>
        <div class="curve" bind:clientWidth={width} bind:clientHeight={height}>
            <svg {width} {height} aria-hidden="true">
                <path d={curve.line} />
                {#if curve.end}<circle cx={curve.end.x} cy={curve.end.y} r={END} />{/if}
            </svg>
        </div>
        <p><span>{since} <b>{formatResult(trend.first.value)}</b></span><span><b class="now">{formatResult(trend.value)}</b></span></p>
    </section>
{/if}

<style>
    section {
        margin-top: 24px;
    }

    h2 {
        margin: 0;
        font: 600 0.9375rem/1.25rem var(--ui);
    }

    .curve {
        height: 84px;
        margin-top: 4px;
        overflow: hidden;
    }

    svg {
        display: block;
    }

    path {
        fill: none;
        stroke: var(--ink);
        stroke-width: 2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    circle {
        fill: var(--ink);
    }

    p {
        display: flex;
        justify-content: space-between;
        margin: 4px 0 0;
        font: 500 0.8125rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
        white-space: nowrap;
    }

    b {
        font: 500 0.875rem/1.25rem var(--times);
        letter-spacing: calc(-0.05em * var(--times-tight));
    }

    .now {
        color: var(--ink);
    }

    @media (min-width: 1040px) {
        .curve {
            height: 120px;
        }
    }
</style>
