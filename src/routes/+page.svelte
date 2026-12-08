<script lang="ts">
	import { onDestroy } from 'svelte';
	import { ComparisonSession } from '#lib/comparison/comparison-session.svelte.js';
	import PropertyPanel from '#lib/comparison/PropertyPanel.svelte';
	import SeekBar from '#lib/comparison/SeekBar.svelte';
	import VideoPane from '#lib/comparison/VideoPane.svelte';
	import type { RangeGesture } from '#lib/comparison/seek.js';
	import * as m from '#lib/paraglide/messages.js';

	const session = new ComparisonSession();

	onDestroy(() => {
		session.destroy();
	});
</script>

<main class="flex flex-col gap-4 p-4 md:flex-row md:items-start">
	<section class="flex min-w-0 flex-1 flex-col gap-2" aria-label={m.preview_region()}>
		<h1 class="sr-only">{m.app_title()}</h1>
		<div
			class="@container grid grid-cols-2 divide-x overflow-hidden rounded-lg border"
			style:aspect-ratio="{session.frame.width} / {session.frame.height}"
		>
			<VideoPane
				side={m.before()}
				bind:title={session.beforeTitle}
				fontSizePercent={session.fontSizePercent}
				chromeHidden={session.chromeHidden}
				bind:sessionId={session.beforeSessionId}
				bind:range={session.beforeRange}
				bind:media={session.beforeMedia}
				onrangegesture={(gesture: RangeGesture) => session.onRangeGesture('before', gesture)}
				ontimeupdate={() => session.onPreviewTime()}
			/>
			<VideoPane
				side={m.after()}
				bind:title={session.afterTitle}
				fontSizePercent={session.fontSizePercent}
				chromeHidden={session.chromeHidden}
				bind:sessionId={session.afterSessionId}
				bind:range={session.afterRange}
				bind:media={session.afterMedia}
				onrangegesture={(gesture: RangeGesture) => session.onRangeGesture('after', gesture)}
				ontimeupdate={() => session.onPreviewTime()}
			/>
		</div>
		<SeekBar
			playing={session.playing}
			bind:position={session.position}
			duration={session.duration}
			ontoggle={() => session.togglePlayback()}
			onseek={(next: number) => session.onSeek(next)}
			onscrubstart={() => session.onScrubStart()}
			onscrubend={() => session.onScrubEnd()}
		/>
	</section>
	<PropertyPanel
		class="w-full md:w-80 md:shrink-0"
		bind:fontSizePercent={session.fontSizePercent}
		bind:width={session.width}
		bind:fps={session.fps}
		bind:format={session.format}
		bind:quality={session.quality}
		generating={session.generating}
		progress={session.progress}
		canGenerate={session.canGenerate}
		resultUrl={session.resultUrl}
		resultFormat={session.resultFormat}
		errorMessage={session.errorMessage}
		ongenerate={() => session.generate()}
		ondownload={() => session.download()}
	/>
</main>
