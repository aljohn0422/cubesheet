<script lang="ts">
    import BigTime from "$lib/components/timer/big-time.svelte";
    import { dayLabel, isTime, sizeName, type Form, type Look } from "$lib/timer/history";
    import { linePath } from "$lib/timer/plot";
    import { isDated } from "$lib/timer/schema";
    import { formatResult } from "$lib/timer/stats";

    let { form, last, look, onaverage }: { form: Form; last: number; look: Look | null; onaverage: (look: Look, from: HTMLElement) => void } = $props();

    const EDGE = 8;
    const END = 4;
    const LEAST_SPAN = 0.1;

    let width = $state(350);
    let height = $state(96);

    const curve = $derived.by(() => {
        const times = form.line.filter(isTime);
        if (times.length < 2) return null;
        const low = times.reduce((a, b) => Math.min(a, b));
        const high = times.reduce((a, b) => Math.max(a, b));
        const least = times[times.length - 1] * LEAST_SPAN;
        const span = Math.max(high - low, least);
        const bottom = (low + high - span) / 2;
        const x = (i: number) => 1 + (i / (form.line.length - 1)) * (width - END - 1);
        const y = (v: number) => height - EDGE - ((v - bottom) / span) * (height - 2 * EDGE);
        return {
            line: linePath(form.line.flatMap((v, i) => (isTime(v) ? [{ x: x(i), y: y(v) }] : []))),
            end: isTime(form.value) ? { x: x(form.line.length - 1), y: y(form.value) } : null,
        };
    });
    const first = $derived(isDated(form.from) ? dayLabel(form.from) : "");
    const until = $derived(isDated(last) ? dayLabel(last) : "");
</script>

<section aria-label="目前 {sizeName(form.n)}">
    <button
        type="button"
        class="now"
        class:long={formatResult(form.value).length > 5}
        aria-label="目前 {sizeName(form.n)} {formatResult(form.value)}，看是哪幾次"
        aria-pressed={look?.n === form.n && look.at === "now"}
        onclick={(e) => onaverage({ n: form.n, at: "now" }, e.currentTarget)}
    >
        <span class="label">{sizeName(form.n)}</span>
        <span class="time"><BigTime text={formatResult(form.value)} /></span>
    </button>
    {#if form.earlier}
        <p class="earlier"><span class="label">{dayLabel(form.earlier.at)}</span><span class="value">{formatResult(form.earlier.value)}</span></p>
    {/if}
    {#if curve}
        <div class="curve" bind:clientWidth={width} bind:clientHeight={height}>
            <svg {width} {height} role="img" aria-label="{sizeName(form.n)} 的走勢{first && until ? `，從${first}到${until}` : ''}">
                <path d={curve.line} />
                {#if curve.end}<circle cx={curve.end.x} cy={curve.end.y} r={END} />{/if}
            </svg>
        </div>
        {#if until}<p class="ends label"><span>{first === until ? "" : first}</span><span>{until}</span></p>{/if}
    {/if}
</section>

<style>
    section {
        display: grid;
        grid-template-columns: minmax(0, 1fr) var(--track);
        align-items: last baseline;
        margin-top: 24px;
    }

    .now {
        justify-self: start;
        display: grid;
        gap: 2px;
        text-align: left;
        border-radius: 8px;
    }

    .time {
        margin-left: -0.05em;
        font: 500 2.875rem/1.1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.07em * var(--tight));
        white-space: nowrap;
    }

    .label {
        font: 500 0.8125rem/1.125rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
        white-space: nowrap;
    }

    .earlier {
        display: grid;
        gap: 2px;
        margin: 0;
    }

    .value {
        font: 500 1.0625rem/1.5rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        color: var(--muted);
        white-space: nowrap;
    }

    .curve {
        grid-column: 1 / -1;
        height: 96px;
        margin-top: 16px;
        overflow: hidden;
        border-bottom: 1px solid var(--line);
        box-sizing: content-box;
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

    .ends {
        grid-column: 1 / -1;
        display: flex;
        justify-content: space-between;
        margin: 8px 0 0;
    }

    @media (min-width: 601px) {
        section {
            margin-top: 32px;
        }

        .time {
            font-size: 3.75rem;
        }

        .curve {
            height: 160px;
        }

        path {
            stroke-width: 2.5;
        }
    }
</style>
