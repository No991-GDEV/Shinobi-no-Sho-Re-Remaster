import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.foundry ??= {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} }
  },
  utils: { randomID: () => 'id123', expandObject: o => o, mergeObject: (a, b) => ({ ...a, ...b }) }
};

const { initialPointProposal, heroicFlawGrant } = await import('../src/system/sns-v14-dev/scripts/initial-grants.mjs');
const { criticalSpecializationEffects, dismembermentOptions, damageCalculation } = await import('../src/system/sns-v14-dev/scripts/damage-core.mjs');
const { sceneRecovery } = await import('../src/system/sns-v14-dev/scripts/rest-core.mjs');
const { evaluateGroupStealth } = await import('../src/system/sns-v14-dev/scripts/group-stealth.mjs');
const { socialYinYangState, socialActionSpec } = await import('../src/system/sns-v14-dev/scripts/social-yinyang.mjs');
const { validateHeroicAction } = await import('../src/system/sns-v14-dev/scripts/heroic-action.mjs');
const { gridBoardRules } = await import('../src/system/sns-v14-dev/scripts/area-core.mjs');
const { expandedChakraBlock } = await import('../src/system/sns-v14-dev/scripts/jutsu-use.mjs');
const { packageAcquisitionProblems, twoLimitedHijutsuLimit } = await import('../src/system/sns-v14-dev/scripts/restricted-access.mjs');
const { requirementsFor } = await import('../src/system/sns-v14-dev/scripts/item-requirements.mjs');
const { calculate } = await import('../src/system/sns-v14-dev/scripts/kernel.mjs');

function withSettings(activeKeys, extra = {}) {
  const prev = globalThis.game;
  globalThis.game = {
    user: { id: 'u1', isGM: false },
    settings: {
      get: (_ns, k) => (k in extra ? extra[k] : activeKeys.includes(k))
    }
  };
  return () => { globalThis.game = prev; };
}

test('GAS: 3 Pontos de Poder por NC, Yin e Yang (11 ações), Dano Extra automático e Grid 2m', () => {
  const restore = withSettings(['ruleThreePpPerNc', 'ruleSocialYinYang', 'ruleAutoExtraDamage', 'ruleGridBoardMode']);
  try {
    const p4 = initialPointProposal(4);
    const p20 = initialPointProposal(20);
    assert.equal(p4.powers, 6);
    assert.equal(p20.powers, 60);
    assert.equal(p4.social, 2);
    assert.equal(p20.social, 16);

    const actor = {
      type: 'shinobi',
      system: {
        nc: 14,
        phase: 'evolution',
        attributes: { for: 15, des: 8, agi: 8, per: 8, vig: 8, int: 10, esp: 8, car: 0, man: 0 },
        social: { yin: 4, yang: 4 },
        bases: { cc: 3, cd: 3, esq: 3, lm: 3 },
        skills: {},
        budgets: { grants: [] },
        resources: { vitality: { value: 100 }, chakra: { value: 30 } }
      },
      items: []
    };
    const calc = calculate(actor.system, [], []);
    assert.equal(calc.autoExtraDamage.cc, true);
    assert.equal(calc.socialSystem.mode, 'yinyang');
    assert.equal(calc.boardScale.cellMeters, 2);

    const yy = socialYinYangState(actor);
    assert.equal(yy.actions.length, 11);
    const spec = socialActionSpec(actor, 'acalmar', { attrKey: 'int' });
    assert.equal(spec.precision, 4 + Math.floor(10 / 2));

    const grid = gridBoardRules();
    assert.equal(grid.cellMeters, 2);
    assert.equal(grid.diagonalDistance(4), 12);
    assert.equal(grid.isFlanking({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0 }), true);
  } finally {
    restore();
  }
});

test('GAS & Enciclopédia: Crítico especializado, Desmembramento, Recuperação Acelerada, Furtividade em Grupo e Ação Heróica', () => {
  const restore = withSettings(
    ['ruleCriticalSpecialization', 'ruleDismemberment', 'ruleAcceleratedRecovery', 'ruleGroupStealth', 'ruleHeroicAction', 'ruleHeroicFlaw'],
    { acceleratedRecoveryProfile: '2attr', heroicActionSessionState: { used: false } }
  );
  try {
    const cut = criticalSpecializationEffects({ weaponDamageType: 'Corte', effectiveBase: 10, grade: 4, nature: 'lethal' });
    assert.equal(cut.kind, 'corte');
    assert.equal(cut.bleedLevels, 3);
    const blunt = criticalSpecializationEffects({ weaponDamageType: 'Esmagamento', effectiveBase: 10, grade: 4, nature: 'lethal' });
    assert.equal(blunt.debuff.target, 'attack');
    assert.equal(blunt.debuff.turns, 5);
    const pierce = criticalSpecializationEffects({ weaponDamageType: 'Perfuração', effectiveBase: 10, grade: 4, nature: 'lethal' });
    assert.equal(pierce.debuff.target, 'defense');

    const dism = dismembermentOptions({ natural: 16, grade: 4, nature: 'lethal' });
    assert.equal(dism.canSeverLimb, true);
    assert.equal(dism.canPluckEye, true);

    const rec = sceneRecovery({
      type: 'shinobi',
      system: { nc: 6, attributes: { vig: 5, esp: 4 }, resources: { vitality: { value: 20, max: 60 }, chakra: { value: 10, max: 30 } } }
    });
    assert.equal(rec.vitality.gain, 10);
    assert.equal(rec.chakra.gain, 8);

    const gs = evaluateGroupStealth([{ name: 'A', total: 17 }, { name: 'B', total: 22 }, { name: 'C', total: 21 }], 20);
    assert.equal(gs.netMargin, 0);
    assert.equal(gs.success, true);

    assert.equal(validateHeroicAction({ isOwner: true }, { causesDamage: false }), true);
    assert.throws(() => validateHeroicAction({ isOwner: true }, { causesDamage: true }), /nunca causar dano/);

    const flaw = heroicFlawGrant('Braço Perdido');
    assert.equal(flaw.amount, 2);
  } finally {
    restore();
  }
});

test('Banir HC, Dois Hijutsus Limitados, Chakra Expandido e Bijuus não-Jinchuuriki funcionam pelos toggles', () => {
  const restore = withSettings(['ruleBanCombatSkillAptitudes', 'ruleTwoLimitedHijutsus', 'ruleExpandedChakraRestriction', 'ruleNonJinchuurikiBijuuPowers']);
  try {
    const actor = {
      type: 'shinobi',
      system: { nc: 6, attributes: { for: 5, des: 5, agi: 5, per: 5, vig: 5, int: 5, esp: 5 }, skills: {} },
      items: [
        { type: 'clan', name: 'Clã Uchiha', system: { contentId: 'sns:clan:uchiha', details: { accessRule: 'uchiha' } } },
        { type: 'hijutsu', name: 'Magen', system: { contentId: 'sns:hijutsu:magen', details: { accessRule: 'magen' } } },
        { type: 'aptitude', name: 'Chakra Expandido', system: { contentId: 'sns:apt:chakra-expandido' } }
      ]
    };

    const banned = requirementsFor({ name: 'Especialista', type: 'aptitude', system: { contentId: 'sns:apt:especialista', ruleId: 'sns:apt:especialista' } }, actor, [], true, { scope: 'acquisition' });
    assert.equal(banned.valid, false);

    assert.equal(packageAcquisitionProblems({ type: 'clan', system: { details: { accessRule: 'hyuuga' } } }, actor).length > 0, true);
    assert.ok(twoLimitedHijutsuLimit(actor).maxPurchases >= 1);

    const blk = expandedChakraBlock(actor, { system: { contentId: 'sns:jutsu:bunshin-no-jutsu' } });
    assert.ok(blk.includes('Bunshin Básico'));

    const bijuuProblems = packageAcquisitionProblems({ type: 'feature', system: { details: { accessRule: 'aoi-katon-independente' } } }, actor);
    assert.equal(bijuuProblems.length, 0);
  } finally {
    restore();
  }
});

test('Killer Taijutsu Avançado reduz dureza pela metade no dano corpo a corpo', () => {
  const restore = withSettings(['ruleKillerAdvancedTaijutsu']);
  try {
    const calc = damageCalculation({ base: 10, grade: 2, hardness: 4, attackKind: 'melee' });
    assert.equal(calc.ignoreHardness, 2);
    assert.equal(calc.effectiveHardness, 2);
    assert.equal(calc.total, 16);
  } finally {
    restore();
  }
});
