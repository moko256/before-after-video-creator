/** Widths from the common resolutions used by bip-bop-web, widest first. */
export const outputWidths = [
	3840, 3440, 3200, 2560, 2048, 1920, 1680, 1600, 1440, 1400, 1280, 1024, 800, 640, 320
] as const;

export const defaultOutputWidth = 1024;

/** Frame-rate choices from bip-bop-web. */
export const fpsPresets = [120, 60, 59.94, 50, 30, 29.97, 25, 24, 23.976] as const;

export const defaultFps = 60;

/** Mediabunny quality names, highest first, matching bip-bop-web. */
export const qualityLevels = ['very-high', 'high', 'medium', 'low', 'very-low'] as const;

export type QualityLevelName = (typeof qualityLevels)[number];

export const defaultQuality: QualityLevelName = 'high';

export type SourceSize = {
	width: number;
	height: number;
};

/** Nearest even pixel size, at least 2, for codecs that need even dimensions. */
export function evenSize(value: number): number {
	const size = Number.isFinite(value) ? Math.floor(value) : 2;
	const even = size - (size % 2);
	return Math.max(2, even);
}

/**
 * Output frame for a chosen width.
 * Height is at least 16:9. A source that is taller than that, once placed in
 * its half of the frame, raises the height so both pictures fit without cropping.
 */
export function outputFrame(
	width: number,
	sources: Array<SourceSize | null>
): {
	width: number;
	height: number;
} {
	const safeWidth = evenSize(width);
	const half = safeWidth / 2;
	let height = (safeWidth * 9) / 16;
	for (const source of sources) {
		if (!source || !(source.width > 0) || !(source.height > 0)) continue;
		height = Math.max(height, (half * source.height) / source.width);
	}
	return { width: safeWidth, height: evenSize(height) };
}
