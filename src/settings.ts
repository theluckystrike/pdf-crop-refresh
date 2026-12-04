import { PluginSettingTab, type SettingDefinitionItem, type Setting } from 'obsidian';
import { sponsorsSettingItems, proNoticeKind, renderProValueCard } from './license/github-obsidian';
import { PRO_UI } from './pro';
import type PdfCropRefreshPlugin from './main';
import { safePath } from './crop';
import { helloSettingItems } from './hello/settings';
export interface PdfCropRefreshSettings { scale: number; folder: string }
export const DEFAULT_SETTINGS: PdfCropRefreshSettings = { scale: 1, folder: 'PDF crops' };
export function normalizeSettings(saved: Partial<PdfCropRefreshSettings> | null | undefined): PdfCropRefreshSettings {
	const s = saved && typeof saved === 'object' ? saved : {};
	const folder = typeof s.folder === 'string' ? s.folder.trim() : '';
	return {
		scale: typeof s.scale === 'number' && Number.isFinite(s.scale) && s.scale >= 0.25 && s.scale <= 4 ? s.scale : 1,
		folder: safePath(folder) ? folder : DEFAULT_SETTINGS.folder,
	};
}
export class PdfCropRefreshSettingTab extends PluginSettingTab {
	constructor(app: ConstructorParameters<typeof PluginSettingTab>[0], public plugin: PdfCropRefreshPlugin) { super(app, plugin); }
	getSettingDefinitions(): SettingDefinitionItem[] {
		// The product rows, then the "More from NoteMods" card (packages/hello).
		return [...this.productSettingDefinitions(), ...helloSettingItems()];
	}

	productSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{ name: 'PNG folder', desc: 'Vault folder for new crops. Existing crops keep their paths.', control: { type: 'text', key: 'folder', defaultValue: DEFAULT_SETTINGS.folder } },
			{ name: 'Render scale', desc: 'Pixels per PDF point, from 0.25 to 4. A scale in the link takes priority.', control: { type: 'slider', key: 'scale', defaultValue: 1, min: 0.25, max: 4, step: 0.25 } },
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: 'pdf-crop-refresh',
						surface: 'settings',
						detail: PRO_UI.proSummary,
						proFeatures: [
							'Refresh all registered PDF crops across a selected folder or the entire vault',
							'Generate a changed-sources report when source PDF timestamps or file sizes change',
							'Spot missing source PDFs and output path conflicts before re-rendering',
						],
					});
				},
			},
			...(this.plugin.pro ? sponsorsSettingItems(this.plugin.pro, PRO_UI) : []),
		];
	}
	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === 'folder' && (typeof value !== 'string' || !safePath(value.trim()))) return;
		if (key === 'folder' && typeof value === 'string') value = value.trim();
		await super.setControlValue(key, value);
		this.plugin.settings = normalizeSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}
}
