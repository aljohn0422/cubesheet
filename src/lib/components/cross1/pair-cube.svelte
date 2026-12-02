<script lang="ts">
    import "cubing/twisty";

    let { setup, mask, distance }: { setup: string; mask: string; distance: number } = $props();
</script>

<div class="aspect-square w-full">
    <twisty-player
        experimental-setup-alg={setup}
        experimental-setup-anchor="start"
        experimental-stickering-mask-orbits={mask}
        hint-facelets="floating"
        camera-latitude="32"
        camera-longitude="24"
        camera-distance={distance}
        background="none"
        viewer-link="none"
        control-panel="none"
        style="width: 100%; height: 100%;"
    ></twisty-player>
</div>
