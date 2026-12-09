import { selectedDuration, sourceTimestamp, type ClipTiming } from './timing';

export type RangeGesture = {
	holding: boolean;
	startChanged: boolean;
	endChanged: boolean;
};

/** `MM:SS`, or `HH:MM:SS` once the timeline reaches an hour. */
export function formatSeekTime(seconds: number, duration: number): string {
	const shown = wholeSeconds(seconds);
	const withHours = Math.max(shown, wholeSeconds(duration)) >= 3600;
	const hours = Math.floor(shown / 3600);
	const minutes = Math.floor(shown / 60) % 60;
	const secs = shown % 60;
	const clock = `${pad(minutes)}:${pad(secs)}`;
	return withHours ? `${pad(hours)}:${clock}` : clock;
}

/**
 * Global seek after a committed range edit.
 * A drag reports `holding` and leaves the seek where it is.
 * Moving the start goes to the start of the timeline.
 * Moving only the end goes to that clip's end.
 * Sliding the whole window follows the start.
 */
export function seekAfterRangeEdit(
	gesture: RangeGesture,
	clipDuration: number,
	offset = 0
): number | null {
	if (gesture.holding || (!gesture.startChanged && !gesture.endChanged)) return null;
	const startAt = Math.max(0, offset);
	if (gesture.startChanged) return startAt;
	return startAt + Math.max(0, clipDuration);
}

/**
 * Output time of a source `currentTime`.
 * The first selected frame is also what we show before a right-aligned clip begins,
 * so that frame reports no position and the other clip keeps the playhead.
 */
export function outputTimeAt(clip: ClipTiming, currentTime: number, offset = 0): number {
	const duration = selectedDuration(clip);
	if (!(clip.frameRate > 0) || !Number.isFinite(currentTime)) return 0;
	const start = clip.firstTimestamp + clip.startFrame / clip.frameRate;
	const local = Math.min(duration, Math.max(0, currentTime - start));
	if (local <= 0.0005) return 0;
	return local + Math.max(0, offset);
}

export function sourceTimeAt(clip: ClipTiming, outputTime: number, offset = 0): number {
	return sourceTimestamp(clip, Math.max(0, outputTime), offset);
}

export function globalPosition(times: Array<number | null>, duration: number): number {
	let furthest = 0;
	for (const time of times) {
		if (time !== null && Number.isFinite(time) && time > furthest) furthest = time;
	}
	if (!(duration > 0)) return 0;
	return Math.min(duration, furthest);
}

/** The preview is on its last selected frame. */
export function reachedClipEnd(clip: ClipTiming, currentTime: number): boolean {
	if (!(clip.frameRate > 0) || !Number.isFinite(currentTime)) return false;
	return currentTime >= sourceTimestamp(clip, selectedDuration(clip)) - 0.0005;
}

/** Slider resolution. Stays at 0.01s until a long timeline would need more than 10,000 stops. */
export function seekStep(duration: number): number {
	if (!(duration > 0)) return 1;
	const finest = 0.01;
	if (duration / finest <= 10000) return finest;
	return Math.ceil((duration / 10000) * 1000) / 1000;
}

function wholeSeconds(value: number): number {
	if (!Number.isFinite(value) || value <= 0) return 0;
	return Math.floor(value);
}

/** `MM:SS.mmm` length of one clip's selected range. */
export function formatClipCount(seconds: number): string {
	if (!Number.isFinite(seconds) || seconds <= 0) return '00:00.000';
	const totalMs = Math.round(seconds * 1000);
	const minutes = Math.floor(totalMs / 60000);
	const secs = Math.floor(totalMs / 1000) % 60;
	const millis = totalMs % 1000;
	return `${pad(minutes)}:${pad(secs)}.${String(millis).padStart(3, '0')}`;
}

function pad(value: number): string {
	return String(value).padStart(2, '0');
}
