<script lang="ts">
    import { isTime, type Row } from "$lib/timer/history";
    import { dotPath, linePath } from "$lib/timer/plot";

    let { rows, at, best }: { rows: Row[]; at: number; best: boolean } = $props();

    const COUNT = 50;
    const WIDTH = 340;
    const HEIGHT = 120;

    const from = $derived(Math.max(0, Math.min(at - COUNT / 2, rows.length - COUNT)));
    const list = $derived(rows.slice(from, from + COUNT));
    const plot = $derived.by(() => {
        const times = list.map((r) => r.result).filter(isTime);
        if (times.length < 5) return null;
        const values = [...times, ...list.map((r) => r.ao12).filter(isTime)];
        const low = Math.min(...values);
        const span = Math.max(...values) - low || 1;
        const x = (i: number) => 5 + (i / (list.length - 1)) * (WIDTH - 10);
        const y = (v: number) => HEIGHT - 6 - ((v - low) / span) * (HEIGHT - 12);
        const chosen = rows[at].result;
        return {
            dots: dotPath(list.flatMap((r, i) => (isTime(r.result) && from + i !== at ? [{ x: x(i), y: y(r.result) }] : []))),
            line: linePath(list.map((r, i) => (isTime(r.ao12) ? { x: x(i), y: y(r.ao12) } : null))),
            chosen: isTime(chosen) ? { x: x(at - from), y: y(chosen) } : null,
        };
    });
</script>

{#if plot}
    <svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label="第 {from + 1} 到 {from + list.length} 次的走勢，標出選到的這一次">
        <path d={plot.dots} class="dots" />
        <path d={plot.line} class="line" />
        {#if plot.chosen}<circle cx={plot.chosen.x} cy={plot.chosen.y} r="5" class:best />{/if}
    </svg>
{/if}

<style>
    svg {
        display: block;
        width: 100%;
        padding-top: 24px;
        box-sizing: content-box;
        border-top: 1px solid var(--line);
        overflow: visible;
    }

    path {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    .dots {
        stroke: var(--dot);
        stroke-width: 4.4;
    }

    .line {
        stroke: var(--ink);
        stroke-width: 2.5;
    }

    circle {
        fill: var(--ink);
        stroke: var(--bg);
        stroke-width: 2;
    }

    .best {
        fill: var(--star);
    }
</style>
