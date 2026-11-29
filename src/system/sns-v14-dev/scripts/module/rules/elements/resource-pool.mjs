import { SnsPredicate } from '../predicate.mjs';

const VALID_FORMULAS = new Set(['level', 'level*2', 'esp', 'int', 'vig', 'per', 'fixed']);
const VALID_RESETS = new Set(['manual', 'scene', 'rest']);

export function validateResourcePoolRule(rule) {
  const slug = String(rule.slug ?? '').trim();
  if (!slug || !/^[a-z0-9:_-]+$/i.test(slug)) {
    throw new Error('ResourcePool: slug inválido.');
  }
  const maxFormula = String(rule.maxFormula ?? 'fixed').trim();
  if (!VALID_FORMULAS.has(maxFormula)) {
    throw new Error(`ResourcePool: maxFormula inválida "${maxFormula}".`);
  }
  const max = rule.max === undefined || rule.max === null ? 0 : Number(rule.max);
  if (!Number.isInteger(max) || max < 0 || max > 500) {
    throw new Error('ResourcePool: max deve ser inteiro entre 0 e 500.');
  }
  const reset = String(rule.reset ?? 'scene').trim();
  if (!VALID_RESETS.has(reset)) {
    throw new Error(`ResourcePool: reset inválido "${reset}".`);
  }
  SnsPredicate.validate(rule.predicate);
  return {
    key: 'ResourcePool',
    slug,
    label: String(rule.label ?? slug).trim().slice(0, 100),
    unit: String(rule.unit ?? 'cargas').trim().slice(0, 40),
    maxFormula,
    ...(maxFormula === 'fixed' ? { max } : {}),
    reset,
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function resolvePoolMax(rule, item, actor) {
  const attrs = actor?.system?.attributes ?? {};
  const level = Number(item?.system?.level ?? 0) || 0;
  switch (rule.maxFormula) {
    case 'level': return Math.max(0, level);
    case 'level*2': return Math.max(0, level * 2);
    case 'esp': return Math.max(0, Number(attrs.esp ?? 0) || 0);
    case 'int': return Math.max(0, Number(attrs.int ?? 0) || 0);
    case 'vig': return Math.max(0, Number(attrs.vig ?? 0) || 0);
    case 'per': return Math.max(0, Number(attrs.per ?? 0) || 0);
    default: return Math.max(0, Number(rule.max ?? 0) || 0);
  }
}

export function applyResourcePoolRule(rule, item, actor, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  const max = resolvePoolMax(rule, item, actor);
  const stored = actor?.flags?.['sns-v14-dev']?.itemCharges?.[rule.slug]?.value;
  const value = Number.isInteger(stored) ? Math.min(max, Math.max(0, stored)) : max;
  synthetics.resourcePools.push({
    slug: rule.slug,
    label: rule.label || item.name,
    unit: rule.unit || 'cargas',
    value,
    max,
    reset: rule.reset || 'scene',
    itemId: item.id
  });
}
