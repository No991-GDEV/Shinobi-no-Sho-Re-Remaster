import test from 'node:test';
import assert from 'node:assert/strict';

const chatCreated = [];
let worldSettings = {
  worldSchemaVersion: 0,
  defenseFlowMode: 'post-roll'
};

globalThis.Hooks = {
  on() {},
  once() {}
};

globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
  },
  documents: {
    ChatMessage: {
      async create(data) {
        chatCreated.push(data);
        return { id: 'mig-' + chatCreated.length, ...data };
      }
    }
  }
};

function makeItem(id, name, rules) {
  const sys = rules === undefined ? { level: 1 } : { level: 1, rules };
  return {
    id,
    name,
    type: 'jutsu',
    system: sys,
    async update(patch) {
      if (Object.hasOwn(patch, 'system.rules')) this.system.rules = patch['system.rules'];
      if (Object.hasOwn(patch, 'system.containerId')) this.system.containerId = patch['system.containerId'];
      if (Object.hasOwn(patch, 'system.collapsed')) this.system.collapsed = patch['system.collapsed'];
    }
  };
}

function makeActor(id, name, type, schemaVersion, items = []) {
  const itemList = Object.assign([...items], {
    get: itemId => itemList.find(i => i.id === itemId) ?? null
  });
  return {
    id,
    name,
    type,
    system: { schemaVersion },
    items: itemList,
    async update(patch) {
      if (Object.hasOwn(patch, 'system.schemaVersion')) this.system.schemaVersion = patch['system.schemaVersion'];
      if (Object.hasOwn(patch, 'system.lootSheetType')) this.system.lootSheetType = patch['system.lootSheetType'];
      if (Object.hasOwn(patch, 'system.priceModifier')) this.system.priceModifier = patch['system.priceModifier'];
    },
    async updateEmbeddedDocuments(docType, updates) {
      assert.equal(docType, 'Item');
      for (const u of updates) {
        const found = itemList.find(i => i.id === u._id);
        if (!found) continue;
        if (Object.hasOwn(u, 'system.rules')) found.system.rules = u['system.rules'];
        if (Object.hasOwn(u, 'system.containerId')) found.system.containerId = u['system.containerId'];
        if (Object.hasOwn(u, 'system.collapsed')) found.system.collapsed = u['system.collapsed'];
      }
    }
  };
}

globalThis.game = {
  user: { id: 'u-gm', isGM: true },
  users: [{ id: 'u-gm', isGM: true }],
  actors: [],
  items: [],
  scenes: [],
  settings: {
    get(ns, key) {
      return ns === 'sns-v14-dev' ? worldSettings[key] : undefined;
    },
    async set(ns, key, value) {
      if (ns === 'sns-v14-dev') worldSettings[key] = value;
    }
  }
};

const { runWorldMigrations, CURRENT_SCHEMA_VERSION } = await import(
  '../src/system/sns-v14-dev/scripts/module/migration/runner.mjs'
);

test('MigrationRunner grava versão atual silenciosamente em mundo novo vazio', async () => {
  chatCreated.length = 0;
  worldSettings = { worldSchemaVersion: 0, defenseFlowMode: 'pre-roll' };
  globalThis.game.actors = [];
  globalThis.game.items = [];
  globalThis.game.scenes = [];

  const report = await runWorldMigrations();
  assert.equal(report.emptyWorld, true);
  assert.equal(report.actorsUpdated, 0);
  assert.equal(report.itemsUpdated, 0);
  assert.equal(worldSettings.worldSchemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(chatCreated.length, 0);
});

test('MigrationRunner migra atores, itens soltos/embutidos e tokens desvinculados com idempotência', async () => {
  chatCreated.length = 0;
  worldSettings = { worldSchemaVersion: 0, defenseFlowMode: 'invalid-mode' };

  const legacyEmbedded = makeItem('emb-1', 'Katon antigo');
  const legacyActor = makeActor('a-1', 'Naruto Legado', 'shinobi', 1, [legacyEmbedded]);
  const lootActor = makeActor('l-1', 'Baú Legado', 'loot', 3, []);
  const worldItem = makeItem('wi-1', 'Item de Mundo Legado');
  const unlinkedItem = makeItem('tok-i1', 'Taijutsu Capanga');
  const unlinkedActor = makeActor('tok-a1', 'Capanga de Cena', 'npc', 1, [unlinkedItem]);

  globalThis.game.actors = [legacyActor, lootActor];
  globalThis.game.items = [worldItem];
  globalThis.game.scenes = [
    {
      tokens: [
        { actorLink: false, actor: unlinkedActor },
        { actorLink: true, actor: legacyActor }
      ]
    }
  ];

  const first = await runWorldMigrations();
  assert.equal(first.errors.length, 0);
  assert.equal(first.actorsUpdated, 2);
  assert.equal(first.itemsUpdated, 3);
  assert.equal(first.tokensUpdated, 1);
  assert.equal(legacyActor.system.schemaVersion, 4);
  assert.equal(lootActor.system.schemaVersion, 4);
  assert.equal(lootActor.system.lootSheetType, 'loot');
  assert.equal(lootActor.system.priceModifier, 100);
  assert.equal(unlinkedActor.system.schemaVersion, 4);
  assert.deepEqual(legacyEmbedded.system.rules, []);
  assert.equal(legacyEmbedded.system.containerId, '');
  assert.equal(legacyEmbedded.system.collapsed, false);
  assert.deepEqual(worldItem.system.rules, []);
  assert.equal(worldItem.system.containerId, '');
  assert.deepEqual(unlinkedItem.system.rules, []);
  assert.equal(worldSettings.defenseFlowMode, 'pre-roll');
  assert.equal(worldSettings.worldSchemaVersion, 4);
  assert.equal(chatCreated.length, 1);
  assert.deepEqual(chatCreated[0].whisper, ['u-gm']);

  // Segunda execução (forçada) deve ser 100% idempotente
  const second = await runWorldMigrations({ force: true, silent: true });
  assert.equal(second.actorsUpdated, 0);
  assert.equal(second.itemsUpdated, 0);
  assert.equal(second.tokensUpdated, 0);
  assert.equal(second.errors.length, 0);
});
