import { describe, expect, it } from 'vitest';
import { outputFrameCount, selectedDuration, sourceTimestamp, type ClipTiming } from './timing';

const clip: ClipTiming = {
	frameRate: 30,
	firstTimestamp: 0.1,
	startFrame: 0,
	endFrame: 29
};

describe('comparison timing', () => {
	it('measures the selected frame range', () => {
		expect(selectedDuration(clip)).toBe(1);
		expect(selectedDuration({ ...clip, startFrame: 10, endFrame: 10 })).toBeCloseTo(1 / 30);
	});

	it('holds the last selected frame after the clip ends', () => {
		expect(sourceTimestamp(clip, 0)).toBeCloseTo(0.1);
		expect(sourceTimestamp(clip, 0.5)).toBeCloseTo(0.6);
		expect(sourceTimestamp(clip, 5)).toBeCloseTo(0.1 + 29 / 30);
	});

	it('counts output frames from the longer duration', () => {
		expect(outputFrameCount(1, 10)).toBe(10);
		expect(outputFrameCount(0.01, 10)).toBe(1);
	});
});
