import { SnsPredicate } from '../predicate.mjs';

const VALID_SELECTORS = new Set(['all', 'melee', 'projectile', 'unarmed', 'technique', 'techniqueProjectile']);

export function validateDamageModifierRule(rule) {
  const selector = String(rule.selector ?? 'all').trim();
  if (!VALID_SELECTORS.has(selector)) {
    throw new Error(`DamageModifier: seletor inválido "${selector}".`);
  }
  const base = rule.base ?? 0;
  const fixed = rule.fixed ?? 0;
  const gradeBonus = rule.gradeBonus ?? 0;
  const ignoreHardness = rule.ignoreHardness ?? 0;
  for (const [k, v] of [['base', base], ['fixed', fixed], ['ignoreHardness', ignoreHardness]]) {
    if (!Number.isInteger(v) || Math.abs(v) > 50) {
      throw new Error(`DamageModifier: ${k} deve ser inteiro entre -50 e 50.`);
    }
  }
  if (!Number.isFinite(gradeBonus) || Math.abs(gradeBonus) > 3) {
    throw new Error('DamageModifier: gradeBonus inválido.');
  }
  SnsPredicate.validate(rule.predicate);
  return {
    key: 'DamageModifier',
    selector,
    ...(base ? { base } : {}),
    ...(fixed ? { fixed } : {}),
    ...(gradeBonus ? { gradeBonus } : {}),
    ...(ignoreHardness ? { ignoreHardness } : {}),
    label: typeof rule.label === 'string' ? rule.label.trim().slice(0, 120) : '',
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function applyDamageModifierRule(rule, item, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  synthetics.damageModifiers.push({
    selector: rule.selector,
    base: rule.base ?? 0,
    fixed: rule.fixed ?? 0,
    gradeBonus: rule.gradeBonus ?? 0,
    ignoreHardness: rule.ignoreHardness ?? 0,
    label: rule.label || item.name,
    sourceId: item.id,
    predicate: rule.predicate
  });
}
