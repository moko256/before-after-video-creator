/** Font size is a percentage of the output width. */
export function titleFontSize(width: number, fontSizePercent: number): number {
	if (!(width > 0) || !(fontSizePercent > 0)) return 0;
	return (width * fontSizePercent) / 100;
}

/** Stroke width is 4% of the font size. */
export function titleStrokeWidth(fontSize: number): number {
	return fontSize * 0.04;
}

/** Wrap a title to `maxWidth`, breaking on spaces and then on characters. */
export function wrapTitle(
	text: string,
	maxWidth: number,
	measure: (line: string) => number
): string[] {
	const source = text.trim();
	if (!source) return [];
	if (!(maxWidth > 0)) return [source];

	const lines: string[] = [];
	let line = '';

	for (const token of source.split(/(\s+)/)) {
		if (/^\s+$/.test(token)) {
			if (line && measure(line + ' ') <= maxWidth) line += ' ';
			continue;
		}
		if (line && measure(line + token) <= maxWidth) {
			line += token;
			continue;
		}
		if (line.trim()) {
			lines.push(line.trimEnd());
			line = '';
		}
		let rest = token;
		while (rest) {
			if (measure(rest) <= maxWidth) {
				line = rest;
				break;
			}
			let count = 1;
			while (count < rest.length && measure(rest.slice(0, count + 1)) <= maxWidth) count += 1;
			lines.push(rest.slice(0, count));
			rest = rest.slice(count);
		}
	}

	if (line.trim()) lines.push(line.trimEnd());
	return lines;
}
