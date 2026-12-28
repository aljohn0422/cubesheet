<script lang="ts">
    import { algGroups, type AlgGroup } from "$lib/cube/alg-steps";

    let {
        alg,
        current,
        mistake = false,
        onpick,
        tinted,
    }: { alg: string; current?: number[]; mistake?: boolean; onpick?: (index: number) => void; tinted?: (moves: string[]) => boolean } = $props();

    const LONGEST_UNBROKEN = 8;

    const groups = $derived(
        algGroups(alg).map((group) =>
            group.bracketed && tinted?.(group.moves.map(({ text }) => text)) ? { ...group, bracketed: false, tint: true } : { ...group, tint: false },
        ),
    );
    const groupClass = ({ bracketed, moves, tint }: AlgGroup & { tint: boolean }) =>
        tint ? "alg-group alg-tint" : bracketed && moves.length <= LONGEST_UNBROKEN ? "alg-group" : "";

    function moveClass(index: number, marked: boolean) {
        if (marked) return `alg-move ${mistake ? "text-errata underline decoration-2 underline-offset-4" : "bg-brand"}`;
        return `alg-move ${index < (current?.[0] ?? Infinity) ? "text-fg-2" : ""} ${onpick ? "hover:bg-mute" : ""}`;
    }
</script>

{#snippet letters(move: string)}{#if move.endsWith("'")}{move.slice(0, -1)}<span class="alg-prime">'</span>{:else}{move}{/if}{/snippet}

{#snippet turn(text: string, index: number)}{@const marked = !!current?.includes(index)}{#if onpick}<button
            type="button"
            class={moveClass(index, marked)}
            aria-current={marked ? "step" : undefined}
            onclick={() => onpick(index)}>{@render letters(text)}</button
        >{:else if current}<span class={moveClass(index, marked)} data-current={marked || undefined}>{@render letters(text)}</span
        >{:else}{@render letters(text)}{/if}{/snippet}

<span class="alg-text"
    >{#each groups as group, g}{#if g}{" "}{/if}<span class={groupClass(group)}
            >{#each group.moves as { text, index }, i}{@const opens = group.bracketed && i === 0}{@const closes =
                    group.bracketed && i === group.moves.length - 1}{#if i}{" "}{/if}{#if opens || closes}<span class="whitespace-nowrap"
                        >{#if opens}<span class="alg-bracket">(</span>{/if}{@render turn(text, index)}{#if closes}<span class="alg-bracket"
                                >)</span
                            >{/if}</span
                    >{:else}{@render turn(text, index)}{/if}{/each}</span
        >{/each}</span
>
