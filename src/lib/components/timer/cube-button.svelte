<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth, BluetoothConnected, BluetoothOff, LoaderCircle, Plus, X } from "lucide-svelte";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import type { SavedCube } from "$lib/smart-cube/saved-cubes";

    let { open = $bindable(false) }: { open?: boolean } = $props();

    let box = $state<HTMLElement>();
    let button = $state<HTMLButtonElement>();

    const LOW_BATTERY = 15;
    const connected = $derived(smartCube.status === "connected");
    const label = $derived(connected ? `智能魔方：${smartCube.current?.label ?? smartCube.name}` : "連智能魔方");

    onMount(() => smartCube.prepare());

    function toggle() {
        if (open) return close();
        open = true;
        if (smartCube.status === "idle" && smartCube.cubes.length <= 1) connect(smartCube.cubes[0] ?? null);
    }

    async function connect(saved: SavedCube | null) {
        await smartCube.connect(saved);
        const cancelled = smartCube.status === "idle" && smartCube.problem === "" && smartCube.cubes.length === 0;
        if (smartCube.status === "connected" || cancelled) close();
    }

    function disconnect() {
        smartCube.disconnect();
        close();
    }

    function close() {
        open = false;
    }

    export function back() {
        close();
        button?.focus();
    }

    function closeOutside(e: PointerEvent) {
        if (open && !box?.contains(e.target as Node)) close();
    }

    function leave(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (open && next && !box?.contains(next)) close();
    }
</script>

<svelte:window onpointerdown={closeOutside} />

{#if smartCube.supported}
    <div class="cube" bind:this={box} onfocusout={leave}>
        <button type="button" class="tool-button" class:connected bind:this={button} aria-label={label} title={label} aria-expanded={open} aria-controls="cube-menu" onclick={toggle}>
            {#if smartCube.status === "connecting"}
                <LoaderCircle class="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {:else if connected}
                <BluetoothConnected class="size-5" aria-hidden="true" />
            {:else}
                <Bluetooth class="size-5" aria-hidden="true" />
            {/if}
        </button>

        {#if open}
            <div id="cube-menu" class="menu">
                {#if smartCube.status === "connecting"}
                    <p class="line" role="status">轉一下魔方</p>
                    <button type="button" class="item muted" onclick={() => smartCube.disconnect()}><X class="size-4" aria-hidden="true" />取消</button>
                {:else if smartCube.status === "need-mac"}
                    <p class="line" role="alert">魔方沒有回應</p>
                    <a class="item" href="/smart-cube">到「智能魔方」設定</a>
                    <button type="button" class="item muted" onclick={() => smartCube.disconnect()}><X class="size-4" aria-hidden="true" />取消</button>
                {:else if connected}
                    <p class="line name">
                        <span class="truncate">{smartCube.current?.label ?? smartCube.name}</span>
                        {#if smartCube.battery !== null && smartCube.battery <= LOW_BATTERY}<span class="problem">電量 {smartCube.battery}%</span>{/if}
                    </p>
                    <button type="button" class="item muted" onclick={disconnect}><BluetoothOff class="size-4" aria-hidden="true" />中斷連線</button>
                {:else}
                    {#if smartCube.problem}<p class="line problem" role="alert">{smartCube.problem}</p>{/if}
                    {#each smartCube.cubes as saved (saved.name)}
                        <button type="button" class="item" onclick={() => connect(saved)}><Bluetooth class="size-4" aria-hidden="true" /><span class="truncate">{saved.label}</span></button>
                    {/each}
                    <button type="button" class="item muted" onclick={() => connect(null)}><Plus class="size-4" aria-hidden="true" />新的魔方</button>
                {/if}
            </div>
        {/if}
    </div>
{/if}

<style>
    .cube {
        position: relative;
    }

    .connected {
        color: var(--ink);
    }

    .menu {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        z-index: 10;
        width: 224px;
        padding: 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--panel);
        box-shadow: 0 12px 32px var(--shadow);
        font-size: 0.9375rem;
        animation: menu-in 0.15s ease-out;
    }

    .line {
        padding: 8px 10px;
        line-height: 1.25rem;
    }

    .name {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-weight: 600;
    }

    .problem {
        flex: none;
        font-size: 0.8125rem;
        font-weight: 500;
        color: var(--danger);
    }

    .item {
        display: flex;
        width: 100%;
        min-height: 36px;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        border-radius: 8px;
        text-align: left;
    }

    .item:focus-visible {
        outline-width: 1px;
        outline-offset: -1px;
    }

    @media (hover: hover) {
        .item:hover {
            background: var(--hover);
        }
    }

    @media (max-width: 600px) {
        .menu {
            right: -128px;
        }
    }

    @keyframes menu-in {
        from {
            opacity: 0;
            translate: 0 -4px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .menu {
            animation: none;
        }
    }
</style>
