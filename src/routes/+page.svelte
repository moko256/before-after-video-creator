<script lang="ts">
	import { onDestroy } from 'svelte';
	import { recallClip } from '#lib/comparison/clip.js';
	import { ComparisonSession } from '#lib/comparison/comparison-session.svelte.js';
	import { clipAspect, fittedPreviewWidth } from '#lib/comparison/preview-fit.js';
	import PropertyPanel from '#lib/comparison/PropertyPanel.svelte';
	import SeekBar from '#lib/comparison/SeekBar.svelte';
	import VideoPane from '#lib/comparison/VideoPane.svelte';
	import type { RangeGesture } from '#lib/comparison/seek.js';
	import type { TimelineAlignment } from '#lib/comparison/timing.js';
	import * as m from '#lib/paraglide/messages.js';

	const session = new ComparisonSession();

	let columnWidth = $state(0);
	let availableHeight = $state(0);

	let beforeAspect = $derived(aspectOf(session.beforeSessionId));
	let afterAspect = $derived(aspectOf(session.afterSessionId));
	let previewWidth = $derived(
		columnWidth > 0
			? fittedPreviewWidth(columnWidth, availableHeight, [beforeAspect, afterAspect])
			: null
	);
	let titleScale = $derived(
		previewWidth != null && columnWidth > 0 ? Math.min(1, previewWidth / columnWidth) : 1
	);
	let centerPreview = $derived(titleScale < 0.999);

	function aspectOf(sessionId: string | null): number {
		const clip = sessionId ? recallClip(sessionId) : undefined;
		return clipAspect(clip?.displayWidth ?? 0, clip?.displayHeight ?? 0);
	}

	function watchPreviewFit(section: HTMLElement) {
		const measure = () => {
			const grid = section.querySelector<HTMLElement>('[data-preview-grid]');
			const controls = section.querySelector<HTMLElement>('[data-preview-controls]');
			const range = section.querySelector<HTMLElement>('[data-preview-range]');
			const seek = section.querySelector<HTMLElement>('[data-preview-seek]');
			const main = section.parentElement;
			if (!grid || !controls || !range || !seek || !main) return;
			const mainStyle = getComputedStyle(main);
			const padY = parseFloat(mainStyle.paddingTop) + parseFloat(mainStyle.paddingBottom);
			const sectionStyle = getComputedStyle(section);
			const sectionGap = parseFloat(sectionStyle.rowGap || sectionStyle.gap) || 0;
			const gridStyle = getComputedStyle(grid);
			const rowGap = parseFloat(gridStyle.rowGap || gridStyle.gap) || 0;
			const colGap = parseFloat(gridStyle.columnGap || gridStyle.gap) || 0;
			const budget = window.innerHeight - padY;
			const chrome = controls.offsetHeight + range.offsetHeight + seek.offsetHeight;
			availableHeight = budget - chrome - sectionGap - rowGap * 2;
			columnWidth = Math.max(0, (grid.clientWidth - colGap) / 2);
		};
		const observer = new ResizeObserver(measure);
		observer.observe(section);
		for (const node of section.querySelectorAll(
			'[data-preview-grid],[data-preview-controls],[data-preview-range],[data-preview-seek]'
		)) {
			observer.observe(node);
		}
		window.addEventListener('resize', measure);
		measure();
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', measure);
		};
	}

	onDestroy(() => {
		session.destroy();
	});
</script>

<main class="flex min-h-dvh flex-col gap-4 p-4 md:flex-row md:items-start">
	<section
		class="flex min-w-0 flex-1 flex-col gap-2"
		aria-label={m.preview_region()}
		{@attach watchPreviewFit}
	>
		<h1 class="sr-only">{m.app_title()}</h1>
		<div
			class="@container grid grid-cols-2 grid-rows-[auto_minmax(0,auto)_auto] items-start gap-2"
			data-preview-grid
		>
			<VideoPane
				class="row-span-3 grid-rows-subgrid"
				side={m.before()}
				bind:title={session.beforeTitle}
				fontSizePercent={session.fontSizePercent}
				bind:sessionId={session.beforeSessionId}
				bind:range={session.beforeRange}
				bind:media={session.beforeMedia}
				{previewWidth}
				{titleScale}
				{centerPreview}
				onrangegesture={(gesture: RangeGesture) => session.onRangeGesture('before', gesture)}
				ontimeupdate={() => session.onPreviewTime()}
			/>
			<VideoPane
				class="row-span-3 grid-rows-subgrid"
				side={m.after()}
				bind:title={session.afterTitle}
				fontSizePercent={session.fontSizePercent}
				bind:sessionId={session.afterSessionId}
				bind:range={session.afterRange}
				bind:media={session.afterMedia}
				{previewWidth}
				{titleScale}
				{centerPreview}
				onrangegesture={(gesture: RangeGesture) => session.onRangeGesture('after', gesture)}
				ontimeupdate={() => session.onPreviewTime()}
			/>
		</div>
		<div data-preview-seek>
			<SeekBar
				playing={session.playing}
				bind:position={session.position}
				duration={session.duration}
				ontoggle={() => session.togglePlayback()}
				onseek={(next: number) => session.onSeek(next)}
				alignment={session.alignment}
				onscrubstart={() => session.onScrubStart()}
				onscrubend={() => session.onScrubEnd()}
				onalign={(next: TimelineAlignment) => session.setAlignment(next)}
			/>
		</div>
	</section>
	<PropertyPanel
		class="w-full md:w-80 md:shrink-0"
		bind:fontSizePercent={session.fontSizePercent}
		bind:width={session.width}
		bind:fps={session.fps}
		bind:format={session.format}
		bind:quality={session.quality}
		generating={session.generating}
		progress={session.progress}
		canGenerate={session.canGenerate}
		resultUrl={session.resultUrl}
		resultFormat={session.resultFormat}
		errorMessage={session.errorMessage}
		ongenerate={() => session.generate()}
		ondownload={() => session.download()}
	/>
</main>
