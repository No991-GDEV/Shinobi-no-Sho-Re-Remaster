import test from 'node:test';
import assert from 'node:assert/strict';

const createdMessages = [];
const rollMessages = [];
const evaluatedOptions = [];

class StubRoll {
  constructor(formula) {
    this.formula = formula;
    this.dice = [{ faces: 8, results: [{ result: 5, active: true }, { result: 6, active: true }] }];
    this.total = 11;
  }
  async evaluate(options = {}) {
    evaluatedOptions.push(options);
    return this;
  }
  async toMessage(data = {}, options = {}) {
    rollMessages.push({ data, options });
    return { id: 'msg-' + rollMessages.length, uuid: 'ChatMessage.msg-' + rollMessages.length, flags: data.flags ?? {} };
  }
}

globalThis.CONFIG = {
  ChatMessage: {
    modes: {
      public: { label: 'CHAT.MODES.public' },
      gm: { label: 'CHAT.MODES.gm' },
      blind: { label: 'CHAT.MODES.blind' },
      self: { label: 'CHAT.MODES.self' },
      ic: { label: 'CHAT.MODES.ic' }
    }
  }
};

globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} },
    handlebars: { loadTemplates: async () => {} }
  },
  documents: {
    Combat: class {},
    Combatant: class {},
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      async create(data, options = {}) {
        createdMessages.push({ data, options });
        return {
          id: 'card-' + createdMessages.length,
          uuid: 'ChatMessage.card-' + createdMessages.length,
          author: globalThis.game.user,
          isOwner: true,
          flags: data.flags ?? {},
          getFlag: (n, k) => data.flags?.[n]?.[k],
          async update() {}
        };
      }
    }
  },
  dice: { Roll: StubRoll }
};

let activeMessageMode = 'public';
globalThis.game = {
  user: { id: 'u-gm', name: 'Mestre', isGM: true, getFlag: () => false },
  users: Object.assign([{ id: 'u-gm', isGM: true }, { id: 'u-p1', isGM: false }], { activeGM: { id: 'u-gm', isGM: true } }),
  actors: { get: () => null },
  messages: Object.assign([], { get: () => null }),
  i18n: { localize: k => k },
  settings: {
    get: (ns, key) => (ns === 'core' && key === 'messageMode' ? activeMessageMode : undefined)
  }
};

globalThis.ui = {
  notifications: {
    warn(m) { throw new Error('warn: ' + m); },
    error(m) { throw new Error('error: ' + m); },
    info() {}
  }
};

function makeFakeElement(selectors = new Map()) {
  const classes = new Set();
  const children = [];
  const el = {
    tagName: 'DIV',
    children,
    className: '',
    textContent: '',
    src: '',
    alt: '',
    classList: {
      add: (...list) => list.forEach(c => classes.add(c)),
      remove: (...list) => list.forEach(c => classes.delete(c)),
      contains: c => classes.has(c)
    },
    setAttribute() {},
    prepend: (...nodes) => children.unshift(...nodes),
    append: (...nodes) => children.push(...nodes),
    before() {},
    insertAdjacentElement() {},
    remove() {},
    querySelector: sel => selectors.get(sel) ?? children.find(c =>
      (sel.startsWith('.') && ((c.className ?? '').split(/\s+/).includes(sel.slice(1)) || c.classList?.contains(sel.slice(1))))
    ) ?? null,
    querySelectorAll: () => []
  };
  return el;
}

globalThis.document = {
  createElement: tag => {
    const el = makeFakeElement();
    el.tagName = tag.toUpperCase();
    return el;
  },
  createTextNode: text => ({ nodeType: 3, textContent: String(text) })
};

const { rollMessageMode, cardMessageMode, messageModeOf, inheritMessageMode, createChatCard } = await import(
  '../src/system/sns-v14-dev/scripts/message-mode.mjs'
);
const { SnsCheckDialog } = await import('../src/system/sns-v14-dev/scripts/check-dialog.mjs');
const { postSheetDamage } = await import('../src/system/sns-v14-dev/scripts/sheet-damage.mjs');
const { postFreeDamage } = await import('../src/system/sns-v14-dev/scripts/damage-chat.mjs');
const { shareItemToChat } = await import('../src/system/sns-v14-dev/scripts/item-chat.mjs');
const { shareTechniqueToChat, postStandaloneTechnique } = await import(
  '../src/system/sns-v14-dev/scripts/standalone-technique.mjs'
);
const { ShinobiSheet } = await import('../src/system/sns-v14-dev/scripts/sheet.mjs');
const { decorateChatCard } = await import('../src/system/sns-v14-dev/scripts/chat-card.mjs');
const { decorateTestVerdict } = await import('../src/system/sns-v14-dev/scripts/test-verdict.mjs');
const { decorateCombatInternals } = await import('../src/system/sns-v14-dev/scripts/combat-chat-ui.mjs');

function makeShinobiActor() {
  const raw = {
    nc: 4,
    attributes: { for: 4, des: 4, agi: 4, vig: 4, int: 4, esp: 4, per: 4 },
    bases: { cc: 3, cd: 3, esq: 3, lm: 3 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, arte: { bought: 0 },
      escapar: { bought: 0 }, furtividade: { bought: 0 }, ocultar: { bought: 0 },
      ocultismo: { bought: 0 }, prontidao: { bought: 0 }, veneficio: { bought: 0 }
    },
    modifiers: { cc: { value: 0 }, cd: { value: 0 }, esq: { value: 0 }, lm: { value: 0 }, initiative: { value: 0 } },
    activeAptitudes: [],
    derived: { combat: { cc: { precision: 7 }, cd: { precision: 7 }, esq: { precision: 7 }, lm: { precision: 7 } } }
  };
  const sys = structuredClone(raw);
  Object.defineProperty(sys, 'toObject', { value: () => structuredClone(raw), enumerable: false });
  const attackItem = {
    id: 'atk-1',
    uuid: 'Actor.pj-1.Item.atk-1',
    name: 'Kunai',
    type: 'weapon',
    system: {
      category: 'weapons',
      contentId: 'sns:weapon:kunai',
      equipped: true,
      quantity: 3,
      details: { damage: '3', attackMode: 'Corpo a corpo e à distância' }
    },
    flags: {}
  };
  const jutsuItem = {
    id: 'jut-1',
    uuid: 'Actor.pj-1.Item.jut-1',
    name: 'Bunshin no Jutsu',
    type: 'jutsu',
    img: 'icons/svg/mystery-man.svg',
    system: {
      jutsu: {},
      details: { action: 'Movimento', chakraCost: '1', range: 'Pessoal', target: 'Você', duration: 'Sustentada' },
      traits: [],
      description: 'Cria clones ilusórios.'
    },
    flags: {}
  };
  const items = Object.assign([attackItem, jutsuItem], {
    get: id => items.find(i => i.id === id) ?? null
  });
  attackItem.actor = null;
  jutsuItem.actor = null;
  const actor = {
    id: 'pj-1',
    uuid: 'Actor.pj-1',
    name: 'Shinobi Teste',
    type: 'shinobi',
    img: 'icons/pj.png',
    isOwner: true,
    items,
    flags: {},
    system: sys,
    testUserPermission: () => true
  };
  attackItem.actor = actor;
  jutsuItem.actor = actor;
  return { actor, attackItem, jutsuItem };
}

test('helpers rollMessageMode, cardMessageMode, messageModeOf e inheritMessageMode', () => {
  activeMessageMode = 'gm';
  assert.equal(rollMessageMode(), 'gm');
  assert.equal(cardMessageMode(), 'gm');

  activeMessageMode = 'ic';
  assert.equal(rollMessageMode(), 'public');
  assert.equal(cardMessageMode(), 'ic');

  assert.equal(messageModeOf({ blind: true, whisper: ['u-gm'], getFlag: () => 'gm' }), 'blind');
  assert.equal(messageModeOf({ blind: false, whisper: ['u-gm'], author: { id: 'u-gm', isGM: true }, getFlag: () => null }), 'gm');
  assert.equal(messageModeOf({ blind: false, whisper: ['u-p1'], author: { id: 'u-p1', isGM: false }, getFlag: () => null }), 'self');
  assert.equal(messageModeOf({ blind: false, whisper: [], getFlag: () => null }), 'public');

  activeMessageMode = 'public';
  assert.equal(inheritMessageMode({ blind: false, whisper: ['u-gm'], author: { id: 'u-gm', isGM: true }, getFlag: () => 'gm' }), 'gm');
  assert.equal(inheritMessageMode({ blind: true, whisper: ['u-gm'], author: { id: 'u-p1', isGM: false }, getFlag: () => null }), 'blind');
});

test('createChatCard, dano direto, compartilhamento de item/técnica e postFreeDamage respeitam e herdam messageMode', async () => {
  createdMessages.length = 0;
  const { actor, attackItem, jutsuItem } = makeShinobiActor();
  globalThis.fromUuid = async uuid => (uuid === actor.uuid ? actor : null);
  globalThis.game.user.targets = new Set();

  for (const mode of ['gm', 'blind', 'self']) {
    activeMessageMode = mode;
    await createChatCard({ content: '<p>Card</p>', flags: { 'sns-v14-dev': {} } });
    assert.equal(createdMessages.at(-1).options.messageMode, mode);
    assert.equal(createdMessages.at(-1).data.flags['sns-v14-dev'].messageMode, mode);

    await postSheetDamage(actor, {
      id: 'atk-rec',
      uuid: 'Actor.pj-1.Item.atk-rec',
      name: 'Golpe',
      type: 'attack',
      actor,
      system: { details: { damage: '4' } }
    }, 'cc', 1);
    assert.equal(createdMessages.at(-1).options.messageMode, mode);

    await shareItemToChat(actor, { ...attackItem, type: 'equipment', actor });
    assert.equal(createdMessages.at(-1).options.messageMode, mode);

    await shareTechniqueToChat(actor, jutsuItem);
    assert.equal(createdMessages.at(-1).options.messageMode, mode);

    await postStandaloneTechnique(actor, jutsuItem);
    assert.equal(createdMessages.at(-1).options.messageMode, mode);
  }

  // postFreeDamage herda modo privado do ataque pai mesmo se o chat atual voltou para public
  activeMessageMode = 'public';
  const parentAttackMsg = {
    uuid: 'ChatMessage.parent-1',
    speaker: { actor: actor.id },
    isOwner: true,
    blind: false,
    whisper: ['u-gm'],
    author: { id: 'u-gm', isGM: true },
    getFlag: (ns, k) => {
      if (k === 'messageMode') return 'gm';
      if (k === 'damageUse') return {
        version: 1, actorUuid: actor.uuid, itemUuid: attackItem.uuid, name: 'Kunai',
        profile: { base: 3, fixed: 0, nature: 'lethal', criticalAt: 15 },
        targets: [], attack: { natural: 9, total: 16, precision: 7 }
      };
      return null;
    }
  };
  await postFreeDamage(parentAttackMsg, 1);
  assert.equal(createdMessages.at(-1).options.messageMode, 'gm');
  assert.equal(createdMessages.at(-1).data.flags['sns-v14-dev'].messageMode, 'gm');
});

test('SnsCheckDialog inicializa com core.messageMode, mapeia ic para public e omite ic da lista', async () => {
  const { actor } = makeShinobiActor();

  activeMessageMode = 'blind';
  const d1 = new SnsCheckDialog(actor, 'cc');
  assert.equal(d1.messageMode, 'blind');

  activeMessageMode = 'ic';
  const d2 = new SnsCheckDialog(actor, 'cc');
  assert.equal(d2.messageMode, 'public');
  const ctx = await d2._prepareContext();
  assert.deepEqual(ctx.messageModes.map(m => m.value), ['public', 'gm', 'blind', 'self']);
});

test('ShinobiSheet.rollTest respeita modo gm e modo self (sem disparar defesa em self)', async () => {
  rollMessages.length = 0;
  createdMessages.length = 0;
  evaluatedOptions.length = 0;

  const { actor, attackItem } = makeShinobiActor();
  const targetActor = makeShinobiActor().actor;
  targetActor.uuid = 'Actor.alvo-1';
  globalThis.fromUuid = async uuid => (uuid === actor.uuid ? actor : uuid === targetActor.uuid ? targetActor : null);
  globalThis.game.user.targets = new Set([{ actor: targetActor, name: 'Alvo' }]);

  // Modo GM sem alvo
  globalThis.game.user.targets = new Set();
  activeMessageMode = 'gm';
  await ShinobiSheet.rollTest.call(
    { actor, isEditable: true, async submit() {} },
    { shiftKey: false },
    { dataset: { roll: 'cc', itemId: attackItem.id } }
  );
  assert.equal(rollMessages.at(-1).options.messageMode, 'gm');
  assert.equal(rollMessages.at(-1).data.flags['sns-v14-dev'].messageMode, 'gm');

  // Modo self COM alvo marcado: não deve abrir/criar defesa (createdMessages permanece 0)
  globalThis.game.user.targets = new Set([{ actor: targetActor, name: 'Alvo' }]);
  activeMessageMode = 'self';
  await ShinobiSheet.rollTest.call(
    { actor, isEditable: true, async submit() {} },
    { shiftKey: false },
    { dataset: { roll: 'cc', itemId: attackItem.id } }
  );
  assert.equal(rollMessages.at(-1).options.messageMode, 'self');
  assert.equal(createdMessages.length, 0);

  // Modo blind passa allowInteractive: false ao Roll#evaluate
  activeMessageMode = 'blind';
  await ShinobiSheet.rollTest.call(
    { actor, isEditable: true, async submit() {} },
    { shiftKey: false },
    { dataset: { roll: 'lm' } }
  );
  assert.equal(rollMessages.at(-1).options.messageMode, 'blind');
  assert.equal(evaluatedOptions.at(-1).allowInteractive, false);
});

test('decoradores ocultam conteúdo quando isContentVisible === false e aplicam badge/classes quando visível', () => {
  const hiddenFlavor = makeFakeElement();
  const hiddenHeader = makeFakeElement();
  const hiddenDice = makeFakeElement();
  const hiddenEl = makeFakeElement(new Map([
    ['.sns-chat-flavor,.sns-technique-card,.sns-activation-card', hiddenFlavor],
    ['.message-header', hiddenHeader],
    ['.dice-roll', hiddenDice]
  ]));
  const hiddenMsg = {
    isContentVisible: false,
    blind: true,
    whisper: ['u-gm'],
    author: { name: 'Mestre', id: 'u-gm', isGM: true },
    rolls: [{ dice: [{ faces: 8, results: [{ result: 8, active: true }, { result: 8, active: true }] }] }],
    flags: {
      'sns-v14-dev': {
        messageMode: 'blind',
        check: { actorImg: 'icons/pj.png', key: 'cc' },
        testOutcome: { dc: 12, result: 'passed' },
        damageUse: {
          targets: [{ uuid: 'Actor.a', name: 'Alvo' }],
          defenseRequestUuid: 'ChatMessage.req-1'
        }
      }
    },
    getFlag: (ns, k) => hiddenMsg.flags[ns]?.[k]
  };

  decorateChatCard(hiddenMsg, hiddenEl);
  decorateTestVerdict(hiddenMsg, hiddenEl);
  decorateCombatInternals(hiddenMsg, hiddenEl);

  assert.equal(hiddenHeader.children.length, 0);
  assert.equal(hiddenEl.classList.contains('sns-chat-message'), false);
  assert.equal(hiddenEl.querySelector('.sns-attack-defense'), null);

  // Visível para o GM em modo blind -> adiciona classe sns-mode-blind e badge
  const visibleFlavor = makeFakeElement();
  const visibleHeader = makeFakeElement();
  const visibleEl = makeFakeElement(new Map([
    ['.sns-chat-flavor,.sns-technique-card,.sns-activation-card', visibleFlavor],
    ['.message-header', visibleHeader]
  ]));
  const visibleMsg = { ...hiddenMsg, isContentVisible: true };
  decorateChatCard(visibleMsg, visibleEl);
  assert.equal(visibleEl.classList.contains('sns-mode-blind'), true);
  assert(visibleHeader.children.some(c => c.className?.includes('sns-visibility-badge') && c.className?.includes('is-blind')));
});
