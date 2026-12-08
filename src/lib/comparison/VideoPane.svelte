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
	let range = $state([0, 0]);
	let startField = $state('0');
	let endField = $state('0');
	let dragging = $state(false);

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

	function beginDrag() {
		dragging = true;
		startField = '';
		endField = '';
	}

	function endDrag() {
		if (!dragging) return;
		dragging = false;
		startField = String(range[0]);
		endField = String(range[1]);
	}

	function onRangeChange(next: number[]) {
		const [start = 0, end = 0] = next;
		startField = dragging ? '' : String(start);
		endField = dragging ? '' : String(end);
	}

	function commitStartField() {
		if (dragging || startField === '') return;
		const parsed = Number(startField);
		if (Number.isFinite(parsed)) range = [parsed, range[1]];
	}

	function commitEndField() {
		if (dragging || endField === '') return;
		const parsed = Number(endField);
		if (Number.isFinite(parsed)) range = [range[0], parsed];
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
		class="absolute inset-x-1 bottom-1 z-10 flex items-center gap-1 rounded-md bg-background/90 p-1 text-foreground"
	>
		<Input
			class="h-8 w-14 shrink-0 px-1 text-center text-xs"
			bind:value={startField}
			inputmode="numeric"
			aria-label="{side} の開始フレーム"
			oninput={commitStartField}
		/>
		<Slider
			type="multiple"
			class="min-w-0 flex-1"
			min={0}
			max={frameLimit}
			step={1}
			bind:value={range}
			onValueChange={onRangeChange}
			onpointerdown={beginDrag}
			aria-label="{side} の範囲"
		/>
		<Input
			class="h-8 w-14 shrink-0 px-1 text-center text-xs"
			bind:value={endField}
			inputmode="numeric"
			aria-label="{side} の終了フレーム"
			oninput={commitEndField}
		/>
	</div>
</div>
