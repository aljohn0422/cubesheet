<script lang="ts">
    import { stickersAfter } from "$lib/cube/cube-state";
    import { diagramLayout } from "$lib/cube/diagram";
    import { FACE_COLORS, SOLVED } from "$lib/cube/faces";
    let { step, setup = "x2", class: c = "" }: { step: number; setup?: string; class?: string } = $props();
    const layout = diagramLayout("corner");
    const CROSS = [4, 13, 22, 16, 25];
    const lit = (f: number) =>
        CROSS.includes(f) ||
        (step === 1.5 && [26, 23, 15, 12].includes(f)) ||
        (step >= 2 && f > 8 && f % 9 > 2) ||
        (step === 2.5 && f < 9 && f % 2 === 1) || (step >= 3 && f < 9) || step >= 4;
    const state = $derived(stickersAfter(setup));
</script>
<svg viewBox={layout.box} class="shrink-0 {c}" aria-hidden="true">
    <path d={layout.body.path} fill="#1c1d21" stroke="#1c1d21" stroke-width={layout.body.stroke} stroke-linejoin="round" />
    {#each layout.stickers as { facelet, path } (facelet)}
        <path d={path} fill={lit(facelet) ? FACE_COLORS[SOLVED[state[facelet]] as "U"] : "#a9adb7"} />
    {/each}
</svg>
