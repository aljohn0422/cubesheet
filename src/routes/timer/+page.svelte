<script lang="ts">
    import { beforeNavigate } from "$app/navigation";
    import { onMount, untrack } from "svelte";
    import { prefersReducedMotion } from "svelte/motion";
    import { fly } from "svelte/transition";
    import { ChartLine, ChevronDown, ChevronUp, House, LoaderCircle, Moon, RotateCw, Settings, Sun, Undo2 } from "lucide-svelte";
    import DrawnTick from "$lib/components/drawn-tick.svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import SessionMenu from "$lib/components/timer/session-menu.svelte";
    import SolveButtons from "$lib/components/timer/solve-buttons.svelte";
    import StatGrid from "$lib/components/timer/stat-grid.svelte";
    import SolveCamera from "$lib/components/timer/solve-camera.svelte";
    import SolveMoves from "$lib/components/timer/solve-moves.svelte";
    import BarColour from "$lib/components/timer/bar-colour.svelte";
    import TimerApp from "$lib/components/timer/timer-app.svelte";
    import { isNextScrambleKey, solveKey } from "$lib/timer/keys";
    import { tap } from "$lib/timer/haptics";
    import { elapsed, HOLD_MS, inspectingSince, inspectionText, REST, step, type Input, type Phase } from "$lib/timer/machine";
    import { eventOf, hasInspection, hasTurnCells, scrambleRoom } from "$lib/timer/events";
    import { spareScramble, tabEvent, tabScramble, tabShown } from "$lib/timer/pending";
    import { randomScramble, ScrambleQueue } from "$lib/scrambles";
    import type { EventId, Solve } from "$lib/timer/schema";
    import {
        averageTarget,
        formatMs,
        formatResult,
        formatSolve,
        NO_RECORDS,
        recordText,
        result,
        singleTarget,
        trimmedIndexes,
    } from "$lib/timer/stats";
    import type { Reading } from "$lib/timer/solver";
    import { slid, swipeOf, type SwipeAction } from "$lib/timer/swipe";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";
    import { ScrambleFollower, type TurnMark } from "$lib/timer/scramble-follower.svelte";
    import { ScreenAwake } from "$lib/timer/wake-lock";

    const KIND_LABEL = { now: "目前", best: "最佳" };

    let store = $state<TimerStore>();
    let loadFailed = $state(false);

    let phase = $state<Phase>(REST);
    let now = $state(0);
    let shownId = $state<string | null>(tabShown.read());
    $effect(() => tabShown.write(shownId));

    let scramble = $state<string | null>(null);
    let scrambleFailed = $state(false);
    const preparing = $derived(!scramble && !scrambleFailed);
    let scrambleSection = $state<HTMLElement>();
    let scrambleHeight = $state(0);
    const scrambleEnd = $derived(scrambleHeight + (scrambleSection?.offsetTop ?? 0));
    let event = $state<EventId>("333");
    const inspects = $derived(store?.prefs.inspection === true && hasInspection(event));

    const queues = new Map<EventId, ScrambleQueue>();

    function queue(): ScrambleQueue {
        const wanted = event;
        const made = queues.get(wanted) ?? new ScrambleQueue(() => randomScramble(wanted), spareScramble(wanted));
        queues.set(wanted, made);
        return made;
    }

    let menu = $state<SessionMenu>();
    let menuOpen = $state(false);

    let copyNote = $state<"" | "已複製" | "無法複製">("");
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    async function copyScramble() {
        if (!scramble) return;
        try {
            await navigator.clipboard.writeText(scramble);
            copyNote = "已複製";
        } catch {
            copyNote = "無法複製";
        }
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copyNote = ""), 1500);
    }

    let scrambleTurn = 0;

    const SCRAMBLE_LATE_MS = 20_000;

    type Way = -1 | 0 | 1;
    const TRAVEL_PX = 80;
    let way: Way = 0;
    let drag = $state.raw<{ text: string; x: number; held: boolean } | null>(null);

    const still = () => way === 0 || prefersReducedMotion.current;
    const arrive = () => (still() ? { duration: 0 } : { x: -way * TRAVEL_PX, delay: 90, duration: 200 });
    const leave = () => (still() ? { duration: 0 } : { x: way * TRAVEL_PX, duration: 120 });

    async function nextScramble(towards: Way = 0) {
        way = towards;
        const turn = ++scrambleTurn;
        scramble = null;
        tabScramble.write(null);
        const late = setTimeout(() => {
            if (turn === scrambleTurn) scrambleFailed = true;
        }, SCRAMBLE_LATE_MS);
        try {
            const next = await queue().take();
            if (turn !== scrambleTurn) return;
            scramble = next;
            tabScramble.write(next);
            scrambleFailed = false;
        } catch {
            if (turn === scrambleTurn) scrambleFailed = true;
        } finally {
            clearTimeout(late);
        }
    }

    function showScramble(text: string, towards: Way = 0) {
        way = towards;
        drag = null;
        scrambleTurn++;
        scramble = text;
        tabScramble.write(text);
        scrambleFailed = false;
    }

    type Done = { id: string; scramble: string } | null;
    type Displaced = { id: string; next: string | null } | null;
    let lastDone: Done = null;
    let displaced: Displaced = null;

    let skipped = $state.raw<{ scramble: string; done: Done; displaced: Displaced } | null>(null);

    function skipScramble() {
        if (!scramble) return;
        skipped = { scramble, done: lastDone, displaced };
        copyNote = "";
        lastDone = null;
        displaced = null;
        nextScramble(-1);
    }

    function undoSkip() {
        if (!skipped) return;
        showScramble(skipped.scramble, 1);
        lastDone = skipped.done;
        displaced = skipped.displaced;
        skipped = null;
    }

    function changeEvent(next: EventId) {
        if (next === event) return;
        event = next;
        skipped = lastDone = displaced = null;
        scrambleFailed = false;
        nextScramble();
        tabEvent.write(next);
    }

    $effect(() => {
        const next = store?.current?.event;
        if (next) untrack(() => changeEvent(next));
    });

    const follower = new ScrambleFollower();
    onMount(() => follower.listen());
    $effect(() => follower.follow(hasTurnCells(event) ? scramble : null));

    const theme = timerTheme(() => store);

    onMount(() => {
        sharedTimerStore().then((opened) => {
            store = opened.store;
            loadFailed = !opened.persistent;
            if (!scramble && opened.store.current?.event === event) nextScramble();
        });
        event = eventOf(tabEvent.read()) ?? "333";
        scramble = tabScramble.read();
        queue().prepare();
        return () => {
            scrambleTurn++;
        };
    });

    const FORGOTTEN_MS = 60_000;
    let frame = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    function loop() {
        cancelAnimationFrame(frame);
        clearTimeout(holdTimer);
        if (phase.name === "holding") {
            const since = phase.since;
            holdTimer = setTimeout(() => feed({ type: "tick", at: performance.now() }), Math.max(0, since + HOLD_MS - performance.now()));
        }
        if (!clocking(phase)) return;
        frame = requestAnimationFrame(() => {
            now = performance.now();
            if (phase.name === "inspecting" && now - phase.from > FORGOTTEN_MS) feed({ type: "abandon" });
            else loop();
        });
    }

    onMount(() => () => {
        cancelAnimationFrame(frame);
        clearTimeout(holdTimer);
        awake.release();
    });

    const awake = new ScreenAwake();

    let filming = $state(false);
    let camera = $state<SolveCamera>();
    let reading = $state.raw<Reading>({ state: "idle" });
    onMount(() => {
        filming = new URLSearchParams(location.search).has("camera");
    });

    function clocking(p: Phase) {
        return p.name === "running" || inspectingSince(p) !== null;
    }

    function visibilityChanged() {
        if (document.visibilityState === "visible" && clocking(phase)) awake.keep();
    }

    beforeNavigate(({ cancel, willUnload }) => {
        if (phase.name !== "running") return;
        if (willUnload || !confirm("還在計時。離開的話，這次的成績不會留下來。")) cancel();
    });

    function feed(input: Input) {
        if (!store) return;
        const was = phase;
        const next = step(phase, input);
        phase = next.phase;
        if (phase.name === "ready" || clocking(phase)) undoId = skipped = null;
        if (was.name === "holding" && next.phase.name === "ready" && touchHold) tap();
        if (next.finished !== undefined) {
            const solve = store.addSolve(scramble ?? "", next.finished.timeMs, next.finished.penalty);
            if (was.name === "running" && input.type === "press") camera?.finished(solve, was.start, input.at);
            shownId = solve.id;
            won = store.stats.records.single !== null;
            keysFrom = performance.now() + KEYS_REST_MS;
            lastDone = scramble ? { id: solve.id, scramble } : null;
            displaced = null;
            nextScramble();
        }
        if (phase.name === "running" && was.name !== "running" && event === "333") camera?.started(phase.start);
        if (!clocking(phase)) awake.release();
        else if (!clocking(was)) awake.keep();
        if (clocking(phase) && input.type === "release") now = input.at;
        loop();
    }

    const shown = $derived(store && shownId ? store.currentSolves.find((s) => s.id === shownId) : undefined);
    const busy = $derived(phase.name !== "rest");
    const inspected = $derived(inspectingSince(phase));
    const alone = $derived(phase.name === "ready" || clocking(phase));
    const display = $derived(
        inspected !== null
            ? inspectionText(now - inspected)
            : phase.name === "running"
              ? store?.prefs.hideTime
                  ? "—"
                  : formatMs(elapsed(phase, now))
              : phase.name === "ready"
              ? "0.00"
              : shown
                ? formatSolve(shown)
                : "0.00",
    );
    let won = $state(false);
    const records = $derived(store && shown && shown.id === store.last?.id ? store.stats.records : NO_RECORDS);
    const record = $derived(recordText(records));
    const golden = $derived(won && records.single !== null);

    const KEYS_REST_MS = 400;
    let keysFrom = 0;

    function useSolveKey(e: KeyboardEvent): boolean {
        const key = solveKey(e);
        if (!key || phase.name !== "rest" || e.timeStamp < keysFrom) return false;
        if (key === "undo") {
            if (!undoId) return false;
            undoDelete();
        } else {
            if (!store || !shown) return false;
            if (key === "delete") deleteSolve(shown.id);
            else store.togglePenalty(shown.id, key);
        }
        e.preventDefault();
        return true;
    }

    function isTyping(e: Event) {
        return e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]") !== null;
    }

    function isSpace(e: KeyboardEvent) {
        return e.code === "Space" || e.key === " ";
    }

    function onkeydown(e: KeyboardEvent) {
        if (phase.name === "running") {
            e.preventDefault();
            if (!e.repeat) feed({ type: "press", at: e.timeStamp });
            return;
        }
        if (sheetOpen) return;
        if (menuOpen) {
            if (e.key === "Escape") menu?.back();
            return;
        }
        if (isTyping(e)) return;
        if (e.key === "Escape") return feed({ type: "abandon" });
        if (useSolveKey(e)) return;
        if (isNextScrambleKey(e) && phase.name === "rest" && e.timeStamp >= keysFrom) return skipScramble();
        if (!isSpace(e) || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        if (e.repeat) return;
        touchHold = false;
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        pressSurface(e.timeStamp);
    }

    function pressSurface(at: number) {
        if (preparing && phase.name === "rest") return;
        const inspect = inspects && phase.name === "rest";
        if (inspect && at < keysFrom) return;
        feed({ type: "press", at, inspect });
    }

    function onkeyup(e: KeyboardEvent) {
        if (phase.name === "rest" && (sheetOpen || menuOpen || isTyping(e))) return;
        if (phase.name !== "stopping" && !isSpace(e)) return;
        e.preventDefault();
        feed({ type: "release", at: e.timeStamp });
    }

    let touchHold = false;

    type Slide = { id: number; from: "surface" | "button" | "sheet"; onScramble: boolean; x: number; y: number; at: number; moved: boolean };
    let slide: Slide | null = null;
    let narrow = $state(false);

    function slideDown(e: PointerEvent, from: Slide["from"]) {
        const free = !slide && e.pointerType === "touch" && (phase.name === "rest" || phase.name === "inspecting") && !menuOpen && e.timeStamp >= keysFrom;
        slide = free ? { id: e.pointerId, from, onScramble: from !== "sheet" && e.clientY < scrambleEnd, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false } : null;
    }

    function slideMove(e: PointerEvent) {
        if (!slide || e.pointerId !== slide.id) return;
        if (slide.moved) return follow(e);
        if (slide.from === "surface" && phase.name !== "touched" && (phase.name !== "holding" || e.timeStamp - slide.at >= HOLD_MS)) {
            slide = null;
            return;
        }
        if (!slid(e.clientX - slide.x, e.clientY - slide.y)) return;
        slide.moved = true;
        feed({ type: "cancel" });
        follow(e);
    }

    function follow(e: PointerEvent) {
        if (slide?.from === "sheet") {
            if (!sheetLeaving) sheetDrop = Math.max(0, e.clientY - slide.y);
        } else dragScramble(e);
    }

    function dragScramble(e: PointerEvent) {
        if (!slide?.onScramble || !scramble || phase.name !== "rest") return;
        drag = { text: scramble, x: Math.min(0, e.clientX - slide.x), held: true };
    }

    function dropScramble() {
        if (drag?.held) drag = { ...drag, x: 0, held: false };
    }

    function slideUp(e: PointerEvent) {
        if (!slide || e.pointerId !== slide.id) return;
        const { from, onScramble, moved, x, y } = slide;
        const swipe = moved ? swipeOf(e.clientX - x, e.clientY - y) : null;
        slide = null;
        if (from === "sheet" && swipe !== "down") settleSheet(sheetDrop);
        if (!onScramble || swipe !== "left") dropScramble();
        if (swipe && phase.name === "inspecting") return feed({ type: "abandon" });
        if (!swipe || !store || phase.name !== "rest") return;
        if (from === "sheet") {
            if (swipe === "down") closeSheet();
        } else if (onScramble && swipe === "left") {
            skipScramble();
        } else {
            act(store.prefs.swipes[swipe]);
        }
    }

    function act(action: SwipeAction) {
        if (action === "scramble") skipScramble();
        else if (action === "results") swipeSheetOpen();
        else if (action === "none" || !shown) return;
        else if (action === "delete") removeSolve(shown.id);
        else store?.togglePenalty(shown.id, action);
    }

    function letGo() {
        if (slide?.from === "sheet") settleSheet(sheetDrop);
        slide = null;
        dropScramble();
        feed({ type: "cancel" });
    }

    function surfaceDown(e: PointerEvent) {
        if (e.button !== 0 || menuOpen) return;
        const second = slide?.moved;
        if (second) dropScramble();
        slideDown(e, "surface");
        if (second) return;
        touchHold = e.pointerType === "touch" || e.pointerType === "pen";
        try {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {
            return pressSurface(e.timeStamp);
        }
        pressSurface(e.timeStamp);
    }

    function windowDown(e: PointerEvent) {
        if (phase.name === "running") feed({ type: "press", at: e.timeStamp });
    }

    let undoId = $state<string | null>(null);
    let undoShown = false;

    let timeMove = $state.raw<{ turn: number; to: "away" | "back" }>({ turn: 0, to: "back" });

    const slideTime = (to: "away" | "back") => (timeMove = { turn: timeMove.turn + 1, to });
    const timeArrives = () =>
        timeMove.turn === 0 || prefersReducedMotion.current ? { duration: 0 } : { x: timeMove.to === "back" ? -TRAVEL_PX : 0, delay: 90, duration: 200 };
    const timeLeaves = () => (prefersReducedMotion.current ? { duration: 0 } : { x: timeMove.to === "away" ? -TRAVEL_PX : 0, duration: 120 });

    function removeSolve(id: string) {
        if (!store) return;
        store.deleteSolve(id);
        undoShown = shownId === id;
        if (undoShown) {
            shownId = null;
            slideTime("away");
        }
        pickedId = null;
        undoId = id;
    }

    function deleteSolve(id: string) {
        removeSolve(id);
        if (lastDone?.id !== id) return;
        displaced = { id, next: scramble };
        showScramble(lastDone.scramble);
    }

    function undoDelete() {
        if (!store || !undoId) return;
        store.restoreSolve(undoId);
        if (undoShown) {
            shownId = undoId;
            slideTime("back");
        }
        pickedId = undoId;
        if (displaced?.id === undoId) {
            if (displaced.next) showScramble(displaced.next);
            else nextScramble();
            displaced = null;
        }
        undoId = null;
    }

    function changeSession() {
        shownId = null;
        undoId = null;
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
        const { best, ao5, ao12, bestAo5, bestAo12 } = store.stats;
        const averages = (
            [
                { n: 5, now: ao5, fastest: bestAo5 },
                { n: 12, now: ao12, fastest: bestAo12 },
            ] as const
        ).map(({ n, now, fastest }) => ({
            n,
            now,
            best: fastest?.average ?? null,
            windows: { now: results.length < n ? null : { start: results.length - n, end: results.length }, best: fastest },
            target: formatResult(averageTarget(results, n, fastest?.average ?? null)),
        }));
        const chosen = averages.find((a) => a.n === look.n)!;
        const range = chosen.windows[look.kind];
        const { start, end } = range ?? { start: Math.max(0, solves.length - look.n), end: solves.length };
        const trimmed = range ? trimmedIndexes(results.slice(start, end)) : new Set<number>();
        return {
            count: solves.length,
            long: [best, ...results.slice(start, end), ...averages.flatMap((a) => [a.now, a.best])].some((v) => typeof v === "number" && v >= 60000),
            latest: solves.at(-1),
            best: best === null ? undefined : solves[results.indexOf(best)],
            singleTarget: formatResult(singleTarget(best)),
            averages,
            title: range ? `${KIND_LABEL[look.kind]} ao${look.n}` : "",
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
        sheet?.focus();
        sheetOpen = true;
    }

    function swipeSheetOpen() {
        if (narrow) openSheet();
    }

    const SHEET_LEAVES_MS = 180;
    let sheetDrop = $state(0);
    let sheetLeaving = $state(false);

    function settleSheet(from: number) {
        sheetDrop = 0;
        if (from > 0 && !prefersReducedMotion.current) sheet?.animate({ translate: [`0 ${from}px`, "0 0"] }, { duration: 200, easing: "ease-out" });
    }

    async function closeSheet() {
        if (!sheet?.open || sheetLeaving) return;
        if (!prefersReducedMotion.current) {
            sheetLeaving = true;
            await sheet.animate({ translate: [`0 ${sheetDrop}px`, "0 100%"] }, { duration: SHEET_LEAVES_MS, easing: "ease-in", fill: "forwards" }).finished.catch(() => {});
        }
        sheet?.close();
    }

    function sheetCancelled(e: Event) {
        e.preventDefault();
        closeSheet();
    }

    function sheetClosed() {
        for (const move of sheet?.getAnimations() ?? []) move.cancel();
        sheetDrop = 0;
        sheetLeaving = false;
        sheetOpen = false;
        undoId = null;
    }

    function closeOnOutsideClick(node: HTMLDialogElement) {
        const onclick = (e: MouseEvent) => {
            if (e.target === node) closeSheet();
        };
        node.addEventListener("click", onclick);
        return { destroy: () => node.removeEventListener("click", onclick) };
    }

    onMount(() => {
        const wide = matchMedia("(min-width: 601px)");
        const changed = () => {
            narrow = !wide.matches;
            closeSheet();
        };
        changed();
        wide.addEventListener("change", changed);
        return () => wide.removeEventListener("change", changed);
    });

    const strip = $derived({ ao5: formatResult(store?.stats.ao5 ?? null), ao12: formatResult(store?.stats.ao12 ?? null) });
</script>

<TimerApp />
<BarColour dark={theme.dark} />

<svelte:document onvisibilitychange={visibilityChanged} />
<svelte:window {onkeydown} {onkeyup} onpointerdown={windowDown} onpointermove={slideMove} onpointerup={(e) => {
    slideUp(e);
    feed({ type: "release", at: e.timeStamp });
}} onpointercancel={letGo} onblur={letGo} />

{#snippet singleCell(kind: AverageKind, solve: Solve | undefined)}
    <td class={kind}>
        <button type="button" class="figure" aria-label="{KIND_LABEL[kind]}單次 {solve ? formatSolve(solve) : '—'}，選這一次" disabled={!solve} onclick={() => solve && pick(solve.id)}
            >{solve ? formatSolve(solve) : "—"}</button
        >
    </td>
{/snippet}

{#snippet undoButtons()}
    <button type="button" class="tool-button undo-button undo-delete" aria-label="已刪除，復原" aria-keyshortcuts="Control+Z Meta+Z" title="快捷鍵 Ctrl+Z 或 ⌘Z" onclick={undoDelete}>
        <Undo2 class="size-5" aria-hidden="true" />
    </button>
{/snippet}

{#snippet turns(text: string, marks: TurnMark[] = [])}
    <span class="turns" class:cells={hasTurnCells(event)}>
        {#if hasTurnCells(event)}
            {#each text.split(" ") as turn, i}
                {@const mark = marks[i]}
                <span class={["turn", mark?.state]}>{mark?.undo ?? turn}</span>
            {/each}
        {:else}{text}{/if}
    </span>
{/snippet}

<div
    class="timer-page timer-theme"
    class:busy
    class:alone
    class:preparing
    class:holding={phase.name === "holding"}
    class:ready={phase.name === "ready"}
    class:golden={golden && !alone}
    class:enlarged={theme.scrambleSize > 100}
    class:four-lines={theme.scrambleSize >= 150}
    data-theme={theme.name} data-font={theme.font} data-event={event}
    style:--scramble-scale={theme.scrambleSize / 100}
    style:--digits-scale={theme.timeSize / 100}
    style:--characters={display.length}
    style:--scramble-end="{scrambleEnd}px"
    role="presentation"
    onselectstart={(e) => isTyping(e) || e.preventDefault()}
    oncontextmenu={(e) => isTyping(e) || e.preventDefault()}
    ondragstart={(e) => e.preventDefault()}
>
    <header class="top">
        <SessionMenu {store} bind:this={menu} bind:open={menuOpen} counted onchange={changeSession} />

        <div class="top-tools">
            <a href="/timer/results?view=chart" class="tool-button to-charts" aria-label="看圖表"><ChartLine class="size-5" aria-hidden="true" /></a>
            <button type="button" class="tool-button" aria-label={theme.dark ? "切換成淺色" : "切換成深色"} onclick={() => theme.toggle()} disabled={!store}>
                {#if theme.dark}<Sun class="size-5" aria-hidden="true" />{:else}<Moon class="size-5" aria-hidden="true" />{/if}
            </button>
            <a href="/timer/settings" class="tool-button" aria-label="設定"><Settings class="size-5" aria-hidden="true" /></a>
            <a href="/" class="tool-button" aria-label="回筆記首頁"><House class="size-5" aria-hidden="true" /></a>
        </div>
    </header>

    {#if store?.saveFailed || loadFailed}
        <p class="warning" role="alert">{loadFailed ? "讀不到成績紀錄，這次的成績不會被儲存。" : "成績沒有存起來，請確認瀏覽器允許儲存資料。"}</p>
    {/if}

    <section class="scramble" aria-label="打亂" bind:this={scrambleSection} bind:offsetHeight={scrambleHeight}>
        {#if scrambleFailed}
            <p class="scramble-text muted">打亂載入失敗。<a href="/timer" data-sveltekit-reload class="underline">重新整理</a></p>
        {:else}
            <div class="scramble-box">
                <p class="scramble-text invisible" aria-hidden="true">{@render turns(scrambleRoom(event))}</p>
                {#each scramble ? [scramble] : [] as text (text)}
                    {@const dragged = drag?.text === text ? drag : null}
                    <button
                        type="button"
                        class="scramble-text copy"
                        class:noted={copyNote}
                        class:held={dragged?.held}
                        style:translate={dragged ? `${dragged.x}px` : null}
                        title="點一下複製"
                        aria-label="複製打亂 {text}"
                        onpointerdown={(e) => slideDown(e, "button")}
                        onclick={copyScramble}
                        in:fly={arrive()}
                        out:fly={leave()}
                    >
                        {@render turns(text, text === scramble ? follower.marks : [])}
                        {#if copyNote}
                            <span class="copy-note" aria-hidden="true">
                                {#if copyNote === "已複製"}<DrawnTick size={22} />{/if}{copyNote}
                            </span>
                        {/if}
                    </button>
                {/each}
                {#if !scramble}
                    <p class="loader"><LoaderCircle class="size-8" aria-hidden="true" /><span class="sr-only">打亂準備中</span></p>
                {/if}
            </div>
        {/if}
        <div class="scramble-tools">
            <button type="button" class="tool-button small refresh" aria-label="下一個打亂" aria-keyshortcuts="N" title="快捷鍵 N" onclick={skipScramble} disabled={!scramble}>
                <RotateCw class="size-4" aria-hidden="true" />
            </button>
            <span class="sr-only" aria-live="polite">{copyNote}</span>
            {#if skipped}
                <button type="button" class="tool-button small undo-button unskip" aria-label="復原上一個打亂" onclick={undoSkip}>
                    <Undo2 class="size-4" aria-hidden="true" />
                </button>
            {/if}
        </div>
    </section>

    <div
        class="surface"
        class:covered={sheetOpen && !sheetLeaving}
        role="timer"
        aria-live="off"
        aria-label={preparing && !busy ? "計時器：打亂準備中，還不能開始" : inspects ? "計時器：按一下空白鍵或螢幕開始觀察，再按住，放開開始，再按一下停止" : "計時器：按住空白鍵或螢幕，放開開始，再按一下停止"}
        onpointerdown={surfaceDown}
    >
        {#key timeMove.turn}
            <span class="digits" in:fly={timeArrives()} out:fly={timeLeaves()}><BigTime text={display} /></span>
        {/key}
    </div>

    <p class="record" class:covered={sheetOpen && !sheetLeaving} aria-live="polite">{record}</p>

    <div class="actions" class:undo={undoId && !shown} class:below={record !== ""} inert={busy}>
        {#if undoId && !shown}
            {@render undoButtons()}
        {:else if shown}
            <SolveButtons {store} solve={shown} ondelete={deleteSolve} />
        {/if}
    </div>

    {#if filming}
        <SolveCamera bind:this={camera} {busy} bind:reading />
        {#if !busy && shown && shown.id === store?.last?.id}<SolveMoves {reading} timeMs={shown.timeMs} scramble={shown.scramble} />{/if}
    {/if}

    <div class="bottom">
        <StatGrid stats={store?.stats} />
    </div>

    <button type="button" class="strip" onpointerdown={(e) => slideDown(e, "button")} aria-haspopup="dialog" aria-label="成績：ao5 {strip.ao5}，ao12 {strip.ao12}" onclick={openSheet} disabled={!store}>
        <span><span class="strip-label">ao5</span> {strip.ao5}</span>
        <span><span class="strip-label">ao12</span> {strip.ao12}</span>
        <span class="muted"><ChevronUp class="size-4" aria-hidden="true" /></span>
    </button>

    <dialog class="sheet" tabindex="-1" aria-label="成績" bind:this={sheet} style:translate={sheetDrop ? `0 ${sheetDrop}px` : null} use:closeOnOutsideClick oncancel={sheetCancelled} onclose={sheetClosed}>
        <div class="sheet-body">
            <div class="sheet-top" role="presentation" onpointerdown={(e) => slideDown(e, "sheet")}>
                {#if sheetStats?.count}
                    <a href="/timer/results" class="text-button sheet-link">總覽</a>
                    <a href="/timer/results?view=chart" class="text-button sheet-link">圖表</a>
                {/if}
                <button type="button" class="tool-button sheet-close" aria-label="收起成績" onclick={closeSheet}>
                    <ChevronDown class="size-5" aria-hidden="true" />
                </button>
            </div>
            {#if sheetStats}
                <div class="picked">
                    {#if undoId && !pickedId}
                        {@render undoButtons()}
                    {:else if picked}
                        <div class="picked-solve">
                            <span class="small-label">第 {picked.number} 次</span>
                            <span class="picked-time" class:long={formatSolve(picked.solve).length > 6}><BigTime text={formatSolve(picked.solve)} /></span>
                        </div>
                        <div class="picked-actions"><SolveButtons {store} solve={picked.solve} ondelete={deleteSolve} /></div>
                    {:else}
                        <span class="undo-note muted">還沒有成績</span>
                    {/if}
                </div>

                <div class="figures" class:long={sheetStats.long}>
                    <table>
                        <thead>
                            <tr>
                                <td></td>
                                <th scope="col">單次</th>
                                {#each sheetStats.averages as a (a.n)}<th scope="col">ao{a.n}</th>{/each}
                            </tr>
                        </thead>
                        <tbody>
                            {#each ["now", "best"] as const as kind (kind)}
                                <tr>
                                    <th scope="row">{KIND_LABEL[kind]}</th>
                                    {@render singleCell(kind, kind === "now" ? sheetStats.latest : sheetStats.best)}
                                    {#each sheetStats.averages as a (a.n)}
                                        {@const on = look.n === a.n && look.kind === kind && a.windows[kind] !== null}
                                        <td class={kind}>
                                            <button
                                                type="button"
                                                class="figure"
                                                class:on
                                                aria-pressed={on}
                                                aria-label="{KIND_LABEL[kind]} ao{a.n} {formatResult(a[kind])}，看是哪幾次"
                                                disabled={a.windows[kind] === null}
                                                onclick={() => (look = { n: a.n, kind })}>{formatResult(a[kind])}</button
                                            >
                                        </td>
                                    {/each}
                                </tr>
                            {/each}
                            <tr class="muted">
                                <th scope="row">下次要</th>
                                <td>{sheetStats.singleTarget}</td>
                                {#each sheetStats.averages as a (a.n)}<td>{a.target}</td>{/each}
                            </tr>
                        </tbody>
                    </table>

                    <p class="small-label" id="made-title">{sheetStats.title}</p>
                    <ol class="made" aria-labelledby="made-title">
                        {#each sheetStats.made as m (m.id)}
                            {@const on = !undoId && picked?.solve.id === m.id}
                            <li>
                                <button type="button" class="figure" class:on class:muted={m.trimmed} aria-pressed={on} aria-label="第 {m.number} 次，{m.text}" onclick={() => pick(m.id)}
                                    >{#if m.trimmed}<span class="open">(</span>{m.text}){:else}{m.text}{/if}</button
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
        --scramble-base: clamp(17px, 1.9vw, 24px);
        --columns: 11;
        --digits-base: clamp(72px, 12.5vw, 196px);
        --digits-limit: 28dvh;
        --digits: min(var(--digits-base) * var(--digits-scale), (100vw - 40px) / (var(--characters) * 0.66), var(--digits-limit));
        --drop: max(0px, var(--scramble-end) + 12px + var(--digits) / 2 - 50dvh);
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

    .golden::before {
        content: "";
        position: absolute;
        top: 50%;
        left: 50%;
        width: max(640px, 90vw);
        height: max(460px, 84vh);
        margin: calc(max(460px, 84vh) / -2) 0 0 calc(max(640px, 90vw) / -2);
        background: radial-gradient(closest-side, rgb(244 190 72 / 0.2), transparent);
        pointer-events: none;
        animation: glow 1.1s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .top,
    .scramble,
    .record,
    .actions,
    .bottom,
    .strip,
    .warning {
        transition: opacity 0.32s ease-out;
    }

    .alone :is(.top, .scramble, .record, .actions, .bottom, .strip, .warning) {
        opacity: 0;
        transition-duration: 0.2s;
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
        font-size: 0.8125rem;
        color: var(--danger);
    }

    .scramble {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        margin-top: clamp(16px, 4vh, 48px);
    }

    .scramble-box {
        display: grid;
        grid-template-columns: minmax(0, max-content);
        justify-items: center;
        align-items: start;
        max-width: 100%;
    }

    .scramble-box > * {
        grid-area: 1 / 1;
    }

    .loader {
        align-self: center;
        color: var(--ink);
        animation: appear 0.2s 0.3s backwards;
    }

    .loader :global(svg) {
        animation: spin 1s linear infinite;
    }

    .preparing:not(.busy) .surface {
        cursor: progress;
    }

    [data-event="sq1"],
    [data-event^="444"] {
        --fit: 0.9;
        --measure: 32em;
    }

    [data-event^="555"] {
        --fit: 0.85;
        --measure: 38em;
    }

    [data-event="666"] {
        --fit: 0.75;
        --measure: 44em;
    }

    [data-event="777"] {
        --fit: 0.7;
        --measure: 48em;
    }

    [data-event="minx"] {
        --fit: 0.75;
        --measure: none;
        --widest: calc((100vw - 40px) / 29);
    }

    [data-event="minx"][data-font="google"] {
        --widest: calc((100vw - 40px) / 25.6);
    }

    [data-event="minx"] .scramble-text {
        text-align: left;
        white-space: pre-line;
    }

    .scramble-text {
        max-width: var(--measure, 26em);
        min-height: 3.2em;
        margin: 0;
        padding: 0;
        text-align: center;
        font: 500 clamp(var(--least, 0px), var(--scramble-base) * var(--scramble-scale) * var(--fit, 1), var(--widest, 100vw)) / 1.6 var(--mono);
        letter-spacing: calc(-0.04em * var(--tight));
        word-spacing: 0.05em;
        text-wrap: balance;
    }

    .copy {
        position: relative;
        align-self: start;
        border-radius: 8px;
        cursor: copy;
        transition: translate 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .held {
        transition: none;
    }

    .turns {
        display: block;
        transition: opacity 0.2s ease-out;
    }

    .cells {
        isolation: isolate;
        display: grid;
        grid-template-columns: repeat(auto-fill, 2ch);
        column-gap: 0.8ch;
        width: calc(var(--columns) * 2.8ch - 0.75ch);
        max-width: 100%;
        text-align: left;
        white-space: nowrap;
    }

    .turn {
        position: relative;
        transition: color 0.15s;
    }

    .turn::after {
        content: "";
        position: absolute;
        right: 0.15ch;
        bottom: 0.1em;
        left: 0.15ch;
        height: 2px;
        border-radius: 1px;
        background: var(--go);
        transform: scaleX(0);
        transform-origin: left;
        transition: transform 0.15s ease-out;
    }

    .done {
        color: var(--muted);
    }

    .done::after {
        transform: none;
    }

    .half::after {
        transform: scaleX(0.5);
    }

    .wrong {
        color: var(--bg);
        transition: none;
    }

    .wrong::after {
        inset: 0.12em -0.25ch;
        z-index: -1;
        height: auto;
        border-radius: 5px;
        background: var(--wait);
        transform: none;
        transition: none;
    }

    .noted .turns {
        opacity: 0.12;
        transition-duration: 0.1s;
    }

    .copy-note {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font: 600 1.125rem/1.5 var(--ui);
        letter-spacing: 0;
        word-spacing: 0;
        white-space: nowrap;
        animation: note-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .scramble-tools {
        position: relative;
        display: flex;
        flex: none;
        width: 44px;
        height: 44px;
        align-items: center;
        justify-content: center;
    }


    .undo-button {
        color: var(--ink);
        animation: appear 0.2s;
    }

    .refresh:disabled {
        visibility: hidden;
        transition: visibility 0s 0.3s;
    }

    @media (hover: hover) and (pointer: fine) {
        .unskip {
            position: absolute;
            left: 100%;
        }
    }

    @media not ((hover: hover) and (pointer: fine)) {
        .refresh {
            position: absolute;
            clip-path: inset(50%);
        }
    }

    .copy,
    .strip,
    .sheet-top {
        touch-action: none;
    }

    .small {
        width: 44px;
        height: 44px;
    }

    .surface {
        position: absolute;
        inset: 0;
        z-index: 0;
        padding-top: calc(var(--drop) * 2);
        display: grid;
        place-content: center;
        justify-items: center;
        cursor: pointer;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
        color: var(--ink);
        transition: color 0.06s linear;
    }

    .golden .surface {
        color: var(--best);
    }

    .holding .surface {
        color: var(--wait);
    }

    .ready .surface {
        color: var(--go);
    }

    .golden .digits {
        animation: win 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
    }

    .preparing:not(.busy) .digits {
        opacity: 0.25;
        transition-delay: 0.3s;
    }

    .covered .digits,
    .record.covered {
        opacity: 0;
    }

    .record {
        position: absolute;
        right: 0;
        top: calc(50% + var(--drop) + var(--digits) / 2 + 16px);
        left: 0;
        margin: 0;
        text-align: center;
        font: 500 clamp(15px, 1.3vw, 18px) / 1.5rem var(--ui);
        color: var(--best);
        pointer-events: none;
    }

    .digits {
        grid-area: 1 / 1;
        transition: opacity 0.15s;
        font: 500 var(--digits) / 1 var(--mono);
        font-variant-numeric: tabular-nums;
        margin-left: -0.06em;
        letter-spacing: calc(-0.06em * var(--tight));
        white-space: nowrap;
    }

    .actions {
        position: absolute;
        left: 0;
        right: 0;
        top: calc(50% + var(--drop) + var(--digits) / 2 + 16px);
        min-height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
    }

    .actions.below {
        margin-top: 32px;
    }

    .bottom {
        width: 100%;
        margin: auto auto 0;
        padding-top: clamp(16px, 4vh, 40px);
    }

    .undo-note {
        padding: 0 4px;
        font-size: 0.9375rem;
    }

    .busy .top :global(*),
    .busy .scramble *,
    .busy .bottom,
    .busy .bottom :global(*),
    .busy .strip {
        pointer-events: none;
    }

    .strip,
    .sheet {
        display: none;
    }

    @media (max-width: 600px) {
        .timer-page {
            --scramble-base: clamp(17px, 5.1vw, 20px);
            --digits-base: clamp(44px, 14vw, 56px);
        }

        .timer-page:is([data-event="333"], [data-event="333oh"]) {
            --scramble-base: min(20px, (100vw - 41px) / 21.4);
        }

        .timer-page[data-font="google"]:is([data-event="333"], [data-event="333oh"]) {
            --scramble-base: min(20px, (100vw - 41px) / 18.2);
        }

        .enlarged {
            --columns: 7;
        }

        [data-event^="555"] {
            --widest: 3dvh;
        }

        [data-event="666"] {
            --widest: 2.5dvh;
        }

        [data-event="777"] {
            --widest: 2.2dvh;
        }

        .scramble-text {
            min-height: 4.65em;
            line-height: 1.55;
        }

        .four-lines .scramble-text {
            min-height: 6.2em;
        }

        .actions:not(.undo),
        .bottom,
        .to-charts {
            display: none;
        }

        .strip {
            position: absolute;
            bottom: max(20px, env(safe-area-inset-bottom));
            left: 50%;
            z-index: 1;
            display: inline-flex;
            align-items: center;
            gap: 20px;
            min-height: 44px;
            padding: 0 14px;
            transform: translateX(-50%);
            border-radius: 10px;
            font: 500 1rem/1 var(--mono);
            font-variant-numeric: tabular-nums;
            letter-spacing: calc(-0.04em * var(--tight));
            white-space: nowrap;
        }

        .strip-label {
            margin-right: 4px;
            font: 400 0.875rem/1 var(--ui);
            letter-spacing: 0;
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

        .sheet:focus {
            outline: none;
        }

        .sheet::backdrop {
            background: transparent;
        }

        .sheet-body {
            display: flex;
            flex-direction: column;
            padding: 12px 20px max(28px, env(safe-area-inset-bottom));
        }

        .sheet-top {
            display: flex;
            min-height: 44px;
            margin: 0 -10px 16px;
        }

        .sheet-link {
            display: inline-flex;
            align-items: center;
            font-size: 1rem;
        }

        .sheet-close {
            margin: 0 -2px 0 auto;
        }

        .picked {
            display: flex;
            min-height: 64px;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .picked .undo-note {
            padding: 0;
        }

        .picked > button {
            margin-left: auto;
            margin-right: -10px;
        }

        .picked-solve {
            display: grid;
            white-space: nowrap;
        }

        .picked-actions {
            display: flex;
            align-self: flex-end;
            margin-right: -12px;
        }

        .small-label,
        .figures th {
            font: 500 0.8125rem/1.125rem var(--ui);
            letter-spacing: 0;
            color: var(--muted);
            text-align: left;
            white-space: nowrap;
        }

        .small-label {
            min-height: 18px;
            margin: 0;
        }

        .picked-time,
        .figures {
            font-family: var(--mono);
            font-variant-numeric: tabular-nums;
            letter-spacing: calc(-0.05em * var(--tight));
            white-space: nowrap;
        }

        .picked-time {
            font-size: 1.75rem;
            font-weight: 500;
            line-height: 2.5rem;
            letter-spacing: calc(-0.06em * var(--tight));
        }

        .picked-time.long {
            font-size: clamp(21px, 6.4vw, 25px);
        }

        .figures {
            --track: 3.0625rem;
            position: relative;
            z-index: 0;
            margin-top: 20px;
            font-size: 0.9375rem;
            font-weight: 500;
        }

        .figures.long {
            --track: 3.75rem;
            font-size: 0.875rem;
        }

        .figures table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
        }

        .figures :is(th, td) {
            padding: 0;
        }

        .figures thead :last-child {
            width: var(--track);
        }

        .figures tbody :is(th, td) {
            height: 40px;
        }

        .figures .best {
            font-weight: 600;
            color: var(--best);
        }

        .figures .best :disabled {
            font-weight: 500;
            color: var(--muted);
        }

        .figures .small-label {
            margin-top: 24px;
        }

        .made {
            display: grid;
            grid-template-columns: repeat(4, var(--track));
            justify-content: space-between;
            align-content: start;
            min-height: 120px;
            margin: 4px 0 0;
        }

        .figure {
            position: relative;
            width: var(--track);
            height: 40px;
            text-align: left;
        }

        .figure::before {
            content: "";
            position: absolute;
            inset: 2px -14px 2px -10px;
            z-index: -1;
            border-radius: 8px;
        }

        .figure.on::before {
            background: var(--hover);
        }

        .figure:focus-visible {
            outline: none;
        }

        .figure:focus-visible::before {
            outline: 2px solid var(--focus);
            outline-offset: -2px;
        }

        .open {
            position: absolute;
            right: 100%;
        }
    }

    @media (max-width: 359px) {
        .figures.long {
            font-size: 0.8125rem;
        }
    }

    @media (min-width: 601px) and (min-height: 700px) and (pointer: coarse) {
        .timer-page {
            --scramble-base: clamp(24px, 3.9vw, 32px);
        }
    }

    @media (min-width: 601px) and (max-height: 500px) {
        .timer-page {
            --columns: 21;
            --scramble-base: 15px;
            --least: 12px;
            --digits-base: 72px;
            --digits-limit: 22dvh;
        }

        .scramble {
            flex-direction: row;
            justify-content: center;
            margin-top: 8px;
        }

        .scramble-text {
            max-width: 880px;
            min-height: 0;
        }

        .record {
            top: auto;
            bottom: calc(50% + 36px);
            font-size: 0.8125rem;
        }

        .actions.below {
            margin-top: 0;
        }

        .bottom {
            margin-bottom: -20px;
        }
    }

    @keyframes spin {
        to {
            transform: rotate(1turn);
        }
    }

    @keyframes note-in {
        from {
            opacity: 0;
            transform: scale(0.9);
        }
    }

    @keyframes appear {
        from {
            opacity: 0;
        }
    }

    @keyframes sheet-up {
        from {
            transform: translateY(100%);
        }
    }

    @keyframes win {
        from {
            transform: scale(0.94);
            filter: brightness(1.8);
        }
    }

    @keyframes glow {
        from {
            opacity: 0;
            transform: scale(0.5);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .loader :global(svg),
        .copy-note,
        .undo-button,
        .golden::before,
        .golden .digits,
        .sheet[open] {
            animation: none;
        }

        .copy {
            transition: none;
        }
    }
</style>
