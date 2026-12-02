<script lang="ts">
    import { onMount } from "svelte";
    import { Pause, Play, RotateCcw, Shuffle, SkipForward, StepBack, StepForward } from "lucide-svelte";
    import CubeStage from "$lib/components/cross1/cube-stage.svelte";
    import PairSwatch from "$lib/components/cross1/pair-swatch.svelte";
    import { PAIRS, crossMask } from "$lib/cross/pairs";
    import { MIN_CROSS_STM, loadCrossSolver, type CrossSolutions } from "$lib/cross/solver";

    const SCRAMBLE_PLACEHOLDER = "R2 U2 L U2 R' B2 L D2 R B2 D2 R2 F L R B D2 R' D L";

    let scramble = $state("");
    let solutions = $state<CrossSolutions>();
    let choice = $state(0);
    let shown = $state<number[]>([]);
    let failed = $state(false);
    let latest = 0;

    const mask = $derived(crossMask(PAIRS.filter((p) => shown.includes(p.edge))));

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
            choice = 0;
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
            setup={scramble ? `${scramble} z2` : "z2"}
            alg={solutions?.moves[choice]}
            {mask}
            size={stageSize}
            distance={6.67}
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
                                onclick={() => (active ? stage.reset() : (choice = i))}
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
            <h2 class="mb-2 text-xl font-semibold leading-7 text-fg">貼紙</h2>
            <div class="flex flex-wrap gap-2" role="group" aria-label="顯示哪幾組 F2L 的貼紙">
                {#each PAIRS as pair (pair.edge)}
                    <label
                        class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-divider px-3 transition-colors hover:bg-soft"
                    >
                        <input
                            type="checkbox"
                            class="size-5 cursor-pointer"
                            bind:group={shown}
                            value={pair.edge}
                        />
                        <PairSwatch {pair} />
                    </label>
                {/each}
            </div>
        </div>
    </div>
</div>
