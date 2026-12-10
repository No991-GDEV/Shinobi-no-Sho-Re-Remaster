import { EffectItemSheet } from '../effect-item-sheet.mjs';
import { getClientV2Prefs, setClientV2Prefs } from './theme.mjs';
import { applyV2GlobalChrome, applyV2ThemeAttributes, unlockV2ThemeControls } from './chrome.mjs';
import { enrichEffectV2Context } from './view-helpers.mjs';
import { V2_THEME_WINDOW_CONTROL, openV2ThemeDialog } from './theme-dialog.mjs';

const ROOT = 'systems/sns-v14-dev';

export class EffectItemSheetV2 extends EffectItemSheet {
 static DEFAULT_OPTIONS = {
  ...EffectItemSheet.DEFAULT_OPTIONS,
  classes: ['sns-document', 'sns-effect-item-sheet', 'sns-v2-app', 'sns-v2-effect-item'],
  position: { width: 680, height: 710 },
  window: {
   ...(EffectItemSheet.DEFAULT_OPTIONS.window ?? {}),
   resizable: true,
   controls: [...(EffectItemSheet.DEFAULT_OPTIONS.window?.controls ?? []), V2_THEME_WINDOW_CONTROL]
  },
  actions: {
   ...EffectItemSheet.DEFAULT_OPTIONS.actions,
   openV2Theme: EffectItemSheetV2.openV2Theme,
   setV2Mode: EffectItemSheetV2.setV2Mode,
   toggleV2GlobalChrome: EffectItemSheetV2.toggleV2GlobalChrome
  }
 };

 static PARTS = {
  sheet: {
   scrollable: ['', '.sns-effect-editor-body'],
   template: `${ROOT}/templates/v2/effect-item.hbs`,
   templates: [`${ROOT}/templates/v2/partials/theme-toolbar.hbs`]
  }
 };

 async _prepareContext(options) {
  const base = await super._prepareContext(options);
  return enrichEffectV2Context(base, this.item, getClientV2Prefs());
 }

 _processFormData(event, form, formData) {
  const data = super._processFormData(event, form, formData);
  delete data.v2CountrySelect;
  return data;
 }

 async _onRender(context, options) {
  await super._onRender(context, options);
  const theme = context.v2Theme ?? enrichEffectV2Context({}, this.item, getClientV2Prefs()).v2Theme;
  applyV2ThemeAttributes(this.element, theme);
  unlockV2ThemeControls(this.element);

  const countrySelect = this.element.querySelector('[data-v2-country-select]');
  countrySelect?.addEventListener('change', async event => {
   event.stopPropagation();
   await setClientV2Prefs({ country: event.target.value });
   applyV2GlobalChrome();
   await this.render({ force: true });
  });
 }

 static async openV2Theme() {
  return openV2ThemeDialog(this.item?.actor ?? null);
 }

 static async setV2Mode(event, target) {
  const mode = target.dataset.v2ModeChoice;
  if (!mode) return;
  await setClientV2Prefs({ mode });
  applyV2GlobalChrome();
  await this.render({ force: true });
 }

 static async toggleV2GlobalChrome() {
  const current = getClientV2Prefs().globalChrome;
  await setClientV2Prefs({ globalChrome: !current });
  applyV2GlobalChrome();
  await this.render({ force: true });
 }
}
