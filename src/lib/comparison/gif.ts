const qualityColors = {
	'very-high': 256,
	high: 128,
	medium: 64,
	low: 32,
	'very-low': 16
} as const;

export type GifQuality = keyof typeof qualityColors;

export function encodeGif(
	frames: ImageData[],
	fps: number,
	quality: GifQuality
): Uint8Array<ArrayBuffer> {
	if (frames.length === 0) throw new Error('GIF にするフレームがありません');
	const width = frames[0].width;
	const height = frames[0].height;
	const colorCount = qualityColors[quality];
	const delay = Math.max(1, Math.round(100 / fps));
	const bytes = new ByteWriter();

	bytes.text('GIF89a');
	bytes.u16(width);
	bytes.u16(height);
	bytes.u8(0);
	bytes.u8(0);
	bytes.u8(0);

	bytes.u8(0x21);
	bytes.u8(0xff);
	bytes.u8(11);
	bytes.text('NETSCAPE2.0');
	bytes.u8(3);
	bytes.u8(1);
	bytes.u16(0);
	bytes.u8(0);

	for (const frame of frames) {
		if (frame.width !== width || frame.height !== height) {
			throw new Error('GIF のフレームサイズが揃っていません');
		}
		const { palette, indexed } = quantize(frame, colorCount);
		const minCodeSize = Math.max(2, Math.ceil(Math.log2(palette.length / 3)));
		bytes.u8(0x21);
		bytes.u8(0xf9);
		bytes.u8(4);
		bytes.u8(0x04);
		bytes.u16(delay);
		bytes.u8(0);
		bytes.u8(0);

		bytes.u8(0x2c);
		bytes.u16(0);
		bytes.u16(0);
		bytes.u16(width);
		bytes.u16(height);
		bytes.u8(0x80 | (minCodeSize - 1));
		bytes.bytes(palette);
		const packed = lzw(indexed, minCodeSize);
		bytes.u8(minCodeSize);
		for (let offset = 0; offset < packed.length; offset += 255) {
			const block = packed.subarray(offset, offset + 255);
			bytes.u8(block.length);
			bytes.bytes(block);
		}
		bytes.u8(0);
	}

	bytes.u8(0x3b);
	return bytes.toUint8Array();
}

function quantize(
	image: ImageData,
	colorCount: number
): { palette: Uint8Array; indexed: Uint8Array } {
	const { data, width, height } = image;
	const pixels = width * height;
	const histogram = new Map<number, number>();
	const step = Math.max(1, Math.floor(pixels / 20000));
	for (let index = 0; index < pixels; index += step) {
		const offset = index * 4;
		const key =
			((data[offset] >> 3) << 10) | ((data[offset + 1] >> 3) << 5) | (data[offset + 2] >> 3);
		histogram.set(key, (histogram.get(key) ?? 0) + 1);
	}

	let boxes: Color[][] = [
		[...histogram.entries()].map(([key, count]) => ({
			r: ((key >> 10) & 31) << 3,
			g: ((key >> 5) & 31) << 3,
			b: (key & 31) << 3,
			count
		}))
	];
	if (boxes[0].length === 0) boxes = [[{ r: 0, g: 0, b: 0, count: 1 }]];

	while (boxes.length < colorCount) {
		let splitAt = -1;
		let largest = -1;
		for (let index = 0; index < boxes.length; index++) {
			const range = channelRange(boxes[index]);
			if (boxes[index].length > 1 && range > largest) {
				largest = range;
				splitAt = index;
			}
		}
		if (splitAt < 0) break;
		const [left, right] = splitBox(boxes[splitAt]);
		boxes.splice(splitAt, 1, left, right);
	}

	const palette = new Uint8Array(colorCount * 3);
	const centers: Array<[number, number, number]> = [];
	for (let index = 0; index < colorCount; index++) {
		const box = boxes[Math.min(index, boxes.length - 1)];
		const total = box.reduce((sum, color) => sum + color.count, 0) || 1;
		const r = Math.round(box.reduce((sum, color) => sum + color.r * color.count, 0) / total);
		const g = Math.round(box.reduce((sum, color) => sum + color.g * color.count, 0) / total);
		const b = Math.round(box.reduce((sum, color) => sum + color.b * color.count, 0) / total);
		palette[index * 3] = r;
		palette[index * 3 + 1] = g;
		palette[index * 3 + 2] = b;
		centers.push([r, g, b]);
	}

	const cache = new Map<number, number>();
	const indexed = new Uint8Array(pixels);
	for (let index = 0; index < pixels; index++) {
		const offset = index * 4;
		const key =
			((data[offset] >> 3) << 10) | ((data[offset + 1] >> 3) << 5) | (data[offset + 2] >> 3);
		let paletteIndex = cache.get(key);
		if (paletteIndex === undefined) {
			paletteIndex = nearest(data[offset], data[offset + 1], data[offset + 2], centers);
			cache.set(key, paletteIndex);
		}
		indexed[index] = paletteIndex;
	}

	return { palette, indexed };
}

type Color = { r: number; g: number; b: number; count: number };

function channelRange(colors: Color[]): number {
	let minR = 255;
	let maxR = 0;
	let minG = 255;
	let maxG = 0;
	let minB = 255;
	let maxB = 0;
	for (const color of colors) {
		minR = Math.min(minR, color.r);
		maxR = Math.max(maxR, color.r);
		minG = Math.min(minG, color.g);
		maxG = Math.max(maxG, color.g);
		minB = Math.min(minB, color.b);
		maxB = Math.max(maxB, color.b);
	}
	return Math.max(maxR - minR, maxG - minG, maxB - minB);
}

function splitBox(colors: Color[]): [Color[], Color[]] {
	let minR = 255;
	let maxR = 0;
	let minG = 255;
	let maxG = 0;
	let minB = 255;
	let maxB = 0;
	for (const color of colors) {
		minR = Math.min(minR, color.r);
		maxR = Math.max(maxR, color.r);
		minG = Math.min(minG, color.g);
		maxG = Math.max(maxG, color.g);
		minB = Math.min(minB, color.b);
		maxB = Math.max(maxB, color.b);
	}
	const red = maxR - minR;
	const green = maxG - minG;
	const blue = maxB - minB;
	const channel: keyof Color = red >= green && red >= blue ? 'r' : green >= blue ? 'g' : 'b';
	const sorted = [...colors].sort((a, b) => a[channel] - b[channel]);
	const half = Math.max(1, Math.floor(sorted.length / 2));
	return [sorted.slice(0, half), sorted.slice(half)];
}

function nearest(
	r: number,
	g: number,
	b: number,
	centers: Array<[number, number, number]>
): number {
	let best = 0;
	let bestDistance = Number.POSITIVE_INFINITY;
	for (let index = 0; index < centers.length; index++) {
		const [cr, cg, cb] = centers[index];
		const distance = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
		if (distance < bestDistance) {
			bestDistance = distance;
			best = index;
		}
	}
	return best;
}

function lzw(indices: Uint8Array, minCodeSize: number): Uint8Array {
	const clearCode = 1 << minCodeSize;
	const eoiCode = clearCode + 1;
	let codeSize = minCodeSize + 1;
	let nextCode = eoiCode + 1;
	let clearPending = false;
	const dictionary = new Map<string, number>();
	const reset = () => {
		dictionary.clear();
		nextCode = eoiCode + 1;
	};

	const output: number[] = [];
	let buffer = 0;
	let bits = 0;
	const emit = (code: number) => {
		buffer |= code << bits;
		bits += codeSize;
		while (bits >= 8) {
			output.push(buffer & 0xff);
			buffer >>>= 8;
			bits -= 8;
		}
		if (nextCode > (1 << codeSize) - 1 || clearPending) {
			if (clearPending) {
				codeSize = minCodeSize + 1;
				clearPending = false;
			} else if (codeSize < 12) {
				codeSize += 1;
			}
		}
	};

	const known = (value: string) => value.length === 1 || dictionary.has(value);
	const codeOf = (value: string) =>
		value.length === 1 ? value.charCodeAt(0) : (dictionary.get(value) as number);

	emit(clearCode);
	let phrase = String.fromCharCode(indices[0] ?? 0);
	for (let index = 1; index < indices.length; index++) {
		const combined = phrase + String.fromCharCode(indices[index]);
		if (known(combined)) {
			phrase = combined;
			continue;
		}
		emit(codeOf(phrase));
		if (nextCode < 4096) {
			dictionary.set(combined, nextCode);
			nextCode += 1;
		} else {
			reset();
			clearPending = true;
			emit(clearCode);
		}
		phrase = String.fromCharCode(indices[index]);
	}
	emit(codeOf(phrase));
	emit(eoiCode);
	if (bits > 0) output.push(buffer & 0xff);
	return Uint8Array.from(output);
}

class ByteWriter {
	private readonly chunks: number[] = [];

	text(value: string) {
		for (let index = 0; index < value.length; index++) this.chunks.push(value.charCodeAt(index));
	}

	u8(value: number) {
		this.chunks.push(value & 0xff);
	}

	u16(value: number) {
		this.chunks.push(value & 0xff, (value >> 8) & 0xff);
	}

	bytes(value: Uint8Array) {
		for (const byte of value) this.chunks.push(byte);
	}

	toUint8Array(): Uint8Array<ArrayBuffer> {
		const copy = new Uint8Array(this.chunks.length);
		copy.set(this.chunks);
		return copy;
	}
}
