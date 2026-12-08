import { describe, expect, it } from 'vitest';
import { titleFontSize, titleStrokeWidth, wrapTitle } from './titles';

describe('title layout', () => {
	it('sizes the font as a percent of the output width', () => {
		expect(titleFontSize(1024, 8)).toBeCloseTo(81.92);
		expect(titleFontSize(0, 8)).toBe(0);
		expect(titleFontSize(1024, 0)).toBe(0);
	});

	it('strokes at 2% of the font size', () => {
		expect(titleStrokeWidth(80)).toBeCloseTo(1.6);
	});

	it('wraps long titles inside the pane', () => {
		const measure = (line: string) => line.length;
		expect(wrapTitle('Before After', 6, measure)).toEqual(['Before', 'After']);
		expect(wrapTitle('abcdef', 3, measure)).toEqual(['abc', 'def']);
		expect(wrapTitle('  ', 10, measure)).toEqual([]);
	});
});
