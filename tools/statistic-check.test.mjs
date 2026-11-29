import test from 'node:test';
import assert from 'node:assert/strict';

const messages = [];
class StubRoll {
  constructor(formula) {
    this.formula = formula;
    this.dice = [{ faces: 8, results: [{ result: 6, active: true }, { result: 6, active: true }] }];
    const bonus = Number((/\+\s*(-?\d+)/.exec(formula)?.[1]) ?? 0);
    this.total = 12 + bonus;
  }
  async evaluate() { return this; }
  async toMessage(data = {}, options = {}) {
    messages.push({ data, options });
    return { id: 'm-' + messages.length, uuid: 'ChatMessage.m-' + messages.length, flags: data.flags ?? {} };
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
  },
  TextEditor: { enrichers: [] }
};

globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
  },
  documents: {
    Combat: class {},
    Combatant: class {},
    Actor: class {},
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      async create(data, options = {}) {
        messages.push({ data, options });
        return { id: 'c-' + messages.length, uuid: 'ChatMessage.c-' + messages.length, flags: data.flags ?? {}, getFlag: (n, k) => data.flags?.[n]?.[k] };
      }
    }
  },
  dice: { Roll: StubRoll }
};

let activeMode = 'public';
globalThis.game = {
  user: { id: 'gm', isGM: true, getFlag: () => false },
  settings: { get: (ns, k) => (ns === 'core' && k === 'messageMode' ? activeMode : undefined) },
  combat: null
};

globalThis.document = {
  createElement: tag => ({
    tagName: tag.toUpperCase(),
    className: '',
    tabIndex: 0,
    dataset: {},
    innerHTML: '',
    setAttribute() {}
  }),
  createTextNode: text => ({ nodeType: 3, textContent: String(text) }),
  body: { dataset: {}, addEventListener() {} }
};

const { buildActorStatistics } = await import('../src/system/sns-v14-dev/scripts/module/system/statistic/statistic.mjs');
const { SnsCheck } = await import('../src/system/sns-v14-dev/scripts/module/system/check/check.mjs');
const {
  parseCheckTag,
  parseDamageTag,
  parseTemplateTag,
  enrichCheckElement,
  installTextEnrichers
} = await import('../src/system/sns-v14-dev/scripts/module/system/text-editor/enrichers.mjs');

function makeActor() {
  const raw = {
    nc: 4,
    attributes: { for: 4, des: 4, agi: 6, vig: 5, int: 4, esp: 4, per: 6, car: 3, man: 3 },
    bases: { cc: 2, cd: 2, esq: 3, lm: 2 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, arte: { bought: 0 },
      escapar: { bought: 0 }, furtividade: { bought: 2 }, ocultar: { bought: 0 },
      ocultismo: { bought: 0 }, prontidao: { bought: 2 }, veneficio: { bought: 0 }
    },
    modifiers: {
      cc: { value: 0 }, cd: { value: 0 }, esq: { value: 0 }, lm: { value: 0 }, initiative: { value: 1, origin: 'Aptidão' }
    },
    activeAptitudes: []
  };
  const sys = structuredClone(raw);
  Object.defineProperty(sys, 'toObject', { value: () => structuredClone(raw), enumerable: false });
  return {
    id: 'pj-stat',
    uuid: 'Actor.pj-stat',
    name: 'Kurenai',
    type: 'shinobi',
    img: 'icons/pj.png',
    isOwner: true,
    items: [],
    flags: {},
    synthetics: { notes: [{ selector: 'attribute:vig', title: 'Resiliência', text: '+1 contra venenos' }] },
    system: sys
  };
}

test('buildActorStatistics expõe attributes, skills, combat (com dc em esq), initiative e notes', () => {
  const actor = makeActor();
  const stats = buildActorStatistics(actor);
  assert.equal(stats.attributes.vig.total, 5);
  assert.equal(stats.attributes.vig.notes.length, 1);
  assert.equal(stats.skills.furtividade.total, 5); // ceil(6/2)=3 + 2
  assert.equal(stats.combat.esq.dc, 18); // 9 + (3 + 6)
  assert.equal(stats.initiative.die, '1d8');
  assert.equal(stats.initiative.total, 12); // agi(6) + prontidao(5) + mod(1)
  assert.equal(stats.get('skill:furtividade').slug, 'skill-furtividade');
});

test('SnsCheck.roll unifica rolagem com dc, notes, messageMode e sincroniza iniciativa', async () => {
  messages.length = 0;
  const actor = makeActor();
  const stats = buildActorStatistics(actor);
  const combatCalls = [];
  globalThis.game.combat = {
    combatants: [{ id: 'c1', actorId: actor.id, actor, isOwner: true }],
    async setInitiative(id, val) { combatCalls.push([id, val]); }
  };

  activeMode = 'gm';
  await stats.attributes.vig.roll({ dc: 15, showDialog: false });
  assert.equal(messages.at(-1).options.messageMode, 'gm');
  assert.equal(messages.at(-1).data.flags['sns-v14-dev'].testOutcome.dc, 15);
  assert.equal(messages.at(-1).data.flags['sns-v14-dev'].testOutcome.result, 'passed');
  assert.match(messages.at(-1).data.flavor, /Resiliência/);

  await SnsCheck.roll(actor, 'initiative', { showDialog: false });
  assert.equal(messages.at(-1).data.flags.core.initiativeRoll, true);
  assert.deepEqual(combatCalls, [['c1', 24]]); // 12 + 12
});

test('Enrichers @Check, @Damage e @Template fazem parsing e registro corretamente', () => {
  assert.deepEqual(parseCheckTag('vigor|dc:15|traits:veneno'), {
    key: 'attribute:vig',
    dc: 15,
    label: 'Vigor · Dif 15',
    traits: ['veneno']
  });
  assert.deepEqual(parseDamageTag('db:6|type:nao-letal'), {
    base: 6,
    fixed: 0,
    nature: 'nonlethal',
    label: 'Dano base 6'
  });
  assert.deepEqual(parseTemplateTag('cone|length:10|width:10'), {
    shape: 'cone',
    diameter: null,
    length: 10,
    width: 10,
    label: 'Cone (10×10 m)'
  });

  const btn = enrichCheckElement(['@Check[vig|dc:14]', 'vig|dc:14']);
  assert.equal(btn.dataset.snsInlineCheck, 'attribute:vig');
  assert.equal(btn.dataset.snsDc, '14');

  installTextEnrichers();
  assert.equal(CONFIG.TextEditor.enrichers.length, 3);
});
