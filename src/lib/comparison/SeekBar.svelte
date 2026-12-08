<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';

	let { playing = $bindable(false) }: { playing: boolean } = $props();
	let position = $state(0);

	function togglePlayback() {
		playing = !playing;
	}
</script>

<div class="flex items-center gap-2">
	<Button type="button" variant="outline" onclick={togglePlayback}>
		{playing ? '停止' : '再生'}
	</Button>
	<Slider
		type="single"
		class="min-w-0 flex-1"
		min={0}
		max={100}
		step={1}
		bind:value={position}
		aria-label="シーク"
	/>
	<p class="w-14 shrink-0 text-right font-mono text-sm tabular-nums">00:00</p>
</div>
