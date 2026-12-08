<script module>
	import preview from '../../../.storybook/preview';
	import VideoPane from './VideoPane.svelte';
	import { expect } from 'storybook/test';

	const { Story } = preview.meta({
		component: VideoPane,
		args: {
			side: 'Before',
			title: 'Before',
			fontSizePercent: 8,
			sessionId: null,
			range: [0, 0]
		}
	});
</script>

<!-- An empty clip always shows the drop target. -->
<Story
	name="Empty"
	args={{ chromeHidden: false }}
	play={async ({ canvas }) => {
		await expect(canvas.getByText('ここにドロップ')).toBeVisible();
		await expect(canvas.getByRole('button', { name: 'ファイル選択' })).toBeVisible();
	}}
/>

<!-- Seeking or playback hides the file and range controls, and the drop hint stays. -->
<Story
	name="Seeking"
	args={{ chromeHidden: true }}
	play={async ({ canvas }) => {
		await expect(canvas.getByText('ここにドロップ')).toBeVisible();
		await expect(canvas.queryByRole('button', { name: 'ファイル選択' })).toBeNull();
	}}
/>
