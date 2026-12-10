import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

if (!globalThis.Hooks) globalThis.Hooks = { on: () => 1, once: () => {}, off: () => {} };
if (!globalThis.foundry) {
  globalThis.foundry = {
    applications: {
      api: {
        ApplicationV2: class {},
        HandlebarsApplicationMixin: Base => class extends Base {},
        DialogV2: { confirm: async () => true, prompt: async () => null }
      },
      sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
    },
    documents: { ChatMessage: { getSpeaker: () => ({}), create: async () => ({}) } },
    utils: { randomID: () => 'id1', expandObject: o => o, mergeObject: (a, b) => ({ ...a, ...b }), getProperty: () => undefined }
  };
}

const { OPTIONAL_SOURCES, optionalPackOwnership } = await import('../src/system/sns-v14-dev/data/optional-sources.mjs');
const { calculate } = await import('../src/system/sns-v14-dev/scripts/kernel.mjs');
const { characteristicEffects } = await import('../src/system/sns-v14-dev/scripts/characteristic-effects.mjs');
const { toggleSageMode } = await import('../src/system/sns-v14-dev/scripts/advanced-transformations.mjs');
const { tickByakugouRegen } = await import('../src/system/sns-v14-dev/scripts/byakugou-service.mjs');
const { processCombatEvent } = await import('../src/system/sns-v14-dev/scripts/effect-lifecycle.mjs');
const { declareHeroicAction, processHeroicActionRequest } = await import('../src/system/sns-v14-dev/scripts/heroic-action.mjs');
const { expandedChakraBlock, confirmPendingNoRollJutsu } = await import('../src/system/sns-v14-dev/scripts/jutsu-use.mjs');
const { weaponDamageProfile } = await import('../src/system/sns-v14-dev/scripts/damage-source.mjs');
const { advancedControlsView } = await import('../src/system/sns-v14-dev/scripts/advanced-controls-view.mjs');
const { attributeEditorFields, attributePreview } = await import('../src/system/sns-v14-dev/scripts/stat-editor-state.mjs');
const { requirementsFor } = await import('../src/system/sns-v14-dev/scripts/item-requirements.mjs');
const { sheetView } = await import('../src/system/sns-v14-dev/scripts/view.mjs');

test('Confirmação de jutsu sem rolagem exige o autor do cartão antes de qualquer pagamento', async () => {
  const message = { isAuthor: false, getFlag: () => ({ confirmed: false }) };
  await assert.rejects(confirmPendingNoRollJutsu(message), /Apenas quem publicou o cartão/);
  assert.equal(await confirmPendingNoRollJutsu({ ...message, getFlag: () => ({ confirmed: true }) }), null);
});

function withSettings(overrides, fn) {
  const prevGame = globalThis.game;
  const prevFoundry = globalThis.foundry;
  const prevChat = globalThis.ChatMessage;
  const prevUI = globalThis.ui;
  const store = new Map(Object.entries(overrides));
  const messages = [];
  globalThis.game = {
    ...(prevGame ?? {}),
    user: overrides.__user ?? { id: 'gm1', isGM: true },
    users: overrides.__users ?? { activeGM: { id: 'gm1', isGM: true }, get: id => ({ id, isGM: id === 'gm1' }) },
    settings: {
      get: (_ns, k) => store.get(k),
      set: async (_ns, k, v) => { store.set(k, v); }
    },
    messages
  };
  globalThis.foundry = {
    ...(prevFoundry ?? {}),
    documents: {
      ChatMessage: {
        getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? 'a1', alias: actor?.name ?? 'Ninja' }),
        create: async data => {
          const msg = {
            id: 'msg-' + (messages.length + 1),
            uuid: 'ChatMessage.msg-' + (messages.length + 1),
            ...data,
            author: globalThis.game.user,
            getFlag: (_ns, k) => data.flags?.['sns-v14-dev']?.[k],
            update: async patch => {
              for (const [k, v] of Object.entries(patch)) {
                if (k.startsWith('flags.sns-v14-dev.')) {
                  msg.flags = msg.flags ?? { 'sns-v14-dev': {} };
                  msg.flags['sns-v14-dev'][k.slice('flags.sns-v14-dev.'.length)] = v;
                }
              }
            }
          };
          messages.push(msg);
          return msg;
        }
      }
    }
  };
  globalThis.ChatMessage = globalThis.foundry.documents.ChatMessage;
  globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
  return Promise.resolve().then(() => fn({ store, messages })).finally(() => {
    globalThis.game = prevGame;
    globalThis.foundry = prevFoundry;
    globalThis.ChatMessage = prevChat;
    globalThis.ui = prevUI;
  });
}

function makeShinobiActor({ nc = 4, vig = 4, esp = 4, attributes = {}, flags = {}, items = [], social = { yin: null, yang: null } } = {}) {
  const sys = {
    nc,
    phase: 'evolution',
    attributes: { for: 4, des: 4, agi: 4, per: 4, int: 4, vig, esp, car: 1, man: 1, ...attributes },
    social,
    bases: { cc: 3, cd: 3, esq: 3, lm: 3 },
    skills: {
      acrobacia: { bought: 0 }, atletismo: { bought: 0 }, ciencias_naturais: { bought: 0 }, concentracao: { bought: 0 },
      cultura_shinobi: { bought: 0 }, enganacao: { bought: 0 }, escapar: { bought: 0 }, furtividade: { bought: 0 },
      historia: { bought: 0 }, intuicao: { bought: 0 }, medicina: { bought: 0 }, ocultismo: { bought: 0 },
      persuasao: { bought: 0 }, prestidigitacao: { bought: 0 }, procurar: { bought: 0 }, prontidao: { bought: 0 },
      rastrear: { bought: 0 }, veneficio: { bought: 0 }, voo: { bought: 0 }, arte: { bought: 0 }
    },
    modifiers: {
      cc: { value: 0, origin: '' }, cd: { value: 0, origin: '' }, esq: { value: 0, origin: '' }, lm: { value: 0, origin: '' },
      movement: { value: 0, origin: '' }, initiative: { value: 0, origin: '' },
      ...Object.fromEntries(['acrobacia','atletismo','ciencias_naturais','concentracao','cultura_shinobi','enganacao','escapar','furtividade','historia','intuicao','medicina','ocultismo','persuasao','prestidigitacao','procurar','prontidao','rastrear','veneficio','voo','arte'].map(k => ['skill_' + k, { value: 0, origin: '' }]))
    },
    resources: { vitality: { value: 0, max: 0, temp: 0 }, chakra: { value: 0, max: 0 } },
    budgets: { powersSpent: 0, grants: [] },
    finances: { ryo: 100 },
    access: {},
    identity: {},
    biography: {},
    activeAptitudes: [],
    specialResources: [],
    damageState: { hardness: 0, hardnessSource: '', armorPools: [] }
  };
  const actor = {
    id: 'actor1',
    uuid: 'Actor.actor1',
    name: 'Shinobi Teste',
    type: 'shinobi',
    img: 'icons/svg/mystery-man.svg',
    isOwner: true,
    testUserPermission: () => true,
    flags: { 'sns-v14-dev': flags },
    items: Object.assign([...items], { get: id => items.find(i => i.id === id) }),
    system: {
      ...sys,
      toObject: () => structuredClone(sys)
    },
    update: async patch => {
      for (const [k, v] of Object.entries(patch)) {
        if (k === 'system.resources.vitality.value') sys.resources.vitality.value = v;
        else if (k === 'system.resources.chakra.value') sys.resources.chakra.value = v;
        else if (k === 'flags.sns-v14-dev.advancedTransformations') actor.flags['sns-v14-dev'].advancedTransformations = v;
        else if (k === 'flags.sns-v14-dev.byakugou') actor.flags['sns-v14-dev'].byakugou = v;
        else if (k === 'flags.sns-v14-dev.rinnegan') actor.flags['sns-v14-dev'].rinnegan = v;
      }
      const d = calculate(sys, characteristicEffects(actor), actor.items);
      actor.system.derived = d;
      sys.resources.vitality.max = d.vitalityMax;
      sys.resources.chakra.max = d.chakraMax;
    }
  };
  const d = calculate(sys, characteristicEffects(actor), actor.items);
  actor.system.derived = d;
  sys.resources.vitality.max = d.vitalityMax;
  sys.resources.chakra.max = d.chakraMax;
  sys.resources.vitality.value = d.vitalityMax;
  sys.resources.chakra.value = d.chakraMax;
  return actor;
}

test('Bestiário de inimigos mantém ownership privado ao mestre mesmo com pack ativo', () => {
  const src = OPTIONAL_SOURCES.find(s => s.id === 'bestiario-inimigos');
  assert.equal(src?.gmOnly, true);
  assert.deepEqual(optionalPackOwnership(true, src), {
    PLAYER: 'NONE',
    TRUSTED: 'NONE',
    ASSISTANT: 'NONE',
    GAMEMASTER: 'OWNER'
  });
});

test('Modo Sábio em PJ (shinobi) soma +30 Vit / +20 CH via cálculo derivado e encerra sem corromper máximos', async () => {
  await withSettings({ featureSenjutsuSenninkaEngine: true }, async () => {
    const actor = makeShinobiActor({ nc: 6, vig: 6, esp: 6 });
    const baseVitMax = actor.system.derived.vitalityMax;
    const baseChMax = actor.system.derived.chakraMax;

    await toggleSageMode(actor, { activate: true });
    assert.equal(actor.system.derived.vitalityMax, baseVitMax + 30);
    assert.equal(actor.system.derived.chakraMax, baseChMax + 20);
    assert.equal(actor.system.resources.vitality.value, baseVitMax + 30);
    assert.equal(actor.system.resources.chakra.value, baseChMax + 20);

    await toggleSageMode(actor, { activate: false });
    assert.equal(actor.system.derived.vitalityMax, baseVitMax);
    assert.equal(actor.system.derived.chakraMax, baseChMax);
    assert.equal(actor.system.resources.vitality.value, baseVitMax);
    assert.equal(actor.system.resources.chakra.value, baseChMax);
  });
});

test('Schema ShinobiData declara social.yin/yang e editor suporta Yin e Yang', async () => {
  const modelsSrc = fs.readFileSync(new URL('../src/system/sns-v14-dev/scripts/models.mjs', import.meta.url), 'utf8');
  assert.match(modelsSrc, /social:\s*new SchemaField\(\{\s*yin:/);
  assert.match(modelsSrc, /yang:/);

  await withSettings({ ruleSocialYinYang: true }, async () => {
    const fields = attributeEditorFields();
    assert.ok(fields.some(f => f.key === 'yin' && f.social));
    assert.ok(fields.some(f => f.key === 'yang' && f.social));
    const actor = makeShinobiActor({ nc: 4, social: { yin: 2, yang: 2 } });
    const d = attributePreview(actor.system.toObject(), { for: 4, des: 4, agi: 4, per: 4, int: 4, vig: 4, esp: 4, yin: 2, yang: 2 });
    assert.equal(d.socialSystem.mode, 'yinyang');
    assert.equal(d.socialSystem.yin, 2);
    assert.equal(d.socialSystem.yang, 2);
  });
});

test('Ação Heróica funciona para jogador via pedido ao processador GM', async () => {
  await withSettings({
    ruleHeroicAction: true,
    heroicActionSessionState: { used: false, byActorUuid: '', byUserId: '', byName: '', at: '' },
    __user: { id: 'player1', isGM: false }
  }, async ({ store }) => {
    const actor = makeShinobiActor();
    globalThis.fromUuid = async () => actor;
    const reqOut = await declareHeroicAction(actor, { allyName: 'Sasuke', actionSummary: 'Interceptar ataque', messageMode: 'self' });
    const duplicate = await declareHeroicAction(actor, { allyName: 'Sasuke' });
    assert.equal(reqOut.pending, true);
    assert.equal(store.get('heroicActionSessionState').used, false);

    globalThis.game.user = { id: 'gm1', isGM: true };
    const [committed, rejected] = await Promise.all([
      processHeroicActionRequest(reqOut.request),
      processHeroicActionRequest(duplicate.request)
    ]);
    assert.equal(committed.state.used, true);
    assert.deepEqual(committed.message.whisper, ['player1']);
    assert.equal(rejected, undefined);
    assert.equal(duplicate.request.getFlag('sns-v14-dev', 'heroicActionResult').status, 'blocked');
    assert.equal(store.get('heroicActionSessionState').byName, actor.name);
  });
});

test('Restrição de Chakra Expandido bloqueia Bunshin Básico e Byakugou não gasta carga com HP cheio', async () => {
  await withSettings({ ruleExpandedChakraRestriction: true, featureByakugouReserve: true }, async () => {
    const actor = makeShinobiActor({
      items: [{ id: 'apt1', type: 'aptitude', name: 'Chakra Expandido', system: { contentId: 'sns:apt:chakra-expandido' } }],
      flags: { byakugou: { stored: 25, max: 100, released: true, regenPerTurn: 10 } }
    });
    const bunshin = { id: 'j1', type: 'jutsu', name: 'Bunshin no Jutsu', actor, system: { contentId: 'sns:jutsu:bunshin-no-jutsu', jutsu: {} } };
    assert.ok(expandedChakraBlock(actor, bunshin).includes('Restrição de Chakra Expandido'));

    const res = await tickByakugouRegen(actor);
    assert.equal(res.healed, 0);
    assert.equal(res.spent, 0);
    assert.equal(actor.flags['sns-v14-dev'].byakugou.stored, 25);
  });
});

test('Regeneração Byakugou e recarga Deva executam uma vez por início de turno', async () => {
  await withSettings({ featureByakugouReserve: true, featureRinneganPaths: true }, async () => {
    const actor = makeShinobiActor({
      flags: { byakugou: { stored: 25, max: 100, released: true, regenPerTurn: 10 }, rinnegan: { devaCooldown: 2 } }
    });
    const before = actor.system.resources.vitality.max - 20;
    await actor.update({ 'system.resources.vitality.value': before });
    const state = {};
    const combat = {
      flags: { 'sns-v14-dev': state },
      update: async patch => { state.turnEvents = patch['flags.sns-v14-dev.turnEvents']; }
    };
    const event = { actor, combatId: 'c1', combatantId: 'n1', round: 1, phase: 'start' };
    await processCombatEvent({ ...event, phase: 'end' }, [], combat);
    assert.equal(actor.system.resources.vitality.value, before);
    await Promise.all([processCombatEvent(event, [], combat), processCombatEvent(event, [], combat)]);
    assert.equal(actor.system.resources.vitality.value, before + 10);
    assert.equal(actor.flags['sns-v14-dev'].byakugou.stored, 15);
    assert.equal(actor.flags['sns-v14-dev'].rinnegan.devaCooldown, 1);
  });
});

test('Dano Extra automático (CC >= 18) e Killer Taijutsu (aptidões substituídas) funcionam integrados', async () => {
  await withSettings({ ruleAutoExtraDamage: true, ruleKillerAdvancedTaijutsu: true }, async () => {
    const actor = makeShinobiActor({ nc: 16, attributes: { for: 15 } });
    actor.system.derived.combat.cc.precision = 20;
    const kunai = { id: 'w1', name: 'Kunai', type: 'weapon', system: { contentId: 'sns:equipment:kunai', equipped: true, quantity: 1, details: { damageType: 'Corte' } } };
    const prof = weaponDamageProfile(actor, kunai, 'cc');
    assert.equal(prof.base, 11);
    assert.equal(prof.weaponDamageType, 'Corte');

    const reqCheck = requirementsFor({ id: 'a1', type: 'aptitude', name: 'Dano Extra', system: { contentId: 'sns:apt:dano-extra', ruleId: 'sns:apt:dano-extra' } }, actor, [], false, { scope: 'acquisition' });
    assert.equal(reqCheck.valid, false);
    assert.ok(reqCheck.problems[0].includes('Killer'));
  });
});

test('Controles avançados aparecem apenas quando a ficha possui o poder/estado correspondente e templates expõem novos data-action', async () => {
  await withSettings({ featureHachimonEngine: true, featureByakugouReserve: true, ruleHeroicAction: true, ruleAcceleratedRecovery: true, ruleSocialYinYang: true }, async () => {
    const genin = makeShinobiActor();
    const viewGenin = sheetView(genin, { isGM: false, editable: true });
    assert.equal(viewGenin.advancedControls.hasVisible, false);
    assert.equal(viewGenin.advancedControls.showGmMenu, false);
    assert.equal(viewGenin.attributes.some(a => a.key === 'yin'), true);

    const viewGM = advancedControlsView(genin, { isGM: true });
    assert.equal(viewGM.showGmMenu, true);

    const lee = makeShinobiActor({ items: [{ id: 'p1', type: 'hijutsu', name: 'Hachimon Tonkou', system: { contentId: 'sns:hijutsu:hachimon-tonkou', details: {}, power: { choices: [] } } }] });
    const viewLee = advancedControlsView(lee, { isGM: false });
    assert.equal(viewLee.hachimon.visible, true);
    assert.equal(viewLee.byakugou.visible, false);
  });

  const sidebar = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/partials/sidebar.hbs', import.meta.url), 'utf8');
  const charTab = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/tabs/character.hbs', import.meta.url), 'utf8');
  const actionsTab = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/tabs/actions.hbs', import.meta.url), 'utf8');
  const invTab = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/tabs/inventory.hbs', import.meta.url), 'utf8');
  const partyHbs = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/partials/party.hbs', import.meta.url), 'utf8');
  const catalogHbs = fs.readFileSync(new URL('../src/system/sns-v14-dev/templates/catalog.hbs', import.meta.url), 'utf8');

  assert.ok(sidebar.includes('data-action="sceneRecovery"'));
  assert.ok(sidebar.includes('data-action="declareHeroicAction"'));
  assert.ok(charTab.includes('data-action="rollSocialYinYang"'));
  assert.ok(charTab.includes('data-action="addHeroicFlaw"'));
  assert.ok(actionsTab.includes('advanced-transformations.hbs'));
  assert.ok(actionsTab.includes('data-action="openTacticalTools"'));
  assert.ok(invTab.includes('data-action="coatWeaponPoison"'));
  assert.ok(invTab.includes('data-action="administerAntidote"'));
  assert.ok(invTab.includes('data-action="coupleExplosiveTag"'));
  assert.ok(partyHbs.includes('data-action="partyGroupStealth"'));
  assert.ok(partyHbs.includes('data-action="partyMissionReward"'));
  assert.ok(catalogHbs.includes('data-action="buy"'));
});
