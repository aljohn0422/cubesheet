<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronDown, ChevronRight, ChevronUp, House, Moon, RotateCw, Sun } from "lucide-svelte";
    import SessionMenu from "$lib/components/timer/session-menu.svelte";
    import SolveButtons from "$lib/components/timer/solve-buttons.svelte";
    import TimerFonts from "$lib/components/timer/timer-fonts.svelte";
    import { tap } from "$lib/timer/haptics";
    import { elapsed, HOLD_MS, REST, step, type Input, type Phase } from "$lib/timer/machine";
    import type { RecentWindow } from "$lib/timer/prefs";
    import { ScrambleQueue } from "$lib/timer/scrambles";
    import type { Solve } from "$lib/timer/schema";
    import {
        averageTarget,
        bestAverage,
        formatMs,
        formatResult,
        formatSolve,
        formatTarget,
        result,
        singleTarget,
        trimmedIndexes,
    } from "$lib/timer/stats";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";

    const KIND_LABEL = { now: "目前", best: "最佳" };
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

    const theme = timerTheme(() => store);

    onMount(() => {
        sharedTimerStore().then((opened) => {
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
        if (menuOpen || isTyping(e)) return;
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

    let undoId = $state<string | null>(null);
    let undoShown = false;
    let undoTimer: ReturnType<typeof setTimeout> | undefined;

    function deleteSolve(id: string) {
        if (!store) return;
        store.deleteSolve(id);
        undoShown = shownId === id;
        if (undoShown) shownId = null;
        pickedId = null;
        undoId = id;
        clearTimeout(undoTimer);
        undoTimer = setTimeout(() => (undoId = null), 4000);
    }

    function undoDelete() {
        if (!store || !undoId) return;
        store.restoreSolve(undoId);
        if (undoShown) shownId = undoId;
        pickedId = undoId;
        undoId = null;
        clearTimeout(undoTimer);
    }

    function toggleWindow(w: "ao5" | "ao12") {
        store?.setWindow(recentWindow === w ? "none" : w);
    }

    let sheet = $state<HTMLDialogElement>();
    let sheetOpen = $state(false);

    let pickedId = $state<string | null>(null);
    const picked = $derived.by(() => {
        const solves = store?.currentSolves ?? [];
        const at = pickedId ? solves.findIndex((s) => s.id === pickedId) : -1;
        const index = at >= 0 ? at : solves.length - 1;
        return index >= 0 ? { solve: solves[index], number: index + 1 } : null;
    });

    function pick(id: string) {
        pickedId = id;
        undoId = null;
    }

    type AverageSize = 5 | 12;
    type AverageKind = "now" | "best";
    let look = $state<{ n: AverageSize; kind: AverageKind }>({ n: 12, kind: "now" });

    const sheetStats = $derived.by(() => {
        if (!store || !sheetOpen) return null;
        const solves = store.currentSolves;
        const results = solves.map(result);
        const best = store.stats.best;
        const averages = ([5, 12] as const).map((n) => {
            const fastest = bestAverage(results, n);
            return {
                n,
                now: n === 5 ? store!.stats.ao5 : store!.stats.ao12,
                best: fastest?.average ?? null,
                windows: { now: results.length < n ? null : { start: results.length - n, end: results.length }, best: fastest },
                target: formatTarget(averageTarget(results, n, fastest?.average ?? null)),
            };
        });
        const chosen = averages.find((a) => a.n === look.n)!;
        const range = chosen.windows[look.kind];
        const { start, end } = range ?? { start: Math.max(0, solves.length - look.n), end: solves.length };
        const trimmed = range ? trimmedIndexes(results.slice(start, end)) : new Set<number>();
        return {
            count: solves.length,
            latest: solves.at(-1),
            best: best === null ? undefined : solves[results.indexOf(best)],
            singleTarget: formatTarget(singleTarget(best)),
            averages,
            title: range ? `${KIND_LABEL[look.kind]} ao${look.n} 的 ${look.n} 次` : solves.length ? `目前 ${solves.length} 次` : "",
            made: solves.slice(start, end).map((solve, i) => ({
                id: solve.id,
                number: start + i + 1,
                text: formatSolve(solve),
                trimmed: trimmed.has(i),
            })),
        };
    });

    function openSheet() {
        pickedId = null;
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

    const statCells = $derived([
        { key: "ao5" as const, label: "ao5", value: formatResult(stats?.ao5 ?? null) },
        { key: "ao12" as const, label: "ao12", value: formatResult(stats?.ao12 ?? null) },
        { key: null, label: "最佳", value: formatResult(stats?.best ?? null) },
        { key: null, label: "次數", value: String(stats?.count ?? 0), href: "/timer/results" },
    ]);
</script>

<TimerFonts />

<svelte:window {onkeydown} {onkeyup} onpointerdown={windowDown} onpointerup={(e) => feed({ type: "release", at: e.timeStamp })} onpointercancel={() => feed({ type: "cancel" })} />

{#snippet singleCell(kind: AverageKind, solve: Solve | undefined)}
    <td class={kind}>
        <button type="button" aria-label="{KIND_LABEL[kind]}單次 {solve ? formatSolve(solve) : '—'}，選這一次" disabled={!solve} onclick={() => solve && pick(solve.id)}
            >{solve ? formatSolve(solve) : "—"}</button
        >
    </td>
{/snippet}

{#snippet undoButtons()}
    <span class="undo-note muted">已刪除</span>
    <button type="button" class="text-button strong" onclick={undoDelete}>復原</button>
{/snippet}

<div
    class="timer-page timer-theme"
    class:is-running={running}
    data-theme={theme.name}
    role="presentation"
    onselectstart={(e) => isTyping(e) || e.preventDefault()}
    oncontextmenu={(e) => isTyping(e) || e.preventDefault()}
    ondragstart={(e) => e.preventDefault()}
>
    <header class="top">
        <SessionMenu {store} bind:open={menuOpen} onswitch={() => (shownId = null)} />

        <div class="top-tools">
            <button type="button" class="tool-button" aria-label={theme.dark ? "切換成淺色" : "切換成深色"} onclick={theme.toggle} disabled={!store}>
                {#if theme.dark}<Sun class="size-5" aria-hidden="true" />{:else}<Moon class="size-5" aria-hidden="true" />{/if}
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
        class:covered={sheetOpen}
        role="timer"
        aria-live="off"
        aria-label="計時器：按住空白鍵或螢幕，放開開始，再按一下停止"
        onpointerdown={surfaceDown}
    >
        <span class="digits">{display}{#if plusTwo}<span class="plus">+</span>{/if}</span>
    </div>

    <div class="actions">
        {#if phase.name === "rest" && undoId && !shown}
            {@render undoButtons()}
        {:else if phase.name === "rest" && shown}
            <SolveButtons {store} solve={shown} ondelete={deleteSolve} />
        {/if}
    </div>

    <div class="bottom">
        {#if recent.length}
            <ol class="recent" aria-label="最近 {recent.length} 次成績">
                {#each recent as r (r.id)}
                    <li class:muted={r.trimmed}>{r.trimmed ? `(${r.text})` : r.text}</li>
                {/each}
            </ol>
        {/if}
        <section class="stats" aria-label="統計">
            {#each statCells as cell (cell.label)}
                <div class="stat">
                    <span class="stat-label">
                        {#if cell.href}
                            <a href={cell.href} class="stat-link" aria-label="看全部 {cell.value} 次成績">{cell.label}<ChevronRight class="size-3.5" aria-hidden="true" /></a>
                        {:else}
                            {cell.label}
                        {/if}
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
            {#if sheetStats}
                <div class="picked">
                    {#if undoId && !pickedId}
                        {@render undoButtons()}
                    {:else if picked}
                        <div class="picked-solve">
                            <span class="small-label">第 {picked.number} 次</span>
                            <span class="picked-time" class:long={formatSolve(picked.solve).length > 6}>{formatSolve(picked.solve)}</span>
                        </div>
                        <div class="picked-actions"><SolveButtons {store} solve={picked.solve} ondelete={deleteSolve} /></div>
                    {:else}
                        <span class="undo-note muted">還沒有成績</span>
                    {/if}
                </div>

                <table class="compare">
                    <thead>
                        <tr>
                            <th scope="col"><a href="/timer/results" class="all-solves" aria-label="看全部 {sheetStats.count} 次成績">共 {sheetStats.count} 次<ChevronRight class="size-3.5" aria-hidden="true" /></a></th>
                            <th scope="col">目前</th>
                            <th scope="col">最佳</th>
                            <th scope="col">下次要</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th scope="row">單次</th>
                            {@render singleCell("now", sheetStats.latest)}
                            {@render singleCell("best", sheetStats.best)}
                            <td class="target">{sheetStats.singleTarget}</td>
                        </tr>
                        {#each sheetStats.averages as a (a.n)}
                            <tr>
                                <th scope="row">ao{a.n}</th>
                                {#each ["now", "best"] as const as kind (kind)}
                                    {@const on = look.n === a.n && look.kind === kind && a.windows[kind] !== null}
                                    <td class={kind}>
                                        <button
                                            type="button"
                                            class:on
                                            aria-pressed={on}
                                            aria-label="{KIND_LABEL[kind]} ao{a.n} {formatResult(a[kind])}，看是哪幾次"
                                            disabled={a.windows[kind] === null}
                                            onclick={() => (look = { n: a.n, kind })}>{formatResult(a[kind])}</button
                                        >
                                    </td>
                                {/each}
                                <td class="target">{a.target}</td>
                            </tr>
                        {/each}
                    </tbody>
                </table>

                <div>
                    <p class="small-label" id="made-title">{sheetStats.title}</p>
                    <ol class="made" aria-labelledby="made-title">
                        {#each sheetStats.made as m (m.id)}
                            {@const on = !undoId && picked?.solve.id === m.id}
                            <li>
                                <button type="button" class:on class:muted={m.trimmed} aria-pressed={on} aria-label="第 {m.number} 次，{m.text}" onclick={() => pick(m.id)}
                                    >{m.trimmed ? `(${m.text})` : m.text}</button
                                >
                            </li>
                        {/each}
                    </ol>
                </div>
            {/if}
        </div>
    </dialog>
</div>

<style>
    .timer-page {
        position: relative;
        min-height: 100dvh;
        display: flex;
        flex-direction: column;
        padding: clamp(16px, 3vw, 32px) clamp(20px, 4vw, 48px) clamp(28px, 5vh, 56px);
        overflow: hidden;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
        touch-action: manipulation;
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
    .actions :global(button),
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

    .covered .digits {
        opacity: 0;
    }

    .digits {
        transition: opacity 0.15s;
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

    .stat-link {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    .stat-link::after {
        content: "";
        position: absolute;
        inset: -14px -16px -36px;
        border-radius: 10px;
    }

    .stat-link:hover {
        color: var(--ink);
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

        .picked {
            display: flex;
            min-height: 56px;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .picked-solve {
            display: grid;
            gap: 4px;
            white-space: nowrap;
        }

        .picked-actions {
            display: flex;
            margin-right: -12px;
        }

        .small-label,
        .compare thead th {
            font: 500 12px/16px var(--ui);
            letter-spacing: 0.04em;
            color: var(--muted);
        }

        .small-label {
            min-height: 16px;
            margin: 0;
        }

        .picked-time,
        .compare td,
        .made {
            font-family: var(--mono);
            font-variant-numeric: tabular-nums;
            letter-spacing: -0.04em;
            white-space: nowrap;
        }

        .picked-time {
            font-size: 28px;
            font-weight: 600;
            line-height: 34px;
        }

        .picked-time.long {
            font-size: clamp(19px, 6vw, 23px);
        }

        .compare {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
        }

        .compare th {
            padding: 0;
            text-align: left;
        }

        .compare thead th {
            width: 26%;
            padding: 0 8px 4px 0;
            text-align: right;
        }

        .compare thead th:first-child {
            width: 22%;
            text-align: left;
        }

        .all-solves {
            position: relative;
            display: inline-flex;
            align-items: center;
            gap: 2px;
            white-space: nowrap;
        }

        .all-solves::after {
            content: "";
            position: absolute;
            inset: -20px -12px -8px;
        }

        .compare tbody tr {
            border-top: 1px solid var(--line);
        }

        .compare tbody th {
            font: 500 14px/1 var(--ui);
            color: var(--muted);
        }

        .compare td {
            padding: 0;
            text-align: right;
            font-size: clamp(13px, 4vw, 15px);
            font-weight: 500;
        }

        .compare .now {
            font-size: clamp(14px, 4.5vw, 17px);
            font-weight: 600;
        }

        .compare .target {
            padding-right: 8px;
            color: var(--muted);
        }

        .compare button {
            width: 100%;
            height: 44px;
            padding-right: 8px;
            border-radius: 8px;
            text-align: right;
        }

        .made {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            align-content: start;
            min-height: 132px;
            margin: 6px -8px 0;
            font-size: clamp(12px, 3.7vw, 14px);
            font-weight: 500;
        }

        .made button {
            width: 100%;
            height: 44px;
            border-radius: 8px;
        }

        .compare button:focus-visible,
        .made button:focus-visible {
            outline-offset: -2px;
        }

        .compare button.on,
        .made button.on {
            background: var(--hover);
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
