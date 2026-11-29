import { SnsPredicate } from './predicate.mjs';
import { validateFlatModifierRule, applyFlatModifierRule } from './elements/flat-modifier.mjs';
import { validateRollOptionRule, applyRollOptionRule } from './elements/roll-option.mjs';
import { validateDamageModifierRule, applyDamageModifierRule } from './elements/damage-modifier.mjs';
import { validateResourcePoolRule, applyResourcePoolRule } from './elements/resource-pool.mjs';
import { validateGrantItemRule, applyGrantItemRule } from './elements/grant-item.mjs';
import { validateNoteRule, applyNoteRule } from './elements/roll-note.mjs';

export const RULE_ELEMENT_KEYS = Object.freeze([
  'FlatModifier',
  'RollOption',
  'DamageModifier',
  'ResourcePool',
  'GrantItem',
  'Note'
]);

const VALIDATORS = {
  FlatModifier: validateFlatModifierRule,
  RollOption: validateRollOptionRule,
  DamageModifier: validateDamageModifierRule,
  ResourcePool: validateResourcePoolRule,
  GrantItem: validateGrantItemRule,
  Note: validateNoteRule
};

const EQUIPMENT_TYPES = new Set(['weapon', 'armor', 'equipment']);

export function validateRuleElements(rules = []) {
  if (rules === undefined || rules === null) return [];
  if (!Array.isArray(rules) || rules.length > 30) {
    throw new Error('Use até 30 Rule Elements por item.');
  }
  return rules.map(rule => {
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) {
      throw new Error('Cada Rule Element deve ser um objeto JSON válido.');
    }
    const key = String(rule.key ?? '').trim();
    const validator = VALIDATORS[key];
    if (!validator) {
      throw new Error(`Tipo de Rule Element desconhecido: "${key}".`);
    }
    return validator(rule);
  });
}

export function itemRulesActive(item) {
  if (!item) return false;
  if (['effect', 'condition'].includes(item.type)) {
    return item.system?.appliedCondition?.managed === true && item.system.appliedCondition.active === true;
  }
  if (EQUIPMENT_TYPES.has(item.type)) {
    return item.system?.equipped === true;
  }
  return true;
}

export function itemRuleElements(item) {
  const raw = item?.system?.rules;
  if (!Array.isArray(raw) || !raw.length) return [];
  try {
    return validateRuleElements(raw);
  } catch {
    return [];
  }
}

export function collectActorBaseRollOptions(actor) {
  const options = new Set();
  if (!actor) return options;
  if (actor.type) options.add(`self:type:${actor.type}`);
  if (Number.isInteger(actor.system?.nc)) options.add(`self:nc:${actor.system.nc}`);
  const size = actor.system?.identity?.size || actor.system?.details?.size;
  if (size) {
    options.add(`self:size:${String(size).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}`);
  }
  for (const trait of actor.system?.traits ?? []) {
    if (trait) options.add(`self:trait:${String(trait).trim().toLowerCase()}`);
  }
  for (const item of actor.items ?? []) {
    const contentId = item.system?.ruleId || item.system?.contentId;
    if (['effect', 'condition'].includes(item.type) && item.system?.appliedCondition?.active && contentId) {
      options.add(`self:condition:${contentId.split(':').at(-1)}`);
      options.add(`self:effect:${contentId}`);
    }
  }
  const flagModes = actor.flags?.['sns-v14-dev']?.itemModes ?? {};
  for (const [key, state] of Object.entries(flagModes)) {
    if (state?.active) {
      options.add(`self:option:${key}`);
      if (state.stageId) {
        options.add(`self:option:${key}:${state.stageId}`);
        options.add(`self:mode:${key}:${state.stageId}`);
      }
    }
  }
  const rollOptions = actor.flags?.['sns-v14-dev']?.rollOptions ?? {};
  for (const [key, state] of Object.entries(rollOptions)) {
    if (state === true || state?.active) {
      options.add(`self:option:${key}`);
      if (state?.suboption) {
        options.add(`self:option:${key}:${state.suboption}`);
        options.add(`self:mode:${key}:${state.suboption}`);
      }
    }
  }
  return options;
}

export function evaluateActorRules(actor) {
  const rollOptions = collectActorBaseRollOptions(actor);
  const synthetics = {
    rollOptions,
    modifiers: [],
    damageModifiers: [],
    notes: [],
    resourcePools: [],
    toggles: [],
    grants: [],
    hardness: 0
  };
  if (!actor) return synthetics;

  const activeItems = [];
  for (const item of actor.items ?? []) {
    if (!itemRulesActive(item)) continue;
    const rules = itemRuleElements(item);
    if (rules.length) activeItems.push({ item, rules });
  }

  // Pass 1: RollOption elements populate domain rollOptions before predicate-gated modifiers run.
  for (const { item, rules } of activeItems) {
    for (const rule of rules) {
      if (rule.key === 'RollOption') {
        applyRollOptionRule(rule, item, actor, rollOptions, synthetics);
      }
    }
  }

  // Pass 2: Modifiers, DamageModifiers, ResourcePools, GrantItems, Notes.
  for (const { item, rules } of activeItems) {
    for (const rule of rules) {
      if (rule.key === 'FlatModifier') applyFlatModifierRule(rule, item, rollOptions, synthetics);
      else if (rule.key === 'DamageModifier') applyDamageModifierRule(rule, item, rollOptions, synthetics);
      else if (rule.key === 'ResourcePool') applyResourcePoolRule(rule, item, actor, rollOptions, synthetics);
      else if (rule.key === 'GrantItem') applyGrantItemRule(rule, item, rollOptions, synthetics);
      else if (rule.key === 'Note') applyNoteRule(rule, item, rollOptions, synthetics);
    }
  }

  return synthetics;
}

export { SnsPredicate };
