<script lang="ts">
    import { HIDDEN } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { diagramColors } from "$lib/case-presentation";
    import { CUBE_COLORS } from "$lib/cube-colors";

    const BODY = "#26282e";
    const PAINT: Record<string, string> = {
        U: CUBE_COLORS.white,
        R: CUBE_COLORS.red,
        F: CUBE_COLORS.green,
        D: CUBE_COLORS.yellow,
        L: CUBE_COLORS.orange,
        B: CUBE_COLORS.blue,
        r: "#dd8b86",
        f: "#8dbd90",
        l: "#ecb981",
        b: "#7d9fca",
        [HIDDEN]: "#8a8f9a",
    };
    const F2L_HIDDEN = "#747983";
    const LIGHT: Record<string, { fill: string; opacity: number }> = {
        U: { fill: "#fff", opacity: 0.1 },
        F: { fill: "#000", opacity: 0.05 },
        R: { fill: "#000", opacity: 0.17 },
    };

    let { setup, stage, arrow = "", size }: { setup: string; stage?: string; arrow?: string; size: number } = $props();

    const f2l = $derived(stage === "f2l");
    const layout = $derived(diagramLayout(f2l ? "corner" : "top"));
    const arrows = $derived(diagramArrows(arrow));
    const colors = $derived.by(() => {
        const stickers = diagramColors(setup, stage);
        const paths = new Map<string, string>();
        for (const { facelet, path } of layout.stickers) {
            const color = stickers[facelet];
            paths.set(color, (paths.get(color) ?? "") + path);
        }
        return [...paths];
    });
</script>

<svg viewBox={layout.box} width={size} height={size} class="shrink-0" aria-hidden="true">
    {#if f2l}
        <path d={layout.faces.map(({ path }) => path).join("")} fill={BODY} />
    {/if}
    {#each colors as [color, path] (color)}
        <path
            d={path}
            fill={f2l && color === HIDDEN ? F2L_HIDDEN : PAINT[color]}
            stroke={color === "U" ? F2L_HIDDEN : undefined}
            stroke-width="0.05"
        />
    {/each}
    {#if f2l}
        {#each layout.faces as { face, path } (face)}
            <path d={path} {...LIGHT[face]} />
        {/each}
    {/if}
    {#if arrow}
        <path d={arrows.lines} stroke="#000" stroke-width="0.12" stroke-linecap="round" />
        <path d={arrows.heads} />
    {/if}
</svg>
