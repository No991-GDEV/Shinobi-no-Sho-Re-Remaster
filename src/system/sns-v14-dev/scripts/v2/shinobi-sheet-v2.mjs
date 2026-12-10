import { ShinobiSheet } from '../sheet.mjs';
import { getClientV2Prefs, setClientV2Prefs } from './theme.mjs';
import { applyV2GlobalChrome, applyV2ThemeAttributes, unlockV2ThemeControls } from './chrome.mjs';
import { enrichShinobiV2Context } from './view-helpers.mjs';
import { V2_THEME_WINDOW_CONTROL, openV2ThemeDialog } from './theme-dialog.mjs';

const ROOT = 'systems/sns-v14-dev';

const v2Partials = [
 'v2/partials/theme-toolbar',
 'v2/partials/scroll-sidebar',
 'v2/partials/header',
 'v2/tabs/actions',
 'v2/tabs/inventory',
 'v2/tabs/jutsus',
 'partials/budget-context',
 'partials/transformations',
 'partials/advanced-transformations',
 'partials/active-aptitudes',
 'partials/basic-reactions',
 'partials/applied-states',
 'partials/received-effects',
 'v2/tabs/character',
 'tabs/crafting',
 'tabs/skills',
 'tabs/features',
 'tabs/effects',
 'v2/tabs/bio'
].map(p => `${ROOT}/templates/${p}.hbs`);

export class ShinobiSheetV2 extends ShinobiSheet {
 static DEFAULT_OPTIONS = {
  ...ShinobiSheet.DEFAULT_OPTIONS,
  classes: ['sns-sheet-app', 'sns-v2-app', 'sns-v2-shinobi'],
  position: { width: 940, height: 840 },
  window: {
   ...(ShinobiSheet.DEFAULT_OPTIONS.window ?? {}),
   resizable: true,
   controls: [...(ShinobiSheet.DEFAULT_OPTIONS.window?.controls ?? []), V2_THEME_WINDOW_CONTROL]
  },
  actions: {
   ...ShinobiSheet.DEFAULT_OPTIONS.actions,
   openV2Theme: ShinobiSheetV2.openV2Theme,
   setV2Mode: ShinobiSheetV2.setV2Mode,
   toggleV2GlobalChrome: ShinobiSheetV2.toggleV2GlobalChrome
  }
 };

 static PARTS = {
  sheet: {
   scrollable: ['', '.sns-v2-panels'],
   template: `${ROOT}/templates/v2/shinobi-sheet.hbs`,
   templates: v2Partials
  }
 };

 async _prepareContext(options) {
  const base = await super._prepareContext(options);
  return enrichShinobiV2Context(base, this.actor, getClientV2Prefs());
 }

 _processFormData(event, form, formData) {
  const data = super._processFormData(event, form, formData);
  delete data.v2CountrySelect;
  return data;
 }

 async _onRender(context, options) {
  await super._onRender(context, options);
  const theme = context.v2Theme ?? enrichShinobiV2Context({}, this.actor, getClientV2Prefs()).v2Theme;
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
  return openV2ThemeDialog(this.actor ?? null);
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
