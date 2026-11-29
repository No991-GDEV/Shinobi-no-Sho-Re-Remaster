import test from 'node:test';
import assert from 'node:assert/strict';

let dialogCalls = 0;
let chatCreates = 0;
class StubDialogV2 {
  static prompt() { dialogCalls++; throw new Error('DialogV2.prompt não deveria abrir'); }
  static confirm() { dialogCalls++; throw new Error('DialogV2.confirm não deveria abrir'); }
  static wait() { dialogCalls++; throw new Error('DialogV2.wait não deveria abrir'); }
  render() { dialogCalls++; throw new Error('DialogV2.render não deveria abrir'); }
}

class StubRoll {
  constructor(formula) {
    this.formula = formula;
    const bonus = Number((/\+\s*(-?\d+)/.exec(formula)?.[1]) ?? (/\-\s*(\d+)/.exec(formula) ? -Number(/\-\s*(\d+)/.exec(formula)[1]) : 0));
    this.dice = [{ results: [{ result: 5, active: true }] }];
    this.total = 5 + bonus;
  }
  async evaluate() { return this; }
  async toMessage(data = {}) {
    chatCreates++;
    StubRoll.messages.push(data);
    return { flags: data.flags ?? {}, total: this.total };
  }
}
StubRoll.messages = [];

globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: StubDialogV2 },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} },
    handlebars: { loadTemplates: async () => {} }
  },
  documents: {
    Combat: class {},
    Combatant: class {},
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      async create(data) {
        chatCreates++;
        throw new Error(`ChatMessage.create inesperado: ${data?.content ?? ''}`);
      }
    }
  },
  dice: { Roll: StubRoll }
};

const { actorInitiativeSpec, SnsCombatant, syncInitiativeToCombat } = await import(
  '../src/system/sns-v14-dev/scripts/combat.mjs'
);
const { beginDefenseDeclaration, declareDefenses } = await import(
  '../src/system/sns-v14-dev/scripts/defense-workflow.mjs'
);
const { ShinobiSheet } = await import(
  '../src/system/sns-v14-dev/scripts/sheet.mjs'
);
const { SupportingActorSheet } = await import(
  '../src/system/sns-v14-dev/scripts/supporting-sheet.mjs'
);
const { rollActorCheckDirect } = await import(
  '../src/system/sns-v14-dev/scripts/party-service.mjs'
);

function makeShinobi({ agi = 6, prontidaoBought = 2, initMod = 0, haste = false } = {}) {
  const items = haste
    ? [
        {
          id: 'cond-haste',
          name: 'Acelerado',
          type: 'condition',
          system: {
            contentId: 'sns:condition:acelerado',
            appliedCondition: { managed: true, active: true, scope: 'none' }
          }
        }
      ]
    : [];
  const raw = {
    nc: 4,
    attributes: { for: 4, des: 4, agi, vig: 4, int: 4, esp: 4, per: 6 },
    bases: { cc: 2, cd: 2, esq: 2, lm: 2 },
    skills: {
      acrobacia: { bought: 0 },
      atletismo: { bought: 0 },
      arte: { bought: 0 },
      escapar: { bought: 0 },
      furtividade: { bought: 0 },
      ocultar: { bought: 0 },
      ocultismo: { bought: 0 },
      prontidao: { bought: prontidaoBought },
      veneficio: { bought: 0 }
    },
    modifiers: {
      initiative: { value: initMod, origin: initMod ? 'Aptidão' : '' }
    },
    activeAptitudes: []
  };
  const sys = structuredClone(raw);
  Object.defineProperty(sys, 'toObject', { value: () => structuredClone(raw), enumerable: false });
  return {
    id: 'actor-pj',
    uuid: 'Actor.actor-pj',
    type: 'shinobi',
    isOwner: true,
    items,
    flags: {},
    system: sys
  };
}

function makeNpc({ initiative = 9, haste = false } = {}) {
  const items = haste
    ? [
        {
          id: 'cond-haste',
          name: 'Acelerado',
          type: 'condition',
          system: {
            contentId: 'sns:condition:acelerado',
            appliedCondition: { managed: true, active: true, scope: 'none' }
          }
        }
      ]
    : [];
  const raw = {
    stats: { cc: 8, cd: 8, esq: 8, lm: 8, initiative },
    activeAptitudes: []
  };
  const sys = structuredClone(raw);
  Object.defineProperty(sys, 'toObject', { value: () => structuredClone(raw), enumerable: false });
  return {
    id: 'actor-npc',
    uuid: 'Actor.actor-npc',
    type: 'npc',
    isOwner: true,
    items,
    flags: {},
    system: sys
  };
}

test('actorInitiativeSpec calcula fórmula para PJ (AGI + Prontidão + bônus + Acelerado), NPC e fallback 1d8', () => {
  // PJ: agi=6, prontidao=ceil(per=6/2)+2=5, mod=1 => precision=12; Acelerado => +2 => formula '1d8 + 14'
  const pj = makeShinobi({ agi: 6, prontidaoBought: 2, initMod: 1, haste: true });
  const pjSpec = actorInitiativeSpec(pj);
  assert.equal(pjSpec.die, '1d8');
  assert.equal(pjSpec.precision + pjSpec.adjustment, 14);
  assert.equal(pjSpec.formula, '1d8 + 14');

  // NPC: initiative=9 + Acelerado(+2) => '1d8 + 11'
  const npc = makeNpc({ initiative: 9, haste: true });
  const npcSpec = actorInitiativeSpec(npc);
  assert.equal(npcSpec.die, '1d8');
  assert.equal(npcSpec.precision, 9);
  assert.equal(npcSpec.adjustment, 2);
  assert.equal(npcSpec.formula, '1d8 + 11');

  // NPC sem iniciativa informada => fallback '1d8'
  const npcEmpty = makeNpc({ initiative: null });
  assert.equal(actorInitiativeSpec(npcEmpty).formula, '1d8');
  assert.equal(actorInitiativeSpec(null).formula, '1d8');
});

test('SnsCombatant._getInitiativeFormula retorna a fórmula do ator', () => {
  const combatant = new SnsCombatant();
  combatant.actor = makeShinobi({ agi: 4, prontidaoBought: 1, initMod: 0, haste: false });
  // agi=4 + prontidao(ceil(6/2)+1=4) = 8
  assert.equal(combatant._getInitiativeFormula(), '1d8 + 8');

  const emptyCombatant = new SnsCombatant();
  emptyCombatant.actor = null;
  assert.equal(emptyCombatant._getInitiativeFormula(), '1d8');
});

test('syncInitiativeToCombat atualiza combatente existente (linked e unlinked), cria quando ausente com token na cena e ignora sem combate', async () => {
  // Sem game.combat => null sem erro
  globalThis.game = { combat: null, user: { isGM: true } };
  assert.equal(await syncInitiativeToCombat(makeShinobi(), 15), null);

  // Combatente linked existente (atualiza por actorId)
  const calls = [];
  const pj = makeShinobi();
  globalThis.game = {
    user: { isGM: false },
    combat: {
      scene: { id: 'scene-1' },
      combatants: [{ id: 'c1', actorId: 'actor-pj', actor: pj, isOwner: true }],
      async setInitiative(id, val) {
        calls.push(['set', id, val]);
      },
      async createEmbeddedDocuments(type, data) {
        calls.push(['create', type, data]);
        return data;
      }
    }
  };
  await syncInitiativeToCombat(pj, 17);
  assert.deepEqual(calls, [['set', 'c1', 17]]);

  // Combatente unlinked (token actor) => casa exatamente por tokenId
  calls.length = 0;
  const unlinked = {
    ...makeNpc(),
    isToken: true,
    token: { id: 'tok-2', parent: { id: 'scene-1' } }
  };
  globalThis.game.combat.combatants = [
    { id: 'c-other', actorId: 'actor-npc', tokenId: 'tok-1', sceneId: 'scene-1', isOwner: true },
    { id: 'c-match', actorId: 'actor-npc', tokenId: 'tok-2', sceneId: 'scene-1', isOwner: true }
  ];
  await syncInitiativeToCombat(unlinked, 13);
  assert.deepEqual(calls, [['set', 'c-match', 13]]);

  // Ausente no combate, mas com token ativo na cena => cria combatente já com iniciativa
  calls.length = 0;
  globalThis.game.combat.combatants = [];
  const pjWithToken = {
    ...pj,
    getActiveTokens: () => [{ id: 'tok-pj', parent: { id: 'scene-1' } }]
  };
  await syncInitiativeToCombat(pjWithToken, 19);
  assert.deepEqual(calls, [
    ['create', 'Combatant', [{ actorId: 'actor-pj', tokenId: 'tok-pj', sceneId: 'scene-1', initiative: 19 }]]
  ]);
});

test('beginDefenseDeclaration e declareDefenses ignoram testes sem profile mesmo para capanga gerado com alvo marcado', async () => {
  dialogCalls = 0;
  chatCreates = 0;
  const minionActor = {
    ...makeNpc({ initiative: 6 }),
    name: 'Capanga Teste',
    flags: { 'sns-v14-dev': { npcGenerator: { version: 2, role: 'minion' } } }
  };
  const targetActor = { ...makeShinobi(), name: 'Alvo Marcado', uuid: 'Actor.target-1' };
  const targets = [{ actor: targetActor, name: 'Alvo Marcado' }];
  globalThis.game = {
    user: { id: 'gm', isGM: true },
    users: { activeGM: { id: 'gm', isGM: true } }
  };

  assert.equal(await beginDefenseDeclaration(minionActor, null, null, targets), null);
  assert.equal(await declareDefenses(minionActor, null, null, targets), '');
  assert.equal(dialogCalls, 0);
  assert.equal(chatCreates, 0);
});

test('rolar iniciativa com alvo marcado pela ficha de PJ, ficha de NPC/capanga ou card de equipe não dispara defesa e sincroniza combate', async () => {
  dialogCalls = 0;
  chatCreates = 0;
  StubRoll.messages.length = 0;

  const targetActor = { ...makeShinobi(), name: 'Alvo Marcado', uuid: 'Actor.target-1' };
  const capturedTarget = { actor: targetActor, name: 'Alvo Marcado' };
  const combatCalls = [];

  const pj = {
    ...makeShinobi({ agi: 6, prontidaoBought: 2, initMod: 1, haste: false }),
    name: 'Shinobi PJ',
    img: 'icons/pj.png',
    items: Object.assign([], { get: () => null }),
    system: (() => {
      const s = makeShinobi({ agi: 6, prontidaoBought: 2, initMod: 1, haste: false }).system;
      s.derived = { combat: { cc: { precision: 6 }, cd: { precision: 6 }, esq: { precision: 6 }, lm: { precision: 6 } } };
      return s;
    })()
  };

  const minion = {
    ...makeNpc({ initiative: 7 }),
    name: 'Capanga Ninja',
    img: 'icons/npc.png',
    isEditable: true,
    items: Object.assign([], { get: () => null }),
    flags: { 'sns-v14-dev': { npcGenerator: { version: 2, role: 'minion' } } }
  };

  globalThis.ui = {
    notifications: {
      warn(m) { throw new Error(`warn inesperado: ${m}`); },
      error(m) { throw new Error(`error inesperado: ${m}`); },
      info() {}
    }
  };
  globalThis.game = {
    user: { id: 'gm', isGM: true, getFlag: () => false },
    users: { activeGM: { id: 'gm', isGM: true } },
    settings: { get: (ns, key) => (ns === 'core' && key === 'messageMode' ? 'public' : undefined) },
    combat: {
      scene: { id: 'scene-1' },
      combatants: [
        { id: 'c-pj', actorId: 'actor-pj', actor: pj, isOwner: true },
        { id: 'c-npc', actorId: 'actor-npc', actor: minion, isOwner: true }
      ],
      async setInitiative(id, val) { combatCalls.push(['set', id, val]); },
      async createEmbeddedDocuments(type, data) { combatCalls.push(['create', type, data]); return data; }
    }
  };
  globalThis.game.user.targets = new Set([capturedTarget]);

  // 1. Ficha de PJ rolando iniciativa com alvo marcado
  await ShinobiSheet.rollTest.call(
    { actor: pj, isEditable: true, async submit() {} },
    { shiftKey: false },
    { dataset: { roll: 'initiative' } }
  );

  // 2. Ficha de NPC capanga rolando iniciativa com alvo marcado
  const { SnsCheckDialog } = await import('../src/system/sns-v14-dev/scripts/check-dialog.mjs');
  const originalPromptRecorded = SnsCheckDialog.promptRecorded;
  SnsCheckDialog.promptRecorded = async (actor, spec) => ({
    spec: { ...spec, adjustment: 0, components: [], formula: `${spec.die} + ${spec.precision}` },
    messageMode: 'public'
  });
  try {
    await SupportingActorSheet.rollStat.call(
      { actor: minion, isEditable: true, async submit() {} },
      { shiftKey: false },
      { dataset: { stat: 'initiative' } }
    );
  } finally {
    SnsCheckDialog.promptRecorded = originalPromptRecorded;
  }

  // 3. Pedido em grupo (party-service) rolando iniciativa com alvo marcado
  await rollActorCheckDirect(pj, 'initiative', { showDialog: false });

  assert.equal(dialogCalls, 0);
  assert.equal(StubRoll.messages.length, 3);
  for (const msg of StubRoll.messages) {
    assert.equal(msg.flags?.core?.initiativeRoll, true);
    assert.equal(msg.flags?.['sns-v14-dev']?.damageUse, undefined);
  }
  assert.deepEqual(combatCalls, [
    ['set', 'c-pj', 17],
    ['set', 'c-npc', 12],
    ['set', 'c-pj', 17]
  ]);
});
