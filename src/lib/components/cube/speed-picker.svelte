<script lang="ts" module>
    const SPEEDS = [0.5, 0.8, 1, 1.5, 2];
</script>

<script lang="ts">
    let { value, onselect }: { value: number; onselect: (speed: number) => void } = $props();
</script>

<div class="flex items-center justify-center gap-2 text-sm">
    <span class="text-fg-2" aria-hidden="true">速度</span>
    <div role="group" aria-label="轉動速度" class="flex">
        {#each SPEEDS as speed}
            <button
                type="button"
                class="group inline-flex min-h-11 min-w-11 items-center justify-center font-medium tabular-nums text-fg-2 transition-colors hover:text-fg aria-pressed:font-semibold aria-pressed:text-fg"
                aria-pressed={speed === value}
                onclick={() => onselect(speed)}
            >
                <span class="rounded-md px-1.5 transition-colors group-aria-pressed:bg-brand">{speed}×</span>
            </button>
        {/each}
    </div>
</div>
