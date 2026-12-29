<script lang="ts">
    import { algGroups, type AlgGroup } from "$lib/cube/alg-steps";

    let {
        alg,
        current,
        mistake = false,
        hiddenFrom = Infinity,
        onpick,
    }: {
        alg: string;
        current?: number[];
        mistake?: boolean;
        hiddenFrom?: number;
        onpick?: (index: number) => void;
    } = $props();

    const LONGEST_UNBROKEN = 8;

    const groups = $derived(algGroups(alg));
    const groupClass = ({ bracketed, moves }: AlgGroup) => (bracketed && moves.length <= LONGEST_UNBROKEN ? "alg-group" : "");

    const bracketClass = (index: number) => `alg-bracket ${index < hiddenFrom ? "" : "invisible"}`;

    function moveClass(index: number, marked: boolean) {
        if (index >= hiddenFrom) return "alg-move invisible";
        if (marked) return `alg-move ${mistake ? "text-errata underline decoration-2 underline-offset-4" : "bg-brand"}`;
        return `alg-move ${index < (current?.[0] ?? Infinity) ? "text-fg-2" : ""} ${onpick ? "hover:bg-mute" : ""}`;
    }
</script>

{#snippet turn(text: string, index: number)}{@const marked = !!current?.includes(index)}{#if onpick}<button
            type="button"
            class={moveClass(index, marked)}
            aria-current={marked ? "step" : undefined}
            onclick={() => onpick(index)}>{text}</button
        >{:else}<span class={moveClass(index, marked)} data-current={marked || undefined}>{text}</span
        >{/if}{/snippet}

{#snippet plain({ bracketed, moves }: AlgGroup)}{@const texts = moves.map(({ text }) => text)}{#if bracketed}<span class="whitespace-nowrap"
            ><span class="alg-bracket">(</span>{texts[0]}{#if texts.length === 1}<span class="alg-bracket">)</span>{/if}</span
        >{#if texts.length > 1}{` ${texts.slice(1, -1).map((text) => `${text} `).join("")}`}<span class="whitespace-nowrap"
                >{texts.at(-1)}<span class="alg-bracket">)</span></span
            >{/if}{:else}{texts.join(" ")}{/if}{/snippet}

<span class="alg-text"
    >{#if current || onpick}{#each groups as group, g}{#if g}{" "}{/if}<span class={groupClass(group)}
            >{#each group.moves as { text, index }, i}{@const opens = group.bracketed && i === 0}{@const closes =
                    group.bracketed && i === group.moves.length - 1}{#if i}{" "}{/if}{#if opens || closes}<span class="whitespace-nowrap"
                        >{#if opens}<span class={bracketClass(index)}>(</span>{/if}{@render turn(text, index)}{#if closes}<span class={bracketClass(index)}
                                >)</span
                            >{/if}</span
                    >{:else}{@render turn(text, index)}{/if}{/each}</span
        >{/each}{:else}{#each groups as group, g}{#if g}{" "}{/if}<span class={groupClass(group)}>{@render plain(group)}</span
            >{/each}{/if}</span
>
