<svg viewBox="0 0 24 24" class="size-6 shrink-0" aria-hidden="true">
    {#each [0, 1, 2] as row}
        {#each [0, 1, 2] as col}
            <rect
                x={1.5 + col * 7.25}
                y={1.5 + row * 7.25}
                width="6.25"
                height="6.25"
                rx="1.5"
                class="fill-brand stroke-fg"
                stroke-width="1"
            />
        {/each}
    {/each}
</svg>
