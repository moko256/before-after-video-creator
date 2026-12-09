<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { forgetClip, rememberClip, openClip, recallClip } from '#lib/comparison/clip.js';
	import { formatClipCount, type RangeGesture } from '#lib/comparison/seek.js';
	import { selectedDuration, selectionTiming } from '#lib/comparison/timing.js';
	import { titleStrokeWidth } from '#lib/comparison/titles.js';
	import { cn } from '#lib/utils.js';
	import * as m from '#lib/paraglide/messages.js';

	let {
		side,
		title = $bindable(''),
		fontSizePercent,
		sessionId = $bindable<string | null>(null),
		range = $bindable([0, 0]),
		media = $bindable<HTMLVideoElement | null>(null),
		previewWidth = null,
		titleScale = 1,
		centerPreview = false,
		class: className = '',
		onrangegesture,
		ontimeupdate
	}: {
		side: string;
		title: string;
		fontSizePercent: number;
		sessionId: string | null;
		range: number[];
		media?: HTMLVideoElement | null;
		previewWidth?: number | null;
		titleScale?: number;
		centerPreview?: boolean;
		class?: string;
		onrangegesture?: (gesture: RangeGesture) => void;
		ontimeupdate?: () => void;
	} = $props();

	let fileName = $state('');
	let objectUrl = $state<string | null>(null);
	let lastFrame = $state(0);
	let startField = $state('0');
	let endField = $state('0');
	let dragging = $state(false);
	let dragOver = $state(false);
	let dragDepth = 0;
	let loading = $state(false);
	let loadError = $state('');
	let fileInput: HTMLInputElement | null = null;
	let loadGeneration = 0;
	let committed: [number, number] = [0, 0];

	let fontScale = $derived(fontSizePercent > 0 ? fontSizePercent : 0);
	let timerScale = $derived(fontScale / 4);
	let source = $derived(sessionId ? recallClip(sessionId) : undefined);
	let selectionClock = $derived.by(() => {
		if (!source || !(source.frameRate > 0)) return formatClipCount(0);
		return formatClipCount(selectedDuration(selectionTiming(source, range[0] ?? 0, range[1] ?? 0)));
	});
	let previewAspect = $derived.by(() => {
		const width = source?.displayWidth ?? 0;
		const height = source?.displayHeight ?? 0;
		if (!(width > 0) || !(height > 0)) return '1 / 1';
		return `1 / ${Math.max(1, height / width)}`;
	});

	function rememberInput(node: HTMLInputElement) {
		fileInput = node;
		return () => {
			fileInput = null;
		};
	}

	function rememberMedia(node: HTMLVideoElement) {
		media = node;
		return () => {
			if (media === node) media = null;
		};
	}

	function emitRange(startChanged: boolean, endChanged: boolean, holding = false) {
		onrangegesture?.({ holding, startChanged, endChanged });
	}

	function chooseFile() {
		fileInput?.click();
	}

	function onFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (file) void loadFile(file);
	}

	async function loadFile(file: File) {
		const generation = ++loadGeneration;
		loading = true;
		loadError = '';
		try {
			const opened = await openClip(file);
			if (generation !== loadGeneration) {
				opened.input.dispose();
				return;
			}
			if (sessionId) forgetClip(sessionId);
			if (objectUrl) URL.revokeObjectURL(objectUrl);
			sessionId = rememberClip(opened);
			objectUrl = URL.createObjectURL(file);
			fileName = file.name;
			lastFrame = opened.lastFrame;
			committed = [0, opened.lastFrame];
			range = [0, opened.lastFrame];
			if (!dragging) {
				startField = '0';
				endField = String(opened.lastFrame);
			}
		} catch (error) {
			if (generation !== loadGeneration) return;
			loadError = error instanceof Error ? error.message : m.open_failed();
		} finally {
			if (generation === loadGeneration) loading = false;
		}
	}

	function clearFile() {
		loadGeneration += 1;
		loading = false;
		if (sessionId) forgetClip(sessionId);
		sessionId = null;
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		objectUrl = null;
		fileName = '';
		lastFrame = 0;
		committed = [0, 0];
		range = [0, 0];
		startField = '0';
		endField = '0';
		loadError = '';
		if (fileInput) fileInput.value = '';
	}

	function onDragEnter(event: DragEvent) {
		event.preventDefault();
		dragDepth += 1;
		dragOver = true;
	}

	function onDragOver(event: DragEvent) {
		event.preventDefault();
	}

	function onDragLeave() {
		dragDepth -= 1;
		if (dragDepth <= 0) {
			dragDepth = 0;
			dragOver = false;
		}
	}

	function onDrop(event: DragEvent) {
		event.preventDefault();
		dragDepth = 0;
		dragOver = false;
		const file = event.dataTransfer?.files?.[0];
		if (file) void loadFile(file);
	}

	function beginDrag() {
		dragging = true;
		startField = '';
		endField = '';
	}

	function endDrag() {
		if (!dragging) return;
		dragging = false;
		const next: [number, number] = [range[0] ?? 0, range[1] ?? 0];
		const previous = committed;
		committed = next;
		startField = String(next[0]);
		endField = String(next[1]);
		emitRange(previous[0] !== next[0], previous[1] !== next[1]);
	}

	function onRangeChange(next: number[]) {
		const start = next[0] ?? 0;
		const end = next[1] ?? 0;
		startField = dragging ? '' : String(start);
		endField = dragging ? '' : String(end);
		publishRange(start, end, dragging);
	}

	function commitStartField() {
		if (dragging || startField === '') return;
		const parsed = Number(startField);
		if (!Number.isFinite(parsed)) return;
		publishRange(parsed, range[1] ?? 0);
	}

	function commitEndField() {
		if (dragging || endField === '') return;
		const parsed = Number(endField);
		if (!Number.isFinite(parsed)) return;
		publishRange(range[0] ?? 0, parsed);
	}

	function publishRange(start: number, end: number, holding = false) {
		const previous = committed;
		if (previous[0] === start && previous[1] === end) return;
		committed = [start, end];
		if ((range[0] ?? 0) !== start || (range[1] ?? 0) !== end) range = [start, end];
		emitRange(previous[0] !== start, previous[1] !== end, holding);
	}

	onDestroy(() => {
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		if (sessionId) forgetClip(sessionId);
	});
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} />

<div
	class={cn('grid min-w-0 grid-rows-[auto_minmax(0,auto)_auto] gap-2', className)}
	role="group"
	aria-label={m.pane_label({ side })}
	ondragenter={onDragEnter}
	ondragover={onDragOver}
	ondragleave={onDragLeave}
	ondrop={onDrop}
>
	<div class="flex gap-1 @max-md:flex-col @md:flex-row @md:items-center" data-preview-controls>
		<input
			{@attach rememberInput}
			class="sr-only"
			type="file"
			accept="video/*"
			aria-label={m.file_label({ side })}
			onchange={onFileChange}
		/>
		<Button type="button" size="sm" class="shrink-0" onclick={chooseFile} disabled={loading}>
			{m.choose_file()}
		</Button>
		<Button type="button" size="sm" variant="secondary" class="shrink-0" onclick={clearFile}>
			{m.clear_file()}
		</Button>
		{#if fileName}
			<span class="max-w-full truncate text-xs text-foreground" title={fileName}>{fileName}</span>
		{/if}
		<Input
			class="h-8 bg-background @max-md:w-full @md:min-w-16 @md:flex-1"
			bind:value={title}
			aria-label={m.title_label({ side })}
		/>
		{#if loadError}
			<p class="text-xs text-destructive">{loadError}</p>
		{/if}
	</div>

	<div
		class={cn(
			'flex min-h-0 min-w-0 justify-center',
			centerPreview ? 'items-center' : 'items-start'
		)}
	>
		<div
			class={cn(
				'relative max-w-full shrink-0 overflow-hidden',
				previewWidth == null && 'w-full',
				objectUrl && 'bg-black'
			)}
			style:width={previewWidth == null ? undefined : `${previewWidth}px`}
			style:aspect-ratio={previewAspect}
		>
			{#if objectUrl}
				<video
					{@attach rememberMedia}
					class="pointer-events-none absolute inset-0 size-full object-contain"
					src={objectUrl}
					muted
					playsinline
					ontimeupdate={() => ontimeupdate?.()}
				></video>
			{/if}

			{#if !objectUrl || dragOver}
				<div
					class="pointer-events-none absolute inset-2 z-[1] flex items-center justify-center rounded-md border border-dashed border-foreground/70 bg-background/70 px-3 text-center text-sm text-foreground"
				>
					{m.drop_here()}
				</div>
			{/if}

			<div
				class="pointer-events-none absolute inset-0 z-[2] flex flex-col justify-between p-4 text-left"
				style:zoom={titleScale}
			>
				<p
					class="max-w-full leading-none break-words text-white"
					style:font-size="{fontScale}cqw"
					style:-webkit-text-stroke-width="{titleStrokeWidth(fontScale)}cqw"
					style:-webkit-text-stroke-color="black"
					style:paint-order="stroke fill"
				>
					{title}
				</p>
				<p
					class="max-w-full leading-none break-words text-white"
					style:font-size="{timerScale}cqw"
					style:-webkit-text-stroke-width="{titleStrokeWidth(timerScale)}cqw"
					style:-webkit-text-stroke-color="black"
					style:paint-order="stroke fill"
				>
					{selectionClock}
				</p>
			</div>
		</div>
	</div>

	<div class="flex gap-1 @max-md:flex-col @md:flex-row @md:items-center" data-preview-range>
		<Input
			class="h-8 w-14 shrink-0 grow-0 px-1 text-center text-xs @max-md:w-full"
			bind:value={startField}
			inputmode="numeric"
			aria-label={m.start_frame({ side })}
			oninput={commitStartField}
		/>
		<div class="min-w-0 px-2 py-2 @md:flex-1 @md:px-0 @md:py-0">
			<Slider
				type="multiple"
				class="w-full min-w-0"
				min={0}
				max={lastFrame}
				step={1}
				bind:value={range}
				onValueChange={onRangeChange}
				onpointerdown={beginDrag}
				aria-label={m.range_label({ side })}
			/>
		</div>
		<Input
			class="h-8 w-14 shrink-0 grow-0 px-1 text-center text-xs @max-md:w-full"
			bind:value={endField}
			inputmode="numeric"
			aria-label={m.end_frame({ side })}
			oninput={commitEndField}
		/>
	</div>
</div>
