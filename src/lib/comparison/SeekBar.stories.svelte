<script module>
	import preview from '../../../.storybook/preview';
	import SeekBar from './SeekBar.svelte';
	import { expect, fn } from 'storybook/test';

	const { Story } = preview.meta({
		component: SeekBar,
		args: {
			position: 0,
			duration: 4,
			ontoggle: fn(),
			onseek: fn(),
			onscrubstart: fn(),
			onscrubend: fn()
		}
	});
</script>

<!-- Stopped playback offers a play icon. -->
<Story
	name="Stopped"
	args={{ playing: false }}
	play={async ({ canvas, userEvent, args }) => {
		await userEvent.click(canvas.getByRole('button', { name: '再生' }));
		await expect(args.ontoggle).toHaveBeenCalled();
	}}
/>

<!-- Playing offers a stop icon. -->
<Story
	name="Playing"
	args={{ playing: true, position: 1 }}
	play={async ({ canvas }) => {
		await expect(canvas.getByRole('button', { name: '停止' })).toBeVisible();
	}}
/>
