<script lang="ts">
	import { dragCarriesVideo } from './drag-close-warning.js';

	let depth = 0;
	let draggingVideo = false;

	function enter(event: DragEvent) {
		depth += 1;
		if (dragCarriesVideo(event.dataTransfer)) draggingVideo = true;
	}

	function leave() {
		depth = Math.max(0, depth - 1);
		if (depth === 0) draggingVideo = false;
	}

	function finish() {
		depth = 0;
		draggingVideo = false;
	}

	function beforeUnload(event: BeforeUnloadEvent) {
		if (!draggingVideo) return;
		event.preventDefault();
		event.returnValue = '';
	}
</script>

<svelte:window
	ondragenter={enter}
	ondragleave={leave}
	ondrop={finish}
	ondragend={finish}
	onbeforeunload={beforeUnload}
/>
