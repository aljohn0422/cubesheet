<script lang="ts">
    import { onMount } from "svelte";
    import { Check, ChevronDown, ChevronUp, House, Moon, RotateCw, Sun } from "lucide-svelte";
    import { tap } from "$lib/timer/haptics";
    import { elapsed, HOLD_MS, REST, step, type Input, type Phase } from "$lib/timer/machine";
    import { localPrefs, type RecentWindow, type Theme } from "$lib/timer/prefs";
    import { IndexedDbRepository } from "$lib/timer/repository";
    import { ScrambleQueue } from "$lib/timer/scrambles";
    import { MAX_NAME_LENGTH, type EventId } from "$lib/timer/schema";
    import { formatMs, formatResult, formatSolve, result, trimmedIndexes } from "$lib/timer/stats";
    import { openTimerStore, type TimerStore } from "$lib/timer/store.svelte";

    const EVENT_LABEL: Record<EventId, string> = { "333": "3×3" };
    const PLACEHOLDER_SCRAMBLE = "R2 U' F2 D B2 L2 U2 R' F' U2 L F2 R U' B D2 R' F2 U2 L";

    let store = $state<TimerStore>();
    let loadFailed = $state(false);

    let phase = $state<Phase>(REST);
    let now = $state(0);
    let shownId = $state<string | null>(null);

    let scramble = $state<string | null>(null);
    let scrambleFailed = $state(false);
    const queue = new ScrambleQueue();

    let menuOpen = $state(false);
    let menuMode = $state<"list" | "new" | "rename">("list");
    let draft = $state("");
    let menuBox = $state<HTMLElement>();

    let copied = $state(false);
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    async function copyScramble() {
        if (!scramble) return;
        try {
            await navigator.clipboard.writeText(scramble);
        } catch {
            return;
        }
        copied = true;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copied = false), 1500);
    }

    async function nextScramble() {
        scramble = null;
        try {
            scramble = await queue.take();
            scrambleFailed = false;
        } catch {
            scrambleFailed = true;
        }
    }

    let systemDark = $state(false);
    let savedTheme = $state<Theme>("system");
    const theme = $derived<Theme>(store?.prefs.theme ?? savedTheme);
    const dark = $derived(theme === "dark" || (theme === "system" && systemDark));

    onMount(() => {
        savedTheme = localPrefs.read().theme;
        const query = matchMedia("(prefers-color-scheme: dark)");
        systemDark = query.matches;
        const follow = (e: MediaQueryListEvent) => (systemDark = e.matches);
        query.addEventListener("change", follow);
        return () => query.removeEventListener("change", follow);
    });

    function toggleTheme() {
        store?.setTheme(dark ? "light" : "dark");
    }

    onMount(() => {
        openTimerStore(() => new IndexedDbRepository(), localPrefs).then((opened) => {
            store = opened.store;
            loadFailed = !opened.persistent;
        });
        nextScramble();
    });

    let frame = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    function loop() {
        cancelAnimationFrame(frame);
        clearTimeout(holdTimer);
        if (phase.name === "holding") {
            const since = phase.since;
            holdTimer = setTimeout(() => feed({ type: "tick", at: performance.now() }), Math.max(0, since + HOLD_MS - performance.now()));
        }
        if (phase.name !== "running") return;
        frame = requestAnimationFrame(() => {
            now = performance.now();
            loop();
        });
    }

    onMount(() => () => {
        cancelAnimationFrame(frame);
        clearTimeout(holdTimer);
    });

    function feed(input: Input) {
        if (!store) return;
        if (input.type === "press") undoId = null;
        const was = phase.name;
        const next = step(phase, input);
        phase = next.phase;
        if (was === "holding" && next.phase.name === "ready" && touchHold) tap();
        if (next.finished !== undefined) {
            const solve = store.addSolve(scramble ?? "", next.finished);
            shownId = solve.id;
            nextScramble();
        }
        if (phase.name === "running" && input.type === "release") now = input.at;
        loop();
    }

    const shown = $derived(store && shownId ? store.currentSolves.find((s) => s.id === shownId) : undefined);
    const running = $derived(phase.name === "running" || phase.name === "stopping");
    const display = $derived(
        phase.name === "running"
            ? formatMs(elapsed(phase, now))
            : !shown
              ? "0.00"
              : shown.penalty === "+2"
                ? formatMs(shown.timeMs + 2000)
                : formatSolve(shown),
    );
    const plusTwo = $derived(phase.name !== "running" && shown?.penalty === "+2");
    const timerTone = $derived(phase.name === "holding" ? "hold" : phase.name === "ready" ? "ready" : "");

    const recentWindow = $derived<RecentWindow>(store?.prefs.window ?? "ao5");
    const recent = $derived.by(() => {
        if (!store || recentWindow === "none") return [];
        const n = recentWindow === "ao5" ? 5 : 12;
        const solves = store.currentSolves.slice(-n);
        const trimmed = solves.length === n ? trimmedIndexes(solves.map(result)) : new Set<number>();
        return solves.map((s, i) => ({ id: s.id, text: formatSolve(s), trimmed: trimmed.has(i) }));
    });

    const stats = $derived(store?.stats);

    function isTyping(e: Event) {
        return e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]") !== null;
    }

    function isSpace(e: KeyboardEvent) {
        return e.code === "Space" || e.key === " ";
    }

    function onkeydown(e: KeyboardEvent) {
        if (sheetOpen) return;
        if (menuOpen) {
            if (e.key !== "Escape") return;
            if (menuMode !== "list") menuMode = "list";
            else closeMenu(true);
            return;
        }
        if (isTyping(e)) return;
        if (phase.name === "running") {
            e.preventDefault();
            feed({ type: "press", at: e.timeStamp });
            return;
        }
        if (e.key === "Escape") return feed({ type: "cancel" });
        if (!isSpace(e) || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (!e.repeat) touchHold = false;
        feed({ type: "press", at: e.timeStamp });
    }

    function onkeyup(e: KeyboardEvent) {
        if (sheetOpen || menuOpen || isTyping(e)) return;
        if (phase.name === "stopping") return feed({ type: "release", at: e.timeStamp });
        if (!isSpace(e)) return;
        e.preventDefault();
        feed({ type: "release", at: e.timeStamp });
    }

    let touchHold = false;

    function surfaceDown(e: PointerEvent) {
        if (e.button !== 0 || menuOpen) return;
        touchHold = e.pointerType === "touch" || e.pointerType === "pen";
        try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
            return feed({ type: "press", at: e.timeStamp });
        }
        feed({ type: "press", at: e.timeStamp });
    }

    function windowDown(e: PointerEvent) {
        if (menuOpen && menuBox && !menuBox.contains(e.target as Node)) closeMenu();
        if (phase.name === "running") feed({ type: "press", at: e.timeStamp });
    }

    function withSolve(action: (s: TimerStore, id: string) => void) {
        if (store && shown) action(store, shown.id);
    }

    let undoId = $state<string | null>(null);
    let undoTimer: ReturnType<typeof setTimeout> | undefined;

    function deleteShown() {
        if (!store || !shown) return;
        const id = shown.id;
        store.deleteSolve(id);
        shownId = null;
        undoId = id;
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => (undoId = null), 4000);
    }

    function undoDelete() {
        if (!store || !undoId) return;
        store.restoreSolve(undoId);
        shownId = undoId;
        undoId = null;
        clearTimeout(undoTimer);
    }

    function toggleWindow(w: "ao5" | "ao12") {
        store?.setWindow(recentWindow === w ? "none" : w);
    }

    function openMenu() {
        menuMode = "list";
        menuOpen = !menuOpen;
    }

    let menuButton = $state<HTMLButtonElement>();

    function closeMenu(refocus = false) {
        menuOpen = false;
        menuMode = "list";
        if (refocus) menuButton?.focus();
    }

    function leaveMenu(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (menuOpen && next && !menuBox?.contains(next)) closeMenu();
    }

    function startDraft(mode: "new" | "rename") {
        menuMode = mode;
        draft = mode === "rename" ? (store?.current?.name ?? "") : "";
    }

    function submitDraft(e: SubmitEvent) {
        e.preventDefault();
        if (!store || !draft.trim()) return;
        if (menuMode === "new") store.createSession(draft);
        else if (store.current) store.renameSession(store.current.id, draft);
        shownId = null;
        closeMenu();
    }

    function pickSession(id: string) {
        store?.selectSession(id);
        shownId = null;
        closeMenu();
    }

    function deleteSession() {
        const current = store?.current;
        if (!store || !current) return;
        const count = store.currentSolves.length;
        if (!confirm(`刪除「${current.name}」和裡面的 ${count} 次成績？`)) return;
        store.deleteSession(current.id);
        shownId = null;
        closeMenu();
    }

    let sheet = $state<HTMLDialogElement>();
    let sheetOpen = $state(false);

    function openSheet() {
        sheet?.showModal();
        sheetOpen = true;
    }

    function closeSheet() {
        sheet?.close();
    }

    function closeOnOutsideClick(node: HTMLDialogElement) {
        const onclick = (e: MouseEvent) => {
            if (e.target === node) node.close();
        };
        node.addEventListener("click", onclick);
        return { destroy: () => node.removeEventListener("click", onclick) };
    }

    onMount(() => {
        const wide = matchMedia("(min-width: 601px)");
        wide.addEventListener("change", closeSheet);
        return () => wide.removeEventListener("change", closeSheet);
    });

    function focusOnMount(node: HTMLInputElement) {
        node.focus();
        node.select();
    }

    const statCells = $derived([
        { key: "ao5" as const, label: "ao5", value: formatResult(stats?.ao5 ?? null) },
        { key: "ao12" as const, label: "ao12", value: formatResult(stats?.ao12 ?? null) },
        { key: null, label: "最佳", value: formatResult(stats?.best ?? null) },
        { key: null, label: "次數", value: String(stats?.count ?? 0) },
    ]);
</script>

<svelte:head>
    <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Martian+Mono:wght@500;600;700&display=swap"
    />
</svelte:head>

<svelte:window {onkeydown} {onkeyup} onpointerdown={windowDown} onpointerup={(e) => feed({ type: "release", at: e.timeStamp })} onpointercancel={() => feed({ type: "cancel" })} />

{#snippet solveActions()}
    {#if phase.name === "rest" && undoId && !shown}
        <span class="undo-note muted">已刪除</span>
        <button type="button" class="text-button strong" onclick={undoDelete}>復原</button>
    {:else if phase.name === "rest" && shown && store}
        <button type="button" class="text-button" class:on={shown.penalty === "+2"} aria-pressed={shown.penalty === "+2"} onclick={() => withSolve((s, id) => s.togglePenalty(id, "+2"))}>+2</button>
        <button type="button" class="text-button" class:on={shown.penalty === "DNF"} aria-pressed={shown.penalty === "DNF"} onclick={() => withSolve((s, id) => s.togglePenalty(id, "DNF"))}>DNF</button>
        <button
            type="button"
            class="tool-button"
            class:on={shown.favorite}
            aria-pressed={shown.favorite}
            aria-label={shown.favorite ? "取消最愛" : "加入最愛"}
            onclick={() => withSolve((s, id) => s.toggleFavorite(id))}
        >
            <svg width="18" height="18" viewBox="0 0 24 24" fill={shown.favorite ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"
                ><path d="M12 3.6l2.55 5.2 5.75.85-4.15 4.05.98 5.7L12 16.7l-5.13 2.7.98-5.7L3.7 9.65l5.75-.85z" /></svg
            >
        </button>
        <button type="button" class="tool-button" aria-label="刪除這次成績" onclick={deleteShown}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                ><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg
            >
        </button>
    {/if}
{/snippet}

{#snippet recentSolves()}
    {#if recent.length}
        <ol class="recent" aria-label="最近 {recent.length} 次成績">
            {#each recent as r (r.id)}
                <li class:muted={r.trimmed}>{r.trimmed ? `(${r.text})` : r.text}</li>
            {/each}
        </ol>
    {/if}
{/snippet}

{#snippet statGrid()}
    <section class="stats" aria-label="統計">
        {#each statCells as cell (cell.label)}
            <div class="stat">
                <span class="stat-label">
                    {cell.label}
                    {#if cell.key}
                        {@const on = recentWindow === cell.key}
                        <button
                            type="button"
                            class="eye"
                            class:on
                            aria-pressed={on}
                            aria-label="{on ? '隱藏' : '顯示'}計入 {cell.label} 的成績"
                            onclick={() => toggleWindow(cell.key!)}
                        >
                            {#if on}
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                                    ><path d="M2.5 12C5 7.8 8.2 5.8 12 5.8s7 2 9.5 6.2C19 16.2 15.8 18.2 12 18.2S5 16.2 2.5 12z" /><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" /></svg
                                >
                            {:else}
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                                    ><path d="M3 10.5c2.5 3.2 5.5 4.8 9 4.8s6.5-1.6 9-4.8" /><path d="M6.6 14.2 5.3 16.4M12 15.4v2.6M17.4 14.2l1.3 2.2" /></svg
                                >
                            {/if}
                        </button>
                    {/if}
                </span>
                <span class="stat-value">{cell.value}</span>
            </div>
        {/each}
    </section>
{/snippet}

<div
    class="timer-page"
    class:is-running={running}
    data-theme={theme}
    role="presentation"
    onselectstart={(e) => isTyping(e) || e.preventDefault()}
    oncontextmenu={(e) => isTyping(e) || e.preventDefault()}
    ondragstart={(e) => e.preventDefault()}
>
    <header class="top">
        <div class="session" bind:this={menuBox} onfocusout={leaveMenu}>
            <button
                type="button"
                class="session-button"
                bind:this={menuButton}
                aria-expanded={menuOpen}
                aria-controls="session-menu"
                onclick={openMenu}
                disabled={!store}
            >
                <span class="muted">{EVENT_LABEL[store?.current?.event ?? "333"]}</span>
                <span class="session-name">{store?.current?.name ?? ""}</span>
                <span class="muted"><ChevronDown class="size-4" aria-hidden="true" /></span>
            </button>

            {#if menuOpen && store}
                <div id="session-menu" class="menu">
                    {#if menuMode === "list"}
                        <ul>
                            {#each store.liveSessions as s (s.id)}
                                <li>
                                    <button type="button" class="menu-item" aria-current={s.id === store.current?.id} onclick={() => pickSession(s.id)}>
                                        <span class="truncate">{s.name}</span>
                                        {#if s.id === store.current?.id}<Check class="size-4" aria-hidden="true" />{/if}
                                    </button>
                                </li>
                            {/each}
                        </ul>
                        <div class="menu-actions">
                            <button type="button" class="menu-item" onclick={() => startDraft("new")}>新增</button>
                            <button type="button" class="menu-item" onclick={() => startDraft("rename")}>重新命名</button>
                            <button type="button" class="menu-item danger" onclick={deleteSession}>刪除</button>
                        </div>
                    {:else}
                        <form class="menu-form" onsubmit={submitDraft}>
                            <label class="sr-only" for="session-draft">{menuMode === "new" ? "新 session 名稱" : "session 名稱"}</label>
                            <input id="session-draft" bind:value={draft} maxlength={MAX_NAME_LENGTH} autocomplete="off" use:focusOnMount />
                            <div class="menu-form-actions">
                                <button type="button" class="text-button" onclick={() => (menuMode = "list")}>取消</button>
                                <button type="submit" class="text-button strong" disabled={!draft.trim()}>{menuMode === "new" ? "新增" : "儲存"}</button>
                            </div>
                        </form>
                    {/if}
                </div>
            {/if}
        </div>

        <div class="top-tools">
            <button type="button" class="tool-button" aria-label={dark ? "切換成淺色" : "切換成深色"} onclick={toggleTheme} disabled={!store}>
                {#if dark}<Sun class="size-5" aria-hidden="true" />{:else}<Moon class="size-5" aria-hidden="true" />{/if}
            </button>
            <a href="/" class="tool-button" aria-label="回筆記首頁"><House class="size-5" aria-hidden="true" /></a>
        </div>
    </header>

    {#if store?.saveFailed || loadFailed}
        <p class="warning" role="alert">{loadFailed ? "讀不到成績紀錄，這次的成績不會被儲存。" : "成績沒有存起來，請確認瀏覽器允許儲存資料。"}</p>
    {/if}

    <section class="scramble" aria-label="打亂">
        {#if scrambleFailed}
            <p class="scramble-text muted">打亂載入失敗。<a href="/timer" data-sveltekit-reload class="underline">重新整理</a></p>
        {:else}
            {#if scramble}
                <button type="button" class="scramble-text copy" aria-label="複製打亂 {scramble}" onclick={copyScramble}>{scramble}</button>
            {:else}
                <p class="scramble-text invisible" aria-busy="true">{PLACEHOLDER_SCRAMBLE}</p>
            {/if}
        {/if}
        <div class="scramble-tools">
            <button type="button" class="tool-button small" class:invisible={running} aria-label="下一個打亂" onclick={nextScramble} disabled={!scramble}>
                <RotateCw class="size-4" aria-hidden="true" />
            </button>
            <span class="copied muted" aria-live="polite">{copied ? "已複製" : ""}</span>
        </div>
    </section>

    <div
        class="surface {timerTone}"
        role="timer"
        aria-live="off"
        aria-label="計時器：按住空白鍵或螢幕，放開開始，再按一下停止"
        onpointerdown={surfaceDown}
    >
        <span class="digits">{display}{#if plusTwo}<span class="plus">+</span>{/if}</span>
    </div>

    <div class="actions">{@render solveActions()}</div>

    <div class="bottom">
        {@render recentSolves()}
        {@render statGrid()}
    </div>

    <button type="button" class="strip" aria-haspopup="dialog" aria-label="成績：ao5 {statCells[0].value}，ao12 {statCells[1].value}" onclick={openSheet} disabled={!store}>
        {#each statCells.slice(0, 2) as cell (cell.label)}
            <span><span class="strip-label">{cell.label}</span> {cell.value}</span>
        {/each}
        <span class="muted"><ChevronUp class="size-4" aria-hidden="true" /></span>
    </button>

    <dialog class="sheet" aria-label="成績" bind:this={sheet} use:closeOnOutsideClick onclose={() => (sheetOpen = false)}>
        <div class="sheet-body">
            <button type="button" class="tool-button sheet-close" aria-label="收起成績" onclick={closeSheet}>
                <ChevronDown class="size-5" aria-hidden="true" />
            </button>
            {@render statGrid()}
            {@render recentSolves()}
            <div class="sheet-actions">{@render solveActions()}</div>
        </div>
    </dialog>
</div>

<style>
    .timer-page {
        --bg: light-dark(#fafafa, #282c34);
        --ink: light-dark(#383a42, #dcdfe4);
        --muted: light-dark(#696c77, #9da5b4);
        --line: light-dark(#e5e5e6, #3e4451);
        --panel: light-dark(#ffffff, #21252b);
        --hover: light-dark(rgb(56 58 66 / 0.06), rgb(220 223 228 / 0.08));
        --hold: light-dark(oklab(63.91% 0.1577 0.0851), oklab(67.09% 0.1385 0.0423));
        --ready: light-dark(oklab(63.81% -0.114 0.0845), oklab(76.83% -0.0752 0.0807));
        --star: light-dark(#c18401, #e5c07b);
        --danger: light-dark(#ca1243, #e88a92);
        --focus: light-dark(#a16207, #e5c07b);
        --shadow: light-dark(rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.45));
        --ui: "Inter Tight", "PingFang TC", "Noto Sans TC", system-ui, sans-serif;
        --mono: "Martian Mono", ui-monospace, monospace;
        position: relative;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: clamp(16px, 3vw, 32px) clamp(20px, 4vw, 48px) clamp(28px, 5vh, 56px);
        background: var(--bg);
        color: var(--ink);
        font-family: var(--ui);
        overflow: hidden;
        color-scheme: light dark;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
    }

    .timer-page :global(:focus-visible) {
        outline-color: var(--focus);
    }

    .timer-page[data-theme="light"] {
        color-scheme: light;
    }

    .timer-page[data-theme="dark"] {
        color-scheme: dark;
    }


    .muted {
        color: var(--muted);
    }

    .top,
    .scramble,
    .bottom,
    .actions,
    .warning {
        position: relative;
        z-index: 1;
        pointer-events: none;
    }

    .top :global(button),
    .top a,
    .scramble button,
    .scramble a,
    .actions button,
    .bottom,
    .menu {
        pointer-events: auto;
    }

    .top {
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
    }

    .top-tools {
        display: flex;
        gap: 4px;
        margin-right: -12px;
    }

    .session {
        position: relative;
        min-width: 0;
        margin-left: -8px;
    }

    .session-button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        max-width: 100%;
        padding: 0 8px;
        border-radius: 8px;
        font: 500 15px/1 var(--ui);
    }

    .session-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .menu {
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        z-index: 10;
        width: min(280px, calc(100vw - 40px));
        padding: 6px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--panel);
        box-shadow: 0 12px 32px var(--shadow);
        font-size: 15px;
    }

    .menu ul {
        max-height: 50dvh;
        overflow-y: auto;
    }

    .menu-item {
        display: flex;
        width: 100%;
        min-height: 44px;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 10px;
        border-radius: 8px;
        text-align: left;
    }

    .menu-item:focus-visible {
        outline-offset: -2px;
    }

    .menu-item:hover {
        background: var(--hover);
    }

    .menu-item[aria-current="true"] {
        font-weight: 600;
    }

    .menu-item.danger {
        color: var(--danger);
    }

    .menu-actions {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px solid var(--line);
        display: grid;
        grid-template-columns: repeat(3, 1fr);
    }

    .menu-actions .menu-item {
        justify-content: center;
        color: var(--muted);
    }

    .menu-actions .menu-item.danger {
        color: var(--danger);
    }

    .menu-form {
        display: grid;
        gap: 6px;
        padding: 4px;
    }

    .menu-form input {
        user-select: text;
        -webkit-user-select: text;
        -webkit-touch-callout: default;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--bg);
        color: var(--ink);
        font: inherit;
    }

    .menu-form-actions {
        display: flex;
        justify-content: flex-end;
    }

    .tool-button {
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        border-radius: 10px;
        color: var(--muted);
    }

    .tool-button.on {
        color: var(--star);
    }

    .text-button {
        min-width: 44px;
        min-height: 44px;
        padding: 0 10px;
        border-radius: 8px;
        font: 500 15px/1 var(--ui);
        color: var(--muted);
        text-decoration-thickness: 2px;
        text-underline-offset: 7px;
    }

    .text-button.on,
    .text-button.strong {
        color: var(--ink);
        font-weight: 600;
    }

    .text-button.on {
        text-decoration-line: underline;
    }

    .text-button:disabled {
        opacity: 0.4;
    }

    .warning {
        margin: 8px auto 0;
        font-size: 13px;
        color: var(--danger);
    }

    .scramble {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        margin-top: clamp(16px, 4vh, 48px);
    }

    .scramble-text {
        max-width: 880px;
        margin: 0;
        padding: 0;
        text-align: center;
        font: 500 clamp(17px, 1.9vw, 24px) / 1.6 var(--mono);
        letter-spacing: -0.04em;
        word-spacing: 0.05em;
        text-wrap: balance;
    }

    .copy {
        border-radius: 8px;
        cursor: copy;
    }

    .scramble-tools {
        position: relative;
    }

    .copied {
        position: absolute;
        top: 50%;
        left: 100%;
        transform: translateY(-50%);
        font-size: 12px;
        white-space: nowrap;
    }

    .small {
        width: 44px;
        height: 44px;
    }

    .surface {
        position: absolute;
        inset: 0;
        z-index: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
        color: var(--ink);
        transition: color 0.15s;
    }

    .surface.hold {
        color: var(--hold);
    }

    .surface.ready {
        color: var(--ready);
    }

    .digits {
        font: 500 clamp(72px, 12.5vw, 196px) / 1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.06em;
        white-space: nowrap;
    }

    .actions {
        position: absolute;
        left: 0;
        right: 0;
        top: calc(50% + clamp(36px, 6.25vw, 98px) + 16px);
        min-height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
    }

    .bottom {
        width: 100%;
        margin: auto auto 0;
        padding-top: clamp(16px, 4vh, 40px);
    }

    .plus {
        margin-left: 0.05em;
        font-size: 0.45em;
        vertical-align: 0.9em;
    }

    .undo-note {
        padding: 0 4px;
        font-size: 15px;
    }

    .recent {
        max-width: 760px;
        margin: 0 auto 20px;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px 16px;
        font: 500 clamp(13px, 1.2vw, 15px) / 1.6 var(--mono);
        letter-spacing: -0.04em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .stats {
        max-width: 760px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
    }

    .stat {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        min-width: 0;
        padding: 4px 0;
    }

    .stat-label {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
        letter-spacing: 0.04em;
        color: var(--muted);
    }

    .eye {
        position: absolute;
        top: 50%;
        left: 100%;
        z-index: 1;
        width: 44px;
        height: 44px;
        transform: translate(-12px, -50%);
        border-radius: 10px;
        display: grid;
        place-items: center;
        color: var(--muted);
    }

    .eye:focus-visible {
        outline-offset: -4px;
    }

    .eye.on {
        color: var(--ink);
    }

    .stat-value {
        font: 600 clamp(16px, 2vw, 26px) / 1.2 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
    }

    .is-running .top *,
    .is-running .scramble *,
    .is-running .bottom,
    .is-running .bottom *,
    .is-running .strip {
        pointer-events: none;
    }

    .strip,
    .sheet {
        display: none;
    }

    @media (max-width: 600px) {
        .digits {
            font-size: clamp(44px, 14vw, 56px);
        }

        .scramble-text {
            font-size: 15px;
        }

        .actions,
        .bottom {
            display: none;
        }

        .strip {
            position: absolute;
            bottom: max(20px, env(safe-area-inset-bottom));
            left: 50%;
            z-index: 1;
            display: inline-flex;
            align-items: center;
            gap: 16px;
            min-height: 44px;
            padding: 0 14px;
            transform: translateX(-50%);
            border-radius: 10px;
            font: 500 13px/1 var(--mono);
            font-variant-numeric: tabular-nums;
            letter-spacing: -0.04em;
            white-space: nowrap;
        }

        .strip-label {
            margin-right: 2px;
            font-family: var(--ui);
            letter-spacing: 0.04em;
            color: var(--muted);
        }

        .sheet[open] {
            position: fixed;
            inset: auto 0 0;
            display: block;
            width: 100%;
            max-width: none;
            max-height: 80dvh;
            margin: 0;
            padding: 0;
            border: 0;
            border-radius: 20px 20px 0 0;
            background: var(--panel);
            color: var(--ink);
            box-shadow: 0 -12px 32px var(--shadow);
            animation: sheet-up 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .sheet::backdrop {
            background: transparent;
        }

        .sheet-body {
            display: flex;
            flex-direction: column;
            gap: 20px;
            padding: 8px 20px max(28px, env(safe-area-inset-bottom));
        }

        .sheet-close {
            align-self: center;
            width: 64px;
        }

        .sheet-actions {
            display: flex;
            min-height: 44px;
            align-items: center;
            justify-content: center;
            gap: 4px;
        }

        .sheet .stats {
            width: 100%;
        }

        .sheet .recent {
            max-width: 350px;
            margin: 0 auto;
            column-gap: 9px;
        }
    }

    @keyframes sheet-up {
        from {
            transform: translateY(100%);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .sheet[open] {
            animation: none;
        }
    }
</style>
