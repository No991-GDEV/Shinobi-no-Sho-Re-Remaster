import test from 'node:test';
import assert from 'node:assert/strict';

const createdCards = [];
globalThis.foundry = {
  applications: { api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B } },
  documents: {
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      async create(data, options = {}) {
        createdCards.push({ data, options });
        return { id: 'card-' + createdCards.length, flags: data.flags ?? {} };
      }
    }
  }
};
globalThis.game = {
  settings: { get: () => 'public' }
};

const { SnsPredicate } = await import('../src/system/sns-v14-dev/scripts/module/rules/predicate.mjs');
const { SnsModifierCollection } = await import('../src/system/sns-v14-dev/scripts/module/actor/modifiers.mjs');
const { validateRuleElements, evaluateActorRules } = await import('../src/system/sns-v14-dev/scripts/module/rules/index.mjs');
const { buildActorSynthetics, syntheticsToLegacyEffects, toggleActorRollOption } = await import(
  '../src/system/sns-v14-dev/scripts/module/actor/synthetics.mjs'
);
const { characteristicEffects } = await import('../src/system/sns-v14-dev/scripts/characteristic-effects.mjs');
const { prepareRuleElementsTabContext, summarizeRuleElement } = await import(
  '../src/system/sns-v14-dev/scripts/module/item/sheet-rules-tab.mjs'
);

test('SnsPredicate avalia string, not, or, and e domínio Set', () => {
  const domain = new Set(['self:type:shinobi', 'self:option:juuken', 'self:nc:6']);
  assert.equal(SnsPredicate.test([], domain), true);
  assert.equal(SnsPredicate.test(['self:option:juuken'], domain), true);
  assert.equal(SnsPredicate.test(['self:option:sennin'], domain), false);
  assert.equal(SnsPredicate.test([{ not: 'self:condition:cego' }], domain), true);
  assert.equal(SnsPredicate.test([{ or: ['self:nc:4', 'self:nc:6'] }], domain), true);
  assert.equal(SnsPredicate.test([{ and: ['self:type:shinobi', { not: 'self:nc:4' }] }], domain), true);
});

test('validateRuleElements valida os 6 tipos e bloqueia payloads inválidos', () => {
  const valid = validateRuleElements([
    { key: 'FlatModifier', selector: 'cc', value: 2, label: 'Punho' },
    { key: 'RollOption', option: 'juuken', label: 'Postura Juuken', cost: 1 },
    { key: 'DamageModifier', selector: 'melee', base: 2, ignoreHardness: 1, predicate: ['self:option:juuken'] },
    { key: 'ResourcePool', slug: 'bomba', label: 'Argila', maxFormula: 'level*2', reset: 'rest' },
    { key: 'GrantItem', contentId: 'sns:jutsu:kai' },
    { key: 'Note', selector: 'cc', text: 'Ignora 1 de dureza' }
  ]);
  assert.equal(valid.length, 6);
  assert.throws(() => validateRuleElements([{ key: 'EvalRule', value: 'alert(1)' }]));
  assert.throws(() => validateRuleElements([{ key: 'FlatModifier', selector: 'cc', value: 999 }]));
  assert.throws(() => validateRuleElements([{ key: 'FlatModifier', selector: 'hardness', value: -1 }]));
});

test('evaluateActorRules encadeia RollOption -> FlatModifier/DamageModifier/ResourcePool/Note/GrantItem sem duplicar legado', async () => {
  const item = {
    id: 'item-juuken',
    name: 'Juuken',
    type: 'power',
    system: {
      level: 3,
      effectRules: [{ target: 'cc', value: 99 }],
      rules: [
        { key: 'RollOption', option: 'juuken', label: 'Postura Juuken', cost: 1 },
        { key: 'FlatModifier', selector: 'cc', value: 2, label: 'Postura Juuken', predicate: ['self:option:juuken'] },
        { key: 'FlatModifier', selector: 'hardness', value: 2, predicate: ['self:option:juuken'] },
        { key: 'DamageModifier', selector: 'unarmed', base: 3, ignoreHardness: 1, predicate: ['self:option:juuken'] },
        { key: 'ResourcePool', slug: 'cargas-teste', label: 'Cargas', unit: 'u', maxFormula: 'level*2' },
        { key: 'GrantItem', contentId: 'sns:jutsu:tenketsu', predicate: ['self:option:juuken'] },
        { key: 'Note', selector: 'cc', text: 'Dano em chakra opcional', predicate: ['self:option:juuken'] }
      ]
    }
  };
  const actor = {
    id: 'actor-1',
    uuid: 'Actor.actor-1',
    name: 'Hyuuga',
    type: 'shinobi',
    isOwner: true,
    items: [item],
    flags: {},
    system: {
      nc: 6,
      attributes: { esp: 5, vig: 4, for: 4, per: 6 },
      resources: { chakra: { value: 10 } },
      activeAptitudes: []
    },
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        if (k.startsWith('flags.sns-v14-dev.rollOptions.')) {
          const opt = k.split('.').at(-1);
          actor.flags['sns-v14-dev'] ??= {};
          actor.flags['sns-v14-dev'].rollOptions ??= {};
          actor.flags['sns-v14-dev'].rollOptions[opt] = v;
        }
        if (k === 'system.resources.chakra.value') actor.system.resources.chakra.value = v;
      }
    }
  };

  // Antes de ativar o RollOption: modificadores predicados não se aplicam, pool existe com 6
  const offSyn = buildActorSynthetics(actor);
  assert.equal(offSyn.modifiers.length, 0);
  assert.equal(offSyn.damageModifiers.length, 0);
  assert.equal(offSyn.resourcePools[0].max, 6);

  // Ativar via toggleActorRollOption cobra 1 chakra e ativa todos os dependentes
  await toggleActorRollOption(actor, 'juuken', { cost: 1, label: 'Postura Juuken', itemId: item.id });
  assert.equal(actor.system.resources.chakra.value, 9);
  assert.equal(createdCards.at(-1).options.messageMode, 'public');

  const onSyn = buildActorSynthetics(actor);
  actor.synthetics = onSyn;
  assert.equal(onSyn.rollOptions.has('self:option:juuken'), true);
  assert.equal(onSyn.modifiers.length, 1);
  assert.equal(onSyn.hardness, 2);
  assert.equal(onSyn.damageModifiers[0].base, 3);
  assert.equal(onSyn.grants[0].contentId, 'sns:jutsu:tenketsu');
  assert.equal(onSyn.notes[0].text, 'Dano em chakra opcional');

  // characteristicEffects não duplica effectRules quando item.system.rules está preenchido
  const legacy = characteristicEffects(actor).filter(e => e.target === 'cc');
  assert.equal(legacy.length, 1);
  assert.equal(legacy[0].value, 2);

  // SnsModifierCollection filtra corretamente
  assert.equal(onSyn.modifierCollection.total('cc', onSyn.rollOptions), 2);
  assert.equal(new SnsModifierCollection(onSyn.modifiers).total('cd', onSyn.rollOptions), 0);

  // Contexto da aba Regras
  const ctx = prepareRuleElementsTabContext(item, { isGM: true, editable: true });
  assert.equal(ctx.hasRuleElements, true);
  assert.equal(ctx.ruleElements.length, 7);
  assert.match(summarizeRuleElement(item.system.rules[1]), /Postura Juuken/);
});
