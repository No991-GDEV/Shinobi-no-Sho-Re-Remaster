import { SnsPredicate } from '../predicate.mjs';

export function validateGrantItemRule(rule) {
  const contentId = typeof rule.contentId === 'string' ? rule.contentId.trim() : '';
  const uuid = typeof rule.uuid === 'string' ? rule.uuid.trim() : '';
  if (!contentId && !uuid) {
    throw new Error('GrantItem: informe contentId ou uuid do item concedido.');
  }
  SnsPredicate.validate(rule.predicate);
  return {
    key: 'GrantItem',
    ...(contentId ? { contentId } : {}),
    ...(uuid ? { uuid } : {}),
    label: typeof rule.label === 'string' ? rule.label.trim().slice(0, 120) : '',
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function applyGrantItemRule(rule, item, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  synthetics.grants.push({
    contentId: rule.contentId ?? '',
    uuid: rule.uuid ?? '',
    label: rule.label || item.name,
    sourceId: item.id
  });
}
