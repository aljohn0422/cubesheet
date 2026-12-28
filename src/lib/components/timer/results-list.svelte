<script lang="ts">
    import { onMount, tick, untrack } from "svelte";
    import { MediaQuery } from "svelte/reactivity";
    import { ChevronDown } from "lucide-svelte";
    import MiniTrend from "$lib/components/timer/mini-trend.svelte";
    import SolveButtons from "$lib/components/timer/solve-buttons.svelte";
    import { arrange, clockLabel, dateLabel, daySums, groupByDay, matches, type Filter, type Held, type Order, type Row } from "$lib/timer/history";
    import { bestSingle, formatMs, formatResult, formatSolve } from "$lib/timer/stats";
    import type { TimerStore } from "$lib/timer/store.svelte";

    let { store, rows, ondelete }: { store: TimerStore; rows: Row[]; ondelete: (id: string) => Promise<void> } = $props();

    const PAGE = 120;
    const VIEWS: { label: string; filter: Filter; order: Order }[] = [
        { label: "最新", filter: "all", order: "newest" },
        { label: "最快", filter: "all", order: "fastest" },
        { label: "最愛", filter: "favorite", order: "newest" },
        { label: "+2 / DNF", filter: "penalty", order: "newest" },
    ];

    const wide = new MediaQuery("min-width: 1040px");

    let view = $state(VIEWS[0]);
    let limit = $state(PAGE);
    let held = $state.raw<Held | null>(null);

    const arranged = $derived(arrange(rows, view.filter, view.order, held));
    const shown = $derived(arranged.slice(0, limit));
    const groups = $derived(view.order === "newest" ? groupByDay(shown) : [{ title: "", rows: shown }]);
    const selected = $derived(rows.find((r) => r.solve.id === held?.id) ?? (wide.current ? arranged[0] : undefined));
    const stop = $derived(shown.some((r) => r === selected) ? selected : shown[0]);

    const sums = $derived(daySums(rows));
    const best = $derived(bestSingle(rows.map((r) => r.result)));
    const long = $derived(rows.some((r) => r.result !== "DNF" && r.result >= 60000));

    function hold(row: Row | undefined) {
        held = row ? { id: row.solve.id, result: row.result } : null;
        copied = false;
    }

    async function pick(row: Row) {
        const same = held?.id === row.solve.id;
        hold(!wide.current && same ? undefined : row);
        await tick();
        if (!same) clearPanel(cell(row.solve.id));
    }

    function setView(next: typeof view) {
        view = next;
        limit = PAGE;
        hold(undefined);
        window.scrollTo(0, 0);
    }

    let root = $state<HTMLElement>();

    const cell = (id: string) => root?.querySelector<HTMLElement>(`[data-solve="${id}"]`);

    function clearPanel(button: HTMLElement | null | undefined) {
        const panel = wide.current ? null : root?.querySelector(".detail");
        if (!button || !panel) return;
        const hidden = button.getBoundingClientRect().bottom + 12 - panel.getBoundingClientRect().top;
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
        if (!matches(row, view.filter)) view = VIEWS[0];
        hold(row);
        limit = Math.max(limit, arranged.indexOf(row) + 10);
        focusRow(id, block);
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

    function onkeydown(e: KeyboardEvent) {
        if (e.key !== "Escape" || !(e.target instanceof Element)) return;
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
                if (entries.some((e) => e.isIntersecting)) limit = untrack(() => limit) + PAGE;
            },
            { rootMargin: "600px" },
        );
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    }

    const when = (row: Row) => `${dateLabel(row.solve.createdAt)} ${clockLabel(row.solve.createdAt)}`;
    const label = (row: Row) => `第 ${row.number} 次，${formatSolve(row.solve)}${row.solve.favorite ? "，最愛" : ""}`;
</script>

<svelte:window {onkeydown} />

{#snippet detail(row: Row)}
    <div class="detail-top">
        <span><span>第 {row.number} 次</span> · <span role="status">{copied ? "已複製" : when(row)}</span></span>
        {#if !wide.current}
            <button type="button" class="tool-button close" aria-label="收起" onclick={close}><ChevronDown class="size-5" aria-hidden="true" /></button>
        {/if}
    </div>
    <div class="detail-main">
        <span class="detail-time" class:long={formatSolve(row.solve).length > 7}>{formatSolve(row.solve)}</span>
        <div class="buttons"><SolveButtons {store} solve={row.solve} ondelete={remove} /></div>
    </div>
    <button type="button" class="scramble" aria-label="複製打亂 {row.solve.scramble}" onclick={() => copyScramble(row.solve.scramble)}>{row.solve.scramble}</button>
    <div class="averages">
        <span>ao5 <b>{formatResult(row.ao5)}</b></span>
        <span>ao12 <b>{formatResult(row.ao12)}</b></span>
        {#if row.solve.penalty !== "OK"}<span>原始時間 <b>{formatMs(row.solve.timeMs)}</b></span>{/if}
    </div>
{/snippet}

<main class="list" class:open={selected && !wide.current} bind:this={root}>
    <section aria-label="每次成績">
        <div class="views" role="group" aria-label="看哪些">
            {#each VIEWS as v (v.label)}
                <button type="button" class="text-button view" class:strong={view.label === v.label} aria-pressed={view.label === v.label} onclick={() => setView(v)}>{v.label}</button>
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
                        {@const on = row.solve.id === selected?.solve.id}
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

    {#if selected}
        <aside class="detail" class:side={wide.current} aria-label="選到的成績">
            {@render detail(selected)}
            {#if wide.current}<MiniTrend {rows} at={selected.number - 1} best={selected.result === best} />{/if}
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
        margin: 4px -10px 20px;
    }

    .view {
        font-size: 14px;
        white-space: nowrap;
    }

    .day {
        padding-bottom: 36px;
    }

    h2 {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        margin: 0 0 6px;
        font: 600 16px/24px var(--ui);
    }

    h2 span {
        font: 500 13px/20px var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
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
        height: 44px;
        align-items: center;
        padding: 0 10px;
        border-radius: 10px;
        font: 500 16px/1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
        scroll-margin-block: 24px;
    }

    .cell.on {
        background: var(--hover);
    }

    .cell.best {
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
        font: 500 34px/44px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.06em;
        white-space: nowrap;
    }

    .detail-time.long {
        font-size: 26px;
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
        gap: 0 20px;
        font: 500 13px/20px var(--ui);
        color: var(--muted);
    }

    .averages b {
        font: 500 13px/20px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        color: var(--ink);
    }

    .side {
        position: sticky;
        top: 24px;
        bottom: auto;
        left: auto;
        width: auto;
        flex: 0 0 340px;
        gap: 20px;
        padding: 16px 0 0;
        transform: none;
        border-radius: 0;
        background: none;
        box-shadow: none;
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
</style>
