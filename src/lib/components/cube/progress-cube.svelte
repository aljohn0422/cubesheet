<script lang="ts">
    import { YELLOW_UP } from "$lib/case-presentation";
    import { stickersAfter } from "$lib/cube/cube-state";
    import { diagramLayout } from "$lib/cube/diagram";
    import { FACE_COLORS, SOLVED } from "$lib/cube/faces";
    import type { Face } from "$lib/cube/orientation";
    import { isShown, type Progress } from "$lib/cube/progress";

    const BODY = "#1c1d21";
    const UNSOLVED = "#a9adb7";

    let { progress, scramble = "", class: className = "" }: { progress: Progress; scramble?: string; class?: string } = $props();

    const layout = diagramLayout("corner");
    const state = $derived(stickersAfter(`${YELLOW_UP} ${scramble}`.trim()));
</script>

<svg viewBox={layout.box} class="shrink-0 {className}" aria-hidden="true">
    <path d={layout.body.path} fill={BODY} stroke={BODY} stroke-width={layout.body.stroke} stroke-linejoin="round" />
    {#each layout.stickers as { facelet, path } (facelet)}
        <path d={path} fill={isShown(progress, facelet) ? FACE_COLORS[SOLVED[state[facelet]] as Face] : UNSOLVED} />
    {/each}
</svg>
