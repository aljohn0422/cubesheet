<script lang="ts">
    import type { Snippet } from "svelte";

    let { caption, children }: { caption: string; children: Snippet } = $props();
</script>

<figure class="my-6">
    <div class="ruled-frame">
        <div class="ruled-grid grid sm:grid-cols-2">
            {@render children()}
        </div>
    </div>
    <figcaption class="mt-2 text-sm text-fg-2">{caption}</figcaption>
</figure>
