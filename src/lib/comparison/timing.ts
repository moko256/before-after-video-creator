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

/** Timestamp of the source frame to show at `outputTime` seconds. Past the end, the last frame is held. */
export function sourceTimestamp(clip: ClipTiming, outputTime: number): number {
	const start = clip.firstTimestamp + clip.startFrame / clip.frameRate;
	const last = clip.firstTimestamp + clip.endFrame / clip.frameRate;
	return Math.min(start + Math.max(0, outputTime), last);
}

export function outputFrameCount(duration: number, fps: number): number {
	return Math.max(1, Math.round(duration * fps));
}
