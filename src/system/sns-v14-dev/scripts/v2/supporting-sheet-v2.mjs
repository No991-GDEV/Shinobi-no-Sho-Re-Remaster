import { SupportingActorSheet } from '../supporting-sheet.mjs';
import { getClientV2Prefs, setClientV2Prefs } from './theme.mjs';
import { applyV2GlobalChrome, applyV2ThemeAttributes, unlockV2ThemeControls } from './chrome.mjs';
import { enrichSupportingV2Context } from './view-helpers.mjs';
import { V2_THEME_WINDOW_CONTROL, openV2ThemeDialog } from './theme-dialog.mjs';

const ROOT = 'systems/sns-v14-dev';

export class SupportingActorSheetV2 extends SupportingActorSheet {
 stowedWeaponsOpen = false;

 static DEFAULT_OPTIONS = {
  ...SupportingActorSheet.DEFAULT_OPTIONS,
  classes: ['sns-document', 'sns-support-sheet', 'sns-v2-app', 'sns-v2-support'],
  position: { width: 900, height: 780 },
  window: {
   ...(SupportingActorSheet.DEFAULT_OPTIONS.window ?? {}),
   resizable: true,
   controls: [...(SupportingActorSheet.DEFAULT_OPTIONS.window?.controls ?? []), V2_THEME_WINDOW_CONTROL]
  },
  actions: {
   ...SupportingActorSheet.DEFAULT_OPTIONS.actions,
   openV2Theme: SupportingActorSheetV2.openV2Theme,
   toggleEquipped: SupportingActorSheetV2.toggleEquipped,
   setV2Mode: SupportingActorSheetV2.setV2Mode,
   toggleV2GlobalChrome: SupportingActorSheetV2.toggleV2GlobalChrome
  }
 };

 static PARTS = {
  sheet: {
   scrollable: ['', '.sns-v2-panels', '.sns-v2-scroll-body', '.party-sidebar', '.party-main', '.loot-sidebar', '.hazard-sidebar', '.vehicle-sidebar-content'],
   template: `${ROOT}/templates/v2/supporting-actor.hbs`,
   templates: [
    `${ROOT}/templates/v2/partials/theme-toolbar.hbs`,
    `${ROOT}/templates/v2/partials/support-sidebar.hbs`,
    `${ROOT}/templates/v2/tabs/jutsus.hbs`,
    `${ROOT}/templates/partials/budget-context.hbs`,
    `${ROOT}/templates/partials/received-effects.hbs`,
    `${ROOT}/templates/partials/applied-states.hbs`,
    `${ROOT}/templates/partials/transformations.hbs`,
    `${ROOT}/templates/partials/advanced-transformations.hbs`,
    `${ROOT}/templates/partials/active-aptitudes.hbs`,
    `${ROOT}/templates/partials/basic-reactions.hbs`,
    `${ROOT}/templates/partials/party.hbs`,
    `${ROOT}/templates/partials/kuchiyose-link.hbs`
   ]
  }
 };

 async _prepareContext(options) {
  const base = await super._prepareContext(options);
  return enrichSupportingV2Context(base, this.actor, getClientV2Prefs(), {
   stowedWeaponsOpen: this.stowedWeaponsOpen
  });
 }

 _processFormData(event, form, formData) {
  const data = super._processFormData(event, form, formData);
  delete data.v2CountrySelect;
  return data;
 }

 async _onRender(context, options) {
  await super._onRender(context, options);
  const theme = context.v2Theme ?? enrichSupportingV2Context({}, this.actor, getClientV2Prefs()).v2Theme;
  applyV2ThemeAttributes(this.element, theme);
  unlockV2ThemeControls(this.element);

  const stowed = this.element.querySelector('[data-stowed-weapons]');
  stowed?.addEventListener('toggle', () => {
   if (stowed.isConnected) this.stowedWeaponsOpen = stowed.open;
  });

  const countrySelect = this.element.querySelector('[data-v2-country-select]');
  countrySelect?.addEventListener('change', async event => {
   event.stopPropagation();
   await setClientV2Prefs({ country: event.target.value });
   applyV2GlobalChrome();
   await this.render({ force: true });
  });
 }

 static async toggleEquipped(event, target) {
  if (!this.isEditable) return;
  const item = this.actor.items.get(target.dataset.itemId);
  if (!item) return;
  const inActions = target.hasAttribute('data-action-equip');
  if (!inActions) return item.update({ 'system.equipped': !item.system.equipped });
  if (item.type !== 'weapon' || target.disabled) return;
  const equip = target.dataset.actionEquip === 'sacar';
  if (item.system.equipped === equip || (equip && item.system.quantity <= 0)) return;
  this.stowedWeaponsOpen = Boolean(this.element.querySelector('[data-stowed-weapons]')?.open);
  target.disabled = true;
  try {
   await item.update({ 'system.equipped': equip });
   if (item.system.equipped !== equip) return;
   await this.render({ force: true });
   const next = this.element.querySelector(`[data-action-equip][data-item-id="${CSS.escape(item.id)}"]`);
   const focus = equip || this.stowedWeaponsOpen ? next : null;
   (focus ?? this.element.querySelector('[data-stowed-weapons] > summary'))?.focus({ preventScroll: true });
  } catch (e) {
   ui.notifications.warn(e.message);
  } finally {
   if (target.isConnected) {
    target.disabled = false;
    target.focus({ preventScroll: true });
   }
  }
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
