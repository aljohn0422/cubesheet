<script lang="ts">
    import { HIDDEN, stickersAfter } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { drawnFromCorner, stageStickers } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import { FACE_COLORS } from "$lib/cube/faces";

    const BODY = "#1c1d21";
    const HIDDEN_ON_TOP = "#5b5f69";
    const HIDDEN_ON_CORNER = "#a9adb7";

    let {
        setup,
        stage,
        arrow = "",
        size,
        only,
    }: { setup: string; stage?: Stage; arrow?: string; size: number; only?: number[] } = $props();

    const corner = $derived(drawnFromCorner(stage));
    const paint: Record<string, string> = $derived({ ...FACE_COLORS, [HIDDEN]: corner ? HIDDEN_ON_CORNER : HIDDEN_ON_TOP });
    const layout = $derived(diagramLayout(corner ? "corner" : "top"));
    const arrows = $derived(diagramArrows(arrow));
    const colors = $derived.by(() => {
        const [state, stickers] = [stickersAfter(setup), stageStickers(stage)];
        const paths = new Map<string, string>();
        for (const { facelet, path } of layout.stickers) {
            const real = stickers[state[facelet]];
            const color = !only || real === "D" || only.includes(facelet) ? real : HIDDEN;
            paths.set(color, (paths.get(color) ?? "") + path);
        }
        return [...paths];
    });
</script>

<svg viewBox={layout.box} width={size} height={size} class="shrink-0" aria-hidden="true">
    <path d={layout.body.path} fill={BODY} stroke={BODY} stroke-width={layout.body.stroke} stroke-linejoin="round" />
    {#each colors as [color, path] (color)}
        <path d={path} fill={paint[color]} />
    {/each}
    {#if arrow}
        <path d={arrows.lines} stroke="#000" stroke-width="0.12" stroke-linecap="round" />
        <path d={arrows.heads} />
    {/if}
</svg>
