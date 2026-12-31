<script lang="ts">
    import { onMount, tick } from "svelte";
    import { beforeNavigate, goto } from "$app/navigation";
    import { ArrowLeft, Moon, Sun, Timer } from "lucide-svelte";
    import ResultsCharts from "$lib/components/timer/results-charts.svelte";
    import ResultsList from "$lib/components/timer/results-list.svelte";
    import SessionMenu from "$lib/components/timer/session-menu.svelte";
    import BarColour from "$lib/components/timer/bar-colour.svelte";
    import TimerApp from "$lib/components/timer/timer-app.svelte";
    import { history, mainSize } from "$lib/timer/history";
    import { solveKey } from "$lib/timer/keys";
    import { placeSearch, readPlace, type Place } from "$lib/timer/place";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";

    const UNDO_MS = 6000;
    const PAGE = 120;
    const ADDRESS_MS = 300;
    const TABS = [
        { key: "list", label: "總覽" },
        { key: "chart", label: "圖表" },
    ] as const;

    let store = $state<TimerStore>();
    let loadFailed = $state(false);
    const theme = timerTheme(() => store);

    let place = $state<Place>(readPlace(""));
    let limit = $state(PAGE);
    let visit = $state(0);
    let ready = $state(false);
    let wantedY: number | null = null;
    let addressTimer: ReturnType<typeof setTimeout> | undefined;

    onMount(() => {
        place = readPlace(location.search);
        ready = true;
        sharedTimerStore().then((opened) => {
            store = opened.store;
            loadFailed = !opened.persistent;
            settle();
        });
        return () => {
            clearTimeout(undoTimer);
            clearTimeout(addressTimer);
        };
    });

    export const snapshot = {
        capture: () => ({ limit, y: window.scrollY }),
        restore: (spot: { limit: number; y: number }) => {
            place = readPlace(location.search);
            limit = spot.limit;
            wantedY = spot.y;
            visit++;
            settle();
        },
    };

    async function settle() {
        if (!store) return;
        await tick();
        if (wantedY !== null) {
            window.scrollTo(0, wantedY);
            wantedY = null;
        } else if (place.view === "list" && place.solve) list?.reveal(place.solve, "center");
    }

    const visitAddress = (search: string, replaceState: boolean) => goto(location.pathname + search, { replaceState, noScroll: true, keepFocus: true });

    $effect(() => {
        const search = placeSearch(place);
        clearTimeout(addressTimer);
        if (!ready || search === location.search) return;
        addressTimer = setTimeout(() => visitAddress(search, true), ADDRESS_MS);
    });

    beforeNavigate(() => clearTimeout(addressTimer));

    async function go(next: Place) {
        clearTimeout(addressTimer);
        const here = placeSearch(place);
        if (here !== location.search) await visitAddress(here, true);
        await visitAddress(placeSearch(next), false);
        place = next;
        limit = PAGE;
        await tick();
    }

    let list = $state<ResultsList>();
    let menu = $state<SessionMenu>();
    let menuOpen = $state(false);
    const rows = $derived(history(store?.currentSolves ?? []));

    async function show(view: Place["view"]) {
        if (view === place.view) return;
        await go({ ...place, view, solve: null });
        window.scrollTo(0, 0);
    }

    async function openSolve(id: string) {
        place.solve = id;
        await go({ ...place, view: "list" });
        list?.reveal(id, "center");
    }

    async function openPeriod(id: string) {
        await go({ ...place, view: "list", show: "newest", solve: null });
        list?.revealDay(id);
    }

    function changeSession() {
        forgetDeleted();
        place.solve = null;
        place.goal = null;
        place.average = null;
        place.day = "latest";
        limit = PAGE;
    }

    let panelHeight = $state(0);
    const panelOpen = $derived(panelHeight > 0);

    let topAway = $state(false);

    function watchTop(node: HTMLElement) {
        const observer = new IntersectionObserver((entries) => (topAway = !entries[entries.length - 1].isIntersecting));
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    }

    let deleted = $state<{ id: string; number: number }[]>([]);
    let undoButton = $state<HTMLButtonElement>();
    let undoTimer: ReturnType<typeof setTimeout> | undefined;

    function waitForUndo() {
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => {
            if (undoButton?.matches(":focus-visible")) waitForUndo();
            else deleted = [];
        }, UNDO_MS);
    }

    async function deleteSolve(id: string) {
        const row = rows.find((r) => r.solve.id === id);
        if (!store || !row) return;
        store.deleteSolve(id);
        deleted = [...deleted, { id, number: row.number }];
        waitForUndo();
        await tick();
        undoButton?.focus({ preventScroll: true });
    }

    async function undoDelete() {
        const back = deleted;
        clearTimeout(undoTimer);
        deleted = [];
        for (const { id } of back) store?.restoreSolve(id);
        await tick();
        list?.reveal(back[0].id, "nearest");
    }

    function onkeydown(e: KeyboardEvent) {
        if (menuOpen) {
            if (e.key === "Escape") menu?.back();
        } else if (deleted.length && solveKey(e) === "undo") {
            e.preventDefault();
            undoDelete();
        } else list?.handleKey(e);
    }

    function forgetDeleted() {
        clearTimeout(undoTimer);
        deleted = [];
    }
</script>

<TimerApp />
<BarColour dark={theme.dark} />

<svelte:window {onkeydown} />

<div class="results timer-theme" data-theme={theme.name} data-font={theme.font}>
    <header class="top" use:watchTop>
        <div class="top-left">
            <a href="/timer" class="tool-button back" aria-label="回計時器"><ArrowLeft class="size-5" aria-hidden="true" /></a>
            <SessionMenu {store} bind:this={menu} bind:open={menuOpen} onchange={changeSession} />
        </div>
        <button type="button" class="tool-button" aria-label={theme.dark ? "切換成淺色" : "切換成深色"} onclick={theme.toggle} disabled={!store}>
            {#if theme.dark}<Sun class="size-5" aria-hidden="true" />{:else}<Moon class="size-5" aria-hidden="true" />{/if}
        </button>
    </header>

    {#if store && loadFailed && rows.length}
        <p class="warning" role="alert">讀不到之前的成績，這裡只有這次打開後的。<a href="/timer/results" data-sveltekit-reload class="underline">重新整理</a></p>
    {:else if store?.saveFailed}
        <p class="warning" role="alert">修改沒有存起來，請確認瀏覽器允許儲存資料。</p>
    {:else if store?.rejected}
        <p class="warning" role="alert">有 {store.rejected} 筆紀錄讀不到。</p>
    {/if}

    {#if store && rows.length}
        <div class="tabs" role="group" aria-label="看法">
            {#each TABS as t (t.key)}
                <button type="button" class="text-button view" class:on={place.view === t.key} aria-pressed={place.view === t.key} onclick={() => show(t.key)}>{t.label}</button>
            {/each}
            {#if topAway}<a href="/timer" class="tool-button to-timer" aria-label="回計時器"><Timer class="size-5" aria-hidden="true" /></a>{/if}
        </div>
        {#key `${store.current?.id} ${visit}`}
            {#if place.view === "list"}
                <ResultsList
                    bind:this={list}
                    {store}
                    {rows}
                    ondelete={deleteSolve}
                    page={PAGE}
                    undoing={deleted.length > 0}
                    bind:show={place.show}
                    bind:solve={place.solve}
                    bind:day={place.day}
                    bind:limit
                    bind:panelHeight
                />
            {:else}
                <ResultsCharts
                    {rows}
                    onopen={openSolve}
                    onopenperiod={openPeriod}
                    bind:range={place.range}
                    bind:size={() => place.average ?? mainSize(rows.length), (n) => (place.average = n)}
                    bind:goal={place.goal}
                    bind:solve={place.solve}
                />
            {/if}
        {/key}
    {:else if store && loadFailed}
        <div class="nothing" role="alert">
            <p>讀不到成績紀錄</p>
            <a href="/timer/results" data-sveltekit-reload class="start">重新整理</a>
        </div>
    {:else if store}
        <div class="nothing">
            <p class="muted">還沒有成績</p>
            <a href="/timer" class="start">開始計時</a>
        </div>
    {/if}

    {#if deleted.length}
        <div class="undo" class:joined={panelOpen} role="status" style:bottom={panelOpen ? `${panelHeight - 20}px` : undefined}>
            <span>{deleted.length === 1 ? `已刪除第 ${deleted[0].number} 次` : `已刪除 ${deleted.length} 次`}</span>
            <button type="button" class="text-button strong" bind:this={undoButton} aria-keyshortcuts="Control+Z Meta+Z" title="快捷鍵 Ctrl+Z 或 ⌘Z" onclick={undoDelete}>復原</button>
        </div>
    {/if}
</div>

<style>
    .results {
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: clamp(16px, 3vw, 32px) clamp(20px, 4vw, 48px) 96px;
    }

    .results > :global(*) {
        width: 100%;
        max-width: 1120px;
        margin-inline: auto;
    }

    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .top > .tool-button {
        flex: none;
        margin-right: -12px;
    }

    .top-left {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        margin-left: -12px;
    }

    .back {
        flex: none;
        color: var(--ink);
    }

    .tabs {
        position: sticky;
        top: 0;
        z-index: 1;
        display: flex;
        flex: none;
        margin-block: 0;
    }

    .tabs::before {
        content: "";
        position: absolute;
        inset: 0 -20px;
        z-index: -1;
        background: var(--bg);
    }

    .to-timer {
        margin: 0 -12px 0 auto;
        color: var(--ink);
    }

    .view {
        font-size: 1rem;
    }

    .view:first-child {
        margin-left: -10px;
    }

    .warning {
        margin-block: 8px;
        font-size: 0.8125rem;
        color: var(--danger);
    }

    .nothing {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font: 500 0.9375rem/1.5 var(--ui);
    }

    .start {
        display: inline-flex;
        min-height: 44px;
        align-items: center;
        padding: 0 14px;
        border-radius: 8px;
        font-weight: 600;
        text-decoration: underline;
        text-decoration-thickness: 2px;
        text-underline-offset: 7px;
    }

    .undo {
        position: fixed;
        bottom: max(28px, env(safe-area-inset-bottom));
        left: 50%;
        z-index: 3;
        display: flex;
        width: min(360px, calc(100% - 40px));
        min-height: 52px;
        align-items: center;
        justify-content: space-between;
        padding: 0 6px 0 18px;
        transform: translateX(-50%);
        border-radius: 14px;
        background: var(--panel);
        box-shadow: 0 6px 24px var(--shadow);
        font: 500 0.9375rem/1 var(--ui);
        transition: bottom 0.22s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .undo.joined {
        z-index: 1;
        width: min(100%, 560px);
        min-height: 72px;
        padding: 0 10px 20px 20px;
        border-radius: 20px 20px 0 0;
        box-shadow: 0 -8px 32px var(--shadow);
    }

    @media (prefers-reduced-motion: reduce) {
        .undo {
            transition: none;
        }
    }

    @media (min-width: 601px) {
        .tabs {
            margin-top: 8px;
        }
    }
</style>
