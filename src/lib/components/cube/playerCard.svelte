<script lang="ts">
    import { Playback } from "$lib/cube/playback.svelte";
    import AlgCube from "./alg-cube.svelte";
    import AlgText from "./alg-text.svelte";
    import PlaybackBar from "./playback-bar.svelte";
    import SpeedPicker from "./speed-picker.svelte";

    let { alg, setup, stickers }: { alg: string; setup: string; stickers: string } = $props();

    const playback = new Playback();
</script>

<p class="dialog-alg">
    <AlgText {alg} current={playback.atEnd ? [] : [playback.move]} onpick={(move) => playback.goTo(move)} />
</p>
<div class="dialog-cube">
    <AlgCube {playback} {setup} {alg} {stickers} />
</div>
<PlaybackBar {playback} />
<SpeedPicker value={playback.speed} onselect={(speed) => (playback.speed = speed)} />
