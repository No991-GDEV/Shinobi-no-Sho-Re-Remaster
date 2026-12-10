import { ReferenceItemSheet } from '../item-sheet.mjs';
import { consumeInventoryItem } from '../ryori-meals.mjs';
import { getClientV2Prefs, setClientV2Prefs } from './theme.mjs';
import { applyV2GlobalChrome, applyV2ThemeAttributes, unlockV2ThemeControls } from './chrome.mjs';
import { enrichItemV2Context } from './view-helpers.mjs';
import { V2_THEME_WINDOW_CONTROL, openV2ThemeDialog } from './theme-dialog.mjs';

const ROOT = 'systems/sns-v14-dev';

export class ReferenceItemSheetV2 extends ReferenceItemSheet {
 static DEFAULT_OPTIONS = {
  ...ReferenceItemSheet.DEFAULT_OPTIONS,
  classes: ['sns-document', 'sns-item-sheet', 'sns-v2-app', 'sns-v2-item'],
  position: { width: 720, height: 640 },
  window: {
   ...(ReferenceItemSheet.DEFAULT_OPTIONS.window ?? {}),
   resizable: true,
   controls: [...(ReferenceItemSheet.DEFAULT_OPTIONS.window?.controls ?? []), V2_THEME_WINDOW_CONTROL]
  },
  actions: {
   ...ReferenceItemSheet.DEFAULT_OPTIONS.actions,
   openV2Theme: ReferenceItemSheetV2.openV2Theme,
   consumeItem: ReferenceItemSheetV2.consumeItem,
   adjustQuantity: ReferenceItemSheetV2.adjustQuantity,
   setV2Mode: ReferenceItemSheetV2.setV2Mode,
   toggleV2GlobalChrome: ReferenceItemSheetV2.toggleV2GlobalChrome
  }
 };

 static PARTS = {
  sheet: {
   scrollable: ['', '.sns-v2-item-sidebar', '.sns-v2-item-body'],
   template: `${ROOT}/templates/v2/reference-item.hbs`,
   templates: [`${ROOT}/templates/v2/partials/theme-toolbar.hbs`]
  }
 };

 async _prepareContext(options) {
  const base = await super._prepareContext(options);
  return enrichItemV2Context(base, this.item, getClientV2Prefs());
 }

 _processFormData(event, form, formData) {
  const data = super._processFormData(event, form, formData);
  delete data.v2CountrySelect;
  return data;
 }

 async _onRender(context, options) {
  await super._onRender(context, options);
  const theme = context.v2Theme ?? enrichItemV2Context({}, this.item, getClientV2Prefs()).v2Theme;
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

 static async consumeItem(event, target) {
  if (!this.isEditable || !this.item?.actor || this.item.type !== 'consumable') return;
  target.disabled = true;
  try {
   await this.submit();
   const res = await consumeInventoryItem(this.item.actor, this.item.id);
   if (res?.ryori) ui.notifications?.info?.('Refeição consumida: Efeito de Refeição + Bem Alimentado aplicados.');
   else if (res?.consumed) ui.notifications?.info?.('Consumível utilizado.');
   await this.render({ force: true });
  } catch (err) {
   ui.notifications?.warn?.(err.message);
  } finally {
   if (target?.isConnected) target.disabled = false;
  }
 }

 static async adjustQuantity(event, target) {
  if (!this.isEditable) return;
  const delta = Number(target.dataset.delta);
  if (!Number.isFinite(delta) || delta === 0) return;
  await this.submit();
  const next = Math.max(0, (Number(this.item.system?.quantity ?? 0) || 0) + delta);
  await this.item.update({ 'system.quantity': next });
  await this.render({ force: true });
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
