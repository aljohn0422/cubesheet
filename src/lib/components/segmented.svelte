<script lang="ts" generics="T extends string">
    let {
        options,
        value,
        onselect,
        label,
        class: className = "",
        tabClass = "",
    }: {
        options: { value: T; label: string; count?: number }[];
        value: T;
        onselect: (value: T) => void;
        label: string;
        class?: string;
        tabClass?: string;
    } = $props();
</script>

<div role="group" aria-label={label} class="tab-row {className}">
    {#each options as option (option.value)}
        <button type="button" class="tab {tabClass}" aria-pressed={option.value === value} onclick={() => onselect(option.value)}>
            {option.label}
            {#if option.count !== undefined}
                <span class="text-xs tabular-nums text-fg-2">{option.count}</span>
            {/if}
        </button>
    {/each}
</div>
