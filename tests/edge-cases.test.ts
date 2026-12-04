import { describe, expect, it } from 'vitest';
import { App } from 'obsidian-test-mocks/obsidian';
import {
	changed,
	cropBounds,
	imageLinks,
	inFolder,
	pageIssue,
	parseSource,
	safePath,
	validSource,
	type CropRow,
	type CropSource,
} from '../src/crop';
import PdfCropRefreshPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import manifest from '../manifest.json';

describe('pdf-crop-refresh defensive edge cases', () => {
	it('handles UTF-8 BOM and CRLF in parseSource and imageLinks', () => {
		const parsed = parseSource('\uFEFF[[docs/paper.pdf#page=2&rect=10,20,100,200]]\r\n');
		expect(parsed).toEqual({ path: 'docs/paper.pdf', page: 2, rect: [10, 20, 100, 200], scale: 1 });
		expect(parseSource(null as never)).toBeNull();

		const links = imageLinks('\uFEFF![[crops/a.png | 300]]\r\n![alt](crops/b.png)\r\n');
		expect(links).toEqual(['crops/a.png', 'crops/b.png']);
		expect(imageLinks(undefined as never)).toEqual([]);
	});

	it('rejects NUL bytes in safePath and handles Windows separators in inFolder', () => {
		expect(safePath('docs/a\0b.pdf')).toBe(false);
		expect(inFolder('notes\\sub\\a.md', 'notes\\sub\\')).toBe(true);
		expect(inFolder('notes/sub/a.md', 'notes/')).toBe(true);
		expect(inFolder('other/a.md', 'notes/')).toBe(false);
	});

	it('guards NaN and non-object inputs in validSource, pageIssue, changed, and cropBounds', () => {
		expect(validSource(null as never)).toBe(false);
		const src: CropSource = { path: 'a.pdf', page: 1, rect: [0, 0, 10, 10], scale: 1 };
		expect(pageIssue(src, Number.NaN)).toBe('Invalid source');
		expect(pageIssue(src, 0)).toBe('Invalid source');
		expect(pageIssue(src, 1)).toBeNull();

		const row: CropRow = { ...src, image: 'a.png', sourceMtime: 100, sourceSize: 50, renderedAt: 100 };
		expect(changed(row, { mtime: Number.NaN, size: 50 })).toBe(false);
		expect(changed(row, { mtime: 100, size: Number.NaN })).toBe(false);

		expect(() => cropBounds([0, 0, Number.NaN, 10], (x, y) => [x, y])).toThrow();
		expect(() => cropBounds([0, 0, 10, 10], () => [Number.NaN])).toThrow();
	});

	it('normalizes primitive/corrupted settings and trims folder whitespace', () => {
		expect(normalizeSettings('bad' as never)).toEqual(DEFAULT_SETTINGS);
		expect(normalizeSettings({ folder: '  PDF crops  ', scale: 2 })).toEqual({ folder: 'PDF crops', scale: 2 });
		expect(normalizeSettings({ folder: 'bad\0path', scale: Number.NaN })).toEqual(DEFAULT_SETTINGS);
	});

	it('cleans up cleanly on repeated onunload calls', () => {
		const app = App.createConfigured__({ files: { 'notes/a.md': '# Hello' } });
		const plugin = new PdfCropRefreshPlugin(app as never, manifest as never);
		expect(() => {
			plugin.onunload();
			plugin.onunload();
		}).not.toThrow();
		expect(plugin.pro).toBeNull();
	});
});
