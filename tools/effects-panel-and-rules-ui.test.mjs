import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.game = { user: { id: 'gm1', isGM: true }, actors: [], scenes: [], items: [] };

const { getEffectsForActor } = await import(
  '../src/system/sns-v14-dev/scripts/module/hud/effects-panel.mjs'
);
const { actorRollOptionToggles } = await import(
  '../src/system/sns-v14-dev/scripts/module/actor/sheet-enhancements.mjs'
);
const { buildRuleFromPreset, RULE_PRESETS } = await import(
  '../src/system/sns-v14-dev/scripts/module/item/sheet-rules-tab.mjs'
);

test('getEffectsForActor lista condições ativas, efeitos e modos sem vazar encerrados', () => {
  const actor = {
    id: 'a1',
    uuid: 'Actor.a1',
    name: 'Kakashi',
    isOwner: true,
    flags: { 'sns-v14-dev': {} },
    items: [
      {
        id: 'c1',
        name: 'Queimando (2)',
        type: 'condition',
        img: 'icons/svg/fire.svg',
        system: {
          description: '<p>Dano contínuo de fogo.</p>',
          appliedCondition: {
            active: true,
            managed: true,
            origin: 'Goukakyuu',
            durationClock: { remaining: 2 }
          }
        }
      },
      {
        id: 'c2',
        name: 'Atordoado (1)',
        type: 'condition',
        system: { appliedCondition: { active: false, endedAt: '2026-01-01' } }
      },
      {
        id: 'e1',
        name: 'Armadura de Raios',
        type: 'effect',
        img: 'icons/svg/lightning.svg',
        system: { appliedCondition: { active: true, origin: 'Raiton', durationRule: { mode: 'scene' } } }
      }
    ]
  };

  const list = getEffectsForActor(actor);
  assert.equal(list.length, 2);
  assert.equal(list[0].badgeText, '2t');
  assert.equal(list[0].origin, 'Goukakyuu');
  assert.equal(list[1].badgeText, 'Cena');
});

test('actorRollOptionToggles e buildRuleFromPreset geram toggles e presets válidos', () => {
  assert.equal(RULE_PRESETS.length, 6);
  const toggleRule = buildRuleFromPreset('roll-option-toggle', {
    slug: 'postura-defensiva',
    label: 'Postura Defensiva',
    value: 1
  });
  assert.equal(toggleRule.key, 'RollOption');
  assert.equal(toggleRule.toggleable, true);
  assert.equal(toggleRule.option, 'postura-defensiva');

  const dmgRule = buildRuleFromPreset('damage-bonus', {
    selector: 'melee',
    value: 3,
    label: 'Golpe Pesado'
  });
  assert.equal(dmgRule.key, 'DamageModifier');
  assert.equal(dmgRule.selector, 'melee');
  assert.equal(dmgRule.base, 3);

  const actor = {
    flags: { 'sns-v14-dev': { rollOptions: { 'postura-defensiva': true } } },
    items: [
      {
        id: 'i1',
        name: 'Estilo Taijutsu',
        type: 'aptitude',
        system: { rules: [toggleRule] }
      },
      {
        id: 'w1',
        name: 'Kunai Guardada',
        type: 'weapon',
        system: { equipped: false, rules: [buildRuleFromPreset('roll-option-toggle', { slug: 'kunai-oculta', label: 'Kunai Oculta' })] }
      }
    ]
  };
  const toggles = actorRollOptionToggles(actor);
  assert.equal(toggles.length, 1);
  assert.equal(toggles[0].option, 'postura-defensiva');
  assert.equal(toggles[0].active, true);
});
