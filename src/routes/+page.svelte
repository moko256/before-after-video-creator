<script lang="ts">
	import PropertyPanel from '#lib/comparison/PropertyPanel.svelte';
	import SeekBar from '#lib/comparison/SeekBar.svelte';
	import VideoPane from '#lib/comparison/VideoPane.svelte';

	let beforeTitle = $state('Before');
	let afterTitle = $state('After');
	let fontSizePercent = $state(8);
	let width = $state(1024);
	let height = $state(768);
	let fps = $state(60);
	let format = $state<'webm' | 'mp4' | 'gif'>('webm');
	let quality = $state<'highest' | 'high' | 'medium' | 'low'>('highest');

	let safeWidth = $derived(width > 0 ? width : 1024);
	let safeHeight = $derived(height > 0 ? height : 768);
</script>

<main class="flex flex-col gap-4 p-4 md:flex-row md:items-start">
	<section class="flex min-w-0 flex-1 flex-col gap-2" aria-label="プレビュー">
		<h1 class="sr-only">ビフォーアフター動画</h1>
		<div
			class="@container grid grid-cols-2 divide-x divide-white/25 overflow-hidden rounded-lg border bg-neutral-950"
			style:aspect-ratio="{safeWidth} / {safeHeight}"
		>
			<VideoPane side="Before" bind:title={beforeTitle} {fontSizePercent} />
			<VideoPane side="After" bind:title={afterTitle} {fontSizePercent} />
		</div>
		<SeekBar />
	</section>
	<PropertyPanel
		class="w-full md:w-80 md:shrink-0"
		bind:fontSizePercent
		bind:width
		bind:height
		bind:fps
		bind:format
		bind:quality
	/>
</main>
