export type ClipTiming = {
	frameRate: number;
	firstTimestamp: number;
	startFrame: number;
	endFrame: number;
};

export function selectionTiming(
	clip: { frameRate: number; firstTimestamp: number; lastFrame: number },
	startFrame: number,
	endFrame: number
): ClipTiming {
	const start = clampFrame(Math.min(startFrame, endFrame), clip.lastFrame);
	const end = clampFrame(Math.max(startFrame, endFrame), clip.lastFrame);
	return {
		frameRate: clip.frameRate,
		firstTimestamp: clip.firstTimestamp,
		startFrame: start,
		endFrame: end
	};
}

function clampFrame(frame: number, lastFrame: number): number {
	if (!Number.isFinite(frame) || !Number.isFinite(lastFrame)) return 0;
	return Math.min(Math.max(0, lastFrame), Math.max(0, Math.round(frame)));
}

export function selectedFrameCount(clip: ClipTiming): number {
	return Math.max(0, clip.endFrame - clip.startFrame) + 1;
}

export function selectedDuration(clip: ClipTiming): number {
	return selectedFrameCount(clip) / clip.frameRate;
}

export type TimelineAlignment = 'left' | 'right';

/** Seconds from the shared timeline start until this clip's selection begins. */
export function clipOffset(
	alignment: TimelineAlignment,
	clipDuration: number,
	timelineDuration: number
): number {
	if (alignment !== 'right') return 0;
	const clip = clipDuration > 0 ? clipDuration : 0;
	const timeline = timelineDuration > 0 ? timelineDuration : 0;
	return Math.max(0, timeline - clip);
}

/**
 * Timestamp of the source frame to show at `outputTime` seconds.
 * Before `offset`, the first selected frame is held. Past the end, the last frame is held.
 */
export function sourceTimestamp(clip: ClipTiming, outputTime: number, offset = 0): number {
	const start = clip.firstTimestamp + clip.startFrame / clip.frameRate;
	const last = clip.firstTimestamp + clip.endFrame / clip.frameRate;
	const local = Math.max(0, outputTime - Math.max(0, offset));
	return Math.min(start + local, last);
}

export function outputFrameCount(duration: number, fps: number): number {
	return Math.max(1, Math.round(duration * fps));
}
