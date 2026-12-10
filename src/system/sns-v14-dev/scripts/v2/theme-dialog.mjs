import {
 V2_COUNTRIES,
 V2_MODES,
 getClientV2Prefs,
 resolveEffectiveTheme,
 setClientV2Prefs
} from './theme.mjs';
import { applyV2GlobalChrome, rerenderOpenV2Sheets } from './chrome.mjs';

export const V2_THEME_WINDOW_CONTROL = Object.freeze({
 icon: 'fa-solid fa-palette',
 label: 'Tema V2',
 action: 'openV2Theme'
});

function escapeHtml(text) {
 return String(text ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');
}

export async function openV2ThemeDialog(actorOrItem = null) {
 const prefs = getClientV2Prefs();
 const effective = resolveEffectiveTheme(actorOrItem, prefs);

 const modeRadios = Object.values(V2_MODES)
  .map(
   m => `<label class="sns-v2-theme-option">
    <input type="radio" name="v2Mode" value="${m.id}" ${prefs.mode === m.id ? 'checked' : ''}>
    <span><i class="fa-solid ${m.icon}" aria-hidden="true"></i> ${escapeHtml(m.label)}</span>
   </label>`
  )
  .join('');

 const countryOptions = Object.values(V2_COUNTRIES)
  .map(c => `<option value="${c.id}" ${prefs.country === c.id ? 'selected' : ''}>${escapeHtml(c.label)}</option>`)
  .join('');

 const content = `
  <div class="sns-v2-theme-dialog-body" data-v2-mode="${effective.mode}" data-v2-country="${effective.country}">
   <fieldset class="sns-v2-theme-fieldset">
    <legend>Papel e iluminação</legend>
    <div class="sns-v2-theme-mode-list">${modeRadios}</div>
   </fieldset>
   <label class="sns-v2-theme-field">
    <span>País ou vila de referência</span>
    <select name="v2Country">${countryOptions}</select>
   </label>
   <label class="sns-v2-theme-check">
    <input type="checkbox" name="v2GlobalChrome" ${prefs.globalChrome ? 'checked' : ''}>
    <span>Estender visual V2 para Wizard, Catálogo, Diálogos, HUD e Chat (preferência pessoal)</span>
   </label>
  </div>
 `;

 const DialogV2 = globalThis.foundry?.applications?.api?.DialogV2;
 if (!DialogV2) return null;

 return DialogV2.wait({
  classes: ['sns-editor-dialog', 'sns-v2-chrome', 'sns-v2-theme-dialog'],
  window: { title: 'Tema e Aparência · SNS V2', icon: 'fa-solid fa-palette' },
  position: { width: 420 },
  content,
  buttons: [
   {
    action: 'save',
    label: 'Aplicar',
    icon: 'fa-solid fa-check',
    default: true,
    callback: async (_event, button) => {
     const form = button.form;
     const mode = form?.querySelector('input[name="v2Mode"]:checked')?.value ?? prefs.mode;
     const country = form?.querySelector('select[name="v2Country"]')?.value ?? prefs.country;
     const globalChrome = Boolean(form?.querySelector('input[name="v2GlobalChrome"]')?.checked);
     await setClientV2Prefs({ mode, country, globalChrome });
     applyV2GlobalChrome();
     rerenderOpenV2Sheets();
     return { mode, country, globalChrome };
    }
   },
   {
    action: 'cancel',
    label: 'Fechar',
    icon: 'fa-solid fa-xmark'
   }
  ]
 });
}
