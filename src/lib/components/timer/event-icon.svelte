<script lang="ts">
    import { EVENT_ICON } from "$lib/timer/event-icons";
    import type { EventId } from "$lib/timer/schema";

    let { event }: { event: EventId } = $props();
</script>

<span class="icon" aria-hidden="true">{@html EVENT_ICON[event]}</span>

<style>
    .icon {
        display: block;
        flex: none;
        width: 1.25rem;
        height: 1.25rem;
    }

    .icon :global(svg) {
        display: block;
        width: 100%;
        height: 100%;
        fill: currentColor;
    }
</style>
