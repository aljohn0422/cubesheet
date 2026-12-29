<script lang="ts">
    import { HIDDEN, stickersAfter } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { stageStickers } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import { FACE_COLORS } from "$lib/cube/faces";

    const BODY = "#26282e";
    const UNSEEN = "unseen";
    const PAINT: Record<string, string> = { ...FACE_COLORS, [HIDDEN]: "#8a8f9a", [UNSEEN]: "#d2d2d6" };
    const CORNER_HIDDEN = "#747983";
    const LIGHT: Record<string, { fill: string; opacity: number }> = {
        U: { fill: "#fff", opacity: 0.1 },
        F: { fill: "#000", opacity: 0.05 },
        R: { fill: "#000", opacity: 0.17 },
    };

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
    {#if corner}
        <path d={layout.faces.map(({ path }) => path).join("")} fill={BODY} />
    {/if}
    {#each colors as [color, path] (color)}
        <path
            d={path}
            fill={corner && color === HIDDEN ? CORNER_HIDDEN : PAINT[color]}
            stroke={color === "U" ? CORNER_HIDDEN : undefined}
            stroke-width="0.05"
        />
    {/each}
    {#if corner}
        {#each layout.faces as { face, path } (face)}
            <path d={path} {...LIGHT[face]} />
        {/each}
    {/if}
    {#if arrow}
        <path d={arrows.lines} stroke="#000" stroke-width="0.12" stroke-linecap="round" />
        <path d={arrows.heads} />
    {/if}
</svg>
