<script lang="ts">
    import { Pause, Play, RotateCcw, SkipBack, SkipForward, StepBack, StepForward } from "lucide-svelte";
    import { crossMask, pairColors, type CrossExample, type CrossStep } from "$lib/data/cross-plus-one";
    import CubeStage from "./cube-stage.svelte";

    let { example }: { example: CrossExample } = $props();

    const segments = $derived<CrossStep[]>([
        ...(example.inspection
            ? [{ moves: example.inspection, label: "觀察", stm: 0, pairs: [] }]
            : []),
        example.cross,
        ...example.f2l,
        ...example.rest,
    ]);
    const restStart = $derived(segments.length - example.rest.length);
    const hasStickers = (s: CrossStep) => s.pairs.length > 0 || s.stage === "oll" || s.stage === "pll";
    let index = $state(0);
    let hidden = $state<Set<number>>(new Set());
    $effect(() => {
        example.id;
        index = 0;
        hidden = new Set([...segments.keys()].filter((i) => i >= restStart));
    });

    const visible = $derived(segments.filter((_, i) => !hidden.has(i)));
    const lastLayer = $derived(
        visible.some((s) => s.stage === "pll") ? "-" : visible.some((s) => s.stage === "oll") ? "O" : "I",
    );
    const mask = $derived(crossMask(visible.flatMap((s) => s.pairs), lastLayer));
    function toggle(i: number) {
        const next = new Set(hidden);
        if (!next.delete(i)) next.add(i);
        hidden = next;
    }

    const setup = $derived([example.scramble, ...segments.slice(0, index).map((s) => s.moves)].join(" "));

    let stage: CubeStage;
    let viewport = $state(1024);
    const stageSize = $derived(Math.min(320, viewport - 40));
    let playing = $state(false);
    let atStart = $state(true);
    let atEnd = $state(false);

</script>

<svelte:window bind:innerWidth={viewport} />

<div class="grid gap-8 xl:grid-cols-[21rem_minmax(0,1fr)] xl:items-start">
    <div class="flex flex-col items-center gap-3">
        <CubeStage bind:this={stage} bind:playing bind:atStart bind:atEnd {setup} alg={segments[index]?.moves} {mask} size={stageSize} />
        <div class="flex items-center gap-2" role="group" aria-label="播放控制">
            <button type="button" class="icon-button" aria-label="回到這一步驟開頭，視角也重置" onclick={() => stage.reset()}>
                <RotateCcw class="size-5" aria-hidden="true" />
            </button>
            <span class="mx-0.5 h-6 w-px bg-divider" aria-hidden="true"></span>
            <button
                type="button"
                class="icon-button"
                aria-label="上一步驟"
                aria-disabled={index === 0}
                onclick={() => index > 0 && index--}
            >
                <SkipBack class="size-5" aria-hidden="true" />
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
                aria-label={playing ? "暫停" : "播放這一步驟"}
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
                aria-label="下一步驟"
                aria-disabled={index === segments.length - 1}
                onclick={() => index < segments.length - 1 && index++}
            >
                <SkipForward class="size-5" aria-hidden="true" />
            </button>
        </div>
        <p class="text-xs tabular-nums text-fg-2">
            第 {index + 1} 步驟，共 {segments.length} 步驟（{segments[index]?.label}）
        </p>
    </div>

    <div>
        <p class="flex justify-end px-1 pb-1 text-xs font-semibold text-fg-2" aria-hidden="true">貼紙</p>
        <ol class="divide-y divide-divider overflow-hidden rounded-xl border border-divider">
            {#each segments as segment, i}
                {@const active = i === index}
                <li class="flex items-stretch gap-1 px-1 py-1">
                    <button
                        type="button"
                        class="grid min-w-0 flex-1 grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-3 rounded-lg px-2 py-2 text-left transition-colors {active
                            ? 'bg-brand-soft text-brand-deep'
                            : 'hover:bg-soft'}"
                        aria-current={active ? "step" : undefined}
                        onclick={() => (active ? stage.reset() : (index = i))}
                    >
                        <span class="text-xs font-semibold">{segment.label}</span>
                        <span class="alg min-w-0">{segment.moves}</span>
                        <span class="text-right text-xs tabular-nums {active ? 'text-brand-deep' : 'text-fg-2'}">
                            {#if segment.stm}{segment.stm} 步{/if}
                            {#each segment.pairs as pair (pair.edge)}
                                {@const colors = pairColors(pair)}
                                <span class="mt-1 flex justify-end">
                                    <span
                                        class="inline-flex divide-x overflow-hidden rounded-sm border divide-fg/30 border-fg/30"
                                        aria-hidden="true"
                                    >
                                        {#each colors as color (color.name)}
                                            <span class="size-3.5" style="background-color: {color.hex}"></span>
                                        {/each}
                                    </span>
                                    <span class="sr-only">{colors.map((c) => c.name).join("")}</span>
                                </span>
                            {/each}
                        </span>
                    </button>
                    {#if hasStickers(segment)}
                        <label class="flex w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-soft">
                            <input
                                type="checkbox"
                                class="size-5 cursor-pointer"
                                checked={!hidden.has(i)}
                                onchange={() => toggle(i)}
                                aria-label="顯示{segment.label}的貼紙"
                            />
                        </label>
                    {:else}
                        <span class="w-11 shrink-0" aria-hidden="true"></span>
                    {/if}
                </li>
            {/each}
        </ol>
    </div>
</div>
