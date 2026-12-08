<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.js';

	let {
		class: className,
		value = 0,
		max = 1,
		...rest
	}: HTMLAttributes<HTMLDivElement> & {
		value?: number;
		max?: number;
	} = $props();

	let percent = $derived(max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0);
</script>

<div
	{...rest}
	class={cn('relative h-2 w-full overflow-hidden rounded-full bg-primary/20', className)}
	role="progressbar"
	aria-valuemin={0}
	aria-valuemax={max}
	aria-valuenow={value}
>
	<div class="h-full bg-primary transition-all" style:width="{percent}%"></div>
</div>
