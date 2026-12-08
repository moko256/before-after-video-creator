import { describe, expect, it } from 'vitest';
import { defaultFps, defaultQuality, fpsPresets, outputFrame, outputWidths } from './output-frame';

describe('outputFrame', () => {
	it('uses a 16:9 frame when no source is loaded', () => {
		expect(outputFrame(1024, [null, null])).toEqual({ width: 1024, height: 576 });
	});

	it('grows the height so a taller source fits in its half', () => {
		const frame = outputFrame(1024, [
			{ width: 9, height: 16 },
			{ width: 16, height: 9 }
		]);
		expect(frame.width).toBe(1024);
		expect(frame.height).toBeGreaterThan(576);
		expect(frame.height % 2).toBe(0);
	});

	it('keeps the reference width, frame rate, and quality defaults', () => {
		expect(outputWidths).toContain(1024);
		expect(fpsPresets).toContain(defaultFps);
		expect(defaultQuality).toBe('high');
	});
});
