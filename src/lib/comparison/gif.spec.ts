import { describe, expect, it } from 'vitest';
import { encodeGif } from './gif';

if (typeof globalThis.ImageData === 'undefined') {
	globalThis.ImageData = class ImageData {
		readonly data: Uint8ClampedArray;
		readonly width: number;
		readonly height: number;
		constructor(data: Uint8ClampedArray, width: number, height: number) {
			this.data = data;
			this.width = width;
			this.height = height;
		}
	} as unknown as typeof ImageData;
}

describe('encodeGif', () => {
	it('writes a GIF89a stream with one image per frame', () => {
		const red = image(2, 2, [255, 0, 0, 255]);
		const blue = image(2, 2, [0, 0, 255, 255]);
		const bytes = encodeGif([red, blue], 10, 'low');

		expect(String.fromCharCode(...bytes.slice(0, 6))).toBe('GIF89a');
		expect(bytes[6]).toBe(2);
		expect(bytes[8]).toBe(2);
		expect(bytes.at(-1)).toBe(0x3b);
		expect(countImages(bytes)).toBe(2);
	});

	it('decodes a frame that is large enough to grow the LZW code size', () => {
		const width = 48;
		const height = 36;
		const source = new Uint8ClampedArray(width * height * 4);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const offset = (y * width + x) * 4;
				source[offset] = (x * 5) % 256;
				source[offset + 1] = (y * 7) % 256;
				source[offset + 2] = (x * y) % 256;
				source[offset + 3] = 255;
			}
		}
		const bytes = encodeGif([new ImageData(source, width, height)], 10, 'very-high');
		const decoded = decodeFirstFrame(bytes);
		expect(decoded.width).toBe(width);
		expect(decoded.height).toBe(height);
		for (const [x, y] of [
			[0, 0],
			[24, 18],
			[47, 35]
		] as const) {
			const offset = (y * width + x) * 4;
			const got = decoded.pixels.slice(offset, offset + 3);
			const distance = Math.hypot(
				got[0] - source[offset],
				got[1] - source[offset + 1],
				got[2] - source[offset + 2]
			);
			expect(distance).toBeLessThan(80);
		}
	});
});

function image(width: number, height: number, pixel: number[]): ImageData {
	const data = new Uint8ClampedArray(width * height * 4);
	for (let index = 0; index < data.length; index += 4) data.set(pixel, index);
	return new ImageData(data, width, height);
}

function countImages(bytes: Uint8Array): number {
	let offset = 13;
	if (bytes[10] & 0x80) offset += 3 * (1 << ((bytes[10] & 7) + 1));
	let images = 0;
	while (offset < bytes.length) {
		const marker = bytes[offset];
		if (marker === 0x3b) return images;
		if (marker === 0x21) {
			offset += 2;
			offset = skipSubBlocks(bytes, offset);
			continue;
		}
		if (marker !== 0x2c) throw new Error(`unexpected GIF marker ${marker} at ${offset}`);
		images += 1;
		const packed = bytes[offset + 9];
		offset += 10;
		if (packed & 0x80) offset += 3 * (1 << ((packed & 7) + 1));
		offset = skipSubBlocks(bytes, offset + 1);
	}
	throw new Error('GIF trailer is missing');
}

function skipSubBlocks(bytes: Uint8Array, offset: number): number {
	while (offset < bytes.length) {
		const size = bytes[offset];
		offset += 1 + size;
		if (size === 0) return offset;
	}
	throw new Error('GIF sub-block is truncated');
}

function decodeFirstFrame(bytes: Uint8Array): {
	width: number;
	height: number;
	pixels: Uint8ClampedArray;
} {
	let offset = 13;
	if (bytes[10] & 0x80) offset += 3 * (1 << ((bytes[10] & 7) + 1));
	while (bytes[offset] === 0x21) offset = skipSubBlocks(bytes, offset + 2);
	if (bytes[offset] !== 0x2c) throw new Error('GIF image is missing');
	const width = bytes[offset + 5] | (bytes[offset + 6] << 8);
	const height = bytes[offset + 7] | (bytes[offset + 8] << 8);
	const packed = bytes[offset + 9];
	offset += 10;
	const colorCount = 1 << ((packed & 7) + 1);
	const palette = bytes.slice(offset, offset + colorCount * 3);
	offset += colorCount * 3;
	const minCodeSize = bytes[offset];
	offset += 1;
	const payload: number[] = [];
	while (offset < bytes.length) {
		const size = bytes[offset];
		offset += 1;
		if (size === 0) break;
		payload.push(...bytes.slice(offset, offset + size));
		offset += size;
	}
	const indices = lzwDecode(Uint8Array.from(payload), minCodeSize, width * height);
	const pixels = new Uint8ClampedArray(width * height * 4);
	for (let index = 0; index < indices.length; index++) {
		const color = indices[index] * 3;
		pixels[index * 4] = palette[color];
		pixels[index * 4 + 1] = palette[color + 1];
		pixels[index * 4 + 2] = palette[color + 2];
		pixels[index * 4 + 3] = 255;
	}
	return { width, height, pixels };
}

function lzwDecode(data: Uint8Array, minCodeSize: number, count: number): Uint8Array {
	const clearCode = 1 << minCodeSize;
	const eoiCode = clearCode + 1;
	let codeSize = minCodeSize + 1;
	let codeMask = (1 << codeSize) - 1;
	let nextCode = eoiCode + 1;
	let table = new Map<number, Uint8Array>(
		Array.from({ length: clearCode }, (_, index) => [index, Uint8Array.of(index)])
	);
	let buffer = 0;
	let bits = 0;
	let cursor = 0;
	const read = () => {
		while (bits < codeSize) {
			if (cursor >= data.length) return null;
			buffer |= data[cursor] << bits;
			bits += 8;
			cursor += 1;
		}
		const code = buffer & codeMask;
		buffer >>>= codeSize;
		bits -= codeSize;
		return code;
	};
	const output: number[] = [];
	let previous: number | null = null;
	while (output.length < count) {
		const code = read();
		if (code === null || code === eoiCode) break;
		if (code === clearCode) {
			table = new Map(
				Array.from({ length: clearCode }, (_, index) => [index, Uint8Array.of(index)])
			);
			codeSize = minCodeSize + 1;
			codeMask = (1 << codeSize) - 1;
			nextCode = eoiCode + 1;
			previous = null;
			continue;
		}
		const entry =
			table.get(code) ??
			(previous !== null && code === nextCode
				? concatBytes(table.get(previous) as Uint8Array, (table.get(previous) as Uint8Array)[0])
				: undefined);
		if (!entry) throw new Error(`bad LZW code ${code}`);
		output.push(...entry);
		if (previous !== null && nextCode < 4096) {
			table.set(nextCode, concatBytes(table.get(previous) as Uint8Array, entry[0]));
			nextCode += 1;
			if ((nextCode & codeMask) === 0 && nextCode < 4096) {
				codeSize += 1;
				codeMask = (1 << codeSize) - 1;
			}
		}
		previous = code;
	}
	if (output.length !== count) throw new Error(`decoded ${output.length} of ${count} pixels`);
	return Uint8Array.from(output);
}

function concatBytes(bytes: Uint8Array, extra: number): Uint8Array {
	const combined = new Uint8Array(bytes.length + 1);
	combined.set(bytes);
	combined[bytes.length] = extra;
	return combined;
}
