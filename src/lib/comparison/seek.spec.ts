import { describe, expect, it } from 'vitest';
import {
	formatClipCount,
	formatSeekTime,
	globalPosition,
	outputTimeAt,
	reachedClipEnd,
	seekAfterRangeEdit
} from './seek';
import type { ClipTiming } from './timing';

const clip: ClipTiming = {
	frameRate: 10,
	firstTimestamp: 0,
	startFrame: 2,
	endFrame: 6
};

describe('seek display', () => {
	it('uses minutes and seconds until the timeline reaches an hour', () => {
		expect(formatSeekTime(0, 0)).toBe('00:00');
		expect(formatSeekTime(65.9, 120)).toBe('01:05');
		expect(formatSeekTime(5, 3600)).toBe('00:00:05');
		expect(formatSeekTime(3661, 3661)).toBe('01:01:01');
	});

	it('shows a selection length down to milliseconds', () => {
		expect(formatClipCount(0)).toBe('00:00.000');
		expect(formatClipCount(1 / 30)).toBe('00:00.033');
		expect(formatClipCount(65.5)).toBe('01:05.500');
	});

	it('seeks while a range thumb is dragged', () => {
		expect(seekAfterRangeEdit({ holding: true, startChanged: true, endChanged: false }, 4)).toBe(0);
		expect(seekAfterRangeEdit({ holding: true, startChanged: false, endChanged: true }, 4)).toBe(4);
		expect(seekAfterRangeEdit({ holding: true, startChanged: true, endChanged: true }, 4)).toBe(0);
		expect(
			seekAfterRangeEdit({ holding: true, startChanged: false, endChanged: false }, 4)
		).toBeNull();
		expect(seekAfterRangeEdit({ holding: true, startChanged: true, endChanged: false }, 1, 2)).toBe(
			2
		);
		expect(seekAfterRangeEdit({ holding: true, startChanged: false, endChanged: true }, 1, 2)).toBe(
			3
		);
	});

	it('jumps to the start when the start moves and to the clip end when only the end moves', () => {
		expect(seekAfterRangeEdit({ holding: false, startChanged: true, endChanged: false }, 4)).toBe(
			0
		);
		expect(seekAfterRangeEdit({ holding: false, startChanged: false, endChanged: true }, 4)).toBe(
			4
		);
		expect(seekAfterRangeEdit({ holding: false, startChanged: true, endChanged: true }, 4)).toBe(0);
		expect(
			seekAfterRangeEdit({ holding: false, startChanged: false, endChanged: false }, 4)
		).toBeNull();
		expect(
			seekAfterRangeEdit({ holding: false, startChanged: true, endChanged: false }, 1, 2)
		).toBe(2);
		expect(
			seekAfterRangeEdit({ holding: false, startChanged: false, endChanged: true }, 1, 2)
		).toBe(3);
	});

	it('maps a preview currentTime onto the shared timeline', () => {
		expect(outputTimeAt(clip, 0.2)).toBeCloseTo(0);
		expect(outputTimeAt(clip, 0.5)).toBeCloseTo(0.3);
		expect(outputTimeAt(clip, 9)).toBeCloseTo(0.5);
		expect(outputTimeAt(clip, 0.2, 2)).toBeCloseTo(0);
		expect(outputTimeAt(clip, 0.5, 2)).toBeCloseTo(2.3);
		expect(globalPosition([0.2, null], 1)).toBeCloseTo(0.2);
		expect(globalPosition([0.2, 0.5], 0.4)).toBeCloseTo(0.4);
		expect(reachedClipEnd(clip, 0.6)).toBe(true);
		expect(reachedClipEnd(clip, 0.2)).toBe(false);
	});
});
