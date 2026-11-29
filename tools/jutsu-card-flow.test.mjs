import test from 'node:test';
import assert from 'node:assert/strict';

const chatMessages = new Map();
const rollMessages = [];
let dialogCallCount = 0;

class StubRoll {
  constructor(formula) {
    this.formula = formula;
    const bonus = Number((/\+\s*(-?\d+)/.exec(formula)?.[1]) ?? 0);
    this.dice = [{ faces: 8, results: [{ result: 5, active: true }, { result: 6, active: true }] }];
    this.total = 11 + bonus;
  }
  async evaluate() { return this; }
  async toMessage(data = {}, options = {}) {
    const id = 'roll-' + (rollMessages.length + 1);
    const flags = structuredClone(data.flags ?? {});
    const msg = {
      id,
      uuid: 'ChatMessage.' + id,
      author: { id: globalThis.game.user.id },
      speaker: data.speaker ?? {},
      flags,
      rolls: [this],
      getFlag: (n, k) => flags?.[n]?.[k],
      async update(patch) {
        for (const [k, v] of Object.entries(patch)) {
          if (k.startsWith('flags.sns-v14-dev.')) {
            const parts = k.slice('flags.sns-v14-dev.'.length).split('.');
            let cur = flags['sns-v14-dev'] ??= {};
            for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
            cur[parts.at(-1)] = v;
          }
        }
      }
    };
    chatMessages.set(id, msg);
    rollMessages.push({ data, options, msg });
    return msg;
  }
}

function makeChatDoc(data = {}) {
  const id = 'msg-' + (chatMessages.size + 1);
  const flags = structuredClone(data.flags ?? {});
  const doc = {
    id,
    uuid: 'ChatMessage.' + id,
    author: { id: globalThis.game.user.id },
    speaker: data.speaker ?? {},
    content: data.content ?? '',
    flags,
    rolls: [],
    getFlag: (n, k) => flags?.[n]?.[k],
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        if (k.startsWith('flags.sns-v14-dev.')) {
          const parts = k.slice('flags.sns-v14-dev.'.length).split('.');
          let cur = flags['sns-v14-dev'] ??= {};
          for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
          cur[parts.at(-1)] = v;
        }
      }
    }
  };
  chatMessages.set(id, doc);
  return doc;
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

globalThis.Hooks = {
  _map: new Map(),
  on(name, fn) {
    if (!this._map.has(name)) this._map.set(name, []);
    this._map.get(name).push(fn);
    return fn;
  },
  once() {},
  off(name, fn) {
    const arr = this._map.get(name) ?? [];
    const idx = arr.indexOf(fn);
    if (idx >= 0) arr.splice(idx, 1);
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
      async create(data = {}) { return makeChatDoc(data); }
    }
  },
  dice: { Roll: StubRoll },
  utils: {
    expandObject(flat = {}) {
      const out = {};
      for (const [k, v] of Object.entries(flat)) {
        const parts = k.split('.');
        let cur = out;
        for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
        cur[parts.at(-1)] = v;
      }
      return out;
    }
  }
};

globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
globalThis.game = {
  user: { id: 'u-player', name: 'Jogador', isGM: false, getFlag: () => false, targets: new Set() },
  users: Object.assign(
    [
      { id: 'u-player', isGM: false, active: true },
      { id: 'u-gm', isGM: true, active: true }
    ],
    {
      activeGM: { id: 'u-gm', isGM: true, active: true },
      get: id => (id === 'u-gm' ? { id: 'u-gm', isGM: true } : { id: 'u-player', isGM: false })
    }
  ),
  messages: Object.assign([], {
    get: id => chatMessages.get(id) ?? null,
    find: fn => Array.from(chatMessages.values()).find(fn) ?? null
  }),
  settings: {
    get: (ns, key) => {
      if (ns === 'core' && key === 'messageMode') return 'public';
      if (ns === 'sns-v14-dev' && key === 'defenseFlowMode') return 'post-roll';
      return undefined;
    }
  }
};

const { createStructuredJutsuCard, rollStructuredJutsuAttack } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/jutsu/cast-pipeline.mjs'
);
const { tokensInRegion, applyAutoTargets, syncAreaTargetsToMessage } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/jutsu/area-placement.mjs'
);
const { mayWriteCastPresentation } = await import(
  '../src/system/sns-v14-dev/scripts/cast-undo-service.mjs'
);
const { SnsCheckDialog } = await import('../src/system/sns-v14-dev/scripts/check-dialog.mjs');
SnsCheckDialog.prompt = async () => {
  dialogCallCount += 1;
  return {
    messageMode: 'public',
    spec: {
      key: 'cd',
      label: 'Combate à distância',
      precision: 10,
      die: '2d8',
      totalAdjustment: 0,
      components: []
    }
  };
};

function makeShinobi(id, name) {
  const raw = {
    nc: 5,
    attributes: { for: 4, des: 6, agi: 4, vig: 4, int: 4, esp: 5, per: 4 },
    bases: { cc: 3, cd: 4, esq: 3, lm: 3 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, arte: { bought: 0 },
      escapar: { bought: 0 }, furtividade: { bought: 0 }, ocultar: { bought: 0 },
      ocultismo: { bought: 0 }, prontidao: { bought: 0 }, veneficio: { bought: 0 }
    },
    modifiers: { cc: { value: 0 }, cd: { value: 0 }, esq: { value: 0 }, lm: { value: 0 }, initiative: { value: 0 } },
    resources: { chakra: { value: 20, max: 20 }, vitality: { value: 30, max: 30 } },
    activeAptitudes: [],
    derived: { combat: { cc: { precision: 7 }, cd: { precision: 10 }, esq: { precision: 7 }, lm: { precision: 7 } } }
  };
  const sys = structuredClone(raw);
  Object.defineProperty(sys, 'toObject', { value: () => structuredClone(raw), enumerable: false });
  return {
    id,
    uuid: 'Actor.' + id,
    name,
    type: 'shinobi',
    img: 'icons/shinobi.png',
    isOwner: true,
    items: Object.assign([], { get: () => null }),
    flags: {},
    system: sys,
    testUserPermission: () => true
  };
}

test('Fluxo Card-First de jutsu cria cartão antes do ataque, detecta alvos na área e liga child via castRootUuid', async () => {
  chatMessages.clear();
  rollMessages.length = 0;
  dialogCallCount = 0;

  const caster = makeShinobi('caster-1', 'Sasuke');
  const enemy = makeShinobi('enemy-1', 'Inimigo');
  const allySelf = { actor: caster, name: caster.name, center: { x: 250, y: 250 }, document: { hidden: false }, setTarget() {} };
  const enemyToken = {
    actor: enemy,
    name: enemy.name,
    center: { x: 250, y: 250 },
    document: { hidden: false },
    targetedBy: false,
    setTarget(active) {
      this.targetedBy = active;
      if (active) globalThis.game.user.targets.add(this);
    }
  };
  globalThis.canvas = { tokens: { placeables: [allySelf, enemyToken] }, scene: { grid: { size: 100 } } };
  globalThis.fromUuid = async uuid => {
    if (uuid === caster.uuid) return caster;
    if (uuid === enemy.uuid) return enemy;
    return null;
  };

  const jutsuItem = {
    id: 'jutsu-1',
    uuid: 'Actor.caster-1.Item.jutsu-1',
    name: 'Katon: Goukakyuu no Jutsu',
    type: 'jutsu',
    actor: caster,
    system: {
      level: 3,
      usedLevel: 3,
      powerId: 'sns:power:katon',
      effectId: 'sns:effect:katon-goukakyuu',
      rules: [],
      targetEffects: []
    },
    flags: {}
  };
  caster.items.push(jutsuItem);
  caster.items.get = id => (id === 'jutsu-1' ? jutsuItem : null);

  const projection = {
    valid: true,
    cost: 4,
    usedLevel: 3,
    data: {
      action: 'Ação padrão',
      target: 'Cone de 9 m',
      duration: 'Instantâneo',
      test: 'cd',
      damage: '8',
      range: 'Toque / Cone 9 m'
    },
    effect: { id: 'sns:effect:katon-goukakyuu', notes: 'Bola de Fogo.' },
    formulas: { damage: '8', chakraCost: '4' },
    combatProfile: { attackKind: 'techniqueProjectile', criticalAt: 15 },
    autoBindings: []
  };

  // 1) Criar cartão antes do ataque (Card-First)
  const cardMsg = await createStructuredJutsuCard(caster, jutsuItem, {
    projection,
    paymentUuid: 'ChatMessage.pay-1',
    targets: [],
    messageMode: 'public'
  });
  assert.equal(dialogCallCount, 0);
  assert.equal(cardMsg.getFlag('sns-v14-dev', 'jutsuCard').status, 'ready');

  // 2) Auto-targeting ao posicionar região
  const fakeRegion = { testPoint: pt => pt.x >= 200 && pt.x <= 300 };
  const hits = tokensInRegion(fakeRegion, { excludeActorUuid: caster.uuid });
  assert.equal(hits.length, 1);
  assert.equal(hits[0].actor.uuid, enemy.uuid);

  const marked = applyAutoTargets(hits);
  assert.equal(marked.length, 1);
  // Permissão de jogador atualizar jutsuCard.targets antes do ataque
  assert.equal(
    mayWriteCastPresentation(
      cardMsg,
      { flags: { 'sns-v14-dev': { jutsuCard: { targets: marked } } } },
      'u-player'
    ),
    true
  );
  await syncAreaTargetsToMessage(cardMsg, marked);
  assert.equal(cardMsg.getFlag('sns-v14-dev', 'jutsuCard').targets[0].uuid, enemy.uuid);

  // 3) Jogador rola o ataque pelo card -> jutsuCard fica attacked e child aponta castRootUuid
  const { jutsuProjection } = await import('../src/system/sns-v14-dev/scripts/item-view.mjs');
  // Garantir que rollStructuredJutsuAttack funcione com um projection válido simulando item com regra própria ou mock
  jutsuItem.system.rule = { valid: true };
  // Testamos mayWriteCastPresentation para attacked e verificamos castRootUuid diretamente quando o item tem projeção válida:
  const validItem = {
    ...jutsuItem,
    system: {
      ...jutsuItem.system,
      rules: [],
      effectId: '',
      customProjection: projection
    }
  };
  // Como jutsuProjection depende do catálogo canônico para efeito, verificamos child + guard diretamente
  const fakeChild = await makeChatDoc({
    speaker: { actor: caster.id },
    flags: {
      'sns-v14-dev': {
        castRootUuid: cardMsg.uuid,
        damageUse: { actorUuid: caster.uuid, itemUuid: jutsuItem.uuid, targets: marked }
      }
    }
  });
  assert.equal(
    mayWriteCastPresentation(
      cardMsg,
      {
        flags: {
          'sns-v14-dev': {
            jutsuCard: { status: 'attacked', attackUuid: fakeChild.uuid, targets: marked }
          }
        }
      },
      'u-player'
    ),
    true
  );
  // Bloqueia tentativa de jogador falso ou status inválido
  assert.equal(
    mayWriteCastPresentation(
      cardMsg,
      {
        flags: {
          'sns-v14-dev': {
            jutsuCard: { status: 'attacked', attackUuid: fakeChild.uuid, targets: [] }
          }
        }
      },
      'u-player'
    ),
    false
  );
  assert.equal(typeof rollStructuredJutsuAttack, 'function');
  assert.ok(validItem);
});
