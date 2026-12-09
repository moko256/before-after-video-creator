import {
	AudioBufferSink,
	AudioBufferSource,
	BufferTarget,
	CanvasSink,
	CanvasSource,
	Mp4OutputFormat,
	Output,
	Quality,
	WebMOutputFormat,
	canEncodeAudio,
	canEncodeVideo
} from 'mediabunny';
import type { OpenedClip } from './clip';
import { encodeGif } from './gif';
import {
	outputFrameCount,
	clipOffset,
	selectedDuration,
	selectionTiming,
	sourceTimestamp,
	type ClipTiming,
	type TimelineAlignment
} from './timing';
import { evenSize, type QualityLevelName } from './output-frame.js';
import { titleFontSize, titleStrokeWidth, wrapTitle } from './titles';

export type ComparisonFormat = 'webm' | 'mp4' | 'gif';
export type ComparisonQuality = QualityLevelName;

export type ComparisonRequest = {
	before: OpenedClip;
	after: OpenedClip;
	beforeStart: number;
	beforeEnd: number;
	afterStart: number;
	afterEnd: number;
	width: number;
	height: number;
	fps: number;
	format: ComparisonFormat;
	quality: ComparisonQuality;
	beforeTitle: string;
	afterTitle: string;
	fontSizePercent: number;
	alignment: TimelineAlignment;
	onProgress?: (completed: number, total: number) => void;
};

export async function generateComparison(request: ComparisonRequest): Promise<Blob> {
	const width = evenSize(request.width);
	const height = evenSize(request.height);
	const fps = request.fps > 0 ? request.fps : 1;
	const before = selectionTiming(request.before, request.beforeStart, request.beforeEnd);
	const after = selectionTiming(request.after, request.afterStart, request.afterEnd);
	const duration = Math.max(selectedDuration(before), selectedDuration(after));
	const frames = outputFrameCount(duration, fps);
	request.onProgress?.(0, frames);
	const half = width / 2;
	const beforeOffset = clipOffset(request.alignment, selectedDuration(before), duration);
	const afterOffset = clipOffset(request.alignment, selectedDuration(after), duration);
	const beforeTimes = frameTimes(before, frames, fps, beforeOffset);
	const afterTimes = frameTimes(after, frames, fps, afterOffset);

	const beforeSink = fittedSink(request.before.video, half, height);
	const afterSink = fittedSink(request.after.video, width - half, height);
	const canvas = new OffscreenCanvas(width, height);
	const context = canvas.getContext('2d', { willReadFrequently: request.format === 'gif' });
	if (!context) throw new Error('canvas を作成できません');
	const fontPx = titleFontSize(width, request.fontSizePercent);
	await loadTitleFont(fontPx);

	if (request.format === 'gif') {
		const images: ImageData[] = [];
		await drawFrames(context, canvas, beforeSink, afterSink, beforeTimes, afterTimes, half, () => {
			paintTitles(context, width, half, request, fontPx);
			images.push(context.getImageData(0, 0, width, height));
			request.onProgress?.(images.length, frames);
		});
		const bytes = encodeGif(images, fps, request.quality);
		return new Blob([bytes], { type: 'image/gif' });
	}

	const target = new BufferTarget();
	const output = new Output({
		format:
			request.format === 'mp4'
				? new Mp4OutputFormat({ fastStart: 'in-memory' })
				: new WebMOutputFormat(),
		target
	});
	const video = new CanvasSource(canvas, {
		codec: request.format === 'mp4' ? 'avc' : 'av1',
		quality: encodingQuality(request.quality)
	});
	output.addVideoTrack(video);

	const audio = await mixAudio(
		[
			{ clip: request.before, timing: before, offset: beforeOffset },
			{ clip: request.after, timing: after, offset: afterOffset }
		],
		frames / fps
	);
	let audioSource: AudioBufferSource | null = null;
	if (audio) {
		const audioCodec = request.format === 'mp4' ? 'aac' : 'opus';
		if (!(await canEncodeAudio(audioCodec))) {
			throw new Error(`${audioCodec} をエンコードできません`);
		}
		audioSource = new AudioBufferSource({
			codec: audioCodec,
			quality: encodingQuality(request.quality)
		});
		output.addAudioTrack(audioSource);
	}
	const videoCodec = request.format === 'mp4' ? 'avc' : 'av1';
	if (!(await canEncodeVideo(videoCodec))) {
		throw new Error(`${videoCodec === 'avc' ? 'h264' : 'av1'} をエンコードできません`);
	}

	await output.start();
	const frameDuration = 1 / fps;
	await drawFrames(
		context,
		canvas,
		beforeSink,
		afterSink,
		beforeTimes,
		afterTimes,
		half,
		async (index) => {
			paintTitles(context, width, half, request, fontPx);
			await video.add(index * frameDuration, frameDuration);
			request.onProgress?.(index + 1, frames);
		}
	);
	if (audio && audioSource) await audioSource.add(audio);
	await output.finalize();

	const buffer = target.buffer;
	if (!buffer) throw new Error('生成結果が空です');
	const mime = request.format === 'mp4' ? 'video/mp4' : 'video/webm';
	return new Blob([buffer], { type: mime });
}

function encodingQuality(quality: ComparisonQuality): Quality {
	return new Quality({
		quality,
		preferBitrate: false,
		bitrateMode: 'variable'
	});
}

function fittedSink(track: OpenedClip['video'], paneWidth: number, paneHeight: number) {
	return new CanvasSink(track, {
		width: paneWidth,
		height: paneHeight,
		fit: 'contain',
		poolSize: 2
	});
}

const titleFontFamily = '"Inter Variable", sans-serif';

async function loadTitleFont(fontPx: number) {
	if (fontPx <= 0 || typeof document === 'undefined' || !document.fonts) return;
	await document.fonts.load(`${fontPx}px ${titleFontFamily}`);
}

function paintTitles(
	context: OffscreenCanvasRenderingContext2D,
	width: number,
	half: number,
	request: ComparisonRequest,
	fontPx: number
) {
	if (fontPx <= 0) return;
	context.save();
	context.font = `${fontPx}px ${titleFontFamily}`;
	context.textAlign = 'left';
	context.textBaseline = 'top';
	context.fillStyle = 'white';
	context.strokeStyle = 'black';
	context.lineWidth = titleStrokeWidth(fontPx);
	context.lineJoin = 'round';
	const inset = (8 / 1024) * width;
	paintTitle(context, request.beforeTitle, inset, inset, half - inset * 2, fontPx);
	paintTitle(context, request.afterTitle, half + inset, inset, width - half - inset * 2, fontPx);
	context.restore();
}

function paintTitle(
	context: OffscreenCanvasRenderingContext2D,
	text: string,
	x: number,
	y: number,
	maxWidth: number,
	fontPx: number
) {
	const lines = wrapTitle(text, Math.max(1, maxWidth), (line) => context.measureText(line).width);
	if (lines.length === 0) return;
	for (let index = 0; index < lines.length; index++) {
		const lineY = y + fontPx * index;
		const line = lines[index] ?? '';
		context.strokeText(line, x, lineY);
		context.fillText(line, x, lineY);
	}
}

function frameTimes(clip: ClipTiming, frames: number, fps: number, offset: number): number[] {
	const times: number[] = [];
	for (let index = 0; index < frames; index++) {
		times.push(sourceTimestamp(clip, index / fps, offset));
	}
	return times;
}

async function drawFrames(
	context: OffscreenCanvasRenderingContext2D,
	canvas: OffscreenCanvas,
	beforeSink: CanvasSink,
	afterSink: CanvasSink,
	beforeTimes: number[],
	afterTimes: number[],
	half: number,
	commit: (index: number) => void | Promise<void>
) {
	const beforeFrames = beforeSink.canvasesAtTimestamps(beforeTimes);
	const afterFrames = afterSink.canvasesAtTimestamps(afterTimes);
	for (let index = 0; index < beforeTimes.length; index++) {
		const [before, after] = await Promise.all([beforeFrames.next(), afterFrames.next()]);
		context.fillStyle = 'black';
		context.fillRect(0, 0, canvas.width, canvas.height);
		if (before.value) context.drawImage(before.value.canvas, 0, 0);
		if (after.value) context.drawImage(after.value.canvas, half, 0);
		await commit(index);
	}
}

async function mixAudio(
	sides: Array<{ clip: OpenedClip; timing: ClipTiming; offset: number }>,
	duration: number
): Promise<AudioBuffer | null> {
	const audible = sides.filter((side) => side.clip.audio);
	if (audible.length === 0) return null;

	const sampleRate = 48000;
	const length = Math.max(1, Math.ceil(duration * sampleRate));
	const left = new Float32Array(length);
	const right = new Float32Array(length);
	const scale = 0.5;

	for (const side of audible) {
		const track = side.clip.audio;
		if (!track) continue;
		const start = side.clip.firstTimestamp + side.timing.startFrame / side.clip.frameRate;
		const end = side.clip.firstTimestamp + (side.timing.endFrame + 1) / side.clip.frameRate;
		const sink = new AudioBufferSink(track);
		for await (const chunk of sink.buffers(start, end)) {
			addChunk(
				left,
				right,
				chunk.buffer,
				chunk.timestamp,
				start,
				end,
				sampleRate,
				scale,
				side.offset
			);
		}
	}

	for (let index = 0; index < length; index++) {
		left[index] = Math.max(-1, Math.min(1, left[index]));
		right[index] = Math.max(-1, Math.min(1, right[index]));
	}

	const context = new AudioContext({ sampleRate });
	const buffer = context.createBuffer(2, length, sampleRate);
	buffer.copyToChannel(left, 0);
	buffer.copyToChannel(right, 1);
	await context.close();
	return buffer;
}

function addChunk(
	left: Float32Array,
	right: Float32Array,
	buffer: AudioBuffer,
	timestamp: number,
	selectionStart: number,
	selectionEnd: number,
	outputRate: number,
	scale: number,
	offset: number
) {
	const source = buffer.getChannelData(0);
	const other = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : source;
	for (let index = 0; index < source.length; index++) {
		const time = timestamp + index / buffer.sampleRate;
		if (time < selectionStart || time >= selectionEnd) continue;
		const outputIndex = Math.floor((time - selectionStart + offset) * outputRate);
		if (outputIndex < 0 || outputIndex >= left.length) continue;
		left[outputIndex] += source[index] * scale;
		right[outputIndex] += other[index] * scale;
	}
}
