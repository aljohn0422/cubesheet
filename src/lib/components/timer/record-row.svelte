<script lang="ts">
    import { bestRow, isTime, RECORD_SIZES, sizeName, valueOf, type Look, type RecordSize, type Row } from "$lib/timer/history";
    import { formatResult } from "$lib/timer/stats";

    let {
        rows,
        large,
        look,
        past,
        onopen,
    }: { rows: Row[]; large: RecordSize | null; look: Look | null; past: RecordSize | null; onopen: (n: RecordSize, at: "best" | "now", from: HTMLElement) => void } = $props();

    const on = (n: RecordSize, at: "best" | "now") => (look?.n === n && look.at === at) || (at === "best" && past === n);

    const long = $derived(rows.some((r) => isTime(r.result) && r.result >= 60000));
    const records = $derived(
        RECORD_SIZES.map((n) => {
            const best = bestRow(rows, (row) => valueOf(row, n));
            const last = rows.at(-1);
            return { n, best: best && valueOf(best, n), now: last ? valueOf(last, n) : null };
        }),
    );
</script>

<section class="records" class:long aria-label="最佳成績">
    {#each records as { n, best, now } (n)}
        {@const name = `${n === 1 ? "" : " "}${sizeName(n)}`}
        {@const what = n === 1 ? "看這一次" : "看是哪幾次"}
        <div>
            <button
                type="button"
                class:on={on(n, "best")}
                data-best={n}
                disabled={best === null}
                aria-pressed={on(n, "best")}
                aria-label="最佳{name} {formatResult(best)}，{what}"
                onclick={(e) => onopen(n, "best", e.currentTarget)}
            >
                <span class="label">{sizeName(n)}</span>
                <span class="best">{formatResult(best)}</span>
            </button>
            {#if n !== large && now !== null}
                <button
                    type="button"
                    class="current label"
                    class:on={on(n, "now")}
                    aria-pressed={on(n, "now")}
                    aria-label="目前{name} {formatResult(now)}，{what}"
                    onclick={(e) => onopen(n, "now", e.currentTarget)}><span class="word">目前</span><span class="now">{formatResult(now)}</span></button
                >
            {/if}
        </div>
    {/each}
</section>

<style>
    section {
        display: grid;
        grid-template-columns: repeat(4, var(--track));
        justify-content: space-between;
        margin-top: 24px;
    }

    button {
        display: grid;
        align-content: start;
        gap: 3px;
        margin: 0 -8px;
        padding: 8px 8px 4px;
        border-radius: 10px;
        text-align: left;
        white-space: nowrap;
    }

    .current {
        position: relative;
        display: block;
        padding: 3px 8px;
    }

    .current::after {
        content: "";
        position: absolute;
        inset: 0 0 -16px;
    }

    button.on {
        background: var(--hover);
    }

    .label {
        font: 500 0.8125rem/1.125rem var(--ui);
        color: var(--muted);
    }

    .best {
        font: 600 1.0625rem/1.5rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        color: var(--best);
    }

    button:disabled .best {
        font-weight: 500;
        color: var(--muted);
    }

    .now {
        font: 500 0.8125rem/1.125rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
    }

    .word {
        margin-right: 3px;
    }

    @media (max-width: 389px) {
        .long .best {
            font-size: 0.875rem;
        }

        .long .word,
        :global(:is([data-size="18"], [data-size="19"], [data-size="20"])) .word {
            display: none;
        }
    }

    @media (hover: hover) and (pointer: fine) {
        button:not(:disabled):hover {
            background: var(--hover);
        }
    }
</style>
