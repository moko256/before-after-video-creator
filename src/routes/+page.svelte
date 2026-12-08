<script lang="ts">
	import { onDestroy } from 'svelte';
	import { generateComparison } from '#lib/comparison/generate.js';
	import PropertyPanel from '#lib/comparison/PropertyPanel.svelte';
	import { recallClip, type OpenedClip } from '#lib/comparison/clip.js';
	import SeekBar from '#lib/comparison/SeekBar.svelte';
	import {
		globalPosition,
		outputTimeAt,
		reachedClipEnd,
		seekAfterRangeEdit,
		seekStep,
		sourceTimeAt,
		type RangeGesture
	} from '#lib/comparison/seek.js';
	import { selectedDuration, selectionTiming, type ClipTiming } from '#lib/comparison/timing.js';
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
	let position = $state(0);
	let scrubbing = $state(false);
	let beforeMedia = $state<HTMLVideoElement | null>(null);
	let afterMedia = $state<HTMLVideoElement | null>(null);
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

	type Side = 'before' | 'after';

	let holds = 0;
	let tickTimer: ReturnType<typeof setInterval> | undefined;
	let applyingSeek = false;
	let placed = 0;

	function clipFor(side: Side): OpenedClip | undefined {
		const id = side === 'before' ? beforeSessionId : afterSessionId;
		return id ? recallClip(id) : undefined;
	}

	function rangeFor(side: Side): number[] {
		return side === 'before' ? beforeRange : afterRange;
	}

	function mediaFor(side: Side): HTMLVideoElement | null {
		return side === 'before' ? beforeMedia : afterMedia;
	}

	function timingFor(side: Side): ClipTiming | null {
		const clip = clipFor(side);
		if (!clip || !(clip.frameRate > 0)) return null;
		const range = rangeFor(side);
		return selectionTiming(clip, range[0] ?? 0, range[1] ?? 0);
	}

	function durationOf(side: Side): number {
		const timing = timingFor(side);
		return timing ? selectedDuration(timing) : 0;
	}

	function timelineDuration(): number {
		return Math.max(durationOf('before'), durationOf('after'));
	}

	let duration = $derived(timelineDuration());

	function previewTime(side: Side): number | null {
		const video = mediaFor(side);
		const timing = timingFor(side);
		if (!video || !timing) return null;
		return outputTimeAt(timing, video.currentTime);
	}

	function realPosition(): number {
		return globalPosition([previewTime('before'), previewTime('after')], timelineDuration());
	}

	function placeSide(side: Side, outputTime: number) {
		const video = mediaFor(side);
		const timing = timingFor(side);
		if (!video || !timing) return;
		const time = sourceTimeAt(timing, outputTime);
		if (!Number.isFinite(time) || Math.abs(video.currentTime - time) <= 0.001) return;
		try {
			video.currentTime = time;
		} catch {
			// Metadata may not be available yet.
		}
	}

	function seekVideos(outputTime: number) {
		applyingSeek = true;
		placeSide('before', outputTime);
		placeSide('after', outputTime);
		queueMicrotask(() => {
			applyingSeek = false;
		});
	}

	function pauseVideos() {
		beforeMedia?.pause();
		afterMedia?.pause();
	}

	function playVideos() {
		for (const side of ['before', 'after'] as const) {
			const video = mediaFor(side);
			const timing = timingFor(side);
			if (!video || !timing) continue;
			if (reachedClipEnd(timing, video.currentTime)) {
				video.pause();
				continue;
			}
			void video.play().catch(() => {
				if (playing) stopPlayback();
			});
		}
	}

	function showPosition(next: number) {
		const limit = timelineDuration();
		const clamped = Math.min(limit > 0 ? limit : 0, Math.max(0, next));
		position = clamped;
		placed = clamped;
		return clamped;
	}

	function moveTo(outputTime: number) {
		const next = showPosition(outputTime);
		seekVideos(next);
		return next;
	}

	function stopPlayback(snap?: number) {
		clearInterval(tickTimer);
		tickTimer = undefined;
		const next = snap ?? realPosition();
		playing = false;
		pauseVideos();
		showPosition(next);
	}

	function sidesFinished(): boolean {
		const before = timingFor('before');
		const after = timingFor('after');
		if (!before && !after) return false;
		const beforeDone = !before || reachedClipEnd(before, beforeMedia?.currentTime ?? 0);
		const afterDone = !after || reachedClipEnd(after, afterMedia?.currentTime ?? 0);
		return beforeDone && afterDone;
	}

	function onTick() {
		if (!playing || holds > 0 || scrubbing) return;
		const limit = timelineDuration();
		if (!(limit > 0)) {
			stopPlayback(0);
			return;
		}
		if (sidesFinished()) {
			stopPlayback(limit);
			return;
		}
		showPosition(realPosition());
	}

	function togglePlayback() {
		if (playing) {
			stopPlayback();
			return;
		}
		const limit = timelineDuration();
		if (!(limit > 0)) {
			playing = true;
			return;
		}
		moveTo(position >= limit - 0.001 ? 0 : position);
		playing = true;
		playVideos();
		clearInterval(tickTimer);
		tickTimer = setInterval(onTick, 1000);
	}

	function onSeek(next: number) {
		const limit = timelineDuration();
		const step = seekStep(limit);
		const clamped = Math.min(limit > 0 ? limit : 0, Math.max(0, next));
		if (!scrubbing && Math.abs(clamped - placed) <= step / 2) return;
		moveTo(clamped);
		if (playing && limit > 0 && clamped >= limit - step / 2) stopPlayback(limit);
	}

	function onPreviewTime() {
		if (applyingSeek || !playing || holds > 0 || scrubbing) return;
		for (const side of ['before', 'after'] as const) {
			const video = mediaFor(side);
			const timing = timingFor(side);
			if (!video || !timing || !reachedClipEnd(timing, video.currentTime)) continue;
			video.pause();
			applyingSeek = true;
			placeSide(side, selectedDuration(timing));
			applyingSeek = false;
		}
		if (sidesFinished()) stopPlayback(timelineDuration());
	}

	function onRangeGesture(side: Side, gesture: RangeGesture) {
		if (gesture.holding) {
			holds += 1;
			if (holds === 1) pauseVideos();
			return;
		}
		holds = Math.max(0, holds - 1);
		const target = seekAfterRangeEdit(gesture, durationOf(side));
		if (target !== null) moveTo(target);
		if (playing && holds === 0) playVideos();
	}

	function onScrubStart() {
		scrubbing = true;
	}

	function onScrubEnd() {
		scrubbing = false;
	}

	onDestroy(() => {
		clearInterval(tickTimer);
	});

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
				bind:media={beforeMedia}
				onrangegesture={(gesture: RangeGesture) => onRangeGesture('before', gesture)}
				ontimeupdate={onPreviewTime}
			/>
			<VideoPane
				side="After"
				bind:title={afterTitle}
				{fontSizePercent}
				{playing}
				bind:sessionId={afterSessionId}
				bind:range={afterRange}
				bind:media={afterMedia}
				onrangegesture={(gesture: RangeGesture) => onRangeGesture('after', gesture)}
				ontimeupdate={onPreviewTime}
			/>
		</div>
		<SeekBar
			{playing}
			bind:position
			{duration}
			ontoggle={togglePlayback}
			onseek={onSeek}
			onscrubstart={onScrubStart}
			onscrubend={onScrubEnd}
		/>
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
		{resultFormat}
		{errorMessage}
		ongenerate={generate}
		ondownload={download}
	/>
</main>
