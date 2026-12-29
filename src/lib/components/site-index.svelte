<script lang="ts">
    import { version } from "$app/environment";
    import { page } from "$app/state";
    import { navGroups, notation } from "$lib/nav";

    let { onnavigate }: { onnavigate?: () => void } = $props();

    const isActive = (url: string) => page.url.pathname === url;

    const idle = "font-medium text-fg-2 hover:text-fg";
    const current = "font-semibold text-brand-text";
</script>

<nav aria-label="目錄">
    <ul class="pb-4">
        <li>
            <a
                href="/"
                onclick={onnavigate}
                class="nav-link {isActive('/') ? current : idle}"
                aria-current={isActive("/") ? "page" : undefined}>首頁</a
            >
        </li>
        <li>
            <a
                href={notation.url}
                onclick={onnavigate}
                class="nav-link {isActive(notation.url) ? current : idle}"
                aria-current={isActive(notation.url) ? "page" : undefined}>{notation.title}</a
            >
        </li>
    </ul>

    {#each navGroups.filter((g) => g.items.some((item) => item.url)) as group (group.title)}
        <section class="border-t border-divider py-4">
            <h2 class="py-1 text-sm font-bold text-fg">{group.title}</h2>
            <ul>
                {#each group.items.filter((item) => item.url) as item (item.url)}
                    {@const active = isActive(item.url!)}
                    <li>
                        <a
                            href={item.url}
                            onclick={onnavigate}
                            class="nav-link {active ? current : idle}"
                            aria-current={active ? "page" : undefined}
                        >
                            <span>{item.title}</span>
                            {#if item.extent !== undefined}
                                <span class="text-xs font-normal tabular-nums text-fg-2">{item.extent}</span>
                            {/if}
                        </a>
                    </li>
                {/each}
            </ul>
        </section>
    {/each}
</nav>

<p class="border-t border-divider pt-4 text-xs tabular-nums text-fg-2">版本 {version}</p>
