import { escapeHtml } from '../../../kernel.mjs';
import { currentMessageMode } from '../../../message-mode.mjs';
import { SnsCheck, checkLabelForKey } from '../check/check.mjs';
import { placeStandaloneTemplate } from '../jutsu/area-placement.mjs';

const ns = 'sns-v14-dev';

const ATTR_KEYS = new Set(['for', 'des', 'agi', 'per', 'int', 'vig', 'esp', 'car', 'man']);
const ATTR_ALIASES = {
  forca: 'for', destreza: 'des', agilidade: 'agi', percepcao: 'per',
  inteligencia: 'int', vigor: 'vig', espirito: 'esp', carisma: 'car', manipulacao: 'man'
};
const STAT_KEYS = new Set(['cc', 'cd', 'lm', 'esq', 'initiative']);

function normalizeCheckKey(raw) {
  const clean = String(raw ?? '').normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  if (clean.startsWith('attribute:') || clean.startsWith('skill:')) return clean;
  if (ATTR_KEYS.has(clean)) return `attribute:${clean}`;
  if (Object.hasOwn(ATTR_ALIASES, clean)) return `attribute:${ATTR_ALIASES[clean]}`;
  if (STAT_KEYS.has(clean)) return clean;
  return `skill:${clean}`;
}

export function parseTagParams(raw) {
  const [typeRaw, ...rest] = String(raw ?? '').split('|');
  const params = {};
  for (const part of rest) {
    const idx = part.indexOf(':');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) params[k] = v;
  }
  return { head: String(typeRaw ?? '').trim(), params };
}

export function parseCheckTag(raw) {
  const { head, params } = parseTagParams(raw);
  if (!head) return null;
  const key = normalizeCheckKey(head);
  const dc = params.dc !== undefined && /^\d+$/.test(params.dc) ? Number(params.dc) : null;
  const label = params.label || `${checkLabelForKey(key)}${dc !== null ? ` · Dif ${dc}` : ''}`;
  return { key, dc, label, traits: params.traits ? params.traits.split(',').map(s => s.trim()).filter(Boolean) : [] };
}

export function parseDamageTag(raw) {
  const { head, params } = parseTagParams(raw);
  if (!head) return null;
  const fixedMatch = /^fixo:(\d+)$/i.exec(head);
  const dbMatch = /^db:(\d+)$/i.exec(head) ?? /^(\d+)$/.exec(head);
  const fixed = fixedMatch ? Number(fixedMatch[1]) : 0;
  const base = dbMatch ? Number(dbMatch[1]) : 0;
  if (!fixed && !base && head !== '0') return null;
  const nature = String(params.type ?? params.nature ?? '').toLowerCase().startsWith('nao') ? 'nonlethal' : 'lethal';
  const label = params.label || (fixed ? `Dano fixo ${fixed}` : `Dano base ${base}`);
  return { base, fixed, nature, label };
}

export function parseTemplateTag(raw) {
  const { head, params } = parseTagParams(raw);
  const shape = head.toLowerCase();
  if (!['circle', 'cone', 'line', 'rectangle'].includes(shape)) return null;
  const toPos = v => (v !== undefined && Number(v) > 0 ? Number(v) : null);
  const diameter = toPos(params.diameter) ?? (toPos(params.radius) ? toPos(params.radius) * 2 : null);
  const length = toPos(params.length);
  const width = toPos(params.width) ?? (shape === 'cone' ? length : shape === 'line' ? 1 : null);
  const labelMap = { circle: 'Círculo', cone: 'Cone', line: 'Linha', rectangle: 'Retângulo' };
  const sizeDesc = shape === 'circle'
    ? (diameter ? `${diameter} m` : 'área')
    : (length ? `${length}×${width ?? length} m` : 'área');
  return {
    shape,
    diameter,
    length,
    width,
    label: params.label || `${labelMap[shape]} (${sizeDesc})`
  };
}

function resolveInlineActor() {
  const controlled = (globalThis.canvas?.tokens?.controlled ?? [])
    .map(t => t.actor)
    .filter(a => a?.isOwner || globalThis.game?.user?.isGM);
  if (controlled.length === 1) return controlled[0];
  if (globalThis.game?.user?.character?.isOwner) return globalThis.game.user.character;
  throw new Error('Selecione 1 token controlado (ou vincule seu personagem) para usar este botão.');
}

function makeInlineButton(className, icon, label, dataAttrs) {
  const a = document.createElement('a');
  a.className = `sns-inline-roll ${className}`;
  a.setAttribute('role', 'button');
  a.tabIndex = 0;
  for (const [k, v] of Object.entries(dataAttrs)) {
    if (v !== null && v !== undefined && v !== '') a.dataset[k] = String(v);
  }
  a.innerHTML = `<i class="fa-solid ${escapeHtml(icon)}" aria-hidden="true"></i> ${escapeHtml(label)}`;
  return a;
}

export function enrichCheckElement(match) {
  const parsed = parseCheckTag(match[1]);
  if (!parsed) return document.createTextNode(match[0]);
  return makeInlineButton('sns-inline-check', 'fa-dice-d8', parsed.label, {
    snsInlineCheck: parsed.key,
    snsDc: parsed.dc ?? '',
    snsTraits: parsed.traits.join(',')
  });
}

export function enrichDamageElement(match) {
  const parsed = parseDamageTag(match[1]);
  if (!parsed) return document.createTextNode(match[0]);
  return makeInlineButton('sns-inline-damage', 'fa-burst', parsed.label, {
    snsInlineDamageBase: parsed.base,
    snsInlineDamageFixed: parsed.fixed,
    snsInlineDamageNature: parsed.nature,
    snsInlineDamageLabel: parsed.label
  });
}

export function enrichTemplateElement(match) {
  const parsed = parseTemplateTag(match[1]);
  if (!parsed) return document.createTextNode(match[0]);
  return makeInlineButton('sns-inline-template', 'fa-ruler-combined', parsed.label, {
    snsInlineTemplateShape: parsed.shape,
    snsInlineTemplateDiameter: parsed.diameter ?? '',
    snsInlineTemplateLength: parsed.length ?? '',
    snsInlineTemplateWidth: parsed.width ?? '',
    snsInlineTemplateLabel: parsed.label
  });
}

export async function handleInlineClick(event, target) {
  const checkBtn = target?.closest?.('[data-sns-inline-check]');
  if (checkBtn) {
    event.preventDefault();
    const actor = resolveInlineActor();
    const key = checkBtn.dataset.snsInlineCheck;
    const dc = checkBtn.dataset.snsDc ? Number(checkBtn.dataset.snsDc) : null;
    const traits = checkBtn.dataset.snsTraits ? checkBtn.dataset.snsTraits.split(',').filter(Boolean) : [];
    return SnsCheck.roll(actor, key, { dc, traits, event });
  }

  const dmgBtn = target?.closest?.('[data-sns-inline-damage-base]');
  if (dmgBtn) {
    event.preventDefault();
    const actor = resolveInlineActor();
    const base = Number(dmgBtn.dataset.snsInlineDamageBase || 0);
    const fixed = Number(dmgBtn.dataset.snsInlineDamageFixed || 0);
    const nature = dmgBtn.dataset.snsInlineDamageNature || 'lethal';
    const label = dmgBtn.dataset.snsInlineDamageLabel || 'Dano';
    const [{ damageSnapshot }, { showDamage }, { createChatCard }] = await Promise.all([
      import('../../../damage-source.mjs'),
      import('../../../damage-chat.mjs'),
      import('../../../message-mode.mjs')
    ]);
    const targets = Array.from(globalThis.game?.user?.targets ?? []);
    const packet = damageSnapshot(
      actor,
      { uuid: actor.uuid, name: label },
      { base, fixed, nature, criticalAt: 15, attackKind: 'technique', source: 'Referência da descrição' },
      targets
    );
    packet.requestedGrade = 1;
    const mode = currentMessageMode();
    const msg = await createChatCard(
      {
        speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
        content: `<div class="sns-chat-flavor"><strong>${escapeHtml(label)}</strong><p>${nature === 'nonlethal' ? 'Não letal' : 'Letal'}</p></div>`,
        flags: { [ns]: { damageUse: packet } }
      },
      { messageMode: mode }
    );
    await showDamage(msg);
    return msg;
  }

  const tplBtn = target?.closest?.('[data-sns-inline-template-shape]');
  if (tplBtn) {
    event.preventDefault();
    return placeStandaloneTemplate({
      shape: tplBtn.dataset.snsInlineTemplateShape,
      diameter: tplBtn.dataset.snsInlineTemplateDiameter ? Number(tplBtn.dataset.snsInlineTemplateDiameter) : undefined,
      length: tplBtn.dataset.snsInlineTemplateLength ? Number(tplBtn.dataset.snsInlineTemplateLength) : undefined,
      width: tplBtn.dataset.snsInlineTemplateWidth ? Number(tplBtn.dataset.snsInlineTemplateWidth) : undefined,
      label: tplBtn.dataset.snsInlineTemplateLabel || 'Área'
    });
  }
  return null;
}

export function installTextEnrichers() {
  const enrichers = globalThis.CONFIG?.TextEditor?.enrichers;
  if (Array.isArray(enrichers) && !enrichers.some(e => e?._snsEnricher)) {
    enrichers.push(
      { _snsEnricher: true, pattern: /@Check\[([^\]]+)\]/gi, enricher: enrichCheckElement },
      { _snsEnricher: true, pattern: /@Damage\[([^\]]+)\]/gi, enricher: enrichDamageElement },
      { _snsEnricher: true, pattern: /@Template\[([^\]]+)\]/gi, enricher: enrichTemplateElement }
    );
  }
  if (typeof globalThis.document?.body?.addEventListener === 'function' && !globalThis.document.body.dataset.snsEnrichersBound) {
    globalThis.document.body.dataset.snsEnrichersBound = '1';
    globalThis.document.body.addEventListener('click', event => {
      const btn = event.target?.closest?.('.sns-inline-roll');
      if (!btn) return;
      void handleInlineClick(event, btn).catch(e => globalThis.ui?.notifications?.warn?.(e.message));
    });
  }
}
