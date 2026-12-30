<script lang="ts">
    import { page } from "$app/state";

    const notFound = $derived(page.status === 404);
    const offline = $derived(page.status !== 404 && typeof navigator !== "undefined" && !navigator.onLine);
</script>

<div class="max-w-xl py-6">
    <h1 class="page-title">
        {notFound ? "找不到這一頁" : offline ? "沒有網路" : "發生錯誤"}
    </h1>
    <p class="mt-3 leading-7 text-fg-2">
        {notFound
            ? "網址可能打錯了，或這一頁已經搬家。可以從目錄重新找。"
            : offline
              ? "這一頁要連上網路才能打開。"
              : `頁面載入時出了問題（${page.status}），重新整理通常就會好。`}
    </p>
    <a
        href={offline ? "/timer" : "/"}
        class="button-brand mt-8"
        >{offline ? "回計時器" : "回首頁"}</a
    >
</div>
