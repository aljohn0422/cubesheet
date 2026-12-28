<script lang="ts">
    import { onMount, type Snippet } from "svelte";
    import type { Action } from "svelte/action";
    import { Eye, EyeOff, Pause, Play, RotateCcw, Shuffle, SkipForward, StepBack, StepForward } from "lucide-svelte";
    import CubeStage from "$lib/components/cross/cube-stage.svelte";
    import { Playback } from "$lib/components/cube/playback.svelte";
    import PairCube from "$lib/components/cross/pair-cube.svelte";
    import PairSwatch from "$lib/components/cross/pair-swatch.svelte";
    import { PAIRS, crossMask, pairName } from "$lib/cross/pairs";
    import {
        MIN_CROSS_STM,
        loadCrossSolver,
        loadXCrossSolver,
        solutionAlg,
        startAlg,
        type CrossSolution,
        type CrossSolutions,
        type XCross,
    } from "$lib/cross/solver";
    import { randomScramble333 } from "$lib/scrambles";

    const CAMERA_DISTANCE = 6.67;
    const MOSAIC = ["bg-soft", "bg-mute", "bg-divider/70", "bg-white"];
    const CELLS = PAIRS.map((pair) => ({
        pair,
        name: pairName(pair),
        mask: crossMask([pair]),
        mosaic: Array.from({ length: 36 }, (_, i) => MOSAIC[(pair.edge * 3 + i * 7 + Math.floor(i / 6) * 5) % MOSAIC.length]),
    }));
    const SCRAMBLE_PLACEHOLDER = "R2 U2 L U2 R' B2 L D2 R B2 D2 R2 F L R B D2 R' D L";

    let scramble = $state("");
    let solutions = $state.raw<CrossSolutions>();
    let xcross = $state.raw<XCross[]>();
    let picked = $state.raw<CrossSolution>();
    let shown = $state<number[]>([]);
    let revealed = $state<number[]>([]);
    let mounted = $state<number[]>([]);
    let failed = $state(false);
    let xcrossFailed = $state(false);
    let latest = 0;

    const mask = $derived(crossMask(PAIRS.filter((p) => shown.includes(p.edge))));
    const start = $derived(startAlg(scramble));
    const alg = $derived(picked && solutionAlg(picked));
    const crossDone = $derived(alg && `${start} ${alg}`);
    const pickedLabel = $derived.by(() => {
        if (!picked) return undefined;
        const at = solutions?.solutions.indexOf(picked) ?? -1;
        if (at >= 0) return `解法 ${at + 1} 做完後`;
        const row = xcross?.find((x) => x.solution === picked);
        return row && `${pairName(row.pair)} XCross 做完後`;
    });

    let stage = $state<HTMLElement>();
    let scrambleInView = $state(true);

    const motion = (): ScrollBehavior =>
        matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

    function showStage() {
        const box = stage?.getBoundingClientRect();
        if (!box || (box.top >= 0 && box.bottom <= innerHeight)) return;
        stage!.scrollIntoView({ block: "center", behavior: motion() });
    }

    function play(solution: CrossSolution, active: boolean, edge?: number) {
        if (active) playback.reset();
        else choose(solution, edge);
        showStage();
    }

    function nextFromBottom() {
        newScramble();
        scrollTo({ top: 0, behavior: motion() });
    }

    const watchScramble: Action = (node) => {
        const observer = new IntersectionObserver(([entry]) => (scrambleInView = entry.isIntersecting), {
            rootMargin: "-120px 0px 0px 0px",
        });
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    };

    const KEYS: Record<string, { onControl: boolean; run: () => void }> = {
        " ": { onControl: false, run: () => newScramble() },
        Enter: { onControl: false, run: () => playback.toggle() },
        ArrowLeft: { onControl: true, run: () => playback.step(-1) },
        ArrowRight: { onControl: true, run: () => playback.step(1) },
        ...Object.fromEntries(
            PAIRS.map((pair, i) => [String(i + 1), { onControl: true, run: () => reveal(pair.edge) }]),
        ),
    };

    function onkeydown(e: KeyboardEvent) {
        const key = KEYS[e.key];
        if (!key || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;
        if (!key.onControl && target?.closest("a, button, label")) return;
        e.preventDefault();
        key.run();
    }

    function choose(solution: CrossSolution, edge?: number) {
        picked = solution;
        revealed = [];
        if (edge !== undefined && !shown.includes(edge)) shown = [...shown, edge];
    }

    function reveal(edge: number) {
        if (!crossDone) return;
        revealed = revealed.includes(edge) ? revealed.filter((e) => e !== edge) : [...revealed, edge];
        if (!mounted.includes(edge)) mounted = [...mounted, edge];
    }

    async function newScramble() {
        const id = ++latest;
        try {
            let [next, solve] = await Promise.all([randomScramble333(), loadCrossSolver()]);
            if (id !== latest) return;
            let found = solve(next);
            while (found.stm < MIN_CROSS_STM) {
                next = await randomScramble333();
                if (id !== latest) return;
                found = solve(next);
            }
            scramble = next;
            solutions = found;
            xcross = undefined;
            choose(found.solutions[0]);
            failed = false;
        } catch {
            if (id === latest) failed = true;
            return;
        }
        try {
            const solveXCross = await loadXCrossSolver();
            if (id !== latest) return;
            xcross = solveXCross(scramble);
            xcrossFailed = false;
        } catch {
            if (id === latest) xcrossFailed = true;
        }
    }

    onMount(newScramble);

    const playback = new Playback();
    let viewport = $state(1024);
    const stageSize = $derived(Math.min(320, viewport - 40));
</script>

<svelte:window bind:innerWidth={viewport} {onkeydown} />

{#snippet pending(failed: boolean)}
    <p class="rounded-lg bg-soft px-4 py-3 text-sm text-fg-2">{failed ? "—" : "計算中…"}</p>
{/snippet}

{#snippet row(solution: CrossSolution, columns: string, lead: Snippet<[boolean]>, edge?: number)}
    {@const active = picked === solution}
    <li class="px-1 py-1">
        <button
            type="button"
            class="grid w-full {columns} items-baseline gap-2 rounded-lg px-2 py-2 text-left transition-colors {active
                ? 'bg-brand-soft text-brand-deep'
                : 'hover:bg-soft'}"
            aria-current={active ? "true" : undefined}
            onclick={() => play(solution, active, edge)}
        >
            {@render lead(active)}
            <span class="alg {active ? '' : 'text-fg-2'}">{solution.rotation}</span>
            <span class="alg min-w-0">{solution.moves}</span>
        </button>
    </li>
{/snippet}

<div class="flex items-center gap-3 rounded-lg bg-soft py-1.5 pl-4 pr-1.5" use:watchScramble>
    <p class="alg relative min-w-0 flex-1 py-1">
        {#if scramble}
            {scramble}
        {:else}
            <span class="invisible" aria-hidden="true">{SCRAMBLE_PLACEHOLDER}</span>
            <span class="absolute left-0 top-1 font-sans text-sm font-normal text-fg-2">
                {failed ? "沒有產生出打亂" : "產生打亂中…"}
            </span>
        {/if}
    </p>
    <button type="button" class="icon-button bg-white self-start" onclick={newScramble} aria-label="換一組" title="換一組">
        <Shuffle class="size-5" aria-hidden="true" />
    </button>
</div>
{#if failed}
    <p class="mt-2 text-sm text-fg-2" role="status">
        載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
    </p>
{/if}

<div class="mt-8 grid gap-8 xl:grid-cols-[21rem_minmax(0,1fr)] xl:items-start">
    <div bind:this={stage} class="flex flex-col items-center gap-3">
        <CubeStage
            {playback}
            setup={start}
            {alg}
            {mask}
            size={stageSize}
            distance={CAMERA_DISTANCE}
        />
        <div class="flex items-center gap-2" role="group" aria-label="播放控制">
            <button type="button" class="icon-button" aria-label="回到打亂，視角也重置" onclick={() => playback.reset()}>
                <RotateCcw class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="退一步"
                aria-disabled={playback.atStart}
                onclick={() => playback.step(-1)}
            >
                <StepBack class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button-brand w-14"
                aria-label={playback.playing ? "暫停" : "播放十字"}
                onclick={() => playback.toggle()}
            >
                {#if playback.playing}
                    <Pause class="size-5" fill="currentColor" aria-hidden="true" />
                {:else}
                    <Play class="size-5 translate-x-px" fill="currentColor" aria-hidden="true" />
                {/if}
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="進一步"
                aria-disabled={playback.atEnd}
                onclick={() => playback.step(1)}
            >
                <StepForward class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="跳到十字完成"
                title="跳到十字完成"
                aria-disabled={playback.atEnd}
                onclick={() => playback.finish()}
            >
                <SkipForward class="size-5" aria-hidden="true" />
            </button>
        </div>
        <div class="flex flex-wrap justify-center gap-1" role="group" aria-label="在方塊上亮出 F2L 的貼紙">
            {#each CELLS as { pair, name } (pair.edge)}
                <label class="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-2.5 transition-colors hover:bg-soft">
                    <input
                        type="checkbox"
                        class="size-5 cursor-pointer"
                        aria-label="在方塊上顯示{name}的貼紙"
                        bind:group={shown}
                        value={pair.edge}
                    />
                    <PairSwatch {pair} />
                </label>
            {/each}
        </div>
        <p class="hidden gap-x-3 text-xs leading-6 text-fg-2 [@media(hover:hover)_and_(pointer:fine)]:flex">
            {#each [["空白鍵", "換一組"], ["← →", "單步"], ["Enter", "播放"], ["1–4", "看答案"]] as [key, action] (key)}
                <span class="whitespace-nowrap"><kbd class="inline-code font-mono">{key}</kbd> {action}</span>
            {/each}
        </p>
    </div>

    <div class="flex min-w-0 flex-col gap-8">
        <div>
            <h2 class="mb-2 flex items-baseline justify-between gap-4 text-xl font-semibold leading-7 text-fg">
                最短十字
                {#if solutions}
                    <span class="badge">{solutions.stm} 步</span>
                {/if}
            </h2>
            {#if !solutions}
                {@render pending(failed)}
            {:else}
                <ol class="divide-y divide-divider rounded-xl border border-divider">
                    {#each solutions.solutions as solution, i (solutionAlg(solution))}
                        {#snippet number()}
                            <span class="text-xs font-semibold tabular-nums">{i + 1}</span>
                        {/snippet}
                        {@render row(solution, "grid-cols-[2rem_2.25rem_minmax(0,1fr)]", number)}
                    {/each}
                </ol>
            {/if}
        </div>

        <div>
            <h2 class="mb-2 flex items-baseline justify-between gap-4 text-xl font-semibold leading-7 text-fg">
                F2L
                {#if pickedLabel}
                    <span class="badge">{pickedLabel}</span>
                {/if}
            </h2>
            <p class="mb-3 text-sm text-fg-2">先猜十字做完後四組各在哪，再點格子對答案。</p>
            <div class="ruled-frame">
                <ul class="ruled-grid grid grid-cols-2 md:grid-cols-4">
                    {#each CELLS as { pair, name, mask: pairMask, mosaic } (pair.edge)}
                        {@const open = revealed.includes(pair.edge)}
                        {@const Icon = open ? EyeOff : Eye}
                        <li class="min-w-0">
                            <button
                                type="button"
                                class="flex min-h-11 w-full items-center gap-2.5 border-b border-divider px-3 text-fg-2 transition-colors -outline-offset-2 hover:bg-soft hover:text-fg aria-disabled:pointer-events-none"
                                aria-label="看{name}在十字做完後的位置"
                                aria-pressed={open}
                                aria-disabled={!crossDone}
                                onclick={() => reveal(pair.edge)}
                            >
                                <PairSwatch {pair} />
                                <Icon class="ml-auto size-5" aria-hidden="true" />
                            </button>
                            <div class="relative aspect-square overflow-hidden">
                                {#if mounted.includes(pair.edge) && crossDone}
                                    <PairCube setup={crossDone} mask={pairMask} distance={CAMERA_DISTANCE} />
                                {/if}
                                {#if !open}
                                    <button
                                        type="button"
                                        class="absolute inset-0 bg-white aria-disabled:cursor-default"
                                        tabindex="-1"
                                        aria-hidden="true"
                                        aria-disabled={!crossDone}
                                        onclick={() => reveal(pair.edge)}
                                    >
                                        <span class="absolute inset-0 grid scale-110 grid-cols-6 blur-sm">
                                            {#each mosaic as tone, i (i)}
                                                <span class={tone}></span>
                                            {/each}
                                        </span>
                                        {#if crossDone}
                                            <span class="absolute inset-0 grid place-items-center">
                                                <span class="rounded-full bg-white/85 px-2.5 text-xs font-medium leading-6 text-fg-2"
                                                    >點一下看答案</span
                                                >
                                            </span>
                                        {/if}
                                    </button>
                                {/if}
                            </div>
                        </li>
                    {/each}
                </ul>
            </div>
        </div>

        <div>
            <h2 class="mb-2 text-xl font-semibold leading-7 text-fg">XCross</h2>
            {#if !solutions || !xcross}
                {@render pending(failed || xcrossFailed)}
            {:else}
                <ol class="divide-y divide-divider rounded-xl border border-divider">
                    {#each xcross as { pair, stm, solution } (pair.edge)}
                        {@const extra = stm - solutions.stm}
                        {#snippet length(active: boolean)}
                            <span class="flex self-center"><PairSwatch {pair} /></span>
                            <span class="whitespace-nowrap text-sm tabular-nums">
                                {stm} 步
                                <span class="text-xs {active ? '' : 'text-fg-2'}" aria-hidden="true">+{extra}</span>
                                <span class="sr-only">，比十字多 {extra} 步</span>
                            </span>
                        {/snippet}
                        {@render row(solution, "grid-cols-[2.25rem_3.5rem_2.25rem_minmax(0,1fr)]", length, pair.edge)}
                    {/each}
                </ol>
            {/if}
        </div>
    </div>
</div>

<button
    type="button"
    class="icon-button-brand size-14 fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 shadow-float transition duration-200 ease-out motion-reduce:transition-none {scrambleInView
        ? 'pointer-events-none translate-y-3 opacity-0'
        : ''}"
    inert={scrambleInView}
    onclick={nextFromBottom}
    aria-label="換一組"
    title="換一組"
>
    <Shuffle class="size-6" aria-hidden="true" />
</button>
