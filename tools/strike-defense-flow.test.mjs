import test from 'node:test';
import assert from 'node:assert/strict';

const rollMessages = [];
const createdMessages = [];
let defenseFlowSetting = 'pre-roll';

class StubRoll {
  constructor(formula) {
    this.formula = formula;
    const bonus = Number((/\+\s*(-?\d+)/.exec(formula)?.[1]) ?? 0);
    this.dice = [{ faces: 8, results: [{ result: 6, active: true }, { result: 6, active: true }] }];
    this.total = 12 + bonus;
  }
  async evaluate() { return this; }
  async toMessage(data = {}, options = {}) {
    rollMessages.push({ data, options });
    return {
      id: 'atk-' + rollMessages.length,
      uuid: 'ChatMessage.atk-' + rollMessages.length,
      flags: data.flags ?? {},
      getFlag: (n, k) => data.flags?.[n]?.[k],
      async update() {}
    };
  }
}

globalThis.CONFIG = {
  ChatMessage: {
    modes: {
      public: { label: 'CHAT.MODES.public' },
      gm: { label: 'CHAT.MODES.gm' },
      blind: { label: 'CHAT.MODES.blind' },
      self: { label: 'CHAT.MODES.self' }
    }
  }
};

globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
  },
  documents: {
    Combat: class {},
    Combatant: class {},
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      async create(data, options = {}) {
        createdMessages.push({ data, options });
        return {
          id: 'def-' + createdMessages.length,
          uuid: 'ChatMessage.def-' + createdMessages.length,
          flags: data.flags ?? {},
          getFlag: (n, k) => data.flags?.[n]?.[k],
          async update() {}
        };
      }
    }
  },
  dice: { Roll: StubRoll }
};

globalThis.game = {
  user: { id: 'u-gm', name: 'Mestre', isGM: true, getFlag: () => false },
  users: Object.assign([{ id: 'u-gm', isGM: true, active: true }], { activeGM: { id: 'u-gm', isGM: true, active: true } }),
  messages: [],
  settings: {
    get: (ns, key) => {
      if (ns === 'core' && key === 'messageMode') return 'public';
      if (ns === 'sns-v14-dev' && key === 'defenseFlowMode') return defenseFlowSetting;
      return undefined;
    }
  }
};

const { buildActorStrikes, applySyntheticsToDamageProfile } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/action/strike.mjs'
);
const { computeInitialPostRollDefenses, triggerPostRollReaction, applyPostRollDefenseResult } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/action/defense-flow.mjs'
);

function makeActors() {
  const kunai = {
    id: 'w-1',
    uuid: 'Actor.pj-s.Item.w-1',
    name: 'Kunai',
    type: 'weapon',
    system: {
      category: 'weapons',
      contentId: 'sns:equipment:kunai',
      equipped: true,
      quantity: 2,
      details: { attackMode: 'Corpo a corpo e à distância', damage: '3' }
    },
    flags: {}
  };
  const pjRaw = {
    nc: 4,
    attributes: { for: 4, des: 6, agi: 4, vig: 4, int: 4, esp: 4, per: 4 },
    bases: { cc: 3, cd: 3, esq: 3, lm: 3 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, arte: { bought: 0 },
      escapar: { bought: 0 }, furtividade: { bought: 0 }, ocultar: { bought: 0 },
      ocultismo: { bought: 0 }, prontidao: { bought: 0 }, veneficio: { bought: 0 }
    },
    modifiers: { cc: { value: 0 }, cd: { value: 0 }, esq: { value: 0 }, lm: { value: 0 }, initiative: { value: 0 } },
    activeAptitudes: [],
    derived: { combat: { cc: { precision: 7 }, cd: { precision: 9 }, esq: { precision: 7 }, lm: { precision: 7 } } }
  };
  const pjSys = structuredClone(pjRaw);
  Object.defineProperty(pjSys, 'toObject', { value: () => structuredClone(pjRaw), enumerable: false });
  const pjItems = Object.assign([kunai], { get: id => pjItems.find(i => i.id === id) ?? null });
  const pj = {
    id: 'pj-s',
    uuid: 'Actor.pj-s',
    name: 'Atacante PJ',
    type: 'shinobi',
    img: 'icons/pj.png',
    isOwner: true,
    items: pjItems,
    flags: {},
    synthetics: {
      rollOptions: new Set(['self:option:juuken']),
      damageModifiers: [{ selector: 'melee', base: 2, ignoreHardness: 1, predicate: ['self:option:juuken'] }]
    },
    system: pjSys,
    testUserPermission: () => true
  };
  kunai.actor = pj;

  const targetRaw = {
    nc: 4,
    attributes: { for: 4, des: 4, agi: 4, vig: 4, int: 4, esp: 4, per: 4 },
    bases: { cc: 2, cd: 2, esq: 3, lm: 4 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, arte: { bought: 0 },
      escapar: { bought: 0 }, furtividade: { bought: 0 }, ocultar: { bought: 0 },
      ocultismo: { bought: 0 }, prontidao: { bought: 0 }, veneficio: { bought: 0 }
    },
    modifiers: { cc: { value: 0 }, cd: { value: 0 }, esq: { value: 0 }, lm: { value: 12 }, initiative: { value: 0 } },
    activeAptitudes: [],
    derived: { combat: { cc: { precision: 6 }, cd: { precision: 6 }, esq: { precision: 7 }, lm: { precision: 16 } } }
  };
  const targetSys = structuredClone(targetRaw);
  Object.defineProperty(targetSys, 'toObject', { value: () => structuredClone(targetRaw), enumerable: false });
  const target = {
    id: 'pj-t',
    uuid: 'Actor.pj-t',
    name: 'Alvo PJ',
    type: 'shinobi',
    img: 'icons/t.png',
    isOwner: true,
    items: Object.assign([], { get: () => null }),
    flags: {},
    system: targetSys,
    testUserPermission: () => true
  };

  return { pj, target };
}

test('buildActorStrikes unifica armas e ataques básicos e aplica DamageModifier no profile', () => {
  const { pj } = makeActors();
  const strikes = buildActorStrikes(pj);
  assert(strikes.length >= 3);
  const kunaiStrike = strikes.find(s => s.slug === 'w-1');
  assert.equal(kunaiStrike.label, 'Kunai');
  const meleeProfile = kunaiStrike.damageProfile('cc');
  assert.equal(meleeProfile.base, 2 + 1 + 2); // ceil(for=4/2)=2 + kunai(1) + DamageModifier(+2)
  assert.equal(meleeProfile.ignoreHardness, 1);

  const rawOnly = applySyntheticsToDamageProfile(pj, { attackKind: 'projectile', base: 3 });
  assert.equal(rawOnly.base, 3); // 'melee' modifier não aplica em projectile
});

test('SnsStrike em modo post-roll rola direto contra Esquiva fixa e reação Antecipar recalcula resultado', async () => {
  rollMessages.length = 0;
  createdMessages.length = 0;
  defenseFlowSetting = 'post-roll';

  const { pj, target } = makeActors();
  globalThis.fromUuid = async uuid => (uuid === pj.uuid ? pj : uuid === target.uuid ? target : null);
  globalThis.game.user.targets = new Set([{ actor: target, name: target.name }]);

  const strikes = buildActorStrikes(pj);
  const kunai = strikes.find(s => s.slug === 'w-1');
  await kunai.attack({ variant: 'cc' });

  // Em post-roll, não criou defenseRequest antes de rolar
  assert.equal(createdMessages.length, 0);
  assert.equal(rollMessages.length, 1);
  const packet = rollMessages[0].data.flags['sns-v14-dev'].damageUse;
  assert.equal(packet.postRollDefense, true);
  // 12 (StubRoll 6+6) + 7 (cc) = 19 vs Esquiva fixa 9 + 7 (esq 3 + agi 4) = 16 -> hit!
  const storedFlags = { 'sns-v14-dev': { damageUse: packet, defenseResults: null } };
  const attackMsg = {
    id: 'atk-1',
    uuid: 'ChatMessage.atk-1',
    flags: storedFlags,
    getFlag: (n, k) => storedFlags[n]?.[k],
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'flags.sns-v14-dev.defenseResults') storedFlags['sns-v14-dev'].defenseResults = v;
        if (k.startsWith('flags.sns-v14-dev.defenseResults.')) {
          const safe = k.split('.').at(-1);
          storedFlags['sns-v14-dev'].defenseResults ??= {};
          storedFlags['sns-v14-dev'].defenseResults[safe] = v;
        }
      }
    }
  };

  const initial = await computeInitialPostRollDefenses(attackMsg);
  assert.equal(initial['Actor~pj-t'].hit, 'hit');
  assert.equal(initial['Actor~pj-t'].fixed.total, 16);
  assert.equal(initial['Actor~pj-t'].postRoll, true);

  // Alvo reage com Antecipar (LM = 4 + 3 + 12 = 19 + 12 = 31 >= 19 -> miss!)
  const payload = await triggerPostRollReaction(attackMsg, target, 'anticipate');
  await applyPostRollDefenseResult(attackMsg, payload);
  assert.equal(storedFlags['sns-v14-dev'].defenseResults['Actor~pj-t'].hit, 'miss');
  assert.equal(storedFlags['sns-v14-dev'].defenseResults['Actor~pj-t'].choice, 'Antecipar');
  assert.equal(storedFlags['sns-v14-dev'].defenseResults['Actor~pj-t'].postRoll, false);
});
