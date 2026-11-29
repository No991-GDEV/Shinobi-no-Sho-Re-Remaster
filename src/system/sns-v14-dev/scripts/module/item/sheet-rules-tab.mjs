import { EFFECT_TARGETS } from '../../effect-item-rules.mjs';
import { RULE_ELEMENT_KEYS, validateRuleElements } from '../rules/index.mjs';

const SELECTOR_OPTIONS = EFFECT_TARGETS.map(t => ({ id: t.id, label: t.label }));

export const RULE_PRESETS = Object.freeze([
  { id: 'flat-skill', label: 'Bônus em Perícia ou Combate (FlatModifier)', key: 'FlatModifier', defaultValue: 1, defaultSelector: 'cc' },
  { id: 'damage-bonus', label: 'Bônus de Dano / Ignorar Dureza (DamageModifier)', key: 'DamageModifier', defaultValue: 2, defaultSelector: 'melee' },
  { id: 'roll-option-toggle', label: 'Postura / Interruptor na Ficha (RollOption)', key: 'RollOption', defaultValue: 0, defaultSelector: 'postura-ativa' },
  { id: 'roll-note', label: 'Nota Automática no Chat (Note)', key: 'Note', defaultValue: 0, defaultSelector: 'all' },
  { id: 'resource-pool', label: 'Ajuste de Recurso Especial (ResourcePool)', key: 'ResourcePool', defaultValue: 4, defaultSelector: 'energia-extra' },
  { id: 'grant-item', label: 'Conceder Item ou Técnica Canônica (GrantItem)', key: 'GrantItem', defaultValue: 0, defaultSelector: 'sns:jutsu:kai' }
]);

/**
 * Pure builder translating guided preset form inputs into a validated RuleElement object.
 */
export function buildRuleFromPreset(presetId, { selector = '', value = 0, label = '', slug = '', noteText = '' } = {}, fallbackName = 'Regra') {
  const num = Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;
  const cleanLabel = String(label || fallbackName).trim();
  const cleanSlug = String(slug || '').trim();
  let draft;
  switch (presetId) {
    case 'flat-skill':
      draft = { key: 'FlatModifier', selector: selector || 'cc', value: num || 1, label: cleanLabel, predicate: [] };
      break;
    case 'damage-bonus':
      draft = {
        key: 'DamageModifier',
        selector: ['all', 'melee', 'projectile', 'unarmed', 'technique'].includes(selector) ? selector : 'all',
        base: num || 1,
        label: cleanLabel,
        predicate: []
      };
      break;
    case 'roll-option-toggle': {
      const option = (cleanSlug || selector || cleanLabel || 'postura').toLowerCase().replace(/[^a-z0-9:_-]+/g, '-');
      draft = { key: 'RollOption', option, label: cleanLabel, toggleable: true, cost: Math.max(0, num), predicate: [] };
      break;
    }
    case 'roll-note':
      draft = {
        key: 'Note',
        selector: selector || 'all',
        title: cleanLabel,
        text: String(noteText || label || 'Efeito especial aplicável a esta rolagem.').trim(),
        predicate: []
      };
      break;
    case 'resource-pool': {
      const poolSlug = (cleanSlug || selector || 'reserva-extra').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
      draft = { key: 'ResourcePool', slug: poolSlug, label: cleanLabel, maxFormula: 'fixed', max: Math.max(1, num || 4), predicate: [] };
      break;
    }
    case 'grant-item':
      draft = { key: 'GrantItem', contentId: cleanSlug || selector || 'sns:jutsu:kai', label: cleanLabel, predicate: [] };
      break;
    default:
      throw new Error('Preset de regra desconhecido.');
  }
  return validateRuleElements([draft])[0];
}

export async function applyRulePreset(item, presetId, values = {}) {
  if (!globalThis.game?.user?.isGM || !item?.isOwner) {
    throw new Error('Somente o mestre pode aplicar presets de regra.');
  }
  const built = buildRuleFromPreset(presetId, values, item.name);
  const next = validateRuleElements([...(item.system?.rules ?? []), built]);
  await item.update({ 'system.rules': next });
  return next;
}

export function prepareRuleElementsTabContext(item, { isGM = false, editable = false } = {}) {
  const rules = Array.isArray(item?.system?.rules) ? item.system.rules : [];
  return {
    ruleElements: rules.map((r, index) => ({
      index,
      key: r.key,
      summary: summarizeRuleElement(r),
      json: JSON.stringify(r)
    })),
    ruleElementsJson: JSON.stringify(rules, null, 2),
    ruleElementKeys: RULE_ELEMENT_KEYS,
    ruleElementSelectors: SELECTOR_OPTIONS,
    rulePresets: RULE_PRESETS,
    hasRuleElements: rules.length > 0,
    canEditRuleElements: isGM && editable
  };
}

export function summarizeRuleElement(rule) {
  if (!rule || typeof rule !== 'object') return '';
  switch (rule.key) {
    case 'FlatModifier':
      return `${rule.label || rule.selector}: ${rule.value >= 0 ? '+' : ''}${rule.value} em ${rule.selector}`;
    case 'RollOption':
      return `Opção ${rule.label || rule.option}${rule.cost ? ` (Chakra ${rule.cost})` : ''}`;
    case 'DamageModifier': {
      const parts = [];
      if (rule.base) parts.push(`${rule.base >= 0 ? '+' : ''}${rule.base} DB`);
      if (rule.fixed) parts.push(`${rule.fixed >= 0 ? '+' : ''}${rule.fixed} fixo`);
      if (rule.gradeBonus) parts.push(`+${rule.gradeBonus} grau`);
      if (rule.ignoreHardness) parts.push(`ignora ${rule.ignoreHardness} dureza`);
      return `${rule.label || rule.selector}: ${parts.join(', ') || 'modificador'}`;
    }
    case 'ResourcePool':
      return `Reserva ${rule.label || rule.slug} (${rule.maxFormula}${rule.max ? ` ${rule.max}` : ''})`;
    case 'GrantItem':
      return `Concede ${rule.label || rule.contentId || rule.uuid}`;
    case 'Note':
      return `Nota (${rule.selector}): ${rule.text}`;
    default:
      return String(rule.key ?? 'Regra');
  }
}

export async function promptAddRuleElement(item, defaultKey = '') {
  if (!game.user.isGM || !item?.isOwner) return null;
  const keyOptions = RULE_ELEMENT_KEYS.map(k => `<option value="${k}" ${k === defaultKey ? 'selected' : ''}>${k}</option>`).join('');
  const selectorOptions = SELECTOR_OPTIONS.map(s => `<option value="${s.id}">${s.label} (${s.id})</option>`).join('');
  const content = `<div class="sns-rule-quick-add">
    <label>Tipo de Rule Element<select name="key">${keyOptions}</select></label>
    <label>Seletor / Opção<select name="selector">${selectorOptions}</select></label>
    <label>Identificador customizado (RollOption / slug)<input name="customSlug" placeholder="Opcional (ex.: postura-juuken)"></label>
    <label>Valor inteiro<input name="value" type="number" step="1" value="1"></label>
    <label>Rótulo / Nota<input name="label" placeholder="Ex.: Bônus da técnica"></label>
    <label>Predicado JSON (opcional)<input name="predicate" placeholder='Ex.: ["self:option:postura-juuken"]'></label>
  </div>`;
  const draft = await foundry.applications.api.DialogV2.prompt({
    classes: ['sns-editor-dialog'],
    window: { title: `Adicionar Rule Element · ${item.name}` },
    position: { width: 460 },
    content,
    ok: {
      label: 'Adicionar regra',
      callback: (e, b) => {
        const f = b.form.elements;
        const key = f.key.value;
        const selector = f.selector.value;
        const value = Number(f.value.value || 0);
        const label = f.label.value.trim();
        const customSlug = f.customSlug.value.trim();
        const predicateRaw = f.predicate.value.trim();
        const predicate = predicateRaw ? JSON.parse(predicateRaw) : [];
        if (key === 'FlatModifier') return { key, selector, value, label, predicate };
        if (key === 'RollOption') return { key, option: customSlug || 'opcao-custom', label: label || item.name, toggleable: true, cost: Math.max(0, value), predicate };
        if (key === 'DamageModifier') return { key, selector: ['melee', 'projectile', 'unarmed', 'technique'].includes(customSlug) ? customSlug : 'all', base: value, label, predicate };
        if (key === 'ResourcePool') return { key, slug: customSlug || 'reserva-custom', label: label || item.name, maxFormula: 'fixed', max: Math.max(1, value), predicate };
        if (key === 'GrantItem') return { key, contentId: customSlug || 'sns:jutsu:kai', label, predicate };
        return { key: 'Note', selector: customSlug || selector, title: item.name, text: label || 'Nota contextual.', predicate };
      }
    }
  });
  if (!draft) return null;
  const next = validateRuleElements([...(item.system?.rules ?? []), draft]);
  await item.update({ 'system.rules': next });
  return next;
}

export async function saveRuleElementsFromJson(item, rawJson) {
  if (!game.user.isGM || !item?.isOwner) throw new Error('Somente o mestre pode editar Rule Elements.');
  const parsed = JSON.parse(String(rawJson ?? '[]'));
  const validated = validateRuleElements(parsed);
  await item.update({ 'system.rules': validated });
  return validated;
}

export async function removeRuleElementAt(item, index) {
  if (!game.user.isGM || !item?.isOwner) return null;
  const current = Array.isArray(item.system?.rules) ? item.system.rules : [];
  if (!Number.isInteger(index) || index < 0 || index >= current.length) return null;
  const next = current.filter((_, i) => i !== index);
  await item.update({ 'system.rules': next });
  return next;
}
