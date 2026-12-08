<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		Dialog,
		DialogClose,
		DialogContent,
		DialogDescription,
		DialogTitle
	} from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger,
		SelectValue
	} from '#lib/components/ui/select/index.js';
	import type { ComparisonFormat } from '#lib/comparison/generate.js';
	import {
		fpsPresets,
		outputWidths,
		qualityLevels,
		type QualityLevelName
	} from '#lib/comparison/output-frame.js';
	import * as m from '#lib/paraglide/messages.js';
	import { cn } from '#lib/utils.js';

	let {
		class: className = '',
		fontSizePercent = $bindable(),
		width = $bindable(),
		fps = $bindable(),
		format = $bindable(),
		quality = $bindable(),
		generating = false,
		progress = 0,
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
		fps: number;
		format: ComparisonFormat;
		quality: QualityLevelName;
		generating?: boolean;
		progress?: number;
		canGenerate?: boolean;
		resultUrl?: string | null;
		resultFormat?: ComparisonFormat;
		errorMessage?: string;
		ongenerate?: () => void;
		ondownload?: () => void;
	} = $props();

	const formats: { value: ComparisonFormat; label: string }[] = [
		{ value: 'webm', label: 'webm' },
		{ value: 'mp4', label: 'mp4' },
		{ value: 'gif', label: 'gif' }
	];

	const widths = outputWidths.map((value) => ({ value: String(value), label: String(value) }));
	const rates = fpsPresets.map((value) => ({ value: String(value), label: String(value) }));

	let previewOpen = $state(false);
	let widthValue = $derived(String(width));
	let fpsValue = $derived(String(fps));
	let codec = $derived(format === 'webm' ? m.codec_webm() : format === 'mp4' ? m.codec_mp4() : '');

	function qualityLabel(level: QualityLevelName): string {
		switch (level) {
			case 'very-high':
				return m.quality_very_high();
			case 'high':
				return m.quality_high();
			case 'medium':
				return m.quality_medium();
			case 'low':
				return m.quality_low();
			case 'very-low':
				return m.quality_very_low();
		}
	}

	const qualities = $derived(qualityLevels.map((value) => ({ value, label: qualityLabel(value) })));

	function openPreview() {
		previewOpen = true;
	}
</script>

<aside class={cn('flex flex-col gap-4 rounded-lg border p-4', className)}>
	<div class="flex flex-col gap-2">
		<Label for="font-size">{m.font_size()}</Label>
		<Input id="font-size" type="number" min="0" step="1" bind:value={fontSizePercent} />
	</div>

	<div class="flex flex-col gap-2">
		<Label for="resolution-width">{m.resolution_width()}</Label>
		<Select
			type="single"
			value={widthValue}
			items={widths}
			onValueChange={(value) => {
				if (value) width = Number(value);
			}}
		>
			<SelectTrigger id="resolution-width" class="w-full">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{#each widths as item (item.value)}
					<SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
				{/each}
			</SelectContent>
		</Select>
	</div>

	<div class="flex flex-col gap-2">
		<Label for="fps">{m.fps()}</Label>
		<Select
			type="single"
			value={fpsValue}
			items={rates}
			onValueChange={(value) => {
				if (value) fps = Number(value);
			}}
		>
			<SelectTrigger id="fps" class="w-full">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{#each rates as item (item.value)}
					<SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
				{/each}
			</SelectContent>
		</Select>
	</div>

	<div class="flex flex-col gap-2">
		<Label for="format">{m.format()}</Label>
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
		<Label for="quality">{m.quality()}</Label>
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
			{generating ? m.generating() : m.generate()}
		</Button>
		{#if generating}
			<Progress value={progress} aria-label={m.generating()} />
		{/if}
		{#if resultUrl}
			<Button type="button" variant="outline" onclick={openPreview}>
				{m.preview()}
			</Button>
			<Button type="button" variant="outline" onclick={ondownload}>
				{m.download()}
			</Button>
		{/if}
		{#if errorMessage}
			<p class="text-xs text-destructive">{errorMessage}</p>
		{/if}
	</div>

	<Dialog bind:open={previewOpen}>
		<DialogContent showCloseButton={false} class="sm:max-w-3xl">
			<div class="flex items-start justify-between gap-3">
				<div>
					<DialogTitle>{m.preview_title()}</DialogTitle>
					<DialogDescription>{m.preview_description()}</DialogDescription>
				</div>
				<DialogClose>
					{#snippet child({ props })}
						<Button variant="outline" size="icon-sm" {...props}>
							<XIcon />
							<span class="sr-only">{m.close()}</span>
						</Button>
					{/snippet}
				</DialogClose>
			</div>
			{#if resultFormat === 'gif'}
				<img
					class="aspect-video w-full rounded-md bg-black object-contain"
					src={resultUrl ?? undefined}
					alt={m.generated_video()}
				/>
			{:else}
				<video
					class="aspect-video w-full rounded-md bg-black"
					src={resultUrl ?? undefined}
					controls
					playsinline
					aria-label={m.generated_video()}
				>
					<track kind="captions" />
				</video>
			{/if}
		</DialogContent>
	</Dialog>
</aside>
