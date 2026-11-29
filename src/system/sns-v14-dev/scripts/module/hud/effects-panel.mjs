import { transformationView } from '../../transformation-service.mjs';
import { activeAptitudeView } from '../../active-aptitudes.mjs';
import { actorItemActivations, deactivateItemMode, itemAutomationFor } from '../../item-automation.mjs';
import { SnsConditionManager } from '../system/condition-manager.mjs';
import { resolveEffectDisplayImg, stripHtmlSummary } from '../actor/sheet-enhancements.mjs';
import { elementTone, specialPowerTheme } from '../../ui-tokens.mjs';

const ROOT = 'systems/sns-v14-dev';

const HUD_FALLBACK_ICONS = Object.freeze({
  condition: `${ROOT}/assets/library/pf2e/icons/conditions/enfeebled.webp`,
  affliction: `${ROOT}/assets/library/pf2e/icons/equipment/alchemical-items/alchemical-poisons/black-adder-venom.webp`,
  transformation: `${ROOT}/assets/library/pf2e/icons/spells/fireball.webp`,
  doujutsu: `${ROOT}/assets/library/pf2e/icons/conditions/observed.webp`,
  illusion: `${ROOT}/assets/library/pf2e/icons/spells/mirror-image.webp`,
  meal: `${ROOT}/assets/library/pf2e/icons/equipment/adventuring-gear/rations.webp`,
  wellFed: `${ROOT}/assets/library/pf2e/icons/conditions/helpful.webp`,
  support: `${ROOT}/assets/library/pf2e/icons/spells/resilient-sphere.webp`,
  activation: `${ROOT}/assets/library/pf2e/icons/spells/magic-weapon.webp`,
  effect: `${ROOT}/assets/library/pf2e/icons/conditions/quickened.webp`
});

const HUD_TONES = Object.freeze({
  condition: { toneKey: 'condition', toneClass: 'hud-tone-condition', toneLabel: 'Condição' },
  transformation: { toneKey: 'transformation', toneClass: 'hud-tone-transformation', toneLabel: 'Transformação' },
  doujutsu: { toneKey: 'doujutsu', toneClass: 'hud-tone-doujutsu', toneLabel: 'Doujutsu / Aptidão' },
  meal: { toneKey: 'meal', toneClass: 'hud-tone-meal', toneLabel: 'Refeição' },
  support: { toneKey: 'support', toneClass: 'hud-tone-support', toneLabel: 'Suporte / Área' }
});

function resolveHudIcon(item, fallback, explicitImg = '') {
  const explicit = String(explicitImg || '').trim();
  if (explicit && !explicit.startsWith('icons/svg/')) return explicit;
  if (item) {
    const resolved = resolveEffectDisplayImg(item, fallback);
    if (resolved && !String(resolved).startsWith('icons/svg/')) return resolved;
  }
  return fallback;
}

function classifyItemEntry(item) {
  const nsFlags = item.flags?.[ROOT] ?? item.flags?.['sns-v14-dev'] ?? {};
  const meal = nsFlags.mealEffect;
  if (meal || /^(Refeiç|Bem Alimentado)/i.test(String(item.name ?? ''))) {
    const isWellFed = meal?.kind === 'well-fed' || /Bem Alimentado/i.test(String(item.name ?? ''));
    return {
      kind: isWellFed ? 'well-fed' : 'meal',
      ...HUD_TONES.meal,
      fallback: isWellFed ? HUD_FALLBACK_ICONS.wellFed : HUD_FALLBACK_ICONS.meal
    };
  }
  if (item.type === 'condition') {
    return { kind: 'condition', ...HUD_TONES.condition, fallback: HUD_FALLBACK_ICONS.condition };
  }
  if (item.type === 'affliction' || nsFlags.poisonBatch || nsFlags.advancedState?.kind === 'venenoso') {
    return { kind: 'affliction', ...HUD_TONES.condition, fallback: HUD_FALLBACK_ICONS.affliction };
  }
  if (nsFlags.illusion) {
    return { kind: 'illusion', ...HUD_TONES.doujutsu, fallback: HUD_FALLBACK_ICONS.illusion };
  }
  const theme = specialPowerTheme({ name: item.name, contentId: item.system?.contentId, ruleId: item.system?.ruleId });
  const tone = elementTone(item);
  if (theme.key === 'doujutsu' || tone.key === 'doujutsu' || tone.key === 'genjutsu') {
    return { kind: 'effect', ...HUD_TONES.doujutsu, fallback: HUD_FALLBACK_ICONS.doujutsu };
  }
  if (theme.key === 'bijuu' || theme.key === 'sennin' || theme.key === 'hachimon' || tone.key === 'bijuu') {
    return { kind: 'transformation', ...HUD_TONES.transformation, fallback: HUD_FALLBACK_ICONS.transformation };
  }
  if (nsFlags.environment || nsFlags.support || nsFlags.advancedState) {
    return { kind: 'effect', ...HUD_TONES.support, fallback: HUD_FALLBACK_ICONS.support };
  }
  return { kind: 'effect', ...HUD_TONES.support, fallback: HUD_FALLBACK_ICONS.effect };
}

/**
 * Pure helper extracting all currently active HUD effects for an Actor (PF2e EffectsPanel style).
 */
export function getEffectsForActor(actor) {
  if (!actor) return [];
  const entries = [];
  const seenIds = new Set();
  const itemLookup = id => (id ? Array.from(actor.items ?? []).find(i => i.id === id) ?? null : null);

  for (const item of Array.from(actor.items ?? [])) {
    const cond = item.system?.appliedCondition;
    const isManagedActive = cond?.active === true;
    const isEffectTypeActive =
      ['effect', 'condition', 'affliction'].includes(item.type) &&
      !cond?.endedAt &&
      cond?.active !== false;
    if (!isManagedActive && !isEffectTypeActive) continue;
    seenIds.add(item.id);
    const rem = cond?.durationClock?.remaining;
    const degreeMatch = /\((\d+)\)$/.exec(item.name ?? '') || /Grau\s+(\d+)/i.exec(cond?.scope ?? '');
    const badgeText = Number.isInteger(rem)
      ? `${rem}t`
      : degreeMatch
        ? `${degreeMatch[1]}`
        : cond?.durationRule?.mode === 'scene'
          ? 'Cena'
          : '';
    const cat = classifyItemEntry(item);
    entries.push({
      id: item.id,
      key: `item:${item.id}`,
      name: item.name,
      img: resolveHudIcon(item, cat.fallback),
      badgeText,
      origin: cond?.origin || (item.type === 'condition' ? 'Condição' : 'Efeito'),
      durationLabel: Number.isInteger(rem) ? `${rem} turno(s) restante(s)` : (cond?.duration || 'Ativo'),
      description: stripHtmlSummary(item.system?.description || cond?.note || '', 180),
      kind: cat.kind,
      toneKey: cat.toneKey,
      toneClass: cat.toneClass,
      toneLabel: cat.toneLabel,
      canEnd: Boolean(actor.isOwner || globalThis.game?.user?.isGM)
    });
  }

  try {
    for (const tr of transformationView(actor) ?? []) {
      if (!tr.active) continue;
      const srcItem = itemLookup(tr.itemId ?? tr.sourceId);
      entries.push({
        id: tr.itemId ?? tr.sourceId ?? '',
        key: `transform:${tr.sourceId ?? tr.id ?? tr.name}`,
        name: tr.name,
        img: resolveHudIcon(srcItem, HUD_FALLBACK_ICONS.transformation, tr.img),
        badgeText: tr.stage ? `E${tr.stage}` : '',
        origin: 'Transformação',
        durationLabel: tr.durationLabel || 'Ativa',
        description: stripHtmlSummary(tr.summary || '', 180),
        kind: 'transformation',
        ...HUD_TONES.transformation,
        canEnd: false
      });
    }
  } catch { /* optional */ }

  try {
    for (const ap of activeAptitudeView(actor) ?? []) {
      if (!ap.active) continue;
      if (ap.sourceId && seenIds.has(ap.sourceId)) continue;
      const srcItem = itemLookup(ap.sourceId);
      entries.push({
        id: ap.sourceId ?? '',
        key: `aptitude:${ap.id ?? ap.label}`,
        name: ap.label || ap.name,
        img: resolveHudIcon(srcItem, HUD_FALLBACK_ICONS.doujutsu, ap.img || ap.sourceImg),
        badgeText: '',
        origin: 'Aptidão ativa',
        durationLabel: 'Ativa',
        description: ap.note || '',
        kind: 'aptitude',
        ...HUD_TONES.doujutsu,
        canEnd: false
      });
    }
  } catch { /* optional */ }

  try {
    for (const act of actorItemActivations(actor) ?? []) {
      if (!act.active) continue;
      const srcItem = itemLookup(act.itemId);
      const theme = specialPowerTheme({ name: act.label, rule: act.rule });
      const hudTone = theme.key === 'doujutsu'
        ? HUD_TONES.doujutsu
        : ['bijuu', 'sennin', 'hachimon'].includes(theme.key)
          ? HUD_TONES.transformation
          : HUD_TONES.support;
      const fallback = hudTone.toneKey === 'doujutsu'
        ? HUD_FALLBACK_ICONS.doujutsu
        : hudTone.toneKey === 'transformation'
          ? HUD_FALLBACK_ICONS.transformation
          : HUD_FALLBACK_ICONS.activation;
      entries.push({
        id: act.itemId ?? '',
        key: `activation:${act.itemId ?? act.label}`,
        name: act.label,
        img: resolveHudIcon(srcItem, fallback, act.img || act.sourceImg),
        badgeText: '',
        origin: 'Modo ativo',
        durationLabel: 'Ativo',
        description: act.summary || '',
        kind: 'activation',
        ...hudTone,
        itemId: act.itemId ?? '',
        canEnd: Boolean(actor.isOwner || globalThis.game?.user?.isGM)
      });
    }
  } catch { /* optional */ }

  return entries;
}

export function resolveEffectsPanelActor() {
  const controlled = Array.from(globalThis.canvas?.tokens?.controlled ?? []);
  if (controlled.length === 1 && controlled[0]?.actor) {
    return controlled[0].actor;
  }
  const char = globalThis.game?.user?.character;
  if (char && char.visible !== false) return char;
  return controlled[0]?.actor ?? null;
}

export class SnsEffectsPanel {
  constructor() {
    this.element = null;
    this._timer = null;
    this._actor = null;
  }

  get actor() {
    this._actor = resolveEffectsPanelActor();
    return this._actor;
  }

  async refresh(immediate = false) {
    if (typeof globalThis.document === 'undefined') return;
    if (!immediate) {
      clearTimeout(this._timer);
      this._timer = setTimeout(() => void this.refresh(true), 40);
      return;
    }
    const actor = resolveEffectsPanelActor();
    this._actor = actor;
    const effects = actor ? getEffectsForActor(actor) : [];

    if (!this.element || !this.element.isConnected) {
      this.element = globalThis.document.getElementById('sns-effects-panel');
      if (!this.element) {
        this.element = globalThis.document.createElement('section');
        this.element.id = 'sns-effects-panel';
        this.element.className = 'sns-effects-hud effect-panel';
        this.element.setAttribute('aria-label', 'Efeitos ativos no token');
        const container = globalThis.document.getElementById('ui-right-column-1')
          ?? globalThis.document.getElementById('interface')
          ?? globalThis.document.body;
        container?.append(this.element);
      }
    }

    if (!actor || !effects.length) {
      this.element.hidden = true;
      this.element.innerHTML = '';
      return;
    }

    const conditions = effects.filter(e => e.toneKey === 'condition');
    const otherEffects = effects.filter(e => e.toneKey !== 'condition');

    const renderTpl = globalThis.foundry?.applications?.handlebars?.renderTemplate;
    let html = '';
    if (typeof renderTpl === 'function') {
      html = await renderTpl(`${ROOT}/templates/hud/effects-panel.hbs`, {
        actorName: actor.name,
        effects,
        conditions,
        otherEffects,
        hasDivider: conditions.length > 0 && otherEffects.length > 0
      });
    } else {
      html = effects
        .map(
          e =>
            `<div class="effect-item sns-effect-hud-item is-${e.kind} ${e.toneClass}" data-item-id="${e.id}" data-tone="${e.toneKey}"><button type="button" class="icon sns-effect-hud-tile is-${e.kind} ${e.toneClass}" data-effect-key="${e.key}" data-item-id="${e.id}" data-kind="${e.kind}" data-tone="${e.toneKey}" style="background-image:url('${e.img}')" title="${e.name}${e.durationLabel ? ' · ' + e.durationLabel : ''}">${e.badgeText ? `<div class="value-wrapper"><div class="value"><strong>${e.badgeText}</strong></div></div>` : ''}</button></div>`
        )
        .join('');
    }
    this.element.hidden = false;
    this.element.innerHTML = html;

    for (const tile of this.element.querySelectorAll('.sns-effect-hud-tile')) {
      tile.addEventListener('click', () => {
        const item = tile.dataset.itemId ? actor.items?.get?.(tile.dataset.itemId) : null;
        item?.sheet?.render?.({ force: true });
      });
      tile.addEventListener('contextmenu', async event => {
        event.preventDefault();
        if (!actor.isOwner && !globalThis.game?.user?.isGM) return;
        const itemId = tile.dataset.itemId;
        const item = itemId ? actor.items?.get?.(itemId) : null;
        if (!item) return;
        if (tile.dataset.kind === 'activation') {
          const toggleKey = itemAutomationFor(item)?.toggle?.key;
          if (toggleKey) await deactivateItemMode(actor, toggleKey);
          return;
        }
        if (item.system?.appliedCondition?.managed || item.system?.appliedCondition?.active) {
          await SnsConditionManager.end(actor, item.id);
        } else if (globalThis.game?.user?.isGM || actor.isOwner) {
          await item.delete();
        }
      });
    }
  }
}

export const snsEffectsPanel = new SnsEffectsPanel();

export function installEffectsPanel() {
  const trigger = () => void snsEffectsPanel.refresh(false);
  Hooks.on('ready', () => void snsEffectsPanel.refresh(true));
  Hooks.on('controlToken', trigger);
  Hooks.on('updateActor', actor => {
    if (actor?.uuid && actor.uuid === resolveEffectsPanelActor()?.uuid) trigger();
  });
  for (const hook of ['createItem', 'updateItem', 'deleteItem']) {
    Hooks.on(hook, item => {
      if (item?.parent?.uuid === resolveEffectsPanelActor()?.uuid) trigger();
    });
  }
  Hooks.on('updateCombat', trigger);
}
