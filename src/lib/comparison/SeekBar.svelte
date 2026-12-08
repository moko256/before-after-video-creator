<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import { formatSeekTime, seekStep } from '#lib/comparison/seek.js';

	let {
		playing,
		position = $bindable(0),
		duration,
		ontoggle,
		onseek,
		onscrubstart,
		onscrubend
	}: {
		playing: boolean;
		position: number;
		duration: number;
		ontoggle: () => void;
		onseek: (seconds: number) => void;
		onscrubstart: () => void;
		onscrubend: () => void;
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
	<Button type="button" variant="outline" onclick={ontoggle}>
		{playing ? '停止' : '再生'}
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
		aria-label="シーク"
	/>
	<p class="w-20 shrink-0 text-right font-mono text-sm tabular-nums">
		{formatSeekTime(position, limit)}
	</p>
</div>
