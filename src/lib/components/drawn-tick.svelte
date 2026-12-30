<script lang="ts">
    let { size, stroke = 2.5 }: { size: number; stroke?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 12.5l5 5L20 6.5" pathLength="1" />
</svg>

<style>
    path {
        stroke-dasharray: 1;
        animation: draw 0.25s 0.08s ease-out backwards;
    }

    @keyframes draw {
        from {
            stroke-dashoffset: 1;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        path {
            animation: none;
        }
    }
</style>
