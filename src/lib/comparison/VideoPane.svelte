<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { forgetClip, rememberClip, openClip } from '#lib/comparison/clip.js';
	import type { RangeGesture } from '#lib/comparison/seek.js';
	import * as m from '#lib/paraglide/messages.js';

	let {
		side,
		title = $bindable(''),
		fontSizePercent,
		chromeHidden = false,
		sessionId = $bindable<string | null>(null),
		range = $bindable([0, 0]),
		media = $bindable<HTMLVideoElement | null>(null),
		onrangegesture,
		ontimeupdate
	}: {
		side: string;
		title: string;
		fontSizePercent: number;
		chromeHidden?: boolean;
		sessionId: string | null;
		range: number[];
		media?: HTMLVideoElement | null;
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

	function emitRange(gesture: RangeGesture) {
		onrangegesture?.(gesture);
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
		emitRange({
			holding: false,
			startChanged: previous[0] !== next[0],
			endChanged: previous[1] !== next[1]
		});
	}

	function onRangeChange(next: number[]) {
		const start = next[0] ?? 0;
		const end = next[1] ?? 0;
		startField = dragging ? '' : String(start);
		endField = dragging ? '' : String(end);
		if (dragging) return;
		publishRange(start, end);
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

	function publishRange(start: number, end: number) {
		const previous = committed;
		if (previous[0] === start && previous[1] === end) return;
		committed = [start, end];
		range = [start, end];
		emitRange({
			holding: false,
			startChanged: previous[0] !== start,
			endChanged: previous[1] !== end
		});
	}

	onDestroy(() => {
		if (objectUrl) URL.revokeObjectURL(objectUrl);
		if (sessionId) forgetClip(sessionId);
	});
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} />

<div
	class="relative min-h-0 min-w-0 {objectUrl ? 'bg-black' : ''}"
	role="group"
	aria-label={m.pane_label({ side })}
	ondragenter={onDragEnter}
	ondragover={onDragOver}
	ondragleave={onDragLeave}
	ondrop={onDrop}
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

	<p
		class="pointer-events-none absolute top-2 left-2 z-[2] max-w-[calc(100%-1rem)] text-left leading-none break-words {objectUrl
			? 'text-white'
			: 'text-foreground'}"
		style:font-size="{fontScale}cqw"
		style:-webkit-text-stroke-width="{fontScale * 0.02}cqw"
		style:-webkit-text-stroke-color="black"
		style:paint-order="stroke fill"
	>
		{title}
	</p>

	{#if !objectUrl || dragOver}
		<div
			class="pointer-events-none absolute inset-2 z-[1] flex items-center justify-center rounded-md border border-dashed border-foreground/70 bg-background/70 px-3 text-center text-sm text-foreground"
			style:padding-top={chromeHidden ? undefined : `calc(${fontScale}cqw + 2.75rem)`}
			style:padding-bottom={chromeHidden ? undefined : '2.75rem'}
		>
			{m.drop_here()}
		</div>
	{/if}

	{#if !chromeHidden}
		<div
			class="absolute inset-x-1 z-10 flex flex-wrap items-center gap-1"
			style:top="calc({fontScale}cqw + 0.75rem)"
		>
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
				<span
					class="max-w-full truncate text-xs {objectUrl ? 'text-white' : 'text-foreground'}"
					title={fileName}
				>
					{fileName}
				</span>
			{/if}
			<Input
				class="h-8 min-w-16 flex-1 basis-24 bg-background"
				bind:value={title}
				aria-label={m.title_label({ side })}
			/>
		</div>
	{/if}

	{#if loadError && !chromeHidden}
		<p class="absolute inset-x-1 z-10 text-xs text-red-300" style:top="calc({fontScale}cqw + 3rem)">
			{loadError}
		</p>
	{/if}

	{#if !chromeHidden}
		<div
			class="absolute inset-x-1 bottom-1 z-10 flex items-center gap-1 rounded-md bg-background/90 p-1 text-foreground"
		>
			<Input
				class="h-8 w-14 shrink-0 px-1 text-center text-xs"
				bind:value={startField}
				inputmode="numeric"
				aria-label={m.start_frame({ side })}
				oninput={commitStartField}
			/>
			<Slider
				type="multiple"
				class="min-w-0 flex-1"
				min={0}
				max={lastFrame}
				step={1}
				bind:value={range}
				onValueChange={onRangeChange}
				onpointerdown={beginDrag}
				aria-label={m.range_label({ side })}
			/>
			<Input
				class="h-8 w-14 shrink-0 px-1 text-center text-xs"
				bind:value={endField}
				inputmode="numeric"
				aria-label={m.end_frame({ side })}
				oninput={commitEndField}
			/>
		</div>
	{/if}
</div>
