import { SnsPredicate } from '../predicate.mjs';

export function validateNoteRule(rule) {
  const selector = String(rule.selector ?? 'all').trim();
  const text = String(rule.text ?? '').trim();
  if (!selector || selector.length > 80) {
    throw new Error('Note: seletor inválido.');
  }
  if (!text || text.length > 400) {
    throw new Error('Note: informe o texto da nota (até 400 caracteres).');
  }
  SnsPredicate.validate(rule.predicate);
  return {
    key: 'Note',
    selector,
    title: typeof rule.title === 'string' ? rule.title.trim().slice(0, 80) : '',
    text,
    predicate: Array.isArray(rule.predicate) ? rule.predicate : []
  };
}

export function applyNoteRule(rule, item, domain, synthetics) {
  if (!SnsPredicate.test(rule.predicate, domain)) return;
  synthetics.notes.push({
    selector: rule.selector,
    title: rule.title || item.name,
    text: rule.text,
    sourceId: item.id
  });
}
