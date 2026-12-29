<script lang="ts">
    import { RotateCcw, Undo2, X } from "lucide-svelte";
    import { CUBE_COLORS } from "$lib/cube-colors";

    export interface Mistake {
        sign: "wrong" | "back" | "restart";
        words: string;
        moves?: string;
        cube?: { up: keyof typeof CUBE_COLORS; front: keyof typeof CUBE_COLORS; right: keyof typeof CUBE_COLORS };
    }

    let { sign, words, moves, cube }: Mistake = $props();

    const ICONS = { wrong: X, back: Undo2, restart: RotateCcw };
    const Icon = $derived(ICONS[sign]);
</script>

<span class="sr-only">{words}</span>
<span class="flex items-center gap-2" aria-hidden="true">
    <span class="grid size-9 place-items-center rounded-full bg-errata text-white">
        <Icon class="size-6" strokeWidth={3} />
    </span>
    {#if cube}
        <svg viewBox="0 0 36 36" class="size-9" stroke="#1c1d21" stroke-width="1.75" stroke-linejoin="round">
            <path d="M18 2 32 9.5 18 17 4 9.5Z" fill={CUBE_COLORS[cube.up]} />
            <path d="M4 9.5 18 17V34L4 26Z" fill={CUBE_COLORS[cube.front]} />
            <path d="M32 9.5 18 17V34L32 26Z" fill={CUBE_COLORS[cube.right]} />
        </svg>
    {/if}
    {#if moves}
        <span class="rounded-lg bg-white/90 px-2 text-xl font-semibold leading-9 text-errata">{moves}</span>
    {/if}
</span>
