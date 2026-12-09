<script lang="ts">
	import type { Path } from '$app/types';
	import { asset, resolve } from '$app/paths';
	import { page } from '$app/state';
	import DragCloseWarning from '#lib/comparison/DragCloseWarning.svelte';
	import icon from '#lib/assets/icons/icon.svg';
	import { locales, localizeHref } from '#lib/paraglide/runtime.js';
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<DragCloseWarning />

<svelte:head>
	<meta name="theme-color" content="#ffffff" />
	<link rel="manifest" href={resolve('/manifest.webmanifest')} />
	<link rel="icon" href={asset('favicon.ico')} sizes="16x16" />
	<link rel="icon" href={icon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={asset('icons/apple-touch-icon.png')} />
</svelte:head>

{@render children()}

<div style="display:none">
	{#each locales as locale (locale)}
		<a href={resolve(localizeHref(page.url.pathname, { locale }) as Path)}>{locale}</a>
	{/each}
</div>
