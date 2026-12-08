import {
	ALL_FORMATS,
	BlobSource,
	Input,
	type InputAudioTrack,
	type InputVideoTrack
} from 'mediabunny';

export type OpenedClip = {
	input: Input;
	video: InputVideoTrack;
	audio: InputAudioTrack | null;
	frameRate: number;
	firstTimestamp: number;
	lastFrame: number;
	displayWidth: number;
	displayHeight: number;
};

const sessions = new Map<string, OpenedClip>();

export async function openClip(file: File): Promise<OpenedClip> {
	const input = new Input({
		source: new BlobSource(file),
		formats: ALL_FORMATS
	});

	try {
		const video = await input.getPrimaryVideoTrack();
		if (!video) throw new Error('動画トラックがありません');
		if (!(await video.canDecode())) throw new Error('この動画はデコードできません');

		const [audio, metrics, firstTimestamp, stats, displayWidth, displayHeight] = await Promise.all([
			input.getPrimaryAudioTrack(),
			video.computeFrameRateMetrics(),
			video.getFirstTimestamp(),
			video.computePacketStats(),
			video.getDisplayWidth(),
			video.getDisplayHeight()
		]);

		const frameRate = metrics.bestGuessFrameRate;
		if (!Number.isFinite(frameRate) || frameRate <= 0) {
			throw new Error('フレームレートを取得できません');
		}
		if (stats.packetCount < 1) throw new Error('フレームがありません');

		let playableAudio: InputAudioTrack | null = audio;
		if (playableAudio && !(await playableAudio.canDecode())) playableAudio = null;

		return {
			input,
			video,
			audio: playableAudio,
			frameRate,
			firstTimestamp,
			lastFrame: stats.packetCount - 1,
			displayWidth,
			displayHeight
		};
	} catch (error) {
		input.dispose();
		throw error;
	}
}

export function rememberClip(clip: OpenedClip): string {
	const id = crypto.randomUUID();
	sessions.set(id, clip);
	return id;
}

export function recallClip(id: string): OpenedClip | undefined {
	return sessions.get(id);
}

export function forgetClip(id: string) {
	const clip = sessions.get(id);
	if (!clip) return;
	clip.input.dispose();
	sessions.delete(id);
}
