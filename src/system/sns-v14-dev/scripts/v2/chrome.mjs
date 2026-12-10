import { getClientV2Prefs, resolveEffectiveTheme } from './theme.mjs';

const SYSTEM_WINDOW_SELECTORS = [
 'sns-editor-dialog',
 'sns-check-dialog',
 'sns-catalog',
 'sns-creation-wizard',
 'sns-evolution-dialog',
 'sns-jutsu-builder',
 'sns-jutsu-manager',
 'sns-jutsu-resolution',
 'sns-power-dialog',
 'sns-power-progression',
 'sns-damage-dialog',
 'sns-stat-editor',
 'sns-system-settings',
 'sns-crafting',
 'sns-craft-editor',
 'sns-kuchiyose-builder',
 'sns-npc-generator'
];

export function isV1SheetElement(el) {
 if (!el?.classList) return false;
 if (el.classList.contains('sns-v2-app')) return false;
 return el.classList.contains('sns-sheet-app') ||
  el.classList.contains('sns-support-sheet') ||
  el.classList.contains('sns-item-sheet') ||
  el.classList.contains('sns-effect-item-sheet');
}

export function isSnsSystemWindowElement(el) {
 if (!el?.classList || isV1SheetElement(el)) return false;
 return SYSTEM_WINDOW_SELECTORS.some(cls => el.classList.contains(cls));
}

export function isCoreThemeableApplication(el) {
 if (!el?.classList) return false;
 if (isV1SheetElement(el) || el.classList.contains('sns-v2-app') || isSnsSystemWindowElement(el)) return false;
 return true;
}

export function applyV2ThemeAttributes(el, { mode, country } = {}) {
 if (!el) return;
 if (mode) {
  if (el.dataset.v2Mode !== mode) el.dataset.v2Mode = mode;
 } else if ('v2Mode' in el.dataset) {
  delete el.dataset.v2Mode;
 }
 if (country) {
  if (el.dataset.v2Country !== country) el.dataset.v2Country = country;
 } else if ('v2Country' in el.dataset) {
  delete el.dataset.v2Country;
 }
}

export function applyV2HudTheme(prefs = null, rootDocument = globalThis.document) {
 const hud = rootDocument?.getElementById?.('sns-effects-panel');
 if (!hud) return;
 const resolved = prefs ?? getClientV2Prefs();
 const enabled = Boolean(resolved.globalChrome);
 hud.classList.toggle('sns-v2-hud', enabled);
 if (enabled) applyV2ThemeAttributes(hud, resolveEffectiveTheme(null, resolved));
 else applyV2ThemeAttributes(hud, {});
}

export function unlockV2ThemeControls(root) {
 if (!root?.querySelectorAll) return;
 for (const el of root.querySelectorAll('[data-v2-country-select],[data-action="setV2Mode"],[data-action="toggleV2GlobalChrome"]')) {
  el.disabled = false;
 }
}

export function applyV2GlobalChrome(prefs = null, rootDocument = globalThis.document) {
 if (!rootDocument) return;
 const resolved = prefs ?? getClientV2Prefs();
 const theme = resolveEffectiveTheme(null, resolved);
 const enabled = Boolean(resolved.globalChrome);

 if (rootDocument.body) {
  rootDocument.body.classList.toggle('sns-v2-global-ui', enabled);
  if (enabled) applyV2ThemeAttributes(rootDocument.body, theme);
  else applyV2ThemeAttributes(rootDocument.body, {});
 }

 const hud = rootDocument.getElementById?.('sns-effects-panel');
 if (hud) {
  hud.classList.toggle('sns-v2-hud', enabled);
  if (enabled) applyV2ThemeAttributes(hud, theme);
  else applyV2ThemeAttributes(hud, {});
 }

 const windows = rootDocument.querySelectorAll?.('.application');
 if (windows) {
  for (const win of windows) {
   if (isV1SheetElement(win)) continue;
   if (isSnsSystemWindowElement(win)) {
    win.classList.toggle('sns-v2-chrome', enabled);
    if (enabled) applyV2ThemeAttributes(win, theme);
    else applyV2ThemeAttributes(win, {});
   } else if (isCoreThemeableApplication(win)) {
    win.classList.toggle('sns-v2-themed', enabled);
    if (enabled) applyV2ThemeAttributes(win, theme);
    else applyV2ThemeAttributes(win, {});
   }
  }
 }

 const cards = rootDocument.querySelectorAll?.('.chat-message, .sns-chat-card, .chat-message .sns-card, [data-sns-chat-card]');
 if (cards) {
  for (const card of cards) {
   const msg = card.closest?.('.chat-message') ?? card;
   msg.classList?.toggle?.('sns-v2-chat-card', enabled);
   if (enabled) applyV2ThemeAttributes(msg, theme);
   else applyV2ThemeAttributes(msg, {});
  }
 }
}

export function decorateV2ChatCard(message, element) {
 if (!element) return;
 const prefs = getClientV2Prefs();
 const host = element.classList?.contains('chat-message') ? element : (element.closest?.('.chat-message') ?? element);
 if (!prefs.globalChrome) {
  host.classList?.remove?.('sns-v2-chat-card');
  applyV2ThemeAttributes(host, {});
  return;
 }
 const speakerActor = message?.speaker?.actor ? globalThis.game?.actors?.get?.(message.speaker.actor) : null;
 const theme = resolveEffectiveTheme(speakerActor, prefs);
 host.classList?.add?.('sns-v2-chat-card');
 applyV2ThemeAttributes(host, theme);
}

export function rerenderOpenV2Sheets() {
 const instances = globalThis.foundry?.applications?.instances;
 if (!instances) return;
 for (const app of instances.values()) {
  if (app?.element?.classList?.contains('sns-v2-app') || app?.options?.classes?.includes?.('sns-v2-app')) {
   void app.render({ force: true });
  }
 }
}

export function installV2ChromeHooks() {
 Hooks.once('ready', () => applyV2GlobalChrome());
 Hooks.on('renderApplicationV2', (app, element) => {
  const prefs = getClientV2Prefs();
  if (!prefs.globalChrome || !element || isV1SheetElement(element)) return;
  const targetActor = app?.actor ?? app?.item?.actor ?? null;
  const theme = resolveEffectiveTheme(targetActor, prefs);
  if (isSnsSystemWindowElement(element)) {
   element.classList.add('sns-v2-chrome');
   applyV2ThemeAttributes(element, theme);
  } else if (isCoreThemeableApplication(element)) {
   element.classList.add('sns-v2-themed');
   applyV2ThemeAttributes(element, theme);
  }
 });
 Hooks.on('renderDocumentSheetConfig', (app, element) => {
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app?.element);
  const doc = app?.document ?? app?.object;
  if (!root || !doc || !['Actor', 'Item'].includes(doc.documentName)) return;
  if (root.querySelector('.sns-v2-sheet-config-theme')) return;

  const group = document.createElement('div');
  group.className = 'form-group sns-v2-sheet-config-theme';
  group.innerHTML = `
   <label>Tema · Ficha V2</label>
   <div class="form-fields">
    <button type="button" class="sns-v2-open-theme-btn">
     <i class="fa-solid fa-palette" aria-hidden="true"></i> Configurar Tema V2
    </button>
   </div>
   <p class="hint">Alterna modo Claro/Escuro, país/vila do pergaminho e tema global da interface.</p>
  `;
  group.querySelector('.sns-v2-open-theme-btn')?.addEventListener('click', async event => {
   event.preventDefault();
   const { openV2ThemeDialog } = await import('./theme-dialog.mjs');
   await openV2ThemeDialog(doc);
  });

  const footer = root.querySelector('.form-footer, footer');
  if (footer?.parentElement) footer.before(group);
  else (root.querySelector('form') ?? root).append(group);
 });
 Hooks.on('renderChatMessageHTML', (message, element) => decorateV2ChatCard(message, element));
 Hooks.on('renderSnsEffectsPanel', () => applyV2HudTheme());
 let hudTimer = null;
 Hooks.on('controlToken', () => {
  if (hudTimer) clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
   hudTimer = null;
   applyV2HudTheme();
  }, 40);
 });
}
