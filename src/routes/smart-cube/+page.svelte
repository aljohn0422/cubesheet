<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth } from "lucide-svelte";
    import CubeNet from "$lib/components/blindfold/cube-net.svelte";
    import { canReadAdvertisements, QiyiConnection, requestQiyiCube } from "$lib/smart-cube/qiyi-connection";
    import { faceletsToNet, normalizeMac, type CubeMessage } from "$lib/smart-cube/qiyi-protocol";

    type Status = "idle" | "connecting" | "need-mac" | "connected";

    const MAX_MOVES = 60;
    const MAX_LOG = 500;

    let supported = $state<boolean | null>(null);
    let readsAdvertisements = $state(true);
    let status = $state<Status>("idle");
    let problem = $state("");
    let name = $state("");
    let mac = $state("");
    let macDraft = $state("");
    let battery = $state<number | null>(null);
    let facelets = $state("");
    let moves = $state<string[]>([]);
    let log = $state<string[]>([]);
    let copied = $state(false);

    let connection: QiyiConnection | null = null;

    onMount(() => {
        supported = "bluetooth" in navigator;
        readsAdvertisements = canReadAdvertisements() || /Bluefy/i.test(navigator.userAgent);
        return () => connection?.close();
    });

    function write(line: string) {
        const time = new Date().toISOString().slice(11, 23);
        log = [...log, `${time} ${line}`].slice(-MAX_LOG);
        copied = false;
    }

    function receive(message: CubeMessage) {
        battery = message.battery;
        facelets = message.facelets;
        moves = [...moves, ...message.moves.map((m) => m.move)].slice(-MAX_MOVES);
    }

    function reset() {
        connection?.close();
        connection = null;
        status = "idle";
    }

    function fail(error: unknown) {
        write(`錯誤：${error}`);
        reset();
        problem =
            error instanceof DOMException && error.name === "NotFoundError"
                ? "沒有選到魔方。轉一下魔方喚醒它，再按一次連線。"
                : `連線失敗：${error instanceof Error ? error.message : error}`;
    }

    function finishHandshake(found: string | null) {
        if (found) {
            mac = found;
            status = "connected";
            write(`交握成功，MAC ${found}`);
        } else {
            status = "need-mac";
            write("魔方沒有回應任何 MAC");
        }
    }

    async function connect() {
        problem = "";
        moves = [];
        facelets = "";
        battery = null;
        mac = "";
        log = [];
        status = "connecting";
        try {
            const device = await requestQiyiCube();
            name = device.name ?? "未命名";
            connection = new QiyiConnection(device, {
                onmessage: receive,
                onlog: write,
                ondisconnect: () => {
                    if (status === "connecting") return;
                    reset();
                    problem = "魔方斷線了。";
                },
            });
            finishHandshake(await connection.open());
        } catch (error) {
            fail(error);
        }
    }

    async function tryMac(event: SubmitEvent) {
        event.preventDefault();
        const typed = normalizeMac(macDraft);
        if (!typed) {
            problem = "MAC 是 12 個十六進位字元，例如 CC:A3:00:00:26:25。";
            return;
        }
        problem = "";
        status = "connecting";
        try {
            finishHandshake(await connection!.handshake([typed]));
        } catch (error) {
            fail(error);
        }
    }

    async function copyLog() {
        try {
            await navigator.clipboard.writeText(log.join("\n"));
            copied = true;
        } catch {
            problem = "無法複製，請直接選取下面的紀錄。";
        }
    }
</script>

{#if supported === false}
    <p class="rounded-lg bg-soft px-4 py-3 leading-7">
        這個瀏覽器不支援藍牙。電腦或 Android 請用 Chrome 或 Edge，iPhone 請用 Bluefy。
    </p>
{:else}
    <div class="flex flex-wrap items-center gap-4">
        {#if status === "idle"}
            <button type="button" class="button-brand" disabled={!supported} onclick={connect}>
                <Bluetooth class="size-4" aria-hidden="true" />
                連線
            </button>
        {:else}
            <button type="button" class="button-alt" onclick={reset} disabled={status === "connecting"}>中斷連線</button>
        {/if}
        <p class="text-sm text-fg-2" role="status">
            {#if status === "connecting"}
                連線中…
            {:else if status === "connected"}
                已連上 {name}
            {:else if status === "need-mac"}
                藍牙連上了，但魔方沒有回應
            {:else}
                先轉一下魔方喚醒它，並關掉手機上的魔方 APP
            {/if}
        </p>
    </div>
{/if}

{#if supported && !readsAdvertisements && status !== "connected"}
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

{#if problem}
    <p class="mt-4 text-sm text-errata" role="alert">{problem}</p>
{/if}

{#if status === "need-mac"}
    <form class="mt-6 flex flex-wrap items-end gap-3" onsubmit={tryMac}>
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

{#if facelets}
    <div class="mt-8 grid gap-8 md:grid-cols-2 md:items-start">
        <CubeNet faces={faceletsToNet(facelets)} />
        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm leading-6">
            <dt class="text-fg-2">電量</dt>
            <dd>{battery}%</dd>
            <dt class="text-fg-2">MAC</dt>
            <dd class="alg">{mac}</dd>
            <dt class="text-fg-2">轉動</dt>
            <dd class="alg" data-testid="moves">{moves.join(" ") || "轉一下試試"}</dd>
        </dl>
    </div>
{/if}

{#if log.length > 0}
    <div class="mt-8">
        <div class="mb-2 flex items-center justify-between gap-4">
            <h2 class="text-xl font-semibold leading-7">連線紀錄</h2>
            <button type="button" class="button-outline" onclick={copyLog}>{copied ? "已複製" : "複製紀錄"}</button>
        </div>
        <pre class="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-soft px-4 py-3 text-xs leading-5">{log.join("\n")}</pre>
    </div>
{/if}
