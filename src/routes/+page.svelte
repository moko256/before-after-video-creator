<script lang="ts">
	import { generateComparison } from '#lib/comparison/generate.js';
	import PropertyPanel from '#lib/comparison/PropertyPanel.svelte';
	import { recallClip } from '#lib/comparison/clip.js';
	import SeekBar from '#lib/comparison/SeekBar.svelte';
	import VideoPane from '#lib/comparison/VideoPane.svelte';

	let beforeTitle = $state('Before');
	let afterTitle = $state('After');
	let beforeSessionId = $state<string | null>(null);
	let afterSessionId = $state<string | null>(null);
	let beforeRange = $state([0, 0]);
	let afterRange = $state([0, 0]);
	let fontSizePercent = $state(8);
	let width = $state(1024);
	let height = $state(768);
	let fps = $state(60);
	let format = $state<'webm' | 'mp4' | 'gif'>('webm');
	let quality = $state<'highest' | 'high' | 'medium' | 'low'>('highest');

	let playing = $state(false);
	let generating = $state(false);
	let errorMessage = $state('');
	let resultUrl = $state<string | null>(null);
	let resultFormat = $state<'webm' | 'mp4' | 'gif'>('webm');
	let generatedKey = $state<string | null>(null);

	let safeWidth = $derived(width > 0 ? width : 1024);
	let safeHeight = $derived(height > 0 ? height : 768);
	let settingsKey = $derived(
		JSON.stringify({
			beforeTitle,
			afterTitle,
			fontSizePercent,
			width,
			height,
			fps,
			format,
			quality,
			beforeSessionId,
			afterSessionId,
			beforeRange,
			afterRange
		})
	);
	let canGenerate = $derived(
		!generating &&
			beforeSessionId !== null &&
			afterSessionId !== null &&
			generatedKey !== settingsKey
	);

	async function generate() {
		const before = beforeSessionId ? recallClip(beforeSessionId) : undefined;
		const after = afterSessionId ? recallClip(afterSessionId) : undefined;
		if (!before || !after) return;
		const key = settingsKey;
		const requestedFormat = format;
		generating = true;
		errorMessage = '';
		try {
			const blob = await generateComparison({
				before,
				after,
				beforeStart: beforeRange[0] ?? 0,
				beforeEnd: beforeRange[1] ?? 0,
				afterStart: afterRange[0] ?? 0,
				afterEnd: afterRange[1] ?? 0,
				width: safeWidth,
				height: safeHeight,
				fps: fps > 0 ? fps : 1,
				format,
				quality,
				beforeTitle,
				afterTitle,
				fontSizePercent
			});
			if (resultUrl) URL.revokeObjectURL(resultUrl);
			resultUrl = URL.createObjectURL(blob);
			resultFormat = requestedFormat;
			generatedKey = key;
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : '生成に失敗しました';
		} finally {
			generating = false;
		}
	}

	function download() {
		if (!resultUrl) return;
		const link = document.createElement('a');
		link.href = resultUrl;
		link.download = `comparison.${resultFormat}`;
		link.hidden = true;
		document.body.append(link);
		link.click();
		link.remove();
	}
</script>

<main class="flex flex-col gap-4 p-4 md:flex-row md:items-start">
	<section class="flex min-w-0 flex-1 flex-col gap-2" aria-label="プレビュー">
		<h1 class="sr-only">ビフォーアフター動画</h1>
		<div
			class="@container grid grid-cols-2 divide-x divide-white/25 overflow-hidden rounded-lg border bg-neutral-950"
			style:aspect-ratio="{safeWidth} / {safeHeight}"
		>
			<VideoPane
				side="Before"
				bind:title={beforeTitle}
				{fontSizePercent}
				{playing}
				bind:sessionId={beforeSessionId}
				bind:range={beforeRange}
			/>
			<VideoPane
				side="After"
				bind:title={afterTitle}
				{fontSizePercent}
				{playing}
				bind:sessionId={afterSessionId}
				bind:range={afterRange}
			/>
		</div>
		<SeekBar bind:playing />
	</section>
	<PropertyPanel
		class="w-full md:w-80 md:shrink-0"
		bind:fontSizePercent
		bind:width
		bind:height
		bind:fps
		bind:format
		bind:quality
		{generating}
		{canGenerate}
		{resultUrl}
		{errorMessage}
		ongenerate={generate}
		ondownload={download}
	/>
</main>
