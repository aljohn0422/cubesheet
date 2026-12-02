<script lang="ts">
    import { onMount } from "svelte";
    import { Eye, EyeOff, Pause, Play, RotateCcw, Shuffle, SkipForward, StepBack, StepForward } from "lucide-svelte";
    import CubeStage from "$lib/components/cross1/cube-stage.svelte";
    import PairCube from "$lib/components/cross1/pair-cube.svelte";
    import PairSwatch from "$lib/components/cross1/pair-swatch.svelte";
    import { PAIRS, crossMask, pairName } from "$lib/cross/pairs";
    import { MIN_CROSS_STM, loadCrossSolver, type CrossSolutions } from "$lib/cross/solver";

    const CAMERA_DISTANCE = 6.67;
    const MOSAIC = ["bg-divider", "bg-mute", "bg-line/60", "bg-soft"];
    const CELLS = PAIRS.map((pair) => ({
        pair,
        name: pairName(pair),
        mask: crossMask([pair]),
        mosaic: Array.from({ length: 36 }, (_, i) => MOSAIC[(pair.edge * 3 + i * 7 + Math.floor(i / 6) * 5) % MOSAIC.length]),
    }));
    const SCRAMBLE_PLACEHOLDER = "R2 U2 L U2 R' B2 L D2 R B2 D2 R2 F L R B D2 R' D L";

    let scramble = $state("");
    let solutions = $state<CrossSolutions>();
    let choice = $state(0);
    let shown = $state<number[]>([]);
    let revealed = $state<number[]>([]);
    let mounted = $state<number[]>([]);
    let failed = $state(false);
    let latest = 0;

    const mask = $derived(crossMask(PAIRS.filter((p) => shown.includes(p.edge))));
    const start = $derived(scramble ? `${scramble} z2` : "z2");
    const crossDone = $derived(solutions ? `${start} ${solutions.moves[choice]}` : undefined);

    function choose(i: number) {
        choice = i;
        revealed = [];
    }

    function reveal(edge: number) {
        if (!crossDone) return;
        revealed = revealed.includes(edge) ? revealed.filter((e) => e !== edge) : [...revealed, edge];
        if (!mounted.includes(edge)) mounted = [...mounted, edge];
    }

    async function newScramble() {
        const id = ++latest;
        try {
            const [{ randomScrambleForEvent }, solve] = await Promise.all([import("cubing/scramble"), loadCrossSolver()]);
            let next: string;
            let found: CrossSolutions;
            do {
                next = (await randomScrambleForEvent("333")).toString();
                if (id !== latest) return;
                found = solve(next);
            } while (found.stm < MIN_CROSS_STM);
            scramble = next;
            solutions = found;
            choose(0);
            failed = false;
        } catch {
            if (id === latest) failed = true;
        }
    }

    onMount(newScramble);

    let stage: CubeStage;
    let viewport = $state(1024);
    const stageSize = $derived(Math.min(320, viewport - 40));
    let playing = $state(false);
    let atStart = $state(true);
    let atEnd = $state(false);
</script>

<svelte:window bind:innerWidth={viewport} />

<div class="flex items-center gap-3 rounded-lg bg-soft py-1.5 pl-4 pr-1.5">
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
    <button type="button" class="button-outline self-start" onclick={newScramble}>
        <Shuffle class="size-4" aria-hidden="true" />
        換一組
    </button>
</div>
{#if failed}
    <p class="mt-2 text-sm text-fg-2" role="status">
        載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
    </p>
{/if}

<div class="mt-8 grid gap-8 xl:grid-cols-[21rem_minmax(0,1fr)] xl:items-start">
    <div class="flex flex-col items-center gap-3">
        <CubeStage
            bind:this={stage}
            bind:playing
            bind:atStart
            bind:atEnd
            setup={start}
            alg={solutions?.moves[choice]}
            {mask}
            size={stageSize}
            distance={CAMERA_DISTANCE}
        />
        <div class="flex items-center gap-2" role="group" aria-label="播放控制">
            <button type="button" class="icon-button" aria-label="回到打亂，視角也重置" onclick={() => stage.reset()}>
                <RotateCcw class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="退一步"
                aria-disabled={atStart}
                onclick={() => !atStart && stage.step(-1)}
            >
                <StepBack class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button-brand w-14"
                aria-label={playing ? "暫停" : "播放十字"}
                onclick={() => stage.toggle()}
            >
                {#if playing}
                    <Pause class="size-5" fill="currentColor" aria-hidden="true" />
                {:else}
                    <Play class="size-5 translate-x-px" fill="currentColor" aria-hidden="true" />
                {/if}
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="進一步"
                aria-disabled={atEnd}
                onclick={() => !atEnd && stage.step(1)}
            >
                <StepForward class="size-5" aria-hidden="true" />
            </button>
            <button
                type="button"
                class="icon-button"
                aria-label="跳到十字完成"
                title="跳到十字完成"
                aria-disabled={atEnd}
                onclick={() => !atEnd && stage.finish()}
            >
                <SkipForward class="size-5" aria-hidden="true" />
            </button>
        </div>
    </div>

    <div class="flex min-w-0 flex-col gap-8">
        <div>
            <h2 class="mb-2 flex items-baseline justify-between gap-4 text-xl font-semibold leading-7 text-fg">
                最短十字
                {#if solutions}
                    <span class="badge">{solutions.stm} 步・{solutions.moves.length} 種</span>
                {/if}
            </h2>
            {#if !solutions}
                <p class="rounded-lg bg-soft px-4 py-3 text-sm text-fg-2">{failed ? "—" : "計算中…"}</p>
            {:else}
                <ol class="max-h-[min(17rem,50dvh)] divide-y divide-divider overflow-auto overscroll-contain rounded-xl border border-divider">
                    {#each solutions.moves as moves, i (moves)}
                        {@const active = i === choice}
                        <li class="px-1 py-1">
                            <button
                                type="button"
                                class="grid w-full grid-cols-[2rem_minmax(0,1fr)] items-baseline gap-2 rounded-lg px-2 py-2 text-left transition-colors {active
                                    ? 'bg-brand-soft text-brand-deep'
                                    : 'hover:bg-soft'}"
                                aria-current={active ? "true" : undefined}
                                onclick={() => (active ? stage.reset() : choose(i))}
                            >
                                <span class="text-xs font-semibold tabular-nums">{i + 1}</span>
                                <span class="alg min-w-0">{moves}</span>
                            </button>
                        </li>
                    {/each}
                </ol>
            {/if}
        </div>

        <div>
            <h2 class="mb-2 text-xl font-semibold leading-7 text-fg">F2L</h2>
            <div class="ruled-frame">
                <ul class="ruled-grid grid grid-cols-2 md:grid-cols-4 xl:grid-cols-2">
                    {#each CELLS as { pair, name, mask: pairMask, mosaic } (pair.edge)}
                        {@const open = revealed.includes(pair.edge)}
                        {@const Icon = open ? EyeOff : Eye}
                        <li class="min-w-0">
                            <div class="flex items-center border-b border-divider">
                                <label class="flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 px-3">
                                    <input
                                        type="checkbox"
                                        class="size-5 cursor-pointer"
                                        aria-label="在方塊上顯示{name}的貼紙"
                                        bind:group={shown}
                                        value={pair.edge}
                                    />
                                    <PairSwatch {pair} />
                                </label>
                                <button
                                    type="button"
                                    class="icon-button mr-0.5 shrink-0 bg-transparent text-fg-2 -outline-offset-2 hover:bg-soft hover:text-fg"
                                    aria-label="看{name}在十字做完後的位置"
                                    aria-pressed={open}
                                    aria-disabled={!crossDone}
                                    onclick={() => reveal(pair.edge)}
                                >
                                    <Icon class="size-5" aria-hidden="true" />
                                </button>
                            </div>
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
                                    </button>
                                {/if}
                            </div>
                        </li>
                    {/each}
                </ul>
            </div>
        </div>
    </div>
</div>
