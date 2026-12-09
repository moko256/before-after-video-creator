export type DragItem = {
	kind: string;
	type: string;
};

/** A file drag that is a video, or a file whose type the browser has not revealed yet. */
export function dragCarriesVideo(data: { items: Iterable<DragItem> } | null): boolean {
	if (!data) return false;
	for (const item of data.items) {
		if (item.kind !== 'file') continue;
		if (item.type === '' || item.type.startsWith('video/')) return true;
	}
	return false;
}
