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
	canEncodeVideo,
	type QualityLevel
} from 'mediabunny';
import type { OpenedClip } from './clip';
import { encodeGif } from './gif';
import { outputFrameCount, selectedDuration, sourceTimestamp, type ClipTiming } from './timing';
import { titleFontSize, titleStrokeWidth, wrapTitle } from './titles';

export type ComparisonFormat = 'webm' | 'mp4' | 'gif';
export type ComparisonQuality = 'highest' | 'high' | 'medium' | 'low';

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
};

const qualityLevel: Record<ComparisonQuality, QualityLevel> = {
	highest: 'very-high',
	high: 'high',
	medium: 'medium',
	low: 'low'
};

export async function generateComparison(request: ComparisonRequest): Promise<Blob> {
	const width = evenSize(request.width);
	const height = evenSize(request.height);
	const fps = request.fps > 0 ? request.fps : 1;
	const before = timingOf(request.before, request.beforeStart, request.beforeEnd);
	const after = timingOf(request.after, request.afterStart, request.afterEnd);
	const duration = Math.max(selectedDuration(before), selectedDuration(after));
	const frames = outputFrameCount(duration, fps);
	const half = width / 2;
	const beforeTimes = frameTimes(before, frames, fps);
	const afterTimes = frameTimes(after, frames, fps);

	const beforeSink = new CanvasSink(request.before.video, {
		width: half,
		height,
		fit: 'contain',
		poolSize: 2
	});
	const afterSink = new CanvasSink(request.after.video, {
		width: width - half,
		height,
		fit: 'contain',
		poolSize: 2
	});
	const canvas = new OffscreenCanvas(width, height);
	const context = canvas.getContext('2d', { willReadFrequently: request.format === 'gif' });
	if (!context) throw new Error('canvas を作成できません');
	const fontPx = titleFontSize(width, request.fontSizePercent);
	await loadTitleFont(fontPx);

	if (request.format === 'gif') {
		const images: ImageData[] = [];
		await drawFrames(context, canvas, beforeSink, afterSink, beforeTimes, afterTimes, half, () => {
			paintTitles(context, width, height, half, request, fontPx);
			images.push(context.getImageData(0, 0, width, height));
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
			{ clip: request.before, timing: before },
			{ clip: request.after, timing: after }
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
			paintTitles(context, width, height, half, request, fontPx);
			await video.add(index * frameDuration, frameDuration);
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
		quality: qualityLevel[quality],
		preferBitrate: false,
		bitrateMode: 'variable'
	});
}

function evenSize(value: number): number {
	const size = Number.isFinite(value) ? Math.floor(value) : 2;
	const even = size - (size % 2);
	return Math.max(2, even);
}

function timingOf(clip: OpenedClip, startFrame: number, endFrame: number): ClipTiming {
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
	if (!Number.isFinite(frame)) return 0;
	return Math.min(lastFrame, Math.max(0, Math.round(frame)));
}

const titleFontFamily = '"Inter Variable", sans-serif';

async function loadTitleFont(fontPx: number) {
	if (fontPx <= 0 || typeof document === 'undefined' || !document.fonts) return;
	await document.fonts.load(`${fontPx}px ${titleFontFamily}`);
}

function paintTitles(
	context: OffscreenCanvasRenderingContext2D,
	width: number,
	height: number,
	half: number,
	request: ComparisonRequest,
	fontPx: number
) {
	if (fontPx <= 0) return;
	context.save();
	context.font = `${fontPx}px ${titleFontFamily}`;
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	context.fillStyle = 'white';
	context.strokeStyle = 'black';
	context.lineWidth = titleStrokeWidth(fontPx);
	context.lineJoin = 'round';
	const inset = (8 / 1024) * width;
	paintTitle(context, request.beforeTitle, half / 2, height / 2, half - inset * 2, fontPx);
	paintTitle(
		context,
		request.afterTitle,
		half + (width - half) / 2,
		height / 2,
		width - half - inset * 2,
		fontPx
	);
	context.restore();
}

function paintTitle(
	context: OffscreenCanvasRenderingContext2D,
	text: string,
	centerX: number,
	centerY: number,
	maxWidth: number,
	fontPx: number
) {
	const lines = wrapTitle(text, Math.max(1, maxWidth), (line) => context.measureText(line).width);
	if (lines.length === 0) return;
	const top = centerY - (lines.length * fontPx) / 2;
	for (let index = 0; index < lines.length; index++) {
		const y = top + fontPx * index + fontPx / 2;
		const line = lines[index] ?? '';
		context.strokeText(line, centerX, y);
		context.fillText(line, centerX, y);
	}
}

function frameTimes(clip: ClipTiming, frames: number, fps: number): number[] {
	const times: number[] = [];
	for (let index = 0; index < frames; index++) times.push(sourceTimestamp(clip, index / fps));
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
	sides: Array<{ clip: OpenedClip; timing: ClipTiming }>,
	duration: number
): Promise<AudioBuffer | null> {
	const audible = sides.filter((side) => side.clip.audio);
	if (audible.length === 0) return null;

	const sampleRate = 48000;
	const length = Math.max(1, Math.ceil(duration * sampleRate));
	const left = new Float32Array(length);
	const right = new Float32Array(length);
	const scale = 1 / audible.length;

	for (const side of audible) {
		const track = side.clip.audio;
		if (!track) continue;
		const start = side.clip.firstTimestamp + side.timing.startFrame / side.clip.frameRate;
		const end = side.clip.firstTimestamp + (side.timing.endFrame + 1) / side.clip.frameRate;
		const sink = new AudioBufferSink(track);
		for await (const chunk of sink.buffers(start, end)) {
			addChunk(left, right, chunk.buffer, chunk.timestamp, start, end, sampleRate, scale);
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
	scale: number
) {
	const source = buffer.getChannelData(0);
	const other = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : source;
	for (let index = 0; index < source.length; index++) {
		const time = timestamp + index / buffer.sampleRate;
		if (time < selectionStart || time >= selectionEnd) continue;
		const outputIndex = Math.floor((time - selectionStart) * outputRate);
		if (outputIndex < 0 || outputIndex >= left.length) continue;
		left[outputIndex] += source[index] * scale;
		right[outputIndex] += other[index] * scale;
	}
}
