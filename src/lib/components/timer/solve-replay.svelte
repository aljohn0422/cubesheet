<script lang="ts">
    import AlgCube from "$lib/components/cube/alg-cube.svelte";
    import { stageStickers } from "$lib/case-presentation";
    import { Playback } from "$lib/cube/playback.svelte";
    import type { Stage } from "$lib/timer/solver";
    import { Pause, Play, RotateCcw, StepBack, StepForward, X } from "lucide-svelte";

    interface Props {
        scramble: string;
        hold: string;
        stages: Stage[];
        times: number[];
        seconds: number;
        onclose: () => void;
    }

    let { scramble, hold, stages, times, seconds, onclose }: Props = $props();

    const SPEEDS = [0.25, 0.5, 1];
    const playback = new Playback();

    const rows = $derived.by(() => {
        let first = 0;
        return stages.map((stage) => {
            const row = { ...stage, first };
            first += stage.turns.length;
            return row;
        });
    });
    const alg = $derived(stages.flatMap((stage) => stage.turns).join(" "));
    const pace = $derived({ times, total: seconds });
    const current = $derived(playback.atEnd ? -1 : playback.move);

    function shown(dialog: HTMLDialogElement) {
        dialog.showModal();
        dialog.focus();
    }

    function onkeydown(e: KeyboardEvent) {
        e.stopPropagation();
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.code === "Space") {
            e.preventDefault();
            if (!e.repeat) playback.toggle();
        } else if (e.key === "ArrowRight") playback.step(1);
        else if (e.key === "ArrowLeft") playback.step(-1);
    }

    function onkeyup(e: KeyboardEvent) {
        e.stopPropagation();
        if (e.code === "Space") e.preventDefault();
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog use:shown tabindex="-1" aria-label="重播解法" {onclose} {onkeydown} {onkeyup} onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
    <div class="body">
        <button type="button" class="tool close" aria-label="關閉" onclick={(e) => e.currentTarget.closest("dialog")?.close()}><X class="size-5" aria-hidden="true" /></button>
        <div class="player">
            <div class="cube"><AlgCube {playback} setup="{scramble} {hold}" {alg} {pace} stickers={stageStickers()} /></div>
            <div class="bar" role="group" aria-label="播放控制">
                <button type="button" class="tool" aria-label="從頭開始" onclick={() => playback.reset()}><RotateCcw class="size-5" aria-hidden="true" /></button>
                <button type="button" class="tool" aria-label="上一步" aria-disabled={playback.atStart} onclick={() => playback.step(-1)}><StepBack class="size-5" aria-hidden="true" /></button>
                <button type="button" class="tool main" aria-label={playback.playing ? "暫停" : "播放"} onclick={() => playback.toggle()}>
                    {#if playback.playing}<Pause class="size-6" aria-hidden="true" />{:else}<Play class="size-6" aria-hidden="true" />{/if}
                </button>
                <button type="button" class="tool" aria-label="下一步" aria-disabled={playback.atEnd} onclick={() => playback.step(1)}><StepForward class="size-5" aria-hidden="true" /></button>
            </div>
            {#if playback.total}<p class="time">{playback.time.toFixed(2)} / {playback.total.toFixed(2)}</p>{/if}
            <div class="speeds" role="group" aria-label="速度">
                {#each SPEEDS as speed (speed)}
                    <button type="button" class:on={playback.speed === speed} aria-pressed={playback.speed === speed} onclick={() => (playback.speed = speed)}>{speed}×</button>
                {/each}
            </div>
        </div>
        <dl>
            <dt>打亂</dt>
            <dd>{scramble}</dd>
            {#if hold}
                <dt>起手</dt>
                <dd>{hold}</dd>
            {/if}
            {#each rows as row (row.first)}
                <dt>{row.name}</dt>
                <dd>
                    {#each row.turns as turn, i (i)}
                        <button type="button" class="turn" class:now={row.first + i === current} class:past={current < 0 || row.first + i < current} onclick={() => playback.goTo(row.first + i)}>{turn}</button>{" "}
                    {/each}
                </dd>
            {/each}
        </dl>
    </div>
</dialog>

<style>
    dialog {
        width: min(920px, calc(100vw - 32px));
        max-height: calc(100dvh - 32px);
        margin: auto;
        padding: 0;
        border: 0;
        border-radius: 20px;
        background: var(--panel);
        color: var(--ink);
        overflow: auto;
    }
    dialog:focus {
        outline: none;
    }
    dialog::backdrop {
        background: rgb(0 0 0 / 0.4);
    }
    .body {
        position: relative;
        display: grid;
        grid-template-columns: minmax(0, 340px) minmax(0, 1fr);
        gap: 32px;
        align-items: center;
        padding: 28px;
    }
    .player {
        display: grid;
        gap: 12px;
        justify-items: center;
    }
    .cube {
        width: 100%;
        max-width: 320px;
    }
    .bar,
    .speeds {
        display: flex;
        gap: 8px;
        align-items: center;
    }
    .tool {
        display: inline-grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border-radius: 999px;
        color: var(--ink);
    }
    .tool:hover {
        background: var(--hover);
    }
    .tool[aria-disabled="true"] {
        opacity: 0.35;
        pointer-events: none;
    }
    .main {
        width: 56px;
        height: 56px;
        background: var(--hover);
    }
    .close {
        position: absolute;
        top: 12px;
        right: 12px;
        z-index: 1;
    }
    .time {
        margin: 0;
        font: 400 0.9375rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }
    .speeds button {
        min-width: 44px;
        min-height: 36px;
        font: 500 0.875rem/1.25rem var(--ui);
        color: var(--muted);
    }
    .speeds .on {
        color: var(--ink);
        text-decoration: underline;
        text-underline-offset: 6px;
    }
    dl {
        display: grid;
        grid-template-columns: 3.75rem minmax(0, 1fr);
        gap: 8px 12px;
        align-items: baseline;
        margin: 0;
        padding-right: 28px;
    }
    dt {
        font: 400 0.875rem/1.5rem var(--ui);
        color: var(--muted);
    }
    dd {
        margin: 0;
        font: 500 1rem/1.625rem var(--mono);
        letter-spacing: calc(-0.03em * var(--tight));
    }
    .turn {
        padding: 0 3px;
        margin: 0 -3px;
        border-radius: 6px;
    }
    .turn:hover {
        background: var(--hover);
    }
    .past {
        color: var(--muted);
    }
    .now {
        background: var(--ink);
        color: var(--panel);
    }
    .now:hover {
        background: var(--ink);
    }
    @media (max-width: 760px) {
        .body {
            grid-template-columns: minmax(0, 1fr);
            gap: 16px;
            padding: 20px 16px;
        }
        .cube {
            max-width: 240px;
        }
        dl {
            padding-right: 0;
        }
    }
</style>
