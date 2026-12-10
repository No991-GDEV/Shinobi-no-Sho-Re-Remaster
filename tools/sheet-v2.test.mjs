import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Handlebars from 'handlebars';

const systemRoot = new URL('../src/system/sns-v14-dev/', import.meta.url);
const readSystem = rel => fs.readFileSync(new URL(rel, systemRoot), 'utf8');
const systemJson = JSON.parse(readSystem('system.json'));

function createV2Handlebars() {
 const H = Handlebars.create();
 H.registerHelper('snsIsTab', (a, b) => a === b);
 H.registerHelper('checked', v => (v ? 'checked' : ''));
 const partials = [
  'v2/partials/theme-toolbar.hbs',
  'v2/partials/scroll-sidebar.hbs',
  'v2/partials/header.hbs',
  'v2/partials/support-sidebar.hbs',
  'v2/tabs/actions.hbs',
  'v2/tabs/inventory.hbs',
  'v2/tabs/jutsus.hbs',
  'partials/active-aptitudes.hbs',
  'partials/transformations.hbs',
  'partials/advanced-transformations.hbs',
  'partials/basic-reactions.hbs',
  'partials/budget-context.hbs',
  'partials/kuchiyose-link.hbs',
  'partials/applied-states.hbs',
  'partials/received-effects.hbs',
  'partials/party.hbs',
  'tabs/character.hbs',
  'v2/tabs/character.hbs',
  'tabs/crafting.hbs',
  'tabs/skills.hbs',
  'tabs/features.hbs',
  'tabs/effects.hbs',
  'tabs/bio.hbs',
  'v2/tabs/bio.hbs'
 ];
 for (const p of partials) {
  H.registerPartial(`systems/sns-v14-dev/templates/${p}`, readSystem(`templates/${p}`));
 }
 return H;
}

if (!globalThis.foundry) {
 globalThis.foundry = { utils: { cleanHTML: s => s, deepClone: o => structuredClone(o), duplicate: o => structuredClone(o), mergeObject: Object.assign } };
}
if (!globalThis.game) {
 globalThis.game = {
  user: { id: 'u1', isGM: false, targets: new Set(), getFlag: () => true },
  settings: { get: () => undefined },
  actors: [],
  messages: []
 };
}

const { resolveVillageProfile, resolveEffectiveTheme, getClientV2Prefs, setClientV2Prefs, V2_MODES, V2_COUNTRIES } = await import('../src/system/sns-v14-dev/scripts/v2/theme.mjs');
const { enrichShinobiV2Context, enrichSupportingV2Context, enrichItemV2Context, enrichEffectV2Context } = await import('../src/system/sns-v14-dev/scripts/v2/view-helpers.mjs');
const { isV1SheetElement, isSnsSystemWindowElement, isCoreThemeableApplication } = await import('../src/system/sns-v14-dev/scripts/v2/chrome.mjs');
const { sheetView } = await import('../src/system/sns-v14-dev/scripts/view.mjs');
const { ITEM_PROFILES, ACTOR_PROFILES } = await import('../src/system/sns-v14-dev/scripts/sheet-profiles.mjs');

test('Manifesto e registro preservam V1 como padrão e adicionam SNS · Ficha V2 para todos os 8 atores e 26 itens', () => {
 for (const css of ['styles/v2-tokens.css', 'styles/v2-ornaments.css', 'styles/v2-scroll.css', 'styles/v2-shinobi.css', 'styles/v2-items.css', 'styles/v2-support.css', 'styles/v2-chrome.css', 'styles/v2-fade.css', 'styles/v2-foundry-theme.css']) {
  assert.ok(systemJson.styles.includes(css), `Manifesto sem ${css}`);
  const cssContent = readSystem(css);
  assert.ok(!/Georgia|Roboto|system-ui|invert\(/i.test(cssContent), `${css} contém fonte ou filtro proibido (Georgia/Roboto/system-ui/invert)`);
 }
 assert.ok(!systemJson.styles.includes('styles/v2-sheet.css'));
 for (const tpl of ['templates/v2/shinobi-sheet.hbs', 'templates/v2/supporting-actor.hbs', 'templates/v2/reference-item.hbs', 'templates/v2/effect-item.hbs']) {
  assert.match(readSystem(tpl), /class="[^"]*\bsns-sheet\b[^"]*\bsns-v2-sheet\b/, `Template V2 ${tpl} deve herdar .sns-sheet`);
 }
 const actorTypes = Object.keys(systemJson.documentTypes.Actor);
 const itemTypes = Object.keys(systemJson.documentTypes.Item);
 assert.equal(actorTypes.length, 8);
 assert.equal(itemTypes.length, 26);
 assert.equal(Object.keys(ACTOR_PROFILES).length, 7);
 assert.equal(Object.keys(ITEM_PROFILES).length, 26);

 const mainJs = readSystem('scripts/main.mjs');
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Actor,\s*["']sns-v14-dev["'],\s*ShinobiSheet,\s*\{\s*types:\s*\["shinobi"\],\s*makeDefault:\s*true/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Actor,\s*['"]sns-v14-dev['"],\s*SupportingActorSheet,\s*\{\s*types:\s*Object\.keys\(ACTOR_PROFILES\),\s*makeDefault:\s*true/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Item,\s*["']sns-v14-dev["'],\s*ReferenceItemSheet,\s*\{\s*types:\s*Object\.keys\(ITEM_PROFILES\),\s*makeDefault:\s*true/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Item,\s*['"]sns-v14-dev['"],\s*EffectItemSheet,\s*\{\s*types:\s*\['effect','condition'\],\s*makeDefault:\s*true/);

 assert.match(mainJs, /registerSheet\(foundry\.documents\.Actor,\s*['"]sns-v14-dev['"],\s*SupportingActorSheetV2,\s*\{\s*types:\s*Object\.keys\(ACTOR_PROFILES\),\s*makeDefault:\s*false,\s*label:\s*['"]SNS · Ficha V2['"]/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Actor,\s*['"]sns-v14-dev['"],\s*ShinobiSheetV2,\s*\{\s*types:\s*\['shinobi'\],\s*makeDefault:\s*false,\s*label:\s*['"]SNS · Ficha V2['"]/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Item,\s*['"]sns-v14-dev['"],\s*ReferenceItemSheetV2,\s*\{\s*types:\s*Object\.keys\(ITEM_PROFILES\),\s*makeDefault:\s*false,\s*label:\s*['"]SNS · Ficha V2['"]/);
 assert.match(mainJs, /registerSheet\(foundry\.documents\.Item,\s*['"]sns-v14-dev['"],\s*EffectItemSheetV2,\s*\{\s*types:\s*\['effect','condition'\],\s*makeDefault:\s*false,\s*label:\s*['"]SNS · Ficha V2 · Efeito['"]/);
});

test('Assets aprovados do pergaminho existem em assets/v2/', () => {
 const required = [
  'pergaminho-shinobi.webp',
  'pergaminho-shinobi-limpo.webp',
  'fx/nevoa-mask.webp',
  'bandana-da-folha.webp',
  'bandana-sem-gravacao.webp',
  'cordao-carmesim.webp',
  'insignias-das-vilas.webp',
  'estampas-das-vilas.webp',
  'vilas/konoha.webp',
  'vilas/suna.webp',
  'vilas/kiri.webp',
  'vilas/kumo.webp',
  'vilas/iwa.webp',
  'vilas/neutro.webp',
  'ornaments/chakra-spiral.svg',
  'ornaments/hakke-seal.svg',
  'ornaments/shuriken.svg',
  'ornaments/kunai-divider.svg',
  'ornaments/ofuda-edge.svg',
  'ornaments/hanko-noise.svg',
  'ornaments/hand-seal.svg'
 ];
 const mirrorRoot = new URL('../../implementacao/sns-v14/system/sns-v14-dev/', import.meta.url);
 for (const f of required) {
  const srcUrl = new URL(`assets/v2/${f}`, systemRoot);
  assert.ok(fs.existsSync(srcUrl), `Asset ausente: ${f}`);
  assert.ok(fs.existsSync(new URL(`assets/v2/${f}`, mirrorRoot)), `Asset ausente no espelho: ${f}`);
  if (f.endsWith('.webp') && f.startsWith('vilas/')) {
   assert.ok(fs.statSync(srcUrl).size <= 200 * 1024, `${f} acima de 200 KB`);
  }
 }
});

test('Resolução de vila acompanha origem do personagem e usa placa lisa se desconhecida ou em branco', () => {
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Vila Oculta da Folha' } } }).key, 'konoha');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Konohagakure' } } }).plateKind, 'konoha-photo');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Sunagakure' } } }).spriteClass, 'suna');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Névoa' } } }).spriteClass, 'kiri');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Vila da Nuvem' } } }).spriteClass, 'kumo');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Iwagakure' } } }).spriteClass, 'iwa');
 assert.equal(resolveVillageProfile({ system: { identity: { origin: 'Otogakure' } } }).plateKind, 'svg');

 for (const blankOrUnknown of ['', '   ', 'Desconhecida', 'Nenhuma', 'Sem vila', 'Terra Distante']) {
  const res = resolveVillageProfile({ system: { identity: { origin: blankOrUnknown, village: 'Folha' } } });
  assert.equal(res.key, 'none');
  assert.equal(res.plateKind, 'plain');
  assert.equal(res.isPlain, true);
 }

 const themeAutoSand = resolveEffectiveTheme({ system: { identity: { origin: 'Suna' } } }, { mode: 'dark', country: 'auto', globalChrome: false });
 assert.equal(themeAutoSand.mode, 'dark');
 assert.equal(themeAutoSand.country, 'sand');
 assert.ok(V2_MODES.dark && V2_MODES.light);
 assert.ok(V2_COUNTRIES.leaf && V2_COUNTRIES.sand && V2_COUNTRIES.mist && V2_COUNTRIES.cloud && V2_COUNTRIES.stone);
});

test('Chrome global V2 nunca interfere em fichas V1 e isola seletores no CSS', async () => {
 const mkEl = classes => ({ classList: { contains: c => classes.includes(c) } });
 assert.equal(isV1SheetElement(mkEl(['sns-sheet-app'])), true);
 assert.equal(isV1SheetElement(mkEl(['sns-sheet-app', 'sns-v2-app'])), false);
 assert.equal(isSnsSystemWindowElement(mkEl(['sns-sheet-app'])), false);
 assert.equal(isSnsSystemWindowElement(mkEl(['sns-editor-dialog', 'sns-catalog'])), true);

 assert.equal(isCoreThemeableApplication(mkEl(['sns-sheet-app'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['sns-support-sheet'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['sns-item-sheet'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['sns-effect-item-sheet'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['sns-sheet-app', 'sns-v2-app'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['sns-editor-dialog', 'sns-catalog'])), false);
 assert.equal(isCoreThemeableApplication(mkEl(['application', 'settings-config'])), true);
 assert.equal(isCoreThemeableApplication(mkEl(['application', 'dialog'])), true);

 // v2GlobalChromeDefault (mundo) + override explícito por cliente
 const prevSettings = globalThis.game.settings;
 const store = new Map([['v2GlobalChromeDefault', true]]);
 globalThis.game.settings = {
  get: (_ns, k) => store.get(k),
  set: async (_ns, k, v) => { store.set(k, v); }
 };
 try {
  assert.equal(getClientV2Prefs().globalChrome, true);
  assert.equal(getClientV2Prefs().worldGlobalChromeDefault, true);
  await setClientV2Prefs({ globalChrome: false });
  assert.equal(getClientV2Prefs().globalChrome, false);
 } finally {
  globalThis.game.settings = prevSettings;
 }

 const foundryThemeCss = readSystem('styles/v2-foundry-theme.css');
 assert.match(foundryThemeCss, /body\.sns-v2-global-ui/);
 assert.match(foundryThemeCss, /\.application\.sns-v2-themed/);

 const css = ['v2-tokens.css', 'v2-ornaments.css', 'v2-scroll.css', 'v2-shinobi.css', 'v2-items.css', 'v2-support.css', 'v2-chrome.css', 'v2-fade.css', 'v2-foundry-theme.css'].map(f => readSystem(`styles/${f}`)).join('\n');
 assert.match(css, /\[data-v2-mode="dark"\]/);
 assert.match(css, /\[data-v2-country="sand"\]/);
 assert.match(css, /\[data-v2-country="mist"\]/);
 assert.match(css, /\[data-v2-country="cloud"\]/);
 assert.match(css, /\[data-v2-country="stone"\]/);
 assert.match(css, /@container\s*\(max-width:/);
 assert.match(css, /overflow-x:\s*auto/);
 assert.ok(!css.includes('../../prototipo/'));
});

test('PJ Shinobi V2: Kunai identifica cada modo uma vez, mantém Dano/Crítico/chat e Guardar/Sacar recolhido preservando bolsa e quantidade', () => {
 const H = createV2Handlebars();
 const template = H.compile(readSystem('templates/v2/shinobi-sheet.hbs'));

 const makeKunai = equipped => ({
  id: 'kunai1',
  name: 'Kunai',
  type: 'weapon',
  img: 'icons/weapons/daggers/dagger-kunai.webp',
  actor: null,
  flags: {},
  system: {
   category: 'weapons',
   contentId: 'sns:equipment:kunai',
   equipped,
   quantity: 4,
   compartments: 0.5,
   containerId: 'bolsa1',
   tags: ['Leve', 'Arremessável'],
   description: '<p>Arma ninja versátil.</p>',
   details: { attackMode: 'Corpo a corpo e à distância', damage: '1d6', range: '9 m', ccAttribute: 'Padrão (Força)' },
   source: { id: 'Básico', edition: '4.1b', pages: '128' }
  }
 });

 const makeActor = equipped => {
  const actor = {
   id: 'a1',
   uuid: 'Actor.a1',
   name: 'Ayato',
   type: 'shinobi',
   img: 'ayato.webp',
   isOwner: true,
   flags: {},
   system: {
    nc: 4,
    phase: 'evolution',
    identity: { origin: 'Folha', rank: 'Genin', clan: '', village: 'Folha', gender: '', age: '', size: 'Médio', hand: 'Destro', nature: 'Fogo', nature2: '', tendency: '', languages: '', senses: '' },
    attributes: { for: 2, des: 3, vig: 2, int: 1, per: 2, ess: 2, sab: 1, car: 1, agr: 1 },
    bases: { cc: 3, cd: 3, esq: 3, lm: 3 },
    resources: { vitality: { value: 34, temp: 0 }, chakra: { value: 21 } },
    skills: {},
    modifiers: {},
    finances: { ryo: 300 },
    budgets: { powersSpent: 0, grants: [] },
    biography: { appearance: '', history: '', personality: '', allies: '', notes: '' },
    movement: { available: null },
    social: { yin: null, yang: null },
    traits: [],
    specialResources: [],
    activeAptitudes: [],
    damageState: { hardness: 0, hardnessSource: '', armorPools: [] }
   },
   items: []
  };
  const bag = { id: 'bolsa1', name: 'Bolsa Tática', type: 'container', img: 'bag.webp', actor, flags: {}, system: { category: 'containers', equipped: true, quantity: 1, compartments: 0, containerId: '', tags: [], details: {}, source: {} } };
  const kunai = makeKunai(equipped);
  kunai.actor = actor;
  actor.items = [bag, kunai];
  actor.items.get = id => actor.items.find(i => i.id === id);
  return actor;
 };

 const readyCtx = enrichShinobiV2Context(sheetView(makeActor(true), { activeTab: 'actions', actionTab: 'encounter', editable: true, stowedWeaponsOpen: false }), makeActor(true), { mode: 'light', country: 'auto', globalChrome: false });
 const readyHtml = template(readyCtx);
 assert.equal((readyHtml.match(/data-weapon-mode="cc"/g) ?? []).length, 1);
 assert.equal((readyHtml.match(/data-weapon-mode="cd"/g) ?? []).length, 1);
 assert.match(readyHtml, /Corpo a corpo/);
 assert.match(readyHtml, /À distância/);
 assert.match(readyHtml, /data-action="sheetDamage"[^>]*data-grade="1"/);
 assert.match(readyHtml, /data-action="sheetDamage"[^>]*data-grade="4"/);
 assert.match(readyHtml, /data-action="shareItem"/);
 assert.match(readyHtml, /data-action="toggleEquipped"[^>]*data-action-equip="guardar"/);

 const stowedActor = makeActor(false);
 const stowedCtx = enrichShinobiV2Context(sheetView(stowedActor, { activeTab: 'actions', actionTab: 'encounter', editable: true, stowedWeaponsOpen: false }), stowedActor, { mode: 'dark', country: 'sand', globalChrome: false });
 assert.equal(stowedCtx.stowedWeapons.length, 1);
 assert.equal(stowedCtx.v2UnifiedWeapons.length, 1);
 assert.equal(stowedCtx.v2UnifiedWeapons[0].stowed, true);
 assert.equal(stowedCtx.v2UnifiedWeapons[0].quantity, 4);
 assert.equal(stowedCtx.v2UnifiedWeapons[0].containerId, 'bolsa1');
 assert.equal(stowedCtx.v2UnifiedWeapons[0].containerName, 'Bolsa Tática');

 const stowedHtml = template(stowedCtx);
 assert.doesNotMatch(stowedHtml, /<details class="sns-v2-stowed[^"]*" data-stowed-weapons/);
 assert.match(stowedHtml, /sns-v2-strike-card strike is-stowed/);
 assert.doesNotMatch(stowedHtml, /data-weapon-mode=/);
 assert.match(stowedHtml, /data-action="toggleEquipped"[^>]*data-action-equip="sacar"/);
 assert.match(stowedHtml, /Bolsa Tática/);
});

test('Todos os 7 tipos de atores de apoio e fichas de item/efeito V2 renderizam sem erros', () => {
 const H = createV2Handlebars();
 const supportTpl = H.compile(readSystem('templates/v2/supporting-actor.hbs'));
 const itemTpl = H.compile(readSystem('templates/v2/reference-item.hbs'));
 const effectTpl = H.compile(readSystem('templates/v2/effect-item.hbs'));

 for (const type of Object.keys(ACTOR_PROFILES)) {
  const ctx = enrichSupportingV2Context({
   type,
   actor: { name: `Ator ${type}`, img: 'actor.webp', uuid: `Actor.${type}` },
   profile: ACTOR_PROFILES[type],
   source: { nc: 5, details: { village: 'Kiri', funds: 120 }, resources: { vitality: { value: 20, max: 20 }, chakra: { value: 10, baseMax: 10 } }, stats: { cc: 4, cd: 3, esq: 4, lm: 4, initiative: 2, movement: 9 }, tags: [], source: {} },
   editable: true,
   isGM: true,
   isCombatStatblock: ['npc', 'companion'].includes(type),
   isParty: type === 'party',
   isLoot: type === 'loot',
   isHazard: type === 'hazard',
   isVehicle: type === 'vehicle',
   isSquad: type === 'squad',
   isCompanion: type === 'companion',
   details: type !== 'loot',
   inventory: type === 'loot',
   hasFunds: ['party', 'loot'].includes(type),
   resources: [
    { key: 'vitality', isVitality: true, label: 'Vitalidade', value: 20, inputMax: 20, maxField: 'max', meter: { max: 20, value: 20, percent: 100, state: 'full' } },
    { key: 'chakra', isChakra: true, label: 'Chakra', value: 10, inputMax: 10, maxField: 'baseMax', meter: { max: 10, value: 10, percent: 100, state: 'full' } }
   ],
   defenseGroups: [],
   groups: [],
   statblockGroups: [],
   statblockCombat: [],
   statblockAttributes: [],
   recordedSkills: [],
   statblockJutsus: [],
   members: [],
   partySummary: { count: 0, funds: 0, wealth: 0, languages: [], skills: [], knowledge: [] },
   inventorySummary: { count: 0, compartments: 0 }
  }, { type, system: { details: { village: 'Kiri' } } });
  const html = supportTpl(ctx);
  assert.match(html, new RegExp(`family-${type}`));
 }

 const weaponHtml = itemTpl(enrichItemV2Context({
  item: { uuid: 'Item.w1', name: 'Katana', type: 'weapon' },
  displayImage: 'katana.webp',
  profile: ITEM_PROFILES.weapon,
  source: { level: 1, quantity: 1, equipped: false, tags: [], details: {}, source: {} },
  editable: true,
  hasActor: true,
  showSidebar: true,
  showSidebarActions: true,
  equipmentControl: { status: 'Guardada', action: 'Sacar', icon: 'fa-hand-fist' },
  description: true,
  tabs: [{ id: 'description', label: 'Descrição', active: true }]
 }, { type: 'weapon', actor: {} }));
 assert.match(weaponHtml, /Guardada[\s\S]*Sacar/);

 const armorHtml = itemTpl(enrichItemV2Context({
  item: { uuid: 'Item.a1', name: 'Colete Chūnin', type: 'armor' },
  displayImage: 'armor.webp',
  profile: ITEM_PROFILES.armor,
  source: { level: 1, quantity: 1, equipped: true, tags: [], details: {}, source: {} },
  editable: true,
  hasActor: true,
  showSidebar: true,
  showSidebarActions: true,
  equipmentControl: { status: 'Vestida', action: 'Retirar', icon: 'fa-box-archive' },
  description: true,
  tabs: [{ id: 'description', label: 'Descrição', active: true }]
 }, { type: 'armor', actor: {} }));
 assert.match(armorHtml, /Vestida[\s\S]*Retirar/);

 const consumableHtml = itemTpl(enrichItemV2Context({
  item: { uuid: 'Item.c1', name: 'Pílula do Soldado', type: 'consumable' },
  displayImage: 'pill.webp',
  profile: ITEM_PROFILES.consumable,
  source: { level: 1, quantity: 3, tags: [], details: {}, source: {} },
  editable: true,
  hasActor: true,
  showSidebar: true,
  showSidebarActions: true,
  description: true,
  tabs: [{ id: 'description', label: 'Descrição', active: true }]
 }, { type: 'consumable', actor: {} }));
 assert.match(consumableHtml, /data-action="consumeItem"[^>]*>[\s\S]*Usar \(×3\)/);

 const jutsuHtml = itemTpl(enrichItemV2Context({
  item: { uuid: 'Item.j1', name: 'Katon: Gōkakyū', type: 'jutsu' },
  displayImage: 'katon.webp',
  profile: ITEM_PROFILES.jutsu,
  source: { level: 2, tags: [], details: { chakraCost: '3', action: 'Padrão', range: 'Cone 6 m', damage: '6' }, source: {} },
  isJutsu: true,
  canCastJutsu: true,
  editable: true,
  hasActor: true,
  showSidebar: true,
  showSidebarActions: true,
  sidebarFacts: [{ label: 'Chakra', value: '3' }, { label: 'Ação', value: 'Padrão' }, { label: 'Alcance', value: 'Cone 6 m' }],
  description: true,
  tabs: [{ id: 'description', label: 'Descrição', active: true }]
 }, { type: 'jutsu', actor: {} }));
 assert.match(jutsuHtml, /Custo[\s\S]*3[\s\S]*Execução[\s\S]*Padrão/);

 const effectHtml = effectTpl(enrichEffectV2Context({
  item: { name: 'Fūin Ativo', img: 'seal.webp', uuid: 'Item.e1' },
  source: { description: '<p>Selamento</p>', personalNotes: '' },
  record: { active: true, origin: 'Selamento', duration: '3 turnos' },
  durationLabel: '3 turnos',
  canEnd: true,
  editable: true,
  isGM: true,
  rules: []
 }, { type: 'effect', actor: {} }));
 assert.match(effectHtml, /sns-effect-end[\s\S]*Encerrar/);
});

test('Polimento PJ Shinobi e Itens V2: selo shinobi ativo, cabeçalhos sem toolbar e Tema V2 na Bio/janela', () => {
 assert.doesNotMatch(readSystem('templates/v2/partials/header.hbs'), /theme-toolbar\.hbs/);
 assert.doesNotMatch(readSystem('templates/v2/reference-item.hbs'), /theme-toolbar\.hbs/);
 assert.doesNotMatch(readSystem('templates/v2/effect-item.hbs'), /theme-toolbar\.hbs/);
 assert.doesNotMatch(readSystem('templates/v2/supporting-actor.hbs'), /theme-toolbar\.hbs|fa-dice-d8/);
 assert.doesNotMatch(readSystem('templates/v2/partials/support-sidebar.hbs'), /fa-dice-d8|sns-v2-support-portrait/);
 assert.match(readSystem('templates/v2/supporting-actor.hbs'), /npc-statblock-header[\s\S]*v2SupportPortrait[\s\S]*npc-edit-header[\s\S]*v2SupportPortrait/);
 assert.doesNotMatch(readSystem('templates/v2/tabs/bio.hbs'), /sns-v2-appearance-card|theme-toolbar\.hbs/);
 assert.match(readSystem('scripts/v2/chrome.mjs'), /renderDocumentSheetConfig[\s\S]*openV2ThemeDialog/);
 assert.match(readSystem('scripts/v2/theme-dialog.mjs'), /openV2ThemeDialog/);
 for (const clsFile of ['shinobi-sheet-v2.mjs', 'item-sheet-v2.mjs', 'supporting-sheet-v2.mjs', 'effect-item-sheet-v2.mjs']) {
  assert.match(readSystem(`scripts/v2/${clsFile}`), /V2_THEME_WINDOW_CONTROL/);
 }
});

test('Polimento Live Foundry: País do Relâmpago, cama Descansar, Deslocamento agrupado, ícones do chat e confirmação de jutsu no chat', async () => {
 assert.match(V2_COUNTRIES.cloud.label, /País do Relâmpago/);
 assert.equal(resolveVillageProfile('País do Relâmpago').country, 'cloud');
 assert.match(readSystem('templates/v2/partials/scroll-sidebar.hbs'), /data-action="restActor"[\s\S]*fa-bed/);
 assert.match(readSystem('templates/tabs/character.hbs'), /sns-heading-controls[\s\S]*resetMovement[\s\S]*editAuxiliary/);
 assert.match(readSystem('styles/v2-foundry-theme.css'), /:not\(\.icon\):not\(\.ui-control\):not\(\[class\*="fa-"\]\):not\(\.jump-to-bottom\)/);
 assert.match(readSystem('styles/v2-foundry-theme.css'), /#pause::before[\s\S]*hakke-seal\.svg/);
 assert.doesNotMatch(readSystem('styles/v2-fade.css'), /snsV2VillageFade/);

 const jutsuUseJs = readSystem('scripts/jutsu-use.mjs');
 assert.doesNotMatch(jutsuUseJs, /DialogV2\.confirm/);
 assert.match(jutsuUseJs, /export async function confirmPendingNoRollJutsu/);
 assert.match(jutsuUseJs, /export function decoratePendingNoRollJutsu/);
 assert.match(readSystem('scripts/module/chat-message/card-router.mjs'), /decoratePendingNoRollJutsu/);
});

test('Polimento UX e Otimizações: roll-privacy amarelo/vermelho, colapso 40px, remoção de ITEM 1 e otimizações leves', () => {
 const foundryCss = readSystem('styles/v2-foundry-theme.css');
 assert.match(foundryCss, /button\.ui-control\[aria-pressed="true"\][\s\S]*?#dfb446[\s\S]*?#6b1109/);

 const chromeCss = readSystem('styles/v2-chrome.css');
 assert.match(chromeCss, /--header-height:\s*40px/);
 assert.match(chromeCss, /\.application\.sns-v2-app\.minimizing[\s\S]*overflow:\s*hidden\s*!important/);
 assert.match(chromeCss, /\.application\.sns-v2-app\.minimized \.window-content[\s\S]*display:\s*none\s*!important/);

 const itemSheetJs = readSystem('scripts/item-sheet.mjs');
 assert.match(itemSheetJs, /showLevel:!this\.item\.system\.contentId\?\.startsWith\('sns:legado:'\)&&\(this\.item\.type==='power'\|\|\(isJutsu&&!hasActor\)\)/);
 assert.match(readSystem('templates/reference-item.hbs'), /\{\{#if showLevel\}\}<span class="level">/);

 assert.doesNotMatch(readSystem('styles/v2-fade.css'), /@keyframes snsV2MistDrift|animation:/);
 assert.match(readSystem('templates/v2/shinobi-sheet.hbs'), /\{\{#if \(snsIsTab activeTab "actions"\)\}\}/);
 assert.match(readSystem('templates/v2/shinobi-sheet.hbs'), /v2\/tabs\/character\.hbs/);
 assert.match(readSystem('templates/v2/partials/scroll-sidebar.hbs'), /sns-v2-scroll-speed[\s\S]*resetMovement[\s\S]*editAuxiliary/);
 assert.match(readSystem('templates/v2/tabs/character.hbs'), /sns-v2-inline-bar[\s\S]*identity-records/);
 assert.doesNotMatch(readSystem('templates/v2/tabs/character.hbs'), /resetMovement/);
 const relCfg = JSON.parse(fs.readFileSync(new URL('../release.config.json', import.meta.url), 'utf8'));
 assert.equal(relCfg.version, '1.2.0');
 assert.equal(relCfg.tag, 'v1.2.0');
 assert.match(readSystem('scripts/v2/chrome.mjs'), /export function applyV2HudTheme/);
});
