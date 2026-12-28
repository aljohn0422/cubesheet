<script lang="ts">
    let {
        tokens,
        current,
        mistake = false,
        onpick,
        ...rest
    }: { tokens: string[]; current: number[]; mistake?: boolean; onpick?: (index: number) => void; "data-testid"?: string } = $props();

    const done = $derived(current[0] ?? tokens.length);
</script>

<p class="alg flex flex-wrap justify-center gap-y-1 {onpick ? '' : 'gap-x-1'}" {...rest}>
    {#each tokens as token, i}
        {@const [, open, move, close] = /^(\(*)(.*?)(\)*)$/.exec(token)!}
        {@const marked = current.includes(i)}
        {@const look = `rounded-md ${onpick ? "px-1" : "px-1.5"} ${marked ? (mistake ? "text-errata underline decoration-2 underline-offset-4" : "bg-brand") : i < done ? "text-fg-2" : ""}`}
        <span class="whitespace-nowrap {onpick && open && i > 0 && !tokens[i - 1].endsWith(')') ? 'ml-2' : ''} {onpick && close && i < tokens.length - 1 ? 'mr-2' : ''}"
            >{open}{#if onpick}<button type="button" class="{look} {marked ? '' : 'hover:bg-mute'}" aria-current={marked ? "step" : undefined} onclick={() => onpick(i)}
                    >{move}</button
                >{:else}<span class={look} data-current={marked || undefined}>{move}</span>{/if}{close}</span
        >
    {/each}
</p>
