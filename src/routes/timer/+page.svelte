<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronDown, ChevronUp, House, Moon, RotateCw, Sun } from "lucide-svelte";
    import RecentSolves from "$lib/components/timer/recent-solves.svelte";
    import SessionMenu from "$lib/components/timer/session-menu.svelte";
    import StatGrid from "$lib/components/timer/stat-grid.svelte";
    import { tap } from "$lib/timer/haptics";
    import { elapsed, HOLD_MS, REST, step, type Input, type Phase } from "$lib/timer/machine";
    import { DEFAULT_PREFS, localPrefs, type Theme } from "$lib/timer/prefs";
    import { IndexedDbRepository } from "$lib/timer/repository";
    import { ScrambleQueue } from "$lib/scrambles";
    import { formatMs, formatResult, formatSolve } from "$lib/timer/stats";
    import { openTimerStore, type TimerStore } from "$lib/timer/store.svelte";

    const PLACEHOLDER_SCRAMBLE = "R2 U' F2 D B2 L2 U2 R' F' U2 L F2 R U' B D2 R' F2 U2 L";

    let store = $state<TimerStore>();
    let loadFailed = $state(false);

    let phase = $state<Phase>(REST);
    let now = $state(0);
    let shownId = $state<string | null>(null);

    let scramble = $state<string | null>(null);
    let scrambleFailed = $state(false);
    const queue = new ScrambleQueue();

    let menu = $state<SessionMenu>();
    let menuOpen = $state(false);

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

    const recentWindow = $derived(store?.prefs.window ?? DEFAULT_PREFS.window);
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

    function isTyping(e: Event) {
        return e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]") !== null;
    }

    function isSpace(e: KeyboardEvent) {
        return e.code === "Space" || e.key === " ";
    }

    function onkeydown(e: KeyboardEvent) {
        if (sheetOpen) return;
        if (menuOpen) {
            if (e.key === "Escape") menu?.back();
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

    const strip = $derived({ ao5: formatResult(store?.stats.ao5 ?? null), ao12: formatResult(store?.stats.ao12 ?? null) });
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
        <SessionMenu {store} bind:this={menu} bind:open={menuOpen} onchange={() => (shownId = null)} />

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
        <RecentSolves solves={store?.currentSolves ?? []} window={recentWindow} />
        <StatGrid stats={store?.stats} window={recentWindow} onselect={(w) => store?.setWindow(w)} />
    </div>

    <button type="button" class="strip" aria-haspopup="dialog" aria-label="成績：ao5 {strip.ao5}，ao12 {strip.ao12}" onclick={openSheet} disabled={!store}>
        <span><span class="strip-label">ao5</span> {strip.ao5}</span>
        <span><span class="strip-label">ao12</span> {strip.ao12}</span>
        <span class="muted"><ChevronUp class="size-4" aria-hidden="true" /></span>
    </button>

    <dialog class="sheet" aria-label="成績" bind:this={sheet} use:closeOnOutsideClick onclose={() => (sheetOpen = false)}>
        <div class="sheet-body">
            <button type="button" class="tool-button sheet-close" aria-label="收起成績" onclick={closeSheet}>
                <ChevronDown class="size-5" aria-hidden="true" />
            </button>
            <StatGrid stats={store?.stats} window={recentWindow} onselect={(w) => store?.setWindow(w)} />
            <RecentSolves solves={store?.currentSolves ?? []} window={recentWindow} />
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

    :global(:where(.timer-page) .muted) {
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
    .bottom {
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

    :global(:where(.timer-page) .tool-button) {
        width: 44px;
        height: 44px;
        display: grid;
        place-items: center;
        border-radius: 10px;
        color: var(--muted);
    }

    :global(:where(.timer-page) .tool-button.on) {
        color: var(--star);
    }

    :global(:where(.timer-page) .text-button) {
        min-width: 44px;
        min-height: 44px;
        padding: 0 10px;
        border-radius: 8px;
        font: 500 15px/1 var(--ui);
        color: var(--muted);
        text-decoration-thickness: 2px;
        text-underline-offset: 7px;
    }

    :global(:where(.timer-page) .text-button.on),
    :global(:where(.timer-page) .text-button.strong) {
        color: var(--ink);
        font-weight: 600;
    }

    :global(:where(.timer-page) .text-button.on) {
        text-decoration-line: underline;
    }

    :global(:where(.timer-page) .text-button:disabled) {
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

    .is-running .top :global(*),
    .is-running .scramble *,
    .is-running .bottom,
    .is-running .bottom :global(*),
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

        .sheet :global(.stats) {
            width: 100%;
        }

        .sheet :global(.recent) {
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
