<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Dialog,
		DialogContent,
		DialogDescription,
		DialogTitle
	} from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger,
		SelectValue
	} from '#lib/components/ui/select/index.js';
	import { cn } from '#lib/utils.js';

	type Format = 'webm' | 'mp4' | 'gif';
	type Quality = 'highest' | 'high' | 'medium' | 'low';

	let {
		class: className = '',
		fontSizePercent = $bindable(),
		width = $bindable(),
		height = $bindable(),
		fps = $bindable(),
		format = $bindable(),
		quality = $bindable(),
		generating = false,
		canGenerate = false,
		resultUrl = null,
		resultFormat = 'webm',
		errorMessage = '',
		ongenerate,
		ondownload
	}: {
		class?: string;
		fontSizePercent: number;
		width: number;
		height: number;
		fps: number;
		format: Format;
		quality: Quality;
		generating?: boolean;
		canGenerate?: boolean;
		resultUrl?: string | null;
		resultFormat?: Format;
		errorMessage?: string;
		ongenerate?: () => void;
		ondownload?: () => void;
	} = $props();

	const formats: { value: Format; label: string }[] = [
		{ value: 'webm', label: 'webm' },
		{ value: 'mp4', label: 'mp4' },
		{ value: 'gif', label: 'gif' }
	];

	const qualities: { value: Quality; label: string }[] = [
		{ value: 'highest', label: '最高' },
		{ value: 'high', label: '高' },
		{ value: 'medium', label: '中' },
		{ value: 'low', label: '低' }
	];

	let previewOpen = $state(false);
	let codec = $derived(format === 'webm' ? 'av1 + opus' : format === 'mp4' ? 'h264 + aac' : '');

	function openPreview() {
		previewOpen = true;
	}
</script>

<aside class={cn('flex flex-col gap-4 rounded-lg border p-4', className)}>
	<div class="flex flex-col gap-2">
		<Label for="font-size">フォントサイズ（横幅の %）</Label>
		<Input id="font-size" type="number" min="0" step="1" bind:value={fontSizePercent} />
	</div>

	<div class="flex flex-col gap-2">
		<Label>解像度</Label>
		<div class="flex items-center gap-2">
			<Input
				id="resolution-width"
				type="number"
				min="1"
				step="1"
				aria-label="幅"
				bind:value={width}
			/>
			<span aria-hidden="true">×</span>
			<Input
				id="resolution-height"
				type="number"
				min="1"
				step="1"
				aria-label="高さ"
				bind:value={height}
			/>
		</div>
	</div>

	<div class="flex flex-col gap-2">
		<Label for="fps">FPS</Label>
		<Input id="fps" type="number" min="1" step="1" bind:value={fps} />
	</div>

	<div class="flex flex-col gap-2">
		<Label for="format">フォーマット</Label>
		<Select type="single" bind:value={format} items={formats}>
			<SelectTrigger id="format" class="w-full">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{#each formats as item (item.value)}
					<SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
				{/each}
			</SelectContent>
		</Select>
		{#if codec}
			<p class="text-xs text-muted-foreground">{codec}</p>
		{/if}
	</div>

	<div class="flex flex-col gap-2">
		<Label for="quality">品質</Label>
		<Select type="single" bind:value={quality} items={qualities}>
			<SelectTrigger id="quality" class="w-full">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{#each qualities as item (item.value)}
					<SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
				{/each}
			</SelectContent>
		</Select>
	</div>

	<div class="flex flex-col gap-2">
		<Button type="button" disabled={!canGenerate || generating} onclick={ongenerate}>
			{generating ? '生成中' : '生成'}
		</Button>
		<Button type="button" variant="outline" disabled={!resultUrl} onclick={openPreview}>
			プレビュー
		</Button>
		<Button type="button" variant="outline" disabled={!resultUrl} onclick={ondownload}>
			ダウンロード
		</Button>
		{#if errorMessage}
			<p class="text-xs text-destructive">{errorMessage}</p>
		{/if}
	</div>

	<Dialog bind:open={previewOpen}>
		<DialogContent>
			<DialogTitle class="sr-only">生成動画プレビュー</DialogTitle>
			<DialogDescription class="sr-only">生成した動画</DialogDescription>
			{#if resultFormat === 'gif'}
				<img
					class="aspect-video w-full rounded-md bg-black object-contain"
					src={resultUrl ?? undefined}
					alt="生成動画"
				/>
			{:else}
				<video
					class="aspect-video w-full rounded-md bg-black"
					src={resultUrl ?? undefined}
					controls
					playsinline
					aria-label="生成動画"
				>
					<track kind="captions" />
				</video>
			{/if}
		</DialogContent>
	</Dialog>
</aside>
