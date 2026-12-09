import { describe, expect, it } from 'vitest';
import { clipAspect, fittedPreviewWidth } from './preview-fit';

describe('preview fit', () => {
	it('keeps a square when no clip is loaded', () => {
		expect(clipAspect(0, 0)).toBe(1);
		expect(clipAspect(1920, 1080)).toBe(1);
		expect(clipAspect(1080, 1920)).toBeCloseTo(1920 / 1080);
	});

	it('uses the column width when the tallest clip fits', () => {
		expect(fittedPreviewWidth(400, 500, [1, 1])).toBe(400);
		expect(fittedPreviewWidth(400, 0, [1])).toBe(400);
	});

	it('shrinks both clips to the same width when height runs out', () => {
		expect(fittedPreviewWidth(400, 200, [1, 1])).toBe(200);
		expect(fittedPreviewWidth(400, 200, [1, 2])).toBe(100);
	});
});
