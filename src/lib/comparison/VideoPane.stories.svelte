<script module>
	import preview from '../../../.storybook/preview';
	import VideoPane from './VideoPane.svelte';
	import { expect } from 'storybook/test';

	const { Story } = preview.meta({
		component: VideoPane,
		args: {
			side: 'Before',
			title: 'Before',
			fontSizePercent: 5,
			sessionId: null,
			range: [0, 0]
		}
	});
</script>

<!-- Controls, the drop preview, and the range sit in that order. -->
<Story
	name="Empty"
	play={async ({ canvas }) => {
		const file = canvas.getByRole('button', { name: 'ファイル選択' });
		const drop = canvas.getByText('ここにドロップ');
		const start = canvas.getByRole('textbox', { name: 'Before の開始フレーム' });
		await expect(file).toBeVisible();
		await expect(drop).toBeVisible();
		await expect(start).toBeVisible();
		await expect(file.compareDocumentPosition(drop) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		await expect(drop.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
		await expect(canvas.getByText('00:00.000')).toBeVisible();
	}}
/>
