<script lang="ts">
	import { Dialog as DialogPrimitive, type WithoutChildrenOrChild } from "bits-ui";
	import X from "lucide-svelte/icons/x";
	import type { Snippet } from "svelte";
	import * as Dialog from "./index.js";
	import { cn } from "$lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		portalProps,
		children,
		onOpenAutoFocus,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
		portalProps?: DialogPrimitive.PortalProps;
		children: Snippet;
	} = $props();

	function handleOpenAutoFocus(event: Event) {
		onOpenAutoFocus?.(event);
		if (event.defaultPrevented) return;
		event.preventDefault();
		requestAnimationFrame(() => {
			const target =
				ref?.querySelector<HTMLElement>("[data-autofocus]") ??
				ref?.querySelector<HTMLElement>("button, [href], input, [tabindex]:not([tabindex='-1'])");
			target?.focus();
		});
	}
</script>

<Dialog.Portal {...portalProps}>
	<Dialog.Overlay />
	<DialogPrimitive.Content
		bind:ref
		class={cn(
			"fixed left-[50%] top-[50%] z-50 grid max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto overscroll-contain translate-x-[-50%] translate-y-[-50%] gap-4 rounded-xl bg-white p-6 shadow-float",
			className
		)}
		onOpenAutoFocus={handleOpenAutoFocus}
		{...restProps}
	>
		{@render children?.()}
		<DialogPrimitive.Close
			class="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-mute hover:text-fg"
		>
			<X class="size-5" aria-hidden="true" />
			<span class="sr-only">關閉</span>
		</DialogPrimitive.Close>
	</DialogPrimitive.Content>
</Dialog.Portal>
