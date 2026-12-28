<script lang="ts">
    import { onMount, tick } from "svelte";
    import { ArrowLeft, Moon, Sun } from "lucide-svelte";
    import ResultsCharts from "$lib/components/timer/results-charts.svelte";
    import ResultsList from "$lib/components/timer/results-list.svelte";
    import SessionMenu from "$lib/components/timer/session-menu.svelte";
    import TimerFonts from "$lib/components/timer/timer-fonts.svelte";
    import { history } from "$lib/timer/history";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";

    const UNDO_MS = 6000;
    const TABS = [
        { key: "list", label: "列表" },
        { key: "chart", label: "圖表" },
    ] as const;

    let store = $state<TimerStore>();
    let loadFailed = $state(false);
    const theme = timerTheme(() => store);

    onMount(() => {
        sharedTimerStore().then((opened) => {
            store = opened.store;
            loadFailed = !opened.persistent;
        });
        return () => clearTimeout(undoTimer);
    });

    let tab = $state<(typeof TABS)[number]["key"]>("list");
    let list = $state<ResultsList>();
    let menu = $state<SessionMenu>();
    let menuOpen = $state(false);
    const rows = $derived(history(store?.currentSolves ?? []));

    function show(next: typeof tab) {
        if (next === tab) return;
        tab = next;
        window.scrollTo(0, 0);
    }

    async function openSolve(id: string) {
        tab = "list";
        await tick();
        list?.reveal(id, "center");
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

    function forgetDeleted() {
        clearTimeout(undoTimer);
        deleted = [];
    }
</script>

<TimerFonts />

<svelte:window onkeydown={(e) => menuOpen && e.key === "Escape" && menu?.back()} />

<div class="results timer-theme" data-theme={theme.name}>
    <header class="top">
        <div class="top-left">
            <a href="/timer" class="tool-button back" aria-label="回計時器"><ArrowLeft class="size-5" aria-hidden="true" /></a>
            <SessionMenu {store} bind:this={menu} bind:open={menuOpen} onchange={forgetDeleted} />
        </div>
        <button type="button" class="tool-button" aria-label={theme.dark ? "切換成淺色" : "切換成深色"} onclick={theme.toggle} disabled={!store}>
            {#if theme.dark}<Sun class="size-5" aria-hidden="true" />{:else}<Moon class="size-5" aria-hidden="true" />{/if}
        </button>
    </header>

    {#if store?.saveFailed || loadFailed}
        <p class="warning" role="alert">{loadFailed ? "讀不到成績紀錄。" : "修改沒有存起來，請確認瀏覽器允許儲存資料。"}</p>
    {/if}

    {#if store && rows.length}
        <div class="tabs" role="group" aria-label="看法">
            {#each TABS as t (t.key)}
                <button type="button" class="text-button view" class:on={tab === t.key} aria-pressed={tab === t.key} onclick={() => show(t.key)}>{t.label}</button>
            {/each}
        </div>
        {#key store.current?.id}
            {#if tab === "list"}
                <ResultsList bind:this={list} {store} {rows} ondelete={deleteSolve} />
            {:else}
                <ResultsCharts {rows} onopen={openSolve} />
            {/if}
        {/key}
    {:else if store}
        <div class="nothing">
            <p class="muted">還沒有成績</p>
            <a href="/timer" class="start">開始計時</a>
        </div>
    {/if}

    {#if deleted.length}
        <div class="undo" role="status">
            <span>{deleted.length === 1 ? `已刪除第 ${deleted[0].number} 次` : `已刪除 ${deleted.length} 次`}</span>
            <button type="button" class="text-button strong" bind:this={undoButton} onclick={undoDelete}>復原</button>
        </div>
    {/if}
</div>

<style>
    .results {
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: clamp(16px, 2.4vw, 24px) clamp(20px, 3vw, 40px) 96px;
    }

    .results > :global(*) {
        width: 100%;
        max-width: 1120px;
        margin-inline: auto;
    }

    .top {
        max-width: none;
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
        display: flex;
        margin-block: 0;
    }

    .view {
        font-size: 16px;
    }

    .view:first-child {
        margin-left: -10px;
    }

    .warning {
        margin-block: 8px;
        font-size: 13px;
        color: var(--danger);
    }

    .nothing {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        font: 500 15px/1.5 var(--ui);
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
        font: 500 15px/1 var(--ui);
    }

    @media (min-width: 601px) {
        .tabs {
            margin-top: 24px;
        }
    }
</style>
