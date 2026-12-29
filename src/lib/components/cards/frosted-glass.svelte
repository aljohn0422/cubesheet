<script lang="ts">
    let { open }: { open: boolean } = $props();
</script>

<span class="glass" class:open aria-hidden="true"></span>

<style>
    .glass {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        overflow: hidden;
        pointer-events: none;
        background: #dcdce2;
    }

    .glass::before {
        content: "U R2 F' L D2 R' U\A R' F U2 L' D R U'\A F' U R' D2 L U2 R\A L U' F2 R D' F R'";
        white-space: pre;
        text-align: center;
        font-size: 2.75rem;
        font-weight: 700;
        line-height: 4rem;
        letter-spacing: 0.08em;
        color: theme("colors.fg.DEFAULT");
        opacity: 0.85;
        filter: blur(10px);
    }

    .glass::after {
        content: "";
        position: absolute;
        inset: 0;
        background: rgb(255 255 255 / 0.3);
    }

    .open {
        opacity: 0;
        transition: opacity 0.25s ease-out;
    }

    @media (prefers-reduced-motion: reduce) {
        .open {
            transition: none;
        }
    }
</style>
