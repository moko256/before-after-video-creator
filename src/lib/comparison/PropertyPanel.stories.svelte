<script module>
	import preview from '../../../.storybook/preview';
	import PropertyPanel from './PropertyPanel.svelte';
	import { expect, fn } from 'storybook/test';

	const { Story } = preview.meta({
		component: PropertyPanel,
		args: {
			fontSizePercent: 8,
			width: 1024,
			fps: 60,
			format: 'webm',
			quality: 'high',
			ongenerate: fn(),
			ondownload: fn()
		}
	});
</script>

<!-- Both clips are missing, so generation stays unavailable and the result actions stay hidden. -->
<Story
	name="Empty"
	args={{ canGenerate: false, resultUrl: null }}
	play={async ({ canvas, userEvent, args }) => {
		const generate = canvas.getByRole('button', { name: '生成' });
		await expect(generate).toBeDisabled();
		await expect(canvas.queryByRole('button', { name: 'プレビュー' })).toBeNull();
		await userEvent.click(generate);
		await expect(args.ongenerate).not.toHaveBeenCalled();
	}}
/>

<!-- Progress appears only while a generation is running. -->
<Story
	name="Generating"
	args={{ generating: true, progress: 0.4, canGenerate: false }}
	play={async ({ canvas }) => {
		await expect(canvas.getByRole('progressbar')).toBeVisible();
		await expect(canvas.getByRole('button', { name: '生成中' })).toBeDisabled();
	}}
/>

<!-- Preview and download show up once a file exists, and the close control sits above the picture. -->
<Story
	name="Generated"
	args={{
		canGenerate: false,
		resultUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
		resultFormat: 'gif'
	}}
	play={async ({ canvas, canvasElement, userEvent }) => {
		await expect(canvas.getByRole('button', { name: 'プレビュー' })).toBeVisible();
		await expect(canvas.getByRole('button', { name: 'ダウンロード' })).toBeVisible();
		await userEvent.click(canvas.getByRole('button', { name: 'プレビュー' }));
		const dialog = canvasElement.ownerDocument.body.querySelector('[role="dialog"]');
		const close = dialog?.querySelector('button');
		const image = dialog?.querySelector('img[alt="生成動画"]');
		if (!(close instanceof HTMLElement) || !(image instanceof HTMLElement)) {
			throw new Error('preview dialog did not open');
		}
		await expect(close.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);
	}}
/>
