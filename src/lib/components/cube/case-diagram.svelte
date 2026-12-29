<script lang="ts">
    import { HIDDEN, stickersAfter } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { stageStickers } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import { FACE_COLORS } from "$lib/cube/faces";

    const UNSEEN = "unseen";
    const PAINT: Record<string, string> = { ...FACE_COLORS, [HIDDEN]: "#8a8f9a", [UNSEEN]: "#d2d2d6" };
    const CORNER_HIDDEN = "#c3c6ce";
    const WHITE_EDGE = "#747983";

    let {
        setup,
        stage,
        arrow = "",
        size,
        only,
    }: { setup: string; stage?: Stage; arrow?: string; size: number; only?: number[] } = $props();

    const corner = $derived(stage === "f2l" || stage === "ls");
    const layout = $derived(diagramLayout(corner ? "corner" : "top"));
    const arrows = $derived(diagramArrows(arrow));
    const colors = $derived.by(() => {
        const [state, stickers] = [stickersAfter(setup), stageStickers(stage)];
        const paths = new Map<string, string>();
        for (const { facelet, path } of layout.stickers) {
            const real = stickers[state[facelet]];
            const color = !only || real === "D" || only.includes(facelet) ? real : UNSEEN;
            paths.set(color, (paths.get(color) ?? "") + path);
        }
        return [...paths];
    });
</script>

<svg viewBox={layout.box} width={size} height={size} class="shrink-0" aria-hidden="true">
    {#each colors as [color, path] (color)}
        <path
            d={path}
            fill={corner && color === HIDDEN ? CORNER_HIDDEN : PAINT[color]}
            stroke={color === "U" ? WHITE_EDGE : undefined}
            stroke-width="0.05"
        />
    {/each}
    {#if arrow}
        <path d={arrows.lines} stroke="#000" stroke-width="0.12" stroke-linecap="round" />
        <path d={arrows.heads} />
    {/if}
</svg>
