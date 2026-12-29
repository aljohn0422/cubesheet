<script lang="ts">
    import { onMount, tick, untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { ChevronDown } from "lucide-svelte";
    import AverageMade from "$lib/components/timer/average-made.svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import MiniTrend from "$lib/components/timer/mini-trend.svelte";
    import RecordTable from "$lib/components/timer/record-table.svelte";
    import SolveButtons from "$lib/components/timer/solve-buttons.svelte";
    import { arrange, averageOf, averageView, AVERAGE_SIZES, clockLabel, dateLabel, daySums, groupByDay, matches, type Filter, type Held, type Look, type Order, type Row } from "$lib/timer/history";
    import { solveKey } from "$lib/timer/keys";
    import type { Show } from "$lib/timer/place";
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
        limit: number;
        panelHeight: number;
    } = $props();

    const VIEWS: { key: Show; label: string; filter: Filter; order: Order }[] = [
        { key: "newest", label: "最新", filter: "all", order: "newest" },
        { key: "fastest", label: "最快", filter: "all", order: "fastest" },
        { key: "favorite", label: "最愛", filter: "favorite", order: "newest" },
        { key: "penalty", label: "+2 / DNF", filter: "penalty", order: "newest" },
    ];

    const UNDO_ROOM = 64;

    const wide = new MediaQuery("min-width: 1040px");

    const view = $derived(VIEWS.find((v) => v.key === show) ?? VIEWS[0]);
    const heldOf = (row: Row | undefined): Held | null => (row ? { id: row.solve.id, result: row.result } : null);
    let held = $state.raw<Held | null>(untrack(() => heldOf(rows.find((r) => r.solve.id === solve))));

    const arranged = $derived(arrange(rows, view.filter, view.order, held));
    const shown = $derived(arranged.slice(0, limit));
    const groups = $derived(view.order === "newest" ? groupByDay(shown) : [{ title: "", rows: shown }]);
    const selected = $derived(rows.find((r) => r.solve.id === held?.id) ?? (wide.current ? arranged[0] : undefined));
    const stop = $derived(shown.some((r) => r === selected) ? selected : shown[0]);

    let look = $state.raw<Look | null>(null);
    let opener: HTMLElement | null = null;
    const average = $derived(look && averageView(rows, look));
    const panelOpen = $derived(!wide.current && (average !== null || selected !== undefined));

    let height = $state(0);
    $effect(() => {
        panelHeight = panelOpen ? height : 0;
        return () => (panelHeight = 0);
    });

    const sums = $derived(daySums(rows));
    const best = $derived(bestSingle(rows.map((r) => r.result)));
    const long = $derived(rows.some((r) => r.result !== "DNF" && r.result >= 60000));

    function hold(row: Row | undefined) {
        held = heldOf(row);
        solve = row?.solve.id ?? null;
        look = null;
        copied = false;
    }

    function openAverage(next: Look, from: HTMLElement) {
        if (from.closest(".detail") === null) hold(undefined);
        look = next;
        opener = from;
    }

    async function closeAverage() {
        look = null;
        await tick();
        if (opener?.isConnected) opener.focus({ preventScroll: true });
        else root?.querySelector<HTMLElement>(".detail .averages button")?.focus({ preventScroll: true });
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
        limit = Math.max(limit, arranged.indexOf(row) + 10);
        focusRow(id, block);
    }

    export async function revealDay(id: string) {
        limit = Math.max(limit, arranged.findIndex((r) => r.solve.id === id) + page);
        await tick();
        const button = cell(id);
        button?.focus({ preventScroll: true });
        button?.closest(".day")?.scrollIntoView({ block: "start" });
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
        if (key && key !== "undo" && selected && !average && (e.target === document.body || root?.contains(e.target))) {
            e.preventDefault();
            if (key === "delete") remove(selected.solve.id);
            else store.togglePenalty(selected.solve.id, key);
        }
        if (e.key !== "Escape") return;
        if (average) {
            closeAverage();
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
        {#if !wide.current}
            <button type="button" class="tool-button close" aria-label="收起" onclick={close}><ChevronDown class="size-5" aria-hidden="true" /></button>
        {/if}
    </div>
    <div class="detail-main">
        <span class="detail-time" class:long={formatSolve(row.solve).length > (wide.current ? 7 : 6)}><BigTime text={formatSolve(row.solve)} /></span>
        <div class="buttons"><SolveButtons {store} solve={row.solve} ondelete={remove} /></div>
    </div>
    <button type="button" class="scramble" aria-label="複製打亂 {row.solve.scramble}" onclick={() => copyScramble(row.solve.scramble)}>{row.solve.scramble}</button>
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

<main class="list" class:open={panelOpen} bind:this={root}>
    <section aria-label="每次成績">
        <RecordTable {rows} {look} onsolve={(id) => reveal(id, "center")} onaverage={openAverage} />

        <div class="views" role="group" aria-label="看哪些">
            {#each VIEWS as v (v.label)}
                <button type="button" class="text-button view" class:strong={show === v.key} aria-pressed={show === v.key} onclick={() => setView(v.key)}>{v.label}</button>
            {/each}
        </div>

        {#each groups as group (group.rows[0]?.solve.id ?? "")}
            {@const sum = view.filter === "all" ? sums.get(group.title) : undefined}
            <section class="day">
                {#if group.title}
                    <h2>
                        {group.title}
                        {#if sum}<span>{sum.count} 次 · 平均 {formatResult(sum.mean ?? "DNF")}</span>{/if}
                    </h2>
                {/if}
                <div class="cells" class:long>
                    {#each group.rows as row (row.solve.id)}
                        {@const on = !average && row.solve.id === selected?.solve.id}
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
            </section>
        {/each}

        {#if arranged.length === 0}
            <p class="empty muted">沒有符合的成績</p>
        {:else if arranged.length > limit}
            {#key limit}<div use:loadMore></div>{/key}
        {/if}
    </section>

    {#if average || selected}
        <aside class="detail" class:side={wide.current} class:edge={undoing} aria-label={average ? average.title : "選到的成績"} bind:offsetHeight={height}>
            {#if average}
                <AverageMade view={average} onpick={(id) => reveal(id, "center")} onclose={closeAverage} />
            {:else if selected}
                {@render detail(selected)}
                {#if wide.current}<MiniTrend {rows} at={selected.number - 1} best={selected.result === best} />{/if}
            {/if}
        </aside>
    {/if}
</main>

<style>
    .list {
        display: flex;
        align-items: flex-start;
        gap: 72px;
    }

    .list > section {
        flex: 1 1 0;
        min-width: 0;
    }

    .open {
        padding-bottom: 260px;
    }

    .views {
        display: flex;
        margin: 0 -10px 8px;
    }

    .view {
        font-size: 14px;
        white-space: nowrap;
    }

    .day {
        scroll-margin-top: 60px;
        padding-bottom: 24px;
    }

    h2 {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        margin: 0 0 6px;
        font: 500 13px/20px var(--ui);
        color: var(--muted);
    }

    h2 span {
        font-variant-numeric: tabular-nums;
    }

    .cells {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
        margin-inline: -10px;
    }

    .cells.long {
        grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
    }

    .cell {
        display: flex;
        height: 40px;
        align-items: center;
        padding: 0 10px;
        border-radius: 10px;
        font: 500 16px/1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
        scroll-margin-block: 60px 24px;
    }

    .cell.on {
        background: var(--hover);
    }

    .cell.best {
        color: var(--best);
        font-weight: 700;
    }

    .cell:focus-visible {
        outline-offset: -2px;
    }

    .cell svg {
        flex: none;
        margin-left: 11px;
        color: var(--star);
    }

    .plus {
        width: 0;
    }

    .empty {
        margin: 0;
        padding: 48px 0;
        text-align: center;
        font-size: 15px;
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
        font: 500 13px/20px var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .close {
        margin: -12px -12px -12px 0;
    }

    .detail-main {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .detail-time {
        font: 500 clamp(28px, 8.72vw, 34px) / 44px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.06em;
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
        font: 500 15px/1.7 var(--mono);
        letter-spacing: -0.04em;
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
        font: 500 13px/20px var(--ui);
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
        font: 500 13px/20px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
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
        padding: 12px 0 0;
        transform: none;
        border-radius: 0;
        border: 0;
        background: none;
        box-shadow: none;
        animation: none;
    }

    .side .detail-main {
        flex-direction: column;
        align-items: flex-start;
        gap: 20px;
    }

    .side .detail-time {
        margin-left: -4px;
        font-size: 64px;
        line-height: 72px;
    }

    .side .detail-time.long {
        font-size: 48px;
    }

    .side .buttons {
        gap: 4px;
        margin: 0 0 0 -10px;
    }

    .side .scramble {
        font-size: 17px;
    }

    @media (hover: hover) and (pointer: fine) {
        .cell {
            height: 36px;
        }
    }

    @media (min-width: 601px) {
        h2 {
            justify-content: flex-start;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .detail {
            animation: none;
        }
    }
</style>
