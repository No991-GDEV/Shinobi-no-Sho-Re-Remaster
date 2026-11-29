import { ATTRIBUTES, COMBAT, testSpec } from '../../../kernel.mjs';
import { SKILLS } from '../../../rules.mjs';
import { characteristicEffects } from '../../../characteristic-effects.mjs';
import { conditionCheckRows } from '../../../condition-effects.mjs';
import { recordedTransformationRows } from '../../../transformation-core.mjs';
import { checkComponents, resolveCheck, resolveRecordedCheck } from '../../../roll-components.mjs';
import { recordedSkills } from '../../../recorded-skills.mjs';
import { virtualRecordedSkills } from '../../../advanced-core.mjs';
import { fixedDefensePrecision } from '../../../defense-context.mjs';

const STAT_LABELS = {
  cc: 'Corpo a corpo',
  cd: 'À distância',
  esq: 'Esquiva',
  lm: 'Ler movimento',
  initiative: 'Iniciativa'
};

/**
 * PF2e-style Statistic wrapping an SNS actor check, its breakdown modifiers, DC (where applicable), and roll notes.
 */
export class SnsStatistic {
  constructor({ actor, slug, key, label, die = '2d8', spec = null, dc = null, notes = [] }) {
    this.actor = actor;
    this.slug = slug;
    this.key = key;
    this.label = label;
    this.die = die;
    this.spec = spec;
    this.dc = dc;
    this.notes = Array.isArray(notes) ? notes : [];
  }

  get precision() {
    return Number.isInteger(this.spec?.precision) ? this.spec.precision : null;
  }

  get adjustment() {
    return Number.isInteger(this.spec?.adjustment) ? this.spec.adjustment : 0;
  }

  get total() {
    return this.precision === null ? null : this.precision + this.adjustment;
  }

  get formula() {
    return this.spec?.formula ?? (this.total === null ? this.die : `${this.die} + ${this.total}`);
  }

  get modifiers() {
    return Array.isArray(this.spec?.components) ? this.spec.components : [];
  }

  clone(overrides = {}) {
    return new SnsStatistic({
      actor: this.actor,
      slug: overrides.slug ?? this.slug,
      key: overrides.key ?? this.key,
      label: overrides.label ?? this.label,
      die: overrides.die ?? this.die,
      spec: overrides.spec ?? this.spec,
      dc: overrides.dc !== undefined ? overrides.dc : this.dc,
      notes: overrides.notes ?? this.notes
    });
  }

  async roll(options = {}) {
    const { SnsCheck } = await import('../check/check.mjs');
    return SnsCheck.roll(this.actor, this, options);
  }
}

function notesForSelector(actor, key) {
  const all = actor?.synthetics?.notes ?? [];
  return all.filter(n => n.selector === key || n.selector === 'all');
}

function resolveActorKeySpec(actor, key, label, die = '2d8') {
  const source = actor.system?.toObject ? actor.system.toObject() : actor.system;
  const effects = characteristicEffects(actor);
  if (actor.type === 'shinobi') {
    const rows = checkComponents(source, key, effects);
    return resolveCheck(source, key, rows, effects);
  }
  let precision = null;
  if (key.startsWith('attribute:')) {
    precision = source?.attributes?.[key.slice(10)] ?? null;
  } else if (key.startsWith('skill:')) {
    const row = virtualRecordedSkills(recordedSkills(source), effects).find(r => r.key === key.slice(6) && !r.untrained);
    precision = row?.precision ?? null;
  } else {
    precision = source?.stats?.[key] ?? null;
  }
  if (!Number.isInteger(precision)) return null;
  const rows = conditionCheckRows(
    recordedTransformationRows([{ id: 'recorded', label: 'Precisão', value: precision, type: 'base', enabled: true }], effects, key, source),
    effects,
    key
  );
  return resolveRecordedCheck({ key, name: label, precision, die }, rows);
}

export function getActorStatistic(actor, key) {
  if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) return null;
  let label = STAT_LABELS[key] ?? key;
  const die = key === 'initiative' ? '1d8' : '2d8';
  if (key.startsWith('attribute:')) {
    const entry = ATTRIBUTES.find(([id]) => id === key.slice(10));
    if (!entry) return null;
    label = entry[2];
  } else if (key.startsWith('skill:')) {
    const skill = SKILLS.find(s => s.key === key.slice(6));
    if (!skill) return null;
    label = skill.name;
  } else if (!Object.hasOwn(STAT_LABELS, key)) {
    return null;
  }
  let spec = null;
  try {
    spec = resolveActorKeySpec(actor, key, label, die);
  } catch {
    spec = null;
  }
  if (!spec && actor.type === 'shinobi') {
    try {
      const initial = testSpec(actor.system?.toObject ? actor.system.toObject() : actor.system, key);
      label = initial?.name ?? label;
    } catch {}
  }
  let dc = null;
  if (key === 'esq') {
    const fixedPrec = fixedDefensePrecision(actor, characteristicEffects(actor), {});
    if (Number.isInteger(fixedPrec)) dc = 9 + fixedPrec;
  }
  return new SnsStatistic({
    actor,
    slug: key.replace(':', '-'),
    key,
    label,
    die,
    spec,
    dc,
    notes: notesForSelector(actor, key)
  });
}

export function buildActorStatistics(actor) {
  const stats = {
    attributes: {},
    skills: {},
    combat: {},
    initiative: null,
    get(key) {
      if (!key) return null;
      if (key === 'initiative') return this.initiative;
      if (key.startsWith('attribute:')) return this.attributes[key.slice(10)] ?? null;
      if (key.startsWith('skill:')) return this.skills[key.slice(6)] ?? null;
      return this.combat[key] ?? null;
    }
  };
  if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) return stats;

  for (const [id] of ATTRIBUTES) {
    const stat = getActorStatistic(actor, `attribute:${id}`);
    if (stat) stats.attributes[id] = stat;
  }
  for (const skill of SKILLS) {
    const stat = getActorStatistic(actor, `skill:${skill.key}`);
    if (stat) stats.skills[skill.key] = stat;
  }
  for (const [id] of COMBAT) {
    const stat = getActorStatistic(actor, id);
    if (stat) stats.combat[id] = stat;
  }
  stats.initiative = getActorStatistic(actor, 'initiative');
  return stats;
}
