<script lang="ts">
    import { cubicIn } from "svelte/easing";
    import { onMount, tick, untrack } from "svelte";
    import { prefersReducedMotion } from "svelte/motion";
    import { MediaQuery } from "svelte/reactivity";
    import { ChevronDown } from "lucide-svelte";
    import AverageMade from "$lib/components/timer/average-made.svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import CurrentForm from "$lib/components/timer/current-form.svelte";
    import RecordHistory from "$lib/components/timer/record-history.svelte";
    import RecordRow from "$lib/components/timer/record-row.svelte";
    import SolveButtons from "$lib/components/timer/solve-buttons.svelte";
    import StageTimes from "$lib/components/timer/stage-times.svelte";
    import {
        arrange,
        averageOf,
        averageView,
        bestRow,
        AVERAGE_SIZES,
        clockLabel,
        currentForm,
        dateLabel,
        matches,
        practiceDays,
        type Filter,
        type Held,
        type Look,
        type Order,
        type PastRecord,
        type RecordSize,
        type Row,
    } from "$lib/timer/history";
    import { unbroken } from "$lib/timer/events";
    import { solveKey } from "$lib/timer/keys";
    import type { OpenDay, Show } from "$lib/timer/place";
    import { bestSingle, formatMs, formatResult, formatSolve } from "$lib/timer/stats";
    import type { TimerStore } from "$lib/timer/store.svelte";

    let {
        store,
        rows,
        ondelete,
        page,
        undoing,
        show = $bindable(),
        solve = $bindable(),
        day = $bindable(),
        limit = $bindable(),
        panelHeight = $bindable(),
    }: {
        store: TimerStore;
        rows: Row[];
        ondelete: (id: string) => Promise<void>;
        page: number;
        undoing: boolean;
        show: Show;
        solve: string | null;
        day: OpenDay;
        limit: number;
        panelHeight: number;
    } = $props();

    const VIEWS: { key: Show; label: string; filter: Filter; order: Order }[] = [
        { key: "newest", label: "每天", filter: "all", order: "newest" },
        { key: "fastest", label: "最快", filter: "all", order: "fastest" },
        { key: "favorite", label: "最愛", filter: "favorite", order: "newest" },
        { key: "penalty", label: "+2 / DNF", filter: "penalty", order: "newest" },
    ];

    const UNDO_ROOM = 64;

    const wide = new MediaQuery("min-width: 1040px");

    const view = $derived(VIEWS.find((v) => v.key === show) ?? VIEWS[0]);
    const heldOf = (row: Row | undefined): Held | null => (row ? { id: row.solve.id, result: row.result } : null);
    let held = $state.raw<Held | null>(untrack(() => heldOf(rows.find((r) => r.solve.id === solve))));

    const byDay = $derived(show === "newest");
    const days = $derived(practiceDays(rows));
    const openDay = $derived(day === "latest" ? days[0] : days.find((d) => d.slot === day));
    const arranged = $derived(byDay ? (openDay?.rows ?? []) : arrange(rows, view.filter, view.order, held));
    const shown = $derived(byDay ? arranged : arranged.slice(0, limit));
    const total = $derived(byDay ? days.length : arranged.length);
    const selected = $derived(rows.find((r) => r.solve.id === held?.id) ?? (wide.current ? (byDay ? rows.at(-1) : arranged[0]) : undefined));
    const stop = $derived(shown.some((r) => r === selected) ? selected : shown[0]);

    let look = $state.raw<Look | null>(null);
    let opener: HTMLElement | null = null;
    let openerRecord: string | null = null;
    const average = $derived(look && averageView(rows, look));
    let past = $state<RecordSize | null>(null);
    const panelOpen = $derived(!wide.current && (average !== null || past !== null || selected !== undefined));

    let height = $state(0);
    $effect(() => {
        panelHeight = panelOpen ? height : 0;
        return () => (panelHeight = 0);
    });

    const form = $derived(currentForm(rows));
    const best = $derived(bestSingle(rows.map((r) => r.result)));
    const long = $derived(rows.some((r) => r.result !== "DNF" && r.result >= 60000));

    const sinks = (_: Element) => ({
        duration: wide.current || prefersReducedMotion.current ? 0 : 180,
        easing: cubicIn,
        css: (_t: number, gone: number) => `translate: 0 ${gone * 100}%`,
    });

    function hold(row: Row | undefined) {
        held = heldOf(row);
        solve = row?.solve.id ?? null;
        look = null;
        past = null;
        copied = false;
    }

    function toggleDay(slot: number) {
        const closing = openDay?.slot === slot;
        hold(undefined);
        day = closing ? "none" : slot;
    }

    function openBest(n: RecordSize, at: "best" | "now", from: HTMLElement) {
        if (n === 1) {
            const row = at === "now" ? rows.at(-1) : (bestRow(rows, (r) => r.result) ?? undefined);
            hold(held && !wide.current && held.id === row?.solve.id ? undefined : row);
        } else if (look?.n === n && look.at === at) closeAverage();
        else openAverage({ n, at }, from);
    }

    async function openPast(n: RecordSize) {
        hold(undefined);
        past = n;
        await tick();
        root?.querySelector<HTMLElement>("[data-record]")?.focus({ preventScroll: true });
    }

    function openRecord(record: PastRecord, from: HTMLElement) {
        if (past === null || past === 1) reveal(record.row.solve.id, "center");
        else openAverage({ n: past, at: { id: record.row.solve.id } }, from);
    }

    function closePast() {
        const n = past;
        past = null;
        root?.querySelector<HTMLElement>(`[data-best="${n}"]`)?.focus({ preventScroll: true });
    }

    function openAverage(next: Look, from: HTMLElement) {
        if (from.closest(".detail") === null) hold(undefined);
        look = next;
        opener = from;
        openerRecord = from.dataset.record ?? null;
    }

    async function closeAverage() {
        look = null;
        await tick();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        else root?.querySelector<HTMLElement>(openerRecord ? `[data-record="${openerRecord}"]` : ".detail .averages button")?.focus({ preventScroll: true });
    }

    async function pick(row: Row) {
        const same = held?.id === row.solve.id && !average;
        hold(!wide.current && same ? undefined : row);
        await tick();
        if (!same) clearPanel(cell(row.solve.id));
    }

    function setView(next: Show) {
        show = next;
        limit = page;
        hold(undefined);
        window.scrollTo(0, 0);
    }

    let root = $state<HTMLElement>();

    const cell = (id: string) => root?.querySelector<HTMLElement>(`[data-solve="${id}"]`);

    function clearPanel(button: HTMLElement | null | undefined) {
        const panel = wide.current ? null : root?.querySelector<HTMLElement>(".detail");
        if (!button || !panel) return;
        const hidden = button.getBoundingClientRect().bottom + (undoing ? UNDO_ROOM : 12) - (window.innerHeight - panel.offsetHeight);
        if (hidden > 0) window.scrollBy(0, hidden);
    }

    async function focusRow(id: string, block: ScrollLogicalPosition) {
        await tick();
        const button = cell(id);
        button?.focus({ preventScroll: true });
        button?.scrollIntoView({ block });
        clearPanel(button);
    }

    export function reveal(id: string, block: ScrollLogicalPosition) {
        const row = rows.find((r) => r.solve.id === id);
        if (!row) return;
        if (!matches(row, view.filter)) show = "newest";
        hold(row);
        if (byDay) showDayOf(id);
        else limit = Math.max(limit, arranged.indexOf(row) + 10);
        focusRow(id, block);
    }

    function showDayOf(id: string) {
        const at = days.findIndex((d) => d.rows.some((r) => r.solve.id === id));
        if (at < 0) return;
        if (openDay !== days[at]) day = at ? days[at].slot : "latest";
        limit = Math.max(limit, at + 10);
    }

    export async function revealDay(id: string) {
        showDayOf(id);
        await tick();
        const button = root?.querySelector<HTMLElement>(".day.open");
        button?.focus({ preventScroll: true });
        button?.scrollIntoView({ block: "start" });
    }

    function neighbour(from: HTMLElement, key: string): HTMLElement | undefined {
        const cells = [...(root?.querySelectorAll<HTMLElement>("[data-solve]") ?? [])];
        const at = cells.indexOf(from);
        if (key === "ArrowRight") return cells[at + 1];
        if (key === "ArrowLeft") return cells[at - 1];
        const down = key === "ArrowDown";
        const line = down ? cells.slice(at + 1) : cells.slice(0, at).reverse();
        const { left, top } = from.getBoundingClientRect();
        const row = line.find((c) => c.getBoundingClientRect().top !== top)?.getBoundingClientRect().top;
        const inRow = line.filter((c) => c.getBoundingClientRect().top === row);
        const away = (c: HTMLElement) => Math.abs(c.getBoundingClientRect().left - left);
        return inRow.reduce<HTMLElement | undefined>((near, c) => (near && away(near) <= away(c) ? near : c), undefined);
    }

    function oncellkey(e: KeyboardEvent & { currentTarget: HTMLElement }, row: Row) {
        if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            const id = neighbour(e.currentTarget, e.key)?.dataset.solve;
            if (!id) return;
            if (held || wide.current) hold(rows.find((r) => r.solve.id === id));
            focusRow(id, "nearest");
        } else if (e.key === "Enter") {
            e.preventDefault();
            hold(row);
            tick().then(() => root?.querySelector<HTMLElement>(".detail .buttons button")?.focus());
        }
    }

    function close() {
        const id = selected?.solve.id;
        if (!wide.current) hold(undefined);
        if (id) focusRow(id, "nearest");
    }

    export function handleKey(e: KeyboardEvent) {
        if (!(e.target instanceof Element)) return;
        const key = solveKey(e);
        if (key && key !== "undo" && selected && !average && past === null && (e.target === document.body || root?.contains(e.target))) {
            e.preventDefault();
            if (key === "delete") remove(selected.solve.id);
            else store.togglePenalty(selected.solve.id, key);
        }
        if (e.key !== "Escape") return;
        if (average) {
            closeAverage();
            return;
        }
        if (past !== null) {
            closePast();
            return;
        }
        if (e.target.closest(".detail") || (held && !wide.current && e.target.closest("[data-solve]"))) close();
    }

    function remove(id: string) {
        const at = arranged.findIndex((r) => r.solve.id === id);
        const next = arranged[at + 1] ?? arranged[at - 1];
        hold(wide.current ? next : undefined);
        ondelete(id);
    }

    let copied = $state(false);
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    async function copyScramble(scramble: string) {
        try {
            await navigator.clipboard.writeText(scramble);
        } catch {
            return;
        }
        copied = true;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copied = false), 1500);
    }

    onMount(() => () => clearTimeout(copiedTimer));

    function loadMore(node: HTMLElement) {
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) limit = untrack(() => limit) + page;
            },
            { rootMargin: "600px" },
        );
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    }

    const when = (row: Row) => `${dateLabel(row.solve.createdAt)} ${clockLabel(row.solve.createdAt)}`;
    const label = (row: Row) => `第 ${row.number} 次，${formatSolve(row.solve)}${row.result === best ? "，最快" : ""}${row.solve.favorite ? "，最愛" : ""}`;
</script>

{#snippet detail(row: Row)}
    <div class="detail-top">
        <span><span>第 {row.number} 次</span> · <span role="status">{copied ? "已複製" : when(row)}</span></span>
        {#if row.result === best}<button type="button" class="text-button past" onclick={() => openPast(1)}>歷次紀錄</button>{/if}
        {#if !wide.current}
            <button type="button" class="tool-button close" aria-label="收起" onclick={close}><ChevronDown class="size-5" aria-hidden="true" /></button>
        {/if}
    </div>
    <div class="detail-main">
        <span class="detail-time" class:long={formatSolve(row.solve).length > 6}><BigTime text={formatSolve(row.solve)} /></span>
        <div class="buttons"><SolveButtons {store} solve={row.solve} ondelete={remove} /></div>
    </div>
    <button type="button" class="scramble" class:lines={row.solve.scramble.includes("\n")} aria-label="複製打亂 {row.solve.scramble}" onclick={() => copyScramble(row.solve.scramble)}>{unbroken(row.solve.scramble)}</button>
    {#if row.solve.stages}<StageTimes stages={row.solve.stages} timeMs={row.solve.timeMs} />{/if}
    <div class="averages">
        {#each AVERAGE_SIZES as n (n)}
            {@const value = averageOf(row, n)}
            <button
                type="button"
                aria-label="ao{n} {formatResult(value)}，看是哪幾次"
                disabled={value === null}
                onclick={(e) => openAverage({ n, at: { id: row.solve.id } }, e.currentTarget)}>ao{n} <b>{formatResult(value)}</b></button
            >
        {/each}
        {#if row.solve.penalty !== "OK"}<span>原始時間 <b>{formatMs(row.solve.timeMs)}</b></span>{/if}
    </div>
{/snippet}

{#snippet cells(list: Row[])}
    <div class="grid cells">
        {#each list as row (row.solve.id)}
            {@const on = !average && past === null && row.solve.id === selected?.solve.id}
            <button
                type="button"
                class="cell"
                class:on
                class:best={row.result === best}
                data-solve={row.solve.id}
                tabindex={row === stop ? 0 : -1}
                aria-pressed={on}
                aria-label={label(row)}
                onclick={() => pick(row)}
                onkeydown={(e) => oncellkey(e, row)}
            >
                {formatResult(row.result)}<span class="plus">{row.solve.penalty === "+2" ? "+" : ""}</span>
                {#if row.solve.favorite}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"
                        ><path d="M12 3.6l2.55 5.2 5.75.85-4.15 4.05.98 5.7L12 16.7l-5.13 2.7.98-5.7L3.7 9.65l5.75-.85z" /></svg
                    >
                {/if}
            </button>
        {/each}
    </div>
{/snippet}

<main class="list" class:long class:room={panelOpen} bind:this={root}>
    <section aria-label="每次成績">
        {#if form}<CurrentForm {form} last={rows[rows.length - 1].solve.createdAt} {look} onaverage={openAverage} />{/if}
        <RecordRow {rows} large={form?.n ?? null} {look} {past} onopen={openBest} />

        <div class="views" role="group" aria-label="看哪些">
            {#each VIEWS as v (v.label)}
                <button type="button" class="text-button view" class:strong={show === v.key} aria-pressed={show === v.key} onclick={() => setView(v.key)}>{v.label}</button>
            {/each}
        </div>

        {#if byDay}
            <div class="grid days-head" aria-hidden="true"><span></span><span>平均</span><span>最快</span><span>次數</span></div>
            {#each days.slice(0, limit) as d (d.slot)}
                {@const open = d.slot === openDay?.slot}
                {@const count = d.finished === d.rows.length ? `${d.finished}` : `${d.finished}/${d.rows.length}`}
                <button
                    type="button"
                    class="grid day"
                    class:open
                    aria-expanded={open}
                    aria-label="{d.title}，平均 {formatResult(d.mean ?? 'DNF')}，最快 {formatResult(d.best)}，{d.rows.length} 次{d.finished === d.rows.length ? '' : `，${d.rows.length - d.finished} 次 DNF`}"
                    onclick={() => toggleDay(d.slot)}
                >
                    <span class="date">{d.title}</span>
                    <span class="mean">{formatResult(d.mean ?? "DNF")}</span>
                    <span class:best={d.best !== null && d.best === best}>{formatResult(d.best)}</span>
                    <span>{count}</span>
                </button>
                {#if open}{@render cells(d.rows)}{/if}
            {/each}
        {:else}
            {@render cells(shown)}
        {/if}

        {#if total === 0}
            <p class="empty muted">沒有符合的成績</p>
        {:else if total > limit}
            {#key limit}<div use:loadMore></div>{/key}
        {/if}
    </section>

    {#if average || past !== null || selected}
        <aside out:sinks class="detail" class:side={wide.current} class:edge={undoing} aria-label={average ? average.title : past !== null ? "歷次紀錄" : "選到的成績"} bind:offsetHeight={height}>
            {#if average}
                <AverageMade view={average} onpick={(id) => reveal(id, "center")} onclose={closeAverage} onpast={look?.at === "best" ? openPast : undefined} />
            {:else if past !== null}
                <RecordHistory {rows} n={past} onpick={openRecord} onclose={closePast} />
            {:else if selected}
                {@render detail(selected)}
            {/if}
        </aside>
    {/if}
</main>

<style>
    .list {
        display: flex;
        align-items: flex-start;
        gap: 76px;
    }

    .list {
        --track: 3.5rem;
        --tracks: 4;
    }

    .list.long {
        --track: 4rem;
    }

    .list :global(.grid) {
        display: grid;
        grid-template-columns: repeat(var(--tracks), var(--track));
        justify-content: space-between;
    }

    .list > section {
        position: relative;
        z-index: 0;
        flex: 1 1 0;
        min-width: 0;
    }

    .room {
        padding-bottom: 260px;
    }

    .views {
        display: flex;
        margin: 24px -10px 0;
    }

    .view {
        font-size: 0.875rem;
        white-space: nowrap;
    }

    .days-head,
    .day {
        width: 100%;
        align-items: center;
        text-align: left;
        white-space: nowrap;
    }

    .days-head {
        height: 32px;
        font: 500 0.8125rem/1.125rem var(--ui);
        color: var(--muted);
    }

    .day {
        position: relative;
        height: 44px;
        scroll-margin-top: 52px;
        font: 500 1.0625rem/1.5rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        color: var(--muted);
    }

    .day::before,
    .cell::before {
        content: "";
        position: absolute;
        inset: 0 -14px 0 -10px;
        z-index: -1;
        border-radius: 10px;
    }

    .day .date {
        font: 500 0.8125rem/1.125rem var(--ui);
        letter-spacing: 0;
    }

    .day.open .date {
        font-weight: 600;
        color: var(--ink);
    }

    .mean {
        color: var(--ink);
    }

    .cells {
        padding-bottom: 20px;
    }

    .cell {
        position: relative;
        display: flex;
        height: 40px;
        align-items: center;
        font: 500 1.0625rem/1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        white-space: nowrap;
        scroll-margin-block: 60px 24px;
    }

    .long .cell,
    .long .day {
        font-size: 0.9375rem;
    }

    @media (max-width: 389px) {
        .long .cell,
        .long .day {
            font-size: 0.875rem;
        }
    }

    .cell.on::before {
        background: var(--hover);
    }

    .best {
        color: var(--best);
        font-weight: 600;
    }

    .cell:focus-visible,
    .day:focus-visible {
        outline: none;
    }

    .cell:focus-visible::before,
    .day:focus-visible::before {
        outline: 2px solid var(--focus);
        outline-offset: -2px;
    }

    .cell svg {
        flex: none;
        margin-left: 8px;
        color: var(--star);
    }

    .plus {
        width: 0;
    }

    .empty {
        margin: 0;
        padding: 48px 0;
        text-align: center;
        font-size: 0.9375rem;
    }

    .detail {
        position: fixed;
        bottom: 0;
        left: 50%;
        z-index: 2;
        display: flex;
        width: min(100%, 560px);
        flex-direction: column;
        gap: 12px;
        padding: 20px 20px max(24px, env(safe-area-inset-bottom));
        transform: translateX(-50%);
        border-radius: 20px 20px 0 0;
        background: var(--panel);
        box-shadow: 0 -8px 32px var(--shadow);
        animation: panel-up 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .edge {
        border-top: 1px solid var(--line);
        box-shadow: none;
    }

    @keyframes panel-up {
        from {
            translate: 0 100%;
        }
    }

    .detail-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font: 500 0.8125rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .close {
        margin: -12px -12px -12px 0;
    }

    .past {
        margin: -12px 4px -12px auto;
    }

    .side .past {
        margin-right: -10px;
    }

    .detail-main {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .detail-time {
        font: 500 clamp(28px, 8.72vw, 34px) / 2.75rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.06em * var(--tight));
        white-space: nowrap;
    }

    .detail-time.long {
        font-size: clamp(21px, 6.7vw, 26px);
    }

    .buttons {
        display: flex;
        flex: none;
        margin-right: -12px;
    }

    .scramble {
        width: 100%;
        min-height: 44px;
        border-radius: 8px;
        text-align: left;
        font: 500 0.9375rem/1.7 var(--mono);
        letter-spacing: calc(-0.04em * var(--tight));
        word-spacing: 0.05em;
        text-wrap: balance;
        cursor: copy;
    }

    .averages {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0 4px;
        margin: -12px -8px;
        font: 500 0.8125rem/1.25rem var(--ui);
        color: var(--muted);
    }

    .averages > * {
        padding: 0 8px;
        white-space: nowrap;
    }

    .averages button {
        min-height: 44px;
        border-radius: 8px;
    }

    .averages b {
        font: 500 0.8125rem/1.25rem var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.04em * var(--tight));
        color: var(--ink);
    }

    .side {
        position: sticky;
        top: 44px;
        bottom: auto;
        left: auto;
        width: auto;
        flex: 0 0 340px;
        gap: 20px;
        padding: 32px 0 0;
        transform: none;
        border-radius: 0;
        border: 0;
        background: none;
        box-shadow: none;
        animation: none;
    }

    .side .scramble {
        font-size: 1.0625rem;
        line-height: 1.75rem;
    }

    .scramble.lines {
        font-size: min(0.875rem, (100vw - 40px) / 29);
        white-space: pre-line;
    }

    .side .scramble.lines {
        font-size: 0.75rem;
    }

    .side .averages {
        display: grid;
        grid-template-columns: repeat(4, var(--track));
        justify-content: space-between;
        margin: 0;
    }

    .side .averages > * {
        display: grid;
        gap: 3px;
        padding: 0;
        text-align: left;
    }

    .side .averages b {
        font-size: 1.0625rem;
        line-height: 1.5rem;
        letter-spacing: calc(-0.05em * var(--tight));
    }

    @media (hover: hover) and (pointer: fine) {
        .cell {
            height: 36px;
        }

        .day:hover::before,
        .cell:hover::before {
            background: var(--hover);
        }
    }

    @media (min-width: 601px) {
        .list {
            --tracks: 7;
        }

        .days-head > :nth-child(2),
        .day > :nth-child(2) {
            grid-column: 3;
        }

        .days-head > :nth-child(3),
        .day > :nth-child(3) {
            grid-column: 5;
        }

        .days-head > :nth-child(4),
        .day > :nth-child(4) {
            grid-column: 7;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .detail {
            animation: none;
        }
    }
</style>
