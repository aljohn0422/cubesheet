<script lang="ts">
    import { HIDDEN, stickersAfter } from "$lib/cube/cube-state";
    import { diagramArrows, diagramLayout } from "$lib/cube/diagram";
    import { stageStickers } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import { FACE_COLORS } from "$lib/cube/faces";

    const BODY = "#26282e";
    const F2L_HIDDEN = "#747983";
    const UNSEEN = "unseen";
    const ASKED = "asked";
    const PAINT: Record<string, string> = {
        ...FACE_COLORS,
        [HIDDEN]: "#8a8f9a",
        [UNSEEN]: "#e2e2e3",
        [ASKED]: "#ffffff",
    };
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
        ask = [],
    }: { setup: string; stage?: Stage; arrow?: string; size: number; only?: number[]; ask?: number[] } = $props();

    const f2l = $derived(stage === "f2l");
    const layout = $derived(diagramLayout(f2l ? "corner" : "top"));
    const arrows = $derived(diagramArrows(arrow));

    function colorAt(facelet: number, color: string) {
        if (ask.includes(facelet)) return ASKED;
        return !only || color === "D" || only.includes(facelet) ? color : UNSEEN;
    }

    const colors = $derived.by(() => {
        const [state, stickers] = [stickersAfter(setup), stageStickers(stage)];
        const paths = new Map<string, string>();
        for (const { facelet, path } of layout.stickers) {
            const color = colorAt(facelet, stickers[state[facelet]]);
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
            stroke={color === "U" || color === ASKED ? F2L_HIDDEN : undefined}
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
