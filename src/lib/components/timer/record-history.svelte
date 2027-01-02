<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronDown } from "lucide-svelte";
    import { averageText, averageView, dayLabel, pastRecords, singleText, sizeName, type PastRecord, type RecordSize, type Row } from "$lib/timer/history";
    import { formatMs } from "$lib/timer/stats";

    let { rows, n, onpick, onclose }: { rows: Row[]; n: RecordSize; onpick: (record: PastRecord, from: HTMLElement) => void; onclose: () => void } = $props();

    const records = $derived(pastRecords(rows, n));

    let copied = $state(false);
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    async function copy() {
        const best = n === 1 ? null : averageView(rows, { n, at: "best" });
        try {
            await navigator.clipboard.writeText(best ? averageText(best) : singleText(records[0].row));
        } catch {
            return;
        }
        copied = true;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copied = false), 1500);
    }

    onMount(() => () => clearTimeout(copiedTimer));
</script>

<div class="top">
    <span class="title">{sizeName(n)}{n === 1 ? "" : " "}紀錄</span>
    <button type="button" class="text-button strong" aria-label="複製最佳{n === 1 ? '' : ' '}{sizeName(n)}和打亂" onclick={copy}><span role="status">{copied ? "已複製" : "複製"}</span></button>
    <button type="button" class="tool-button" aria-label="收起" onclick={onclose}><ChevronDown class="size-5" aria-hidden="true" /></button>
</div>
<ol>
    {#each records as record, i (record.row.solve.id)}
        <li>
            <button
                type="button"
                class="grid"
                data-record={record.row.solve.id}
                aria-label="{dayLabel(record.row.solve.createdAt)}，{formatMs(record.value)}{record.gain === null ? '' : `，快了 ${formatMs(record.gain)}`}，{n === 1 ? '看這一次' : '看是哪幾次'}"
                onclick={(e) => onpick(record, e.currentTarget)}
            >
                <span class="value" class:best={i === 0}>{formatMs(record.value)}</span>
                <span class="value muted">{record.gain === null ? "—" : `−${formatMs(record.gain)}`}</span>
                <span class="date">{dayLabel(record.row.solve.createdAt)}</span>
            </button>
        </li>
    {/each}
</ol>

<style>
    .top {
        display: flex;
        align-items: center;
        margin: -12px -12px -8px 0;
    }

    .title {
        margin-right: auto;
        font: 500 0.8125rem/1.25rem var(--ui);
        color: var(--muted);
    }

    ol {
        max-height: min(308px, 50dvh);
        margin: 0 -10px;
        overflow-y: auto;
        overscroll-behavior: contain;
    }

    .grid {
        --tracks: 4;
        width: 100%;
        height: 44px;
        align-items: center;
        padding: 0 10px;
        border-radius: 8px;
        text-align: left;
    }

    .grid:focus-visible {
        outline-offset: -2px;
    }

    .value {
        font: 500 1.0625rem/1.5rem var(--times);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--times-tight));
        white-space: nowrap;
    }

    .best {
        font-weight: 600;
        color: var(--best);
    }

    .date {
        grid-column: 4;
        font: 500 0.8125rem/1.125rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
        white-space: nowrap;
    }

    @media (hover: hover) and (pointer: fine) {
        .grid:hover {
            background: var(--hover);
        }
    }

    @media (min-width: 1040px) {
        ol {
            max-height: max(280px, 100dvh - 520px);
        }
    }
</style>
