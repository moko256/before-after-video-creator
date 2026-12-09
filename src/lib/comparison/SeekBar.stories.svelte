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
			onscrubend: fn(),
			alignment: 'left',
			onalign: fn()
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
		const alignLeft = canvas.getByRole('button', { name: '左揃え' });
		await expect(alignLeft).toHaveAttribute('aria-pressed', 'true');
		await userEvent.click(canvas.getByRole('button', { name: '右揃え' }));
		await expect(args.onalign).toHaveBeenCalledWith('right');
	}}
/>

<!-- Right alignment is the pressed control. -->
<Story
	name="Right aligned"
	exportName="RightAligned"
	args={{ playing: false, alignment: 'right' }}
	play={async ({ canvas }) => {
		await expect(canvas.getByRole('button', { name: '右揃え' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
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
