<script lang="ts">
    import type { ScrambleMarks } from "$lib/timer/scramble-follower.svelte";

    let { text, marks = null }: { text: string; marks?: ScrambleMarks | null } = $props();

    const turns = $derived(text.split(" "));
    const cells: HTMLElement[] = $state([]);
    let width = $state(0);
    let caret = $state.raw<{ x: number; y: number; height: number } | null>(null);

    $effect(() => {
        const cell = marks && width ? cells[marks.at] : undefined;
        const into = marks?.turns[marks.at]?.state === "half" ? cell?.querySelector<HTMLElement>(".later") : cell?.querySelector<HTMLElement>(".undo");
        caret = cell ? { x: cell.offsetLeft + (into?.offsetLeft ?? 0), y: cell.offsetTop, height: cell.offsetHeight } : null;
    });
</script>

<span class="line" class:followed={marks} bind:clientWidth={width}>
    {#each turns as turn, i}
        {@const mark = marks?.turns[i]}
        {@const undo = mark?.undo}
        {i ? " " : ""}<span class={["turn", mark?.state]} bind:this={cells[i]}><span class:invisible={undo}>{turn[0]}<span class="later">{turn.slice(1)}</span></span>{#if undo}<span class="undo" class:longer={undo.length > turn.length}>{undo}</span>{/if}</span>
    {/each}
    {#if caret}
        <span class="caret" class:off={marks?.turns[marks.at]?.state === "wrong"} class:inside={marks?.turns[marks.at]?.state === "half"} style:height="{caret.height}px" style:translate="{caret.x}px {caret.y}px"></span>
    {/if}
</span>

<style>
    .line {
        position: relative;
        display: block;
    }

    .turn {
        position: relative;
        display: inline-block;
        transition: color 0.1s;
    }

    .undo {
        position: absolute;
        top: 0;
        left: 0;
    }

    .undo.longer {
        left: -0.3ch;
    }

    .later {
        position: relative;
        transition: color 0.1s;
    }

    .followed .turn,
    .followed .half .later {
        color: var(--muted);
    }

    .followed .done,
    .followed .half {
        color: var(--ink);
    }

    .followed .wrong {
        color: var(--wait);
        transition: none;
    }

    .caret {
        position: absolute;
        top: 0;
        left: -0.25ch;
        width: 2px;
        pointer-events: none;
        transition: translate 0.12s ease-out;
    }

    .caret.inside {
        left: -1px;
    }

    .caret::before {
        content: "";
        position: absolute;
        inset: 12% 0;
        border-radius: 1px;
        background: var(--go);
    }

    .caret.off::before {
        background: var(--wait);
    }

    @media (prefers-reduced-motion: reduce) {
        .caret {
            transition: none;
        }
    }
</style>
