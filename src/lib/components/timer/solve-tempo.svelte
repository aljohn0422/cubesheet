<script lang="ts">
    import { linePath } from "$lib/timer/plot";
    import type { Stage } from "$lib/timer/solver";
    import { areaPath, nearest, speedCurve } from "$lib/timer/tempo";

    interface Props {
        stages: Stage[];
        times: number[];
        seconds: number;
        outside: [from: number, to: number][];
        active: string | null;
    }

    let { stages, times, seconds, outside, active = $bindable() }: Props = $props();

    const TOP = 22;
    const TICKS = 9;
    const NAMES = 20;
    const GAP = 1;
    const id = $props.id();

    let width = $state(400);
    let height = $state(136);
    let picked = $state<number | null>(null);

    const base = $derived(height - NAMES - TICKS);
    const turnTimes = $derived(times.map((t) => Math.max(0, Math.min(seconds, t))));
    const x = $derived((t: number) => (t / seconds) * width);

    const curve = $derived.by(() => {
        const points = speedCurve(turnTimes, seconds, 240);
        const peak = points.reduce((best, p) => (p.speed > best.speed ? p : best));
        const y = (speed: number) => base - (speed / peak.speed) * (base - TOP);
        const line = points.map((p) => ({ x: x(p.t), y: y(p.speed) }));
        return { peak, y, line: linePath(line), area: areaPath(line, base) };
    });

    const group = (name: string) => (name.includes("Cross") ? "cross" : name.startsWith("F2L") ? "pairs" : name === "PLL" ? "pll" : "oll");

    const parts = $derived.by(() => {
        let from = 0;
        let turn = 0;
        return stages.map((stage) => {
            const part = { name: stage.name, group: group(stage.name), from, to: from + stage.seconds, first: turn, last: turn + stage.turns.length };
            from = part.to;
            turn = part.last;
            return part;
        });
    });

    const names = $derived.by(() => {
        const list: { text: string; group: string; from: number; to: number }[] = [];
        for (const p of parts) {
            const last = list.at(-1);
            if (last && p.group === "pairs" && last.group === "pairs") last.to = p.to;
            else list.push({ text: p.group === "pairs" ? "F2L" : p.name, group: p.group, from: p.from, to: p.to });
        }
        return list;
    });

    const turns = $derived(stages.flatMap((stage) => stage.turns.map((turn) => ({ turn, stage: stage.name }))));
    const reading = $derived(picked === null || !turns[picked] ? null : { ...turns[picked], at: turnTimes[picked] });
    const peakX = $derived(x(curve.peak.t));
    const peakAnchor = $derived(peakX > width - 48 ? "end" : peakX < 48 ? "start" : "middle");

    function onpointermove(e: PointerEvent) {
        const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
        picked = nearest(turnTimes, ((e.clientX - box.left) / box.width) * seconds);
        active = turns[picked]?.stage ?? null;
    }

    function onpointerleave() {
        picked = null;
        active = null;
    }
</script>

<div class="tempo" role="presentation" bind:clientWidth={width} bind:clientHeight={height} {onpointermove} {onpointerleave}>
    <svg {width} {height} role="img" aria-label="轉動速度，最快每秒 {curve.peak.speed.toFixed(1)} 步，在第 {curve.peak.t.toFixed(1)} 秒">
        <defs>
            <linearGradient id="{id}-fade" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stop-color="white" stop-opacity="0.62" />
                <stop offset="1" stop-color="white" stop-opacity="0.12" />
            </linearGradient>
            <mask id="{id}-mask"><rect {width} height={base} fill="url(#{id}-fade)" /></mask>
            {#each parts as p, i (p.name)}
                <clipPath id="{id}-{i}"><rect x={x(p.from) + (i ? GAP : 0)} y="0" width={Math.max(0, x(p.to - p.from) - (i ? GAP * 2 : GAP))} height={base} /></clipPath>
            {/each}
        </defs>
        <g class="drawn">
            {#each parts as p, i (p.name)}
                <g class={p.group} class:dim={active !== null && active !== p.name}>
                    <g clip-path="url(#{id}-{i})">
                        <path class="area" d={curve.area} mask="url(#{id}-mask)" />
                        <path class="line" d={curve.line} />
                    </g>
                    {#each turnTimes.slice(p.first, p.last) as t, k (k)}
                        <line class="tick" x1={Math.max(1, Math.min(width - 1, x(t)))} x2={Math.max(1, Math.min(width - 1, x(t)))} y1={base + 3} y2={base + TICKS} />
                    {/each}
                </g>
            {/each}
        </g>
        {#each outside as [from, to] (from)}<rect class="outside" x={x(from)} y="0" width={x(to - from)} height="3" />{/each}
        {#each names as n (n.text)}
            {#if x(n.to - n.from) > n.text.length * 7}<text x={x((n.from + n.to) / 2)} y={height - 4} text-anchor="middle">{n.text}</text>{/if}
        {/each}
        {#if reading}
            <line class="cursor" x1={x(reading.at)} x2={x(reading.at)} y1={TOP - 4} y2={base + TICKS} />
        {:else}
            <text class="peak" x={peakAnchor === "end" ? width : peakAnchor === "start" ? 0 : peakX} y="15" text-anchor={peakAnchor}>{curve.peak.speed.toFixed(1)} TPS</text>
        {/if}
    </svg>
    {#if reading}
        <p style:left="{x(reading.at)}px" style:translate="{-(x(reading.at) / width) * 100}% 0"><b>{reading.turn}</b> {reading.at.toFixed(2)}</p>
    {/if}
</div>

<style>
    .tempo {
        --cross: light-dark(#257de0, #338ced);
        --pairs: light-dark(#f47230, #e76624);
        --oll: light-dark(#00b894, #00a888);
        --pll: light-dark(#f2a600, #d28e05);
        position: relative;
        height: 136px;
        overflow: hidden;
    }
    svg {
        display: block;
    }
    .drawn {
        animation: draw 0.9s cubic-bezier(0.3, 0, 0.2, 1) both;
    }
    .cross {
        --stage: var(--cross);
    }
    .pairs {
        --stage: var(--pairs);
    }
    .oll {
        --stage: var(--oll);
    }
    .pll {
        --stage: var(--pll);
    }
    .drawn > g {
        transition: opacity 0.15s;
    }
    .dim {
        opacity: 0.25;
    }
    .area {
        fill: var(--stage);
    }
    .line {
        fill: none;
        stroke: var(--stage);
        stroke-width: 2;
        stroke-linejoin: round;
    }
    .tick {
        stroke: var(--stage);
        stroke-width: 1.5;
    }
    .outside {
        fill: var(--danger);
    }
    .cursor {
        stroke: var(--ink);
        stroke-width: 1;
    }
    text,
    p {
        font: 400 0.8125rem/1rem var(--ui);
        font-variant-numeric: tabular-nums;
        fill: var(--muted);
        color: var(--muted);
    }
    .peak,
    b {
        fill: var(--ink);
        color: var(--ink);
    }
    b {
        font: 500 0.8125rem/1rem var(--mono);
    }
    p {
        position: absolute;
        top: -2px;
        margin: 0;
        white-space: nowrap;
        pointer-events: none;
    }
    @keyframes draw {
        from {
            clip-path: inset(0 100% 0 0);
        }
        to {
            clip-path: inset(0);
        }
    }
    @media (max-height: 720px) {
        .tempo {
            height: 104px;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .drawn {
            animation: none;
        }
    }
</style>
