<script lang="ts">
    import { HIDDEN, stickersAfter } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { stageStickers } from "$lib/case-presentation";
    import { CUBE_COLORS } from "$lib/cube-colors";

    const WHITE_EDGE = "#6b7078";
    const UNUSED = "#d5d8de";
    const PAINT: Record<string, string> = {
        U: CUBE_COLORS.white,
        R: CUBE_COLORS.red,
        F: CUBE_COLORS.green,
        D: CUBE_COLORS.yellow,
        L: CUBE_COLORS.orange,
        B: CUBE_COLORS.blue,
        [HIDDEN]: "#8a8f9a",
    };

    let { setup, stage, arrow = "", size }: { setup: string; stage?: string; arrow?: string; size: number } = $props();

    const layout = $derived(diagramLayout(stage === "f2l" ? "corner" : "top"));
    const arrows = $derived(diagramArrows(arrow));
    const colors = $derived.by(() => {
        const [state, stickers] = [stickersAfter(setup), stageStickers(stage)];
        const paths = new Map<string, string>();
        for (const { facelet, path } of layout.stickers) {
            const color = stickers[state[facelet]];
            paths.set(color, (paths.get(color) ?? "") + path);
        }
        return [...paths];
    });
</script>

<svg viewBox={layout.box} width={size} height={size} class="shrink-0" aria-hidden="true">
    {#each colors as [color, path] (color)}
        <path
            d={path}
            fill={stage === "f2l" && color === HIDDEN ? UNUSED : PAINT[color]}
            stroke={color === "U" ? WHITE_EDGE : undefined}
            stroke-width="0.05"
        />
    {/each}
    {#if arrow}
        <path d={arrows.lines} stroke="#000" stroke-width="0.12" stroke-linecap="round" />
        <path d={arrows.heads} />
    {/if}
</svg>
