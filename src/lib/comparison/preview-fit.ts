/** Height divided by width. An empty clip is square. */
export function clipAspect(width: number, height: number): number {
	if (!(width > 0) || !(height > 0)) return 1;
	return Math.max(1, height / width);
}

/**
 * Shared preview width for every clip.
 * Uses the full column when the tallest clip fits. Otherwise shrinks that
 * width so the tallest clip's height fits, and every clip keeps that width.
 */
export function fittedPreviewWidth(
	columnWidth: number,
	availableHeight: number,
	aspects: number[]
): number {
	if (!(columnWidth > 0)) return 0;
	const tallest = aspects.reduce((max, aspect) => Math.max(max, aspect > 0 ? aspect : 1), 1);
	if (!(availableHeight > 0) || availableHeight >= columnWidth * tallest) return columnWidth;
	return availableHeight / tallest;
}
