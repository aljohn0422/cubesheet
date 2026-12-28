<script lang="ts">
    import { onMount } from "svelte";
    import { BatteryLow, Bluetooth, BluetoothConnected, BluetoothOff, Check, LoaderCircle, Pencil, Plus, Trash2, X } from "lucide-svelte";
    import { MAX_LABEL_LENGTH, type SavedCube } from "$lib/smart-cube/saved-cubes";
    import { smartCube } from "$lib/smart-cube/session.svelte";

    let { manage = false }: { manage?: boolean } = $props();

    const LOW_BATTERY = 15;

    let macDraft = $state("");
    let renaming = $state<string | null>(null);
    let labelDraft = $state("");
    let removing = $state<string | null>(null);

    const shown = $derived(
        smartCube.status === "idle" ? smartCube.cubes : smartCube.status === "connected" && smartCube.current ? [smartCube.current] : [],
    );

    function startRename(saved: SavedCube) {
        removing = null;
        renaming = saved.name;
        labelDraft = saved.label;
    }

    function saveLabel(event: SubmitEvent) {
        event.preventDefault();
        if (renaming) smartCube.change(renaming, { label: labelDraft.trim() || renaming });
        renaming = null;
    }

    function removeCube(saved: SavedCube) {
        smartCube.remove(saved.name);
        removing = null;
    }

    const focusField = (node: HTMLInputElement) => {
        node.focus();
        node.select();
    };

    onMount(() => smartCube.prepare());
</script>

{#snippet names(saved: SavedCube)}
    <span class="min-w-0">
        <span class="block break-words font-semibold leading-6">{saved.label}</span>
        {#if saved.label !== saved.name}
            <span class="block truncate text-xs leading-5 text-fg-2">{saved.name}</span>
        {/if}
    </span>
{/snippet}

{#if smartCube.supported === false}
    <p class="rounded-lg bg-soft px-4 py-3 leading-7">
        這個瀏覽器不支援藍牙。電腦或 Android 請用 Chrome 或 Edge，iPhone 請用 Bluefy。
    </p>
{:else if smartCube.status === "idle" && smartCube.cubes.length === 0}
    <div class="flex justify-center">
        <button type="button" class="button-brand" disabled={!smartCube.supported} onclick={() => smartCube.connect(null)}>
            <Bluetooth class="size-4" aria-hidden="true" />
            連線
        </button>
    </div>
{:else}
    <ul class="divide-y divide-divider overflow-hidden rounded-xl border border-divider" data-testid="cubes">
        {#each shown as saved (saved.name)}
            <li class="flex min-h-14 items-center">
                {#if renaming === saved.name}
                    <form class="flex min-w-0 flex-1 items-center gap-1 py-1.5 pl-3 pr-1.5" onsubmit={saveLabel}>
                        <input
                            class="min-h-11 min-w-0 flex-1 rounded-lg border border-line px-3"
                            aria-label="魔方名稱"
                            bind:value={labelDraft}
                            maxlength={MAX_LABEL_LENGTH}
                            autocomplete="off"
                            use:focusField
                        />
                        <button type="submit" class="icon-button bg-transparent" aria-label="儲存" title="儲存">
                            <Check class="size-5" aria-hidden="true" />
                        </button>
                        <button type="button" class="icon-button bg-transparent" aria-label="取消" title="取消" onclick={() => (renaming = null)}>
                            <X class="size-5" aria-hidden="true" />
                        </button>
                    </form>
                {:else}
                    {#if smartCube.status === "idle"}
                        <button
                            type="button"
                            class="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-2 text-left -outline-offset-2 transition-colors hover:bg-soft active:bg-mute"
                            onclick={() => smartCube.connect(saved)}
                        >
                            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand">
                                <Bluetooth class="size-5" aria-hidden="true" />
                            </span>
                            <span class="sr-only">連線</span>
                            {@render names(saved)}
                        </button>
                    {:else}
                        <div class="flex min-w-0 flex-1 items-center gap-3 px-3 py-2">
                            <span class="grid size-9 shrink-0 place-items-center rounded-full bg-soft">
                                <BluetoothConnected class="size-5" aria-hidden="true" />
                            </span>
                            <span class="sr-only" role="status">已連上</span>
                            {@render names(saved)}
                            {#if smartCube.battery !== null && smartCube.battery <= LOW_BATTERY}
                                <span class="ml-auto flex shrink-0 items-center gap-1 text-sm tabular-nums text-errata">
                                    <BatteryLow class="size-5" aria-hidden="true" />
                                    <span class="sr-only">電量剩</span>
                                    {smartCube.battery}%
                                </span>
                            {/if}
                        </div>
                    {/if}
                    {#if removing === saved.name}
                        <button type="button" class="button-outline text-errata" onclick={() => removeCube(saved)}>移除</button>
                        <button type="button" class="icon-button mr-1.5 bg-transparent" aria-label="取消" title="取消" onclick={() => (removing = null)}>
                            <X class="size-5" aria-hidden="true" />
                        </button>
                    {:else}
                        {#if manage}
                            <button type="button" class="icon-button bg-transparent text-fg-2" aria-label="改名" title="改名" onclick={() => startRename(saved)}>
                                <Pencil class="size-5" aria-hidden="true" />
                            </button>
                        {/if}
                        {#if smartCube.status === "connected"}
                            <button
                                type="button"
                                class="icon-button mr-1.5 bg-transparent text-fg-2"
                                aria-label="中斷連線"
                                title="中斷連線"
                                onclick={() => smartCube.disconnect()}
                            >
                                <BluetoothOff class="size-5" aria-hidden="true" />
                            </button>
                        {:else if manage}
                            <button
                                type="button"
                                class="icon-button mr-1.5 bg-transparent text-fg-2"
                                aria-label="移除"
                                title="移除"
                                onclick={() => {
                                    renaming = null;
                                    removing = saved.name;
                                }}
                            >
                                <Trash2 class="size-5" aria-hidden="true" />
                            </button>
                        {/if}
                    {/if}
                {/if}
            </li>
        {/each}
        {#if smartCube.status === "idle"}
            <li>
                <button
                    type="button"
                    class="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left text-fg-2 -outline-offset-2 transition-colors hover:bg-soft active:bg-mute"
                    onclick={() => smartCube.connect(null)}
                >
                    <span class="grid size-9 shrink-0 place-items-center rounded-full bg-soft">
                        <Plus class="size-5" aria-hidden="true" />
                    </span>
                    新的魔方
                </button>
            </li>
        {:else if smartCube.status !== "connected"}
            <li class="flex min-h-14 items-center gap-3 pl-3 pr-1.5">
                {#if smartCube.status === "connecting"}
                    <span class="grid size-9 shrink-0 place-items-center">
                        <LoaderCircle class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    </span>
                {/if}
                <span class="min-w-0 flex-1 truncate font-semibold" role="status">
                    {smartCube.status === "connecting" ? "轉一下魔方" : smartCube.name}
                </span>
                <button type="button" class="icon-button bg-transparent" aria-label="取消連線" title="取消連線" onclick={() => smartCube.disconnect()}>
                    <X class="size-5" aria-hidden="true" />
                </button>
            </li>
        {/if}
    </ul>
{/if}

{#if smartCube.status === "need-mac" && !smartCube.readsAdvertisements}
    <div class="mt-6 rounded-lg bg-soft px-4 py-3 text-sm leading-6">
        <ol class="list-decimal pl-5">
            <li>
                在網址列貼上 <code class="select-all break-all">chrome://flags/#enable-experimental-web-platform-features</code>
            </li>
            <li>把 Experimental Web Platform features 改成 Enabled，重新啟動瀏覽器</li>
            <li>回到這頁再連線</li>
        </ol>
    </div>
{/if}

{#if smartCube.problem}
    <p class="mt-4 text-sm text-errata" role="alert">{smartCube.problem}</p>
{/if}

{#if smartCube.status === "need-mac"}
    <form
        class="mt-6 flex flex-wrap items-end gap-3"
        onsubmit={(event) => {
            event.preventDefault();
            smartCube.tryMac(macDraft);
        }}
    >
        <label class="text-sm font-medium">
            魔方的 MAC 位址
            <input
                class="alg mt-1 block min-h-11 w-56 rounded-lg border border-line px-3"
                bind:value={macDraft}
                placeholder="CC:A3:00:00:26:25"
                autocomplete="off"
            />
        </label>
        <button type="submit" class="button-alt">再試一次</button>
    </form>
{/if}
