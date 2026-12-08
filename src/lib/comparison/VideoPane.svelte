<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';

	let {
		side,
		title = $bindable(''),
		fontSizePercent
	}: { side: string; title: string; fontSizePercent: number } = $props();

	const frameLimit = 9999;

	let fileName = $state('');
	let fileInput: HTMLInputElement | null = null;
	let startFrame = $state(0);
	let endFrame = $state(0);
	let startField = $state('0');
	let endField = $state('0');
	let dragging = $state<'start' | 'end' | null>(null);

	let fontScale = $derived(fontSizePercent > 0 ? fontSizePercent : 0);

	function rememberInput(node: HTMLInputElement) {
		fileInput = node;
		return () => {
			fileInput = null;
		};
	}

	function chooseFile() {
		fileInput?.click();
	}

	function onFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		fileName = input.files?.[0]?.name ?? '';
	}

	function clearFile() {
		fileName = '';
		if (fileInput) fileInput.value = '';
	}

	function beginDrag(which: 'start' | 'end') {
		dragging = which;
		if (which === 'start') startField = '';
		else endField = '';
	}

	function endDrag() {
		if (!dragging) return;
		dragging = null;
		startField = String(startFrame);
		endField = String(endFrame);
	}

	function onStartSlider(next: number) {
		startField = dragging === 'start' ? '' : String(next);
	}

	function onEndSlider(next: number) {
		endField = dragging === 'end' ? '' : String(next);
	}

	function commitStartField() {
		if (dragging === 'start' || startField === '') return;
		const parsed = Number(startField);
		if (Number.isFinite(parsed)) startFrame = parsed;
	}

	function commitEndField() {
		if (dragging === 'end' || endField === '') return;
		const parsed = Number(endField);
		if (Number.isFinite(parsed)) endFrame = parsed;
	}
</script>

<svelte:window onpointerup={endDrag} onpointercancel={endDrag} />

<div class="relative min-h-0 min-w-0">
	<p
		class="pointer-events-none absolute inset-x-2 top-1/2 z-0 -translate-y-1/2 text-center leading-none break-words text-white"
		style:font-size="{fontScale}cqw"
		style:-webkit-text-stroke-width="{fontScale * 0.02}cqw"
		style:-webkit-text-stroke-color="black"
		style:paint-order="stroke fill"
	>
		{title}
	</p>

	<div class="absolute inset-x-1 top-1 z-10 flex flex-wrap items-center gap-1">
		<input
			{@attach rememberInput}
			class="sr-only"
			type="file"
			accept="video/*"
			aria-label="{side} のファイル"
			onchange={onFileChange}
		/>
		<Button type="button" size="sm" class="shrink-0" onclick={chooseFile}>ファイル選択</Button>
		<Button type="button" size="sm" variant="secondary" class="shrink-0" onclick={clearFile}>
			クリア
		</Button>
		{#if fileName}
			<span class="max-w-full truncate text-xs text-white" title={fileName}>{fileName}</span>
		{/if}
		<Input
			class="h-8 min-w-16 flex-1 basis-24 bg-background"
			bind:value={title}
			aria-label="{side} のタイトル"
		/>
	</div>

	<div
		class="absolute inset-x-1 bottom-1 z-10 flex flex-col gap-1 rounded-md bg-background/90 p-1 text-foreground"
	>
		<div class="flex items-center gap-1">
			<span class="w-8 shrink-0 text-xs">開始</span>
			<div class="min-w-0 flex-1">
				<Slider
					type="single"
					min={0}
					max={frameLimit}
					step={1}
					bind:value={startFrame}
					onValueChange={onStartSlider}
					onpointerdown={() => beginDrag('start')}
					aria-label="{side} の開始位置"
				/>
			</div>
			<Input
				class="h-8 w-16 shrink-0 px-1 text-center"
				bind:value={startField}
				inputmode="numeric"
				aria-label="{side} の開始フレーム"
				oninput={commitStartField}
			/>
		</div>
		<div class="flex items-center gap-1">
			<span class="w-8 shrink-0 text-xs">終了</span>
			<div class="min-w-0 flex-1">
				<Slider
					type="single"
					min={0}
					max={frameLimit}
					step={1}
					bind:value={endFrame}
					onValueChange={onEndSlider}
					onpointerdown={() => beginDrag('end')}
					aria-label="{side} の終了位置"
				/>
			</div>
			<Input
				class="h-8 w-16 shrink-0 px-1 text-center"
				bind:value={endField}
				inputmode="numeric"
				aria-label="{side} の終了フレーム"
				oninput={commitEndField}
			/>
		</div>
	</div>
</div>
