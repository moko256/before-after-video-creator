import { generateComparison, type ComparisonFormat } from './generate.js';
import { recallClip, type OpenedClip } from './clip.js';
import {
	globalPosition,
	outputTimeAt,
	reachedClipEnd,
	seekAfterRangeEdit,
	seekStep,
	sourceTimeAt,
	type RangeGesture
} from './seek.js';
import {
	clipOffset,
	selectedDuration,
	selectionTiming,
	type ClipTiming,
	type TimelineAlignment
} from './timing.js';
import * as m from '#lib/paraglide/messages.js';
import {
	defaultFps,
	defaultOutputWidth,
	defaultQuality,
	outputFrame,
	type QualityLevelName,
	type SourceSize
} from './output-frame.js';

export type ComparisonSide = 'before' | 'after';

export class ComparisonSession {
	beforeTitle = $state('Before');
	afterTitle = $state('After');
	beforeSessionId = $state<string | null>(null);
	afterSessionId = $state<string | null>(null);
	beforeRange = $state([0, 0]);
	afterRange = $state([0, 0]);
	fontSizePercent = $state(5);
	width = $state(defaultOutputWidth);
	fps = $state(defaultFps);
	format = $state<ComparisonFormat>('webm');
	quality = $state<QualityLevelName>(defaultQuality);
	playing = $state(false);
	position = $state(0);
	alignment = $state<TimelineAlignment>('left');
	scrubbing = $state(false);
	beforeMedia = $state<HTMLVideoElement | null>(null);
	afterMedia = $state<HTMLVideoElement | null>(null);
	generating = $state(false);
	progress = $state(0);
	errorMessage = $state('');
	resultUrl = $state<string | null>(null);
	resultFormat = $state<ComparisonFormat>('webm');
	generatedKey = $state<string | null>(null);

	frame = $derived(outputFrame(this.width, [this.sourceSize('before'), this.sourceSize('after')]));
	duration = $derived(this.timelineDuration());
	settingsKey = $derived(
		JSON.stringify({
			beforeTitle: this.beforeTitle,
			afterTitle: this.afterTitle,
			fontSizePercent: this.fontSizePercent,
			width: this.frame.width,
			height: this.frame.height,
			fps: this.fps,
			format: this.format,
			quality: this.quality,
			beforeSessionId: this.beforeSessionId,
			afterSessionId: this.afterSessionId,
			beforeRange: this.beforeRange,
			afterRange: this.afterRange,
			alignment: this.alignment
		})
	);
	canGenerate = $derived(
		!this.generating &&
			this.beforeSessionId !== null &&
			this.afterSessionId !== null &&
			this.generatedKey !== this.settingsKey
	);

	private tickTimer: ReturnType<typeof setInterval> | undefined;
	private pendingStarts: ReturnType<typeof setTimeout>[] = [];
	private applyingSeek = false;
	private placed = 0;

	destroy() {
		clearInterval(this.tickTimer);
		this.clearPendingStarts();
		if (this.resultUrl) URL.revokeObjectURL(this.resultUrl);
	}

	private sourceSize(side: ComparisonSide): SourceSize | null {
		const clip = this.clipFor(side);
		if (!clip || !(clip.displayWidth > 0) || !(clip.displayHeight > 0)) return null;
		return { width: clip.displayWidth, height: clip.displayHeight };
	}

	onRangeGesture(side: ComparisonSide, gesture: RangeGesture) {
		const target = seekAfterRangeEdit(gesture, this.durationOf(side), this.offsetOf(side));
		if (target === null) return;
		this.moveTo(target);
		if (this.playing) this.playVideos();
	}

	onSeek(next: number) {
		const limit = this.timelineDuration();
		const step = seekStep(limit);
		const clamped = Math.min(limit > 0 ? limit : 0, Math.max(0, next));
		if (!this.scrubbing && Math.abs(clamped - this.placed) <= step / 2) return;
		this.moveTo(clamped);
		if (this.playing && limit > 0 && clamped >= limit - step / 2) {
			this.stopPlayback(limit);
			return;
		}
		if (this.playing) this.playVideos();
	}

	setAlignment(next: TimelineAlignment) {
		if (this.alignment === next) return;
		this.alignment = next;
		this.moveTo(this.position);
		if (this.playing) this.playVideos();
	}

	onPreviewTime() {
		if (this.applyingSeek || !this.playing || this.scrubbing) return;
		for (const side of ['before', 'after'] as const) {
			const video = this.mediaFor(side);
			const timing = this.timingFor(side);
			if (!video || !timing || !reachedClipEnd(timing, video.currentTime)) continue;
			video.pause();
			this.applyingSeek = true;
			this.placeSide(side, selectedDuration(timing));
			this.applyingSeek = false;
		}
		if (this.sidesFinished()) this.stopPlayback(this.timelineDuration());
	}

	onScrubStart() {
		this.scrubbing = true;
	}

	onScrubEnd() {
		this.scrubbing = false;
	}

	togglePlayback() {
		if (this.playing) {
			this.stopPlayback();
			return;
		}
		const limit = this.timelineDuration();
		if (!(limit > 0)) {
			this.playing = true;
			return;
		}
		this.moveTo(this.position >= limit - 0.001 ? 0 : this.position);
		this.playing = true;
		this.playVideos();
		clearInterval(this.tickTimer);
		this.tickTimer = setInterval(() => this.onTick(), 1000);
	}

	async generate() {
		const before = this.clipFor('before');
		const after = this.clipFor('after');
		if (!before || !after) return;
		const key = this.settingsKey;
		const requestedFormat = this.format;
		this.generating = true;
		this.progress = 0;
		this.errorMessage = '';
		try {
			const blob = await generateComparison({
				before,
				after,
				beforeStart: this.beforeRange[0] ?? 0,
				beforeEnd: this.beforeRange[1] ?? 0,
				afterStart: this.afterRange[0] ?? 0,
				afterEnd: this.afterRange[1] ?? 0,
				width: this.frame.width,
				height: this.frame.height,
				fps: this.fps > 0 ? this.fps : 1,
				format: this.format,
				quality: this.quality,
				beforeTitle: this.beforeTitle,
				afterTitle: this.afterTitle,
				fontSizePercent: this.fontSizePercent,
				alignment: this.alignment,
				onProgress: (completed, total) => {
					this.progress = total > 0 ? completed / total : 0;
				}
			});
			if (this.resultUrl) URL.revokeObjectURL(this.resultUrl);
			this.resultUrl = URL.createObjectURL(blob);
			this.resultFormat = requestedFormat;
			this.generatedKey = key;
		} catch (error) {
			this.errorMessage = error instanceof Error ? error.message : m.generation_failed();
		} finally {
			this.generating = false;
		}
	}

	download() {
		if (!this.resultUrl) return;
		const link = document.createElement('a');
		link.href = this.resultUrl;
		link.download = `comparison.${this.resultFormat}`;
		link.hidden = true;
		document.body.append(link);
		link.click();
		link.remove();
	}

	private clipFor(side: ComparisonSide): OpenedClip | undefined {
		const id = side === 'before' ? this.beforeSessionId : this.afterSessionId;
		return id ? recallClip(id) : undefined;
	}

	private rangeFor(side: ComparisonSide): number[] {
		return side === 'before' ? this.beforeRange : this.afterRange;
	}

	private mediaFor(side: ComparisonSide): HTMLVideoElement | null {
		return side === 'before' ? this.beforeMedia : this.afterMedia;
	}

	private timingFor(side: ComparisonSide): ClipTiming | null {
		const clip = this.clipFor(side);
		if (!clip || !(clip.frameRate > 0)) return null;
		const range = this.rangeFor(side);
		return selectionTiming(clip, range[0] ?? 0, range[1] ?? 0);
	}

	private durationOf(side: ComparisonSide): number {
		const timing = this.timingFor(side);
		return timing ? selectedDuration(timing) : 0;
	}

	private offsetOf(side: ComparisonSide): number {
		return clipOffset(this.alignment, this.durationOf(side), this.timelineDuration());
	}

	private timelineDuration(): number {
		return Math.max(this.durationOf('before'), this.durationOf('after'));
	}

	private previewTime(side: ComparisonSide): number | null {
		const video = this.mediaFor(side);
		const timing = this.timingFor(side);
		if (!video || !timing) return null;
		return outputTimeAt(timing, video.currentTime, this.offsetOf(side));
	}

	private realPosition(): number {
		return globalPosition(
			[this.previewTime('before'), this.previewTime('after')],
			this.timelineDuration()
		);
	}

	private placeSide(side: ComparisonSide, outputTime: number) {
		const video = this.mediaFor(side);
		const timing = this.timingFor(side);
		if (!video || !timing) return;
		const time = sourceTimeAt(timing, outputTime, this.offsetOf(side));
		if (!Number.isFinite(time) || Math.abs(video.currentTime - time) <= 0.001) return;
		try {
			video.currentTime = time;
		} catch {
			// Metadata may not be available yet.
		}
	}

	private seekVideos(outputTime: number) {
		this.applyingSeek = true;
		this.placeSide('before', outputTime);
		this.placeSide('after', outputTime);
		queueMicrotask(() => {
			this.applyingSeek = false;
		});
	}

	private pauseVideos() {
		this.beforeMedia?.pause();
		this.afterMedia?.pause();
	}

	private playVideos() {
		this.clearPendingStarts();
		for (const side of ['before', 'after'] as const) {
			const video = this.mediaFor(side);
			const timing = this.timingFor(side);
			if (!video || !timing) continue;
			const offset = this.offsetOf(side);
			const end = offset + selectedDuration(timing);
			if (reachedClipEnd(timing, video.currentTime) || this.position >= end - 0.0005) {
				video.pause();
				continue;
			}
			const wait = offset - this.position;
			const start = () => {
				if (!this.playing) return;
				void video.play().catch(() => {
					if (this.playing) this.stopPlayback();
				});
			};
			if (wait > 0.02) {
				video.pause();
				this.pendingStarts.push(setTimeout(start, wait * 1000));
				continue;
			}
			start();
		}
	}

	private clearPendingStarts() {
		for (const timer of this.pendingStarts) clearTimeout(timer);
		this.pendingStarts = [];
	}

	private showPosition(next: number) {
		const limit = this.timelineDuration();
		const clamped = Math.min(limit > 0 ? limit : 0, Math.max(0, next));
		this.position = clamped;
		this.placed = clamped;
		return clamped;
	}

	private moveTo(outputTime: number) {
		const next = this.showPosition(outputTime);
		this.seekVideos(next);
		return next;
	}

	private stopPlayback(snap?: number) {
		clearInterval(this.tickTimer);
		this.tickTimer = undefined;
		this.clearPendingStarts();
		const next = snap ?? this.realPosition();
		this.playing = false;
		this.pauseVideos();
		this.showPosition(next);
	}

	private sidesFinished(): boolean {
		const before = this.timingFor('before');
		const after = this.timingFor('after');
		if (!before && !after) return false;
		const beforeDone = !before || reachedClipEnd(before, this.beforeMedia?.currentTime ?? 0);
		const afterDone = !after || reachedClipEnd(after, this.afterMedia?.currentTime ?? 0);
		return beforeDone && afterDone;
	}

	private onTick() {
		if (!this.playing || this.scrubbing) return;
		const limit = this.timelineDuration();
		if (!(limit > 0)) {
			this.stopPlayback(0);
			return;
		}
		if (this.sidesFinished()) {
			this.stopPlayback(limit);
			return;
		}
		this.showPosition(this.realPosition());
	}
}
