<script lang="ts">
	import AlignEndVerticalIcon from '@lucide/svelte/icons/align-end-vertical';
	import AlignStartVerticalIcon from '@lucide/svelte/icons/align-start-vertical';
	import PlayIcon from '@lucide/svelte/icons/play';
	import SquareIcon from '@lucide/svelte/icons/square';
	import { Button } from '#lib/components/ui/button/index.js';
	import { ButtonGroup } from '#lib/components/ui/button-group/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { formatSeekTime, seekStep } from '#lib/comparison/seek.js';
	import type { TimelineAlignment } from '#lib/comparison/timing.js';
	import * as m from '#lib/paraglide/messages.js';

	let {
		playing,
		position = $bindable(0),
		duration,
		alignment = 'left',
		ontoggle,
		onseek,
		onscrubstart,
		onscrubend,
		onalign
	}: {
		playing: boolean;
		position: number;
		duration: number;
		alignment?: TimelineAlignment;
		ontoggle: () => void;
		onseek: (seconds: number) => void;
		onscrubstart: () => void;
		onscrubend: () => void;
		onalign?: (alignment: TimelineAlignment) => void;
	} = $props();

	let scrubbing = false;
	let limit = $derived(duration > 0 ? duration : 0);
	let step = $derived(seekStep(limit));

	function pointerDown() {
		scrubbing = true;
		onscrubstart();
	}

	function pointerUp() {
		if (!scrubbing) return;
		scrubbing = false;
		onscrubend();
	}
</script>

<svelte:window onpointerup={pointerUp} onpointercancel={pointerUp} />

<div class="flex items-center gap-2">
	<Button
		type="button"
		variant="outline"
		size="icon"
		onclick={ontoggle}
		aria-label={playing ? m.stop() : m.play()}
	>
		{#if playing}
			<SquareIcon />
		{:else}
			<PlayIcon />
		{/if}
	</Button>
	<Slider
		type="single"
		class="min-w-0 flex-1"
		min={0}
		max={limit > 0 ? limit : 1}
		{step}
		bind:value={position}
		disabled={limit <= 0}
		onValueChange={onseek}
		onpointerdown={pointerDown}
		aria-label={m.seek()}
	/>
	<p class="w-20 shrink-0 text-right font-mono text-sm tabular-nums">
		{formatSeekTime(position, limit)}
	</p>
	<ButtonGroup>
		<Button
			type="button"
			variant={alignment === 'left' ? 'default' : 'outline'}
			size="icon"
			aria-pressed={alignment === 'left'}
			aria-label={m.align_left()}
			onclick={() => onalign?.('left')}
		>
			<AlignStartVerticalIcon />
		</Button>
		<Button
			type="button"
			variant={alignment === 'right' ? 'default' : 'outline'}
			size="icon"
			aria-pressed={alignment === 'right'}
			aria-label={m.align_right()}
			onclick={() => onalign?.('right')}
		>
			<AlignEndVerticalIcon />
		</Button>
	</ButtonGroup>
</div>
