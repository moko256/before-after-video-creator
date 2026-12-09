import { describe, expect, it } from 'vitest';
import { dragCarriesVideo } from './drag-close-warning';

describe('dragCarriesVideo', () => {
	it('is true for a video file', () => {
		expect(dragCarriesVideo({ items: [{ kind: 'file', type: 'video/mp4' }] })).toBe(true);
	});

	it('is true when the browser hides the file type during the drag', () => {
		expect(dragCarriesVideo({ items: [{ kind: 'file', type: '' }] })).toBe(true);
	});

	it('is false for a non-video file and for an empty drag', () => {
		expect(dragCarriesVideo({ items: [{ kind: 'file', type: 'image/png' }] })).toBe(false);
		expect(dragCarriesVideo(null)).toBe(false);
	});
});
