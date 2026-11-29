import { EFFECT_TARGETS } from '../../../effect-item-rules.mjs';
import { SnsPredicate } from '../predicate.mjs';

const VALID_SELECTORS = new Set(EFFECT_TARGETS.map(t => t.id));

export function validateFlatModifierRule(rule) {
  if (!VALID_SELECTORS.has(rule.selector)) {
    throw new Error(`FlatModifier: seletor inválido "${rule.selector}".`);
  }
  if (!Number.isInteger(rule.value) || Math.abs(rule.value) > 100) {
    throw new Error('FlatModifier: informe um valor inteiro entre -100 e 100.');
  }
  if (rule.selector === 'hardness' && rule.value < 0) {
    throw new Error('FlatModifier: dureza corporal não pode ser negativa.');
  }
  SnsPredicate.validate(rule.predicate);
  return {
    key: 'FlatModifier',
    selector: rule.selector,
    value: rule.value,
    label: typeof rule.label === 'string' ? rule.label.trim().slice(0, 120) : '',
    slug: typeof rule.slug === 'string' ? rule.slug.trim().slice(0, 60) : '',
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function applyFlatModifierRule(rule, item, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  const label = rule.label || item.name || rule.selector;
  if (rule.selector === 'hardness') {
    synthetics.hardness = Math.max(synthetics.hardness, rule.value);
    return;
  }
  synthetics.modifiers.push({
    slug: rule.slug || rule.selector,
    label,
    modifier: rule.value,
    type: item.type === 'condition' ? 'condition' : item.type === 'equipment' || item.type === 'armor' || item.type === 'weapon' ? 'equipment' : 'technique',
    selector: rule.selector,
    predicate: rule.predicate,
    enabled: true,
    sourceId: item.id,
    sourceName: label
  });
}
