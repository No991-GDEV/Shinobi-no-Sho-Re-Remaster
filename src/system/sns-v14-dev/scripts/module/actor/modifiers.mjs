import { SnsPredicate } from '../rules/predicate.mjs';

const VALID_TYPES = new Set([
  'base',
  'attribute',
  'skill',
  'adjustment',
  'context',
  'technique',
  'equipment',
  'penalty',
  'condition'
]);

/**
 * Standardized modifier object modeled after PF2e's Modifier, adapted to SNS precision components.
 */
export class SnsModifier {
  constructor({
    slug = '',
    label = '',
    modifier = 0,
    type = 'technique',
    selector = '',
    predicate = [],
    enabled = true,
    sourceId = '',
    sourceName = ''
  }) {
    this.slug = String(slug || label || 'modifier');
    this.label = String(label || sourceName || slug || 'Modificador').trim();
    this.modifier = Number.isInteger(modifier) ? modifier : 0;
    this.type = VALID_TYPES.has(type) ? type : 'technique';
    this.selector = String(selector || '');
    this.predicate = Array.isArray(predicate) ? predicate : [];
    this.enabled = enabled !== false;
    this.sourceId = String(sourceId || '');
    this.sourceName = String(sourceName || this.label);
  }

  test(domain) {
    return SnsPredicate.test(this.predicate, domain);
  }

  toComponentRow(index = 0) {
    return {
      id: `${this.sourceId || 'rule'}-${this.slug}-${index}`,
      label: this.label,
      type: this.type,
      value: this.modifier,
      enabled: this.enabled
    };
  }
}

export class SnsModifierCollection {
  constructor(modifiers = []) {
    this.modifiers = modifiers.map(m => (m instanceof SnsModifier ? m : new SnsModifier(m)));
  }

  forSelector(selector, domain = new Set()) {
    return this.modifiers.filter(
      m => (m.selector === selector || m.selector === 'all') && m.test(domain)
    );
  }

  total(selector, domain = new Set()) {
    return this.forSelector(selector, domain)
      .filter(m => m.enabled)
      .reduce((sum, m) => sum + m.modifier, 0);
  }

  toComponentRows(selector, domain = new Set()) {
    return this.forSelector(selector, domain).map((m, idx) => m.toComponentRow(idx));
  }
}
