import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.game = { user: { id: 'gm1', isGM: true } };

const SYS_ROOT = path.resolve(import.meta.dirname, '../src/system/sns-v14-dev');

const { parseDeltaInput, wrapChatTables, inlineItemSummary } = await import(
  '../src/system/sns-v14-dev/scripts/module/actor/sheet-enhancements.mjs'
);
const { CONDITION_STATUSES } = await import(
  '../src/system/sns-v14-dev/data/condition-statuses.mjs'
);
const { getEffectsForActor } = await import(
  '../src/system/sns-v14-dev/scripts/module/hud/effects-panel.mjs'
);
const { itemChatCard } = await import(
  '../src/system/sns-v14-dev/scripts/item-chat.mjs'
);
const {
  resolveDroppedItemDocument,
  applyDroppedItemToToken,
  findTokenAtCanvasPoint
} = await import(
  '../src/system/sns-v14-dev/scripts/module/compendium-browser/canvas-drop.mjs'
);

test('sidebar PJ remove barras e botões +/-, inventário remove duplicidade e nenhum template usa botão >', () => {
  const sidebar = fs.readFileSync(path.join(SYS_ROOT, 'templates/partials/sidebar.hbs'), 'utf8');
  assert.doesNotMatch(sidebar, /sns-resource-bar/);
  assert.doesNotMatch(sidebar, /sns-resource-adjust/);
  assert.match(sidebar, /data-allow-delta="true"/);

  const inventory = fs.readFileSync(path.join(SYS_ROOT, 'templates/tabs/inventory.hbs'), 'utf8');
  assert.doesNotMatch(inventory, /currency-note/);

  for (const rel of [
    'templates/tabs/actions.hbs',
    'templates/tabs/jutsus.hbs',
    'templates/tabs/features.hbs',
    'templates/supporting-actor.hbs',
    'templates/catalog.hbs'
  ]) {
    const hbs = fs.readFileSync(path.join(SYS_ROOT, rel), 'utf8');
    assert.doesNotMatch(hbs, /sns-inline-expand/, `${rel} ainda contém botão >`);
  }

  const advCss = fs.readFileSync(path.join(SYS_ROOT, 'styles/advanced.css'), 'utf8');
  const polishCss = fs.readFileSync(path.join(SYS_ROOT, 'styles/pf2e-sheet-polish.css'), 'utf8');
  assert.match(advCss + '\n' + polishCss, /\.catalog-preview-drawer[^}]*grid-column:\s*1\s*\/\s*-1/);
});

test('parseDeltaInput suporta deltas +X/-X, absolutos, mínimos e vazios', () => {
  assert.equal(parseDeltaInput('+5', 20), 25);
  assert.equal(parseDeltaInput('-8', 20), 12);
  assert.equal(parseDeltaInput('-30', 10, { min: 0 }), 0);
  assert.equal(parseDeltaInput('42', 10), 42);
  assert.equal(parseDeltaInput('', 10, { nullable: true }), null);
  assert.equal(parseDeltaInput('', 10, { min: 0, nullable: false }), 0);
});

test('CONDITION_STATUSES e getEffectsForActor usam ícones webp distintos sem repetir imagem padrão', () => {
  const imgs = CONDITION_STATUSES.map(c => c.img);
  assert.equal(imgs.length, 29);
  assert.equal(new Set(imgs).size, 29);
  assert.ok(imgs.every(p => p.endsWith('.webp')));

  const actor = {
    id: 'a1',
    uuid: 'Actor.a1',
    name: 'Sasuke',
    isOwner: true,
    flags: { 'sns-v14-dev': {} },
    items: [
      { id: 'c1', name: 'Amedrontado', type: 'condition', img: 'icons/svg/terror.svg', system: { contentId: 'sns:condition:amedrontado', appliedCondition: { active: true } } },
      { id: 'c2', name: 'Atordoado', type: 'condition', img: 'icons/svg/daze.svg', system: { contentId: 'sns:condition:atordoado', appliedCondition: { active: true } } },
      { id: 'c3', name: 'Cego', type: 'condition', img: 'icons/svg/blind.svg', system: { contentId: 'sns:condition:cego', appliedCondition: { active: true } } }
    ]
  };
  const hud = getEffectsForActor(actor);
  assert.equal(hud.length, 3);
  assert.equal(new Set(hud.map(h => h.img)).size, 3);
  assert.ok(hud.every(h => h.img.includes('/icons/conditions/') && h.img.endsWith('.webp')));
});

test('wrapChatTables e itemChatCard envolvem tabelas sem quebrar estrutura no chat e inlineItemSummary preserva HTML rico', () => {
  const rawTable = '<p>Texto</p><table><thead><tr><th>Nome</th><th>Preço</th></tr></thead><tbody><tr><td>Arco Composto</td><td>100 Ryo</td></tr></tbody></table>';
  const wrapped = wrapChatTables(rawTable);
  assert.match(wrapped, /class="sns-chat-table-wrap"/);
  assert.equal(wrapChatTables(wrapped), wrapped);

  const item = {
    name: 'Arco Composto / Longo',
    type: 'weapon',
    img: 'icons/svg/sword.svg',
    system: {
      contentId: 'sns:equipment:arco-composto-longo',
      description: rawTable,
      source: { id: 'Livro Básico', pages: '130, 139' },
      details: { damage: '+3', range: '10m + 2m x Des' },
      compartments: 1,
      quantity: 1,
      tags: []
    }
  };
  const card = itemChatCard(item);
  assert.match(card, /sns-chat-table-wrap/);
  assert.match(card, /Arco Composto/);
  assert.match(card, /sns-card-footer/);

  const summary = inlineItemSummary(item);
  assert.match(summary.descriptionHtml, /sns-chat-table-wrap/);
  assert.equal(summary.hasDescription, true);
});

test('drop de itens físicos no canvas encontra token e adiciona/encaminha item sem descartar', async () => {
  const created = [];
  const token = {
    visible: true,
    document: { x: 100, y: 100, width: 1, height: 1, elevation: 0, sort: 0 },
    actor: {
      name: 'Naruto',
      type: 'shinobi',
      isOwner: true,
      async createEmbeddedDocuments(kind, docs) {
        created.push({ kind, docs });
        return docs;
      }
    }
  };
  globalThis.canvas = { scene: { grid: { size: 100 } }, tokens: { placeables: [token] } };

  const found = findTokenAtCanvasPoint(140, 140);
  assert.equal(found, token);

  const kunai = { name: 'Kunai', type: 'weapon', img: 'icons/svg/sword.svg', system: { contentId: 'sns:equipment:kunai' } };
  const ok = await applyDroppedItemToToken(kunai, token);
  assert.equal(ok, true);
  assert.equal(created.length, 1);
  assert.equal(created[0].docs[0].name, 'Kunai');

  const d115 = await resolveDroppedItemDocument({ uuid: 'sns-d115:nao-existe' });
  assert.equal(d115, null);
});

const {
  adjustActorRyo,
  setActorRyo,
  sellInventoryItem,
  sellAllTreasureItems
} = await import('../src/system/sns-v14-dev/scripts/module/item/inventory-service.mjs');

function makeRyoActor(initialRyo, items = []) {
  const actor = {
    id: 'shin1',
    name: 'Shikamaru',
    type: 'shinobi',
    isOwner: true,
    system: { finances: { ryo: initialRyo } },
    items: Object.assign([...items], {
      get: id => actor.items.find(i => i.id === id) ?? null
    }),
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let cur = actor;
        for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
        cur[parts.at(-1)] = v;
      }
    }
  };
  for (const item of actor.items) {
    item.actor = actor;
    item.update = async patch => {
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let cur = item;
        for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
        cur[parts.at(-1)] = v;
      }
    };
    item.delete = async () => {
      const i = actor.items.indexOf(item);
      if (i >= 0) actor.items.splice(i, 1);
    };
  }
  return actor;
}

test('adjustActorRyo, setActorRyo, sellInventoryItem e sellAllTreasureItems gerenciam economia do jogador', async () => {
  const treasure = { id: 'tr1', name: 'Pergaminho Antigo', type: 'treasure', system: { category: 'treasures', quantity: 2, price: 80, details: { price: '80 Ryo' } } };
  const kunai = { id: 'kn1', name: 'Kunai', type: 'weapon', system: { category: 'weapons', quantity: 3, price: 20, details: { price: '20 Ryo' } } };
  const actor = makeRyoActor(null, [treasure, kunai]);

  const added = await adjustActorRyo(actor, 50);
  assert.equal(added.after, 50);
  assert.equal(actor.system.finances.ryo, 50);
  const removed = await adjustActorRyo(actor, -15);
  assert.equal(removed.after, 35);
  await assert.rejects(() => adjustActorRyo(actor, -100), /insuficiente/i);

  assert.equal(await setActorRyo(actor, 120), 120);
  assert.equal(actor.system.finances.ryo, 120);

  // Vende 1 kunai a 50% de 20 = +10 Ryo, restam 2 kunais
  const soldKunai = await sellInventoryItem(actor, 'kn1', { quantity: 1, ratio: 0.5 });
  assert.equal(soldKunai.payout, 10);
  assert.equal(actor.system.finances.ryo, 130);
  assert.equal(kunai.system.quantity, 2);

  // Vende todos os tesouros a 100% (2 * 80 = +160 Ryo)
  const soldAll = await sellAllTreasureItems(actor, { ratio: 1 });
  assert.equal(soldAll.count, 2);
  assert.equal(soldAll.totalPayout, 160);
  assert.equal(actor.system.finances.ryo, 290);
  assert.equal(actor.items.get('tr1'), null);
});

test('templates e estilos aplicam fidelidade PF2e (ryo para jogadores, actions sem técnicas duplicadas, frame-elegant e suportes)', () => {
  const sysJson = JSON.parse(fs.readFileSync(path.join(SYS_ROOT, 'system.json'), 'utf8'));
  assert.ok(!sysJson.documentTypes.Actor.shinobi.gmOnlyFields.includes('finances.ryo'));
  assert.ok(sysJson.styles.includes('styles/pf2e-design-system.css'));

  const inv = fs.readFileSync(path.join(SYS_ROOT, 'templates/tabs/inventory.hbs'), 'utf8');
  for (const action of ['addRyo', 'removeRyo', 'sellAllTreasure', 'editMoney']) {
    assert.match(inv, new RegExp(`data-action="${action}"`), `inventory.hbs missing ${action}`);
  }
  assert.doesNotMatch(inv, /currency-note/);

  const actions = fs.readFileSync(path.join(SYS_ROOT, 'templates/tabs/actions.hbs'), 'utf8');
  assert.match(actions, /<details class="sns-stowed-weapons" data-stowed-weapons/);
  assert.match(actions, /{{#each readyWeapons}}/);
  assert.match(actions, /{{#each stowedWeapons}}/);
  assert.match(actions, /data-action-equip="guardar"/);
  assert.match(actions, /data-action-equip="sacar"/);
  assert.match(actions, /strikes-list/);
  assert.match(actions, /Sacar/);
  assert.doesNotMatch(actions, /techniqueEntries/);

  const sup = fs.readFileSync(path.join(SYS_ROOT, 'templates/supporting-actor.hbs'), 'utf8');
  assert.match(sup, /data-action="addFunds"/);
  assert.match(sup, /data-action="removeFunds"/);

  const pfCss = fs.readFileSync(path.join(SYS_ROOT, 'styles/pf2e-design-system.css'), 'utf8');
  assert.match(pfCss, /frame-elegant\.svg/);
  assert.match(pfCss, /--sns-rule-grad/);
  assert.match(pfCss, /\.minimized\s*>\s*\.window-content/);
  assert.match(pfCss, /snsChakraPulse/);
  assert.match(pfCss, /header\.sheet-header\s+input\[name="name"\][\s\S]*?#fff8eb/);

  const ch = fs.readFileSync(path.join(SYS_ROOT, 'templates/tabs/character.hbs'), 'utf8');
  assert.doesNotMatch(ch, /Evolução do personagem/);
  assert.doesNotMatch(ch, /nature-row/);
  assert.ok(ch.indexOf('Naturezas de chakra') < ch.indexOf('Deslocamento') && ch.indexOf('Deslocamento') < ch.indexOf('Idiomas'));

  const strikeControlsBlock = actions.match(/class="strike-controls">[\s\S]*?<\/div>/)?.[0] ?? '';
  assert.doesNotMatch(strikeControlsBlock, /data-action="editEntry"/);
  assert.match(actions, /class="sns-strike-mode-label">{{label}}/);
  assert.match(actions, /aria-label="Ataque {{label}} de {{\.\.\/name}} {{display}}"/);
  assert.match(actions, />Ataque {{display}}<\/button>/);
  assert.match(inv, /is-container/);
  assert.match(inv, /data-container-eject/);

  const refItem = fs.readFileSync(path.join(SYS_ROOT, 'templates/reference-item.hbs'), 'utf8');
  assert.match(refItem, /{{#if equipmentControl}}[\s\S]*?data-action="toggleEquipment"/);
  assert.doesNotMatch(refItem, /name="system\.equipped"/);
  assert.match(refItem, /class="nerd-details"/);
  assert.match(refItem, /data-action="copyUuid"/);
  assert.match(refItem, /class="create-rule-element"/);
  assert.match(refItem, /name="system\.details\.powerCost"/);
});

const { powerInvestment } = await import('../src/system/sns-v14-dev/scripts/power-investment.mjs');

test('powerInvestment contabiliza custo em PP configurado pelo mestre em clan/hijutsu/feature e permite 0 PP gratuito', () => {
  const samurai = { id: 'f1', name: 'Samurai', type: 'background', system: { details: { powerCost: 2 } } };
  const jinchuurikiPaid = { id: 'f2', name: 'Jinchuuriki', type: 'clan', system: { details: { powerCost: 3 } } };
  const jinchuurikiFree = { id: 'f2', name: 'Jinchuuriki', type: 'clan', system: { details: { powerCost: 3 } }, flags: { 'sns-v14-dev': { acquisition: { mode: 'manual', cost: 0, gmFree: true, authorizedBy: 'gm', reason: 'Concessão narrativa' } } } };
  const plainClan = { id: 'f3', name: 'Clã Comum', type: 'clan', system: { details: {} } };

  const paidResult = powerInvestment([samurai, jinchuurikiPaid]);
  assert.equal(paidResult.featureSpent, 5);
  assert.equal(paidResult.spent, 5);

  const mixedResult = powerInvestment([samurai, jinchuurikiFree, plainClan]);
  assert.equal(mixedResult.featureSpent, 2);
  assert.equal(mixedResult.spent, 2);
});

test('compêndios embutidos carregam no SnsCatalog sem o módulo sns-conteudo-dev e deduplicam se o módulo coexistir', async () => {
  const { BASIC_PACK, LIBRARY_URL, isAcquisitionPack } = await import(
    '../src/system/sns-v14-dev/scripts/canonical-content.mjs'
  );
  assert.equal(BASIC_PACK, 'sns-v14-dev.basico');
  assert.equal(LIBRARY_URL, 'systems/sns-v14-dev/content/basico-canonico-v1.json');

  const basico = { collection: 'sns-v14-dev.basico', metadata: { name: 'basico' } };
  const legacyBasico = { collection: 'sns-conteudo-dev.basico', metadata: { name: 'basico' } };
  const oldPacks = globalThis.game.packs;
  globalThis.game.packs = new Map([[basico.collection, basico], [legacyBasico.collection, legacyBasico]]);
  try {
    assert.equal(isAcquisitionPack(basico), true);
    assert.equal(isAcquisitionPack(legacyBasico), false);
  } finally {
    globalThis.game.packs = oldPacks;
  }

  const bestiarioAnime = JSON.parse(
    fs.readFileSync(path.join(SYS_ROOT, 'content/bestiario-anime-v1.json'), 'utf8')
  );
  const serialized = JSON.stringify(bestiarioAnime);
  assert.doesNotMatch(serialized, /modules\/sns-conteudo-dev/);
  assert.match(serialized, /systems\/sns-v14-dev\/assets\/bestiario\//);
});
