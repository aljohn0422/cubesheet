<script lang="ts">
    import { onMount } from "svelte";
    import { Shuffle } from "lucide-svelte";
    import CubeNet from "$lib/components/blindfold/cube-net.svelte";
    import Segmented from "$lib/components/segmented.svelte";
    import Sticker from "$lib/components/blindfold/sticker.svelte";
    import { doScramble } from "$lib/blindfold/cube";
    import { findCycle, findLetter, pieceLetterGroups } from "$lib/blindfold/cycles";
    import { randomRecognition, type RecogItem } from "$lib/blindfold/recognition";
    import { ScrambleQueue } from "$lib/scrambles";

    type Mode = "scramble" | "pair" | "recognition";
    type PieceType = "edge" | "corner";

    const EDGE_BUFFER = "UF";
    const CORNER_BUFFER = "UFR";

    const modes: { value: Mode; label: string }[] = [
        { value: "scramble", label: "打亂" },
        { value: "pair", label: "字母配對" },
        { value: "recognition", label: "貼紙辨認" },
    ];
    const pieceTypes: { value: PieceType; label: string }[] = [
        { value: "edge", label: "邊塊" },
        { value: "corner", label: "角塊" },
    ];

    let mode = $state<Mode>("scramble");

    let scramble = $state("");
    let failed = $state(false);
    const queue = new ScrambleQueue();

    async function newScramble() {
        try {
            scramble = await queue.take();
            failed = false;
        } catch {
            failed = true;
        }
    }

    onMount(newScramble);

    function findCycleMarked(faces: number[][][], buffer: string, stickers: 2 | 3) {
        const result = findCycle(faces, buffer, stickers);
        const first = result.cyclesCode[0];
        if (first && result.cycles[0][0] == buffer) {
            const marked = [...first];
            marked[0] = `(${marked[0]})`;
            marked[marked.length - 1] = `(${marked[marked.length - 1]})`;
            result.cyclesCode = [marked, ...result.cyclesCode.slice(1)];
        }
        return result;
    }

    const faces = $derived(doScramble(scramble));
    const traces = $derived([
        { title: "邊塊", buffer: EDGE_BUFFER, flip: "EO", ...findCycleMarked(faces, EDGE_BUFFER, 2) },
        { title: "角塊", buffer: CORNER_BUFFER, flip: "CO", ...findCycleMarked(faces, CORNER_BUFFER, 3) },
    ]);

    let pairType = $state<PieceType>("edge");
    let pair = $state("");

    function newPair() {
        const buffer = pairType === "edge" ? EDGE_BUFFER : CORNER_BUFFER;
        const groups = pieceLetterGroups(pairType);
        const bufferGroup = groups.find((g) => g.includes(findLetter(buffer))) ?? [];
        const letters = groups.flat().filter((l) => !bufferGroup.includes(l));
        const samePiece = (a: string, b: string) => groups.some((g) => g.includes(a) && g.includes(b));
        let a = "";
        let b = "";
        do {
            a = letters[Math.floor(Math.random() * letters.length)];
            b = letters[Math.floor(Math.random() * letters.length)];
        } while (a === b || samePiece(a, b));
        pair = a + b;
    }

    function selectPairType(type: PieceType) {
        pairType = type;
        newPair();
    }

    let recogType = $state<PieceType>("edge");
    let recogItem = $state<RecogItem | null>(null);
    let revealed = $state(false);

    function newRecog() {
        recogItem = randomRecognition(recogType);
        revealed = false;
    }

    function advanceRecog() {
        if (!revealed) revealed = true;
        else newRecog();
    }

    function selectRecogType(type: PieceType) {
        recogType = type;
        newRecog();
    }

    function selectMode(next: Mode) {
        mode = next;
        if (next === "pair" && !pair) newPair();
        if (next === "recognition" && !recogItem) newRecog();
    }

    function handleKeydown(e: KeyboardEvent) {
        if (e.key !== " " || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest("input, textarea, [contenteditable], [role=dialog], a, button:not([aria-pressed=true])")) return;
        e.preventDefault();
        if (mode === "scramble") newScramble();
        else if (mode === "pair") newPair();
        else advanceRecog();
    }
</script>

<svelte:window onkeydown={handleKeydown} />

    <Segmented label="練習項目" options={modes} value={mode} onselect={selectMode} />

    {#if mode === "scramble"}
        <div class="mt-6 flex items-center gap-3 rounded-lg bg-soft py-1.5 pl-4 pr-1.5">
            <p class="alg min-w-0 flex-1 py-1">
                {#if scramble}
                    {scramble}
                {:else}
                    <span class="font-sans text-sm font-normal text-fg-2">{failed ? "沒有產生出打亂" : "產生打亂中…"}</span>
                {/if}
            </p>
            <button
                type="button"
                class="icon-button bg-white self-start"
                onclick={newScramble}
                aria-label="換一組"
                title="換一組"
            >
                <Shuffle class="size-5" aria-hidden="true" />
            </button>
        </div>
        {#if failed}
            <p class="mt-2 text-sm text-fg-2" role="status">
                載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
            </p>
        {/if}

        <div class="mt-8 grid gap-10 md:grid-cols-2 md:items-start">
            <div>
                <CubeNet {faces} />
            </div>

            <div class="flex flex-col gap-8">
                {#each traces as trace (trace.title)}
                    <div>
                        <h3
                            class="mb-2 flex items-baseline justify-between gap-4 text-xl font-semibold leading-7 text-fg"
                        >
                            {trace.title}
                            <span class="badge">緩衝 {trace.buffer}</span>
                        </h3>
                        {#if trace.misOriented.length === 0 && trace.cyclesCode.length === 0}
                            <p class="rounded-lg bg-soft px-4 py-3 text-sm text-fg-2">已經在正確位置</p>
                        {:else}
                            <dl class="grid grid-cols-[auto_minmax(0,1fr)] overflow-hidden rounded-lg border border-divider">
                                {#if trace.misOriented.length > 0}
                                    <dt class="border-b border-divider bg-soft px-4 py-2.5 text-sm font-semibold">
                                        {trace.flip}
                                    </dt>
                                    <dd class="border-b border-divider alg px-4 py-2 [word-spacing:0.3em]">
                                        {trace.misOrientedCode.join(" ")}
                                    </dd>
                                {/if}
                                {#each trace.cyclesCode as code, i}
                                    <dt class="whitespace-nowrap border-b border-divider bg-soft px-4 py-2.5 text-sm font-semibold">
                                        循環 {i + 1}
                                    </dt>
                                    <dd class="border-b border-divider alg px-4 py-2 [word-spacing:0.3em]">
                                        {code.join(" ")}
                                    </dd>
                                {/each}
                            </dl>
                        {/if}
                    </div>
                {/each}
            </div>
        </div>
    {:else if mode === "pair"}
        <div class="mt-8 max-w-[30rem]">
            <Segmented label="塊的種類" options={pieceTypes} value={pairType} onselect={selectPairType} />
            <button
                type="button"
                class="mt-5 block w-full rounded-xl border border-divider bg-soft py-10 text-center font-mono text-[clamp(3.5rem,11vw,6rem)] font-bold leading-none tracking-[0.2em] text-fg [text-indent:0.2em] transition-colors hover:border-line active:bg-mute"
                aria-label="字母 {pair.split('').join(' ')}，換一組"
                onclick={newPair}
            >
                {pair}
            </button>
        </div>
    {:else}
        <div class="mt-8 max-w-[30rem]">
            <Segmented label="塊的種類" options={pieceTypes} value={recogType} onselect={selectRecogType} />
            <button
                type="button"
                class="mt-5 flex w-full flex-col items-center gap-4 rounded-xl border border-divider bg-soft py-8 transition-colors hover:border-line active:bg-mute"
                aria-label={revealed ? "下一張貼紙" : "顯示答案"}
                onclick={advanceRecog}
            >
                {#if recogItem}
                    <Sticker item={recogItem} />
                {/if}
                {#if revealed && recogItem}
                    <span class="font-mono text-[clamp(3.5rem,11vw,6rem)] font-bold leading-none text-fg">{recogItem.letter}</span>
                    <span class="font-mono text-sm tabular-nums text-fg-2">{recogItem.location}</span>
                {:else}
                    <span class="text-[clamp(3.5rem,11vw,6rem)] leading-none" aria-hidden="true">
                        <span class="block h-[1em] w-[0.72em] rounded-md border-2 border-dashed border-line"></span>
                    </span>
                    <span class="text-sm text-transparent" aria-hidden="true">—</span>
                {/if}
            </button>
        </div>
    {/if}
