<script lang="ts">
    import { bestRow, countToday, dayLabel, isTime, mean, RECORD_SIZES, sizeName, valueOf, type Look, type RecordSize, type Row } from "$lib/timer/history";
    import { formatResult } from "$lib/timer/stats";

    let {
        rows,
        look,
        past,
        onopen,
    }: { rows: Row[]; look: Look | null; past: RecordSize | null; onopen: (n: RecordSize, at: "best" | "now", from: HTMLElement) => void } = $props();

    const on = (n: RecordSize, at: "best" | "now") => (look?.n === n && look.at === at) || (at === "best" && past === n);

    const long = $derived(rows.some((r) => isTime(r.result) && r.result >= 60000));
    const totals = $derived([
        { label: "總次數", value: String(rows.length) },
        { label: "總平均", value: formatResult(mean(rows.map((r) => r.result))) },
        { label: "今天", value: String(countToday(rows)), unit: "次" },
    ]);
    const records = $derived(
        RECORD_SIZES.map((n) => {
            const best = bestRow(rows, (row) => valueOf(row, n));
            const last = rows.at(-1);
            return { n, best: best && valueOf(best, n), now: last ? valueOf(last, n) : null, day: best ? dayLabel(best.solve.createdAt) : "" };
        }),
    );
</script>

{#snippet number(n: RecordSize, at: "best" | "now", value: ReturnType<typeof valueOf>, day: string)}
    <button
        type="button"
        class:best={at === "best"}
        class:on={on(n, at)}
        data-best={at === "best" ? n : undefined}
        disabled={value === null}
        aria-pressed={on(n, at)}
        aria-label="{at === 'best' ? '最佳' : '目前'}{n === 1 ? '' : ' '}{sizeName(n)} {formatResult(value)}{day && `，${day}`}，{n === 1 ? '看這一次' : '看是哪幾次'}"
        onclick={(e) => onopen(n, at, e.currentTarget)}>{formatResult(value)}</button
    >
{/snippet}

<div class="numbers" class:long>
    <dl>
        {#each totals as t (t.label)}
            <div><dt>{t.label}</dt><dd>{t.value}{#if t.unit}<span>{t.unit}</span>{/if}</dd></div>
        {/each}
    </dl>

    <section aria-label="目前和最佳成績">
        <div class="line head" aria-hidden="true"><span></span><span>目前</span><span>最佳</span></div>
        {#each records as { n, best, now, day } (n)}
            <div class="line">
                <span class="name">{sizeName(n)}</span>
                {@render number(n, "now", now, "")}
                {@render number(n, "best", best, day)}
                <span class="when" aria-hidden="true">{day}</span>
            </div>
        {/each}
    </section>
</div>

<style>
    .numbers {
        --size: 1.375rem;
    }

    .long {
        --size: 1.1875rem;
    }

    dl {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        margin: 20px 0 0;
    }

    dt,
    .head,
    .when {
        font: 500 0.8125rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
        white-space: nowrap;
    }

    dd {
        margin: 0;
        font: 500 1.625rem/2.125rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        white-space: nowrap;
    }

    dd span {
        margin-left: 4px;
        font: 500 0.875rem/1 var(--ui);
        letter-spacing: 0;
    }

    .long dd {
        font-size: 1.375rem;
    }

    section {
        margin-top: 24px;
    }

    .line {
        display: grid;
        grid-template-columns: 3rem 1fr 1fr 4.25rem;
        align-items: center;
        justify-items: end;
    }

    .name {
        justify-self: start;
        font: 500 0.9375rem/1.25rem var(--ui);
    }

    button {
        height: 44px;
        margin-right: -8px;
        padding: 0 8px;
        border-radius: 10px;
        font: 500 var(--size) / 1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        white-space: nowrap;
    }

    .best {
        font-weight: 600;
        color: var(--best);
    }

    button:disabled {
        font-weight: 500;
        color: var(--muted);
    }

    button.on {
        background: var(--hover);
    }

    @media (max-width: 359px) {
        .long {
            --size: 1rem;
        }

        .long dd {
            font-size: 1.125rem;
        }
    }

    @media (hover: hover) and (pointer: fine) {
        button:not(:disabled):hover {
            background: var(--hover);
        }
    }

    @media (min-width: 1040px) {
        dd {
            font-size: 2rem;
            line-height: 2.5rem;
        }

        .long dd {
            font-size: 1.625rem;
        }
    }
</style>
