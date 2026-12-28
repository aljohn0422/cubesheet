<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth } from "lucide-svelte";
    import { smartCube } from "$lib/smart-cube/session.svelte";

    let { quick = false }: { quick?: boolean } = $props();

    let macDraft = $state("");
    const known = $derived(quick ? smartCube.cubes : []);

    onMount(() => smartCube.prepare());
</script>

{#if smartCube.supported === false}
    <p class="rounded-lg bg-soft px-4 py-3 leading-7">
        這個瀏覽器不支援藍牙。電腦或 Android 請用 Chrome 或 Edge，iPhone 請用 Bluefy。
    </p>
{:else}
    <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
        {#if smartCube.status === "idle"}
            {#each known as saved (saved.name)}
                <button type="button" class="button-brand max-w-full" onclick={() => smartCube.connect(saved)}>
                    <Bluetooth class="size-4 shrink-0" aria-hidden="true" />
                    <span class="truncate">連線 {saved.label}</span>
                </button>
            {/each}
            <button
                type="button"
                class={smartCube.cubes.length > 0 ? "button-alt" : "button-brand"}
                disabled={!smartCube.supported}
                onclick={() => smartCube.connect(null)}
            >
                <Bluetooth class="size-4" aria-hidden="true" />
                {smartCube.cubes.length > 0 ? "連接新的魔方" : "連線"}
            </button>
        {:else}
            <button type="button" class="button-alt" onclick={() => smartCube.disconnect()}
                >{smartCube.status === "connecting" ? "取消" : "中斷連線"}</button
            >
        {/if}
        <p class="text-sm text-fg-2" role="status">
            {#if smartCube.status === "connecting"}
                連線中，轉一下魔方喚醒它…
            {:else if smartCube.status === "connected"}
                已連上 {smartCube.label}
            {:else if smartCube.status === "need-mac"}
                藍牙連上了，但魔方沒有回應
            {:else}
                先轉一下魔方喚醒它，並關掉手機上的魔方 APP
            {/if}
        </p>
    </div>
{/if}

{#if smartCube.supported && !smartCube.readsAdvertisements && smartCube.cubes.length === 0 && smartCube.status !== "connected"}
    <div class="mt-6 rounded-lg bg-soft px-4 py-3 text-sm leading-6">
        <p class="font-semibold">這個瀏覽器還讀不到魔方的位址，只能用猜的</p>
        <ol class="mt-1 list-decimal pl-5">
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
