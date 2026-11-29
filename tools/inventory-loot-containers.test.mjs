import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.foundry = {
  documents: {
    ChatMessage: {
      getSpeaker: ({ actor } = {}) => ({ actor: actor?.id ?? '', alias: actor?.name ?? '' }),
      create: async data => data
    }
  }
};
globalThis.game = {
  user: { id: 'u-gm', isGM: true },
  users: { activeGM: { id: 'u-gm' } },
  settings: { get: () => 'public' }
};

const {
  computeInventoryLoad,
  buildInventoryTree,
  moveItemToContainer,
  transferInventoryItem,
  purchaseLootItem,
  lootAllItems
} = await import('../src/system/sns-v14-dev/scripts/module/item/inventory-service.mjs');

function makeActor(id, type, ryoOrFunds, items = []) {
  const store = [...items];
  const actor = {
    id,
    uuid: 'Actor.' + id,
    name: id,
    type,
    isOwner: true,
    system:
      type === 'shinobi'
        ? { finances: { ryo: ryoOrFunds } }
        : { details: { funds: ryoOrFunds }, lootSheetType: 'loot', priceModifier: 100 },
    items: Object.assign(store, {
      get: itemId => store.find(i => i.id === itemId) ?? null
    }),
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let cur = this;
        for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
        cur[parts.at(-1)] = v;
      }
    },
    async createEmbeddedDocuments(_doc, docs) {
      const created = docs.map((d, idx) => {
        const cloned = structuredClone(d);
        cloned.id = cloned._id ?? `created-${store.length + idx + 1}`;
        cloned.uuid = `${actor.uuid}.Item.${cloned.id}`;
        cloned.actor = actor;
        cloned.toObject = () => ({ _id: cloned.id, name: cloned.name, type: cloned.type, system: structuredClone(cloned.system), flags: structuredClone(cloned.flags ?? {}) });
        cloned.update = async patch => {
          for (const [k, v] of Object.entries(patch)) {
            const parts = k.split('.');
            let cur = cloned;
            for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
            cur[parts.at(-1)] = v;
          }
        };
        cloned.delete = async () => {
          const i = store.indexOf(cloned);
          if (i >= 0) store.splice(i, 1);
        };
        store.push(cloned);
        return cloned;
      });
      return created;
    }
  };
  for (const item of store) {
    item.actor = actor;
    item.toObject = () => ({ id: item.id, name: item.name, type: item.type, system: structuredClone(item.system), flags: structuredClone(item.flags ?? {}) });
    item.update = async patch => {
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let cur = item;
        for (const p of parts.slice(0, -1)) cur = cur[p] ??= {};
        cur[parts.at(-1)] = v;
      }
    };
    item.delete = async () => {
      const i = store.indexOf(item);
      if (i >= 0) store.splice(i, 1);
    };
  }
  return actor;
}

test('computeInventoryLoad e buildInventoryTree calculam carga real e organizam recipientes sem ciclos', async () => {
  const bag = { id: 'bag1', name: 'Estojo Ninja', type: 'container', category: 'containers', compartments: 1, quantity: 1, system: { compartments: 1, quantity: 1, collapsed: false } };
  const kunai = { id: 'k1', name: 'Kunai', type: 'weapon', category: 'weapons', compartments: 1, quantity: 2, system: { compartments: 1, quantity: 2, containerId: 'bag1' } };
  const sword = { id: 's1', name: 'Katana', type: 'weapon', category: 'weapons', compartments: 2, quantity: 1, system: { compartments: 2, quantity: 1, containerId: '' } };

  const actor = makeActor('pj1', 'shinobi', 100, [bag, kunai, sword]);
  const load = computeInventoryLoad(actor.items);
  assert.equal(load.total, 5); // 1 (bag) + 1*2 (kunai) + 2*1 (sword)
  assert.equal(load.state, 'overloaded');

  const tree = buildInventoryTree(
    actor.items.map(i => ({ ...i, category: i.category, compartments: i.system.compartments, quantity: i.system.quantity }))
  );
  assert.equal(tree.containers.length, 1);
  assert.equal(tree.containers[0].contents.length, 1);
  assert.equal(tree.containers[0].contentsCompartments, 2);
  assert.equal(tree.looseEntries.length, 2);

  await assert.rejects(() => moveItemToContainer(actor, 'bag1', 'bag1'), /si mesmo/);
  await moveItemToContainer(actor, 's1', 'bag1');
  assert.equal(sword.system.containerId, 'bag1');
});

test('transferInventoryItem, purchaseLootItem e lootAllItems transferem itens e Ryo corretamente', async () => {
  const potion = { id: 'p1', name: 'Pílula de Sangue', type: 'consumable', system: { category: 'consumables', quantity: 3, compartments: 0, price: 40, details: { price: '40 Ryo' } } };
  const scroll = { id: 'sc1', name: 'Pergaminho Selado', type: 'treasure', system: { category: 'treasures', quantity: 1, compartments: 1, price: 100, details: {} } };

  const merchant = makeActor('loot1', 'loot', 50, [potion, scroll]);
  merchant.system.lootSheetType = 'merchant';
  merchant.system.priceModifier = 100;

  const buyer = makeActor('pj2', 'shinobi', 120, []);

  const sale = await purchaseLootItem(merchant, buyer, 'p1', { quantity: 2 });
  assert.equal(sale.totalCost, 80);
  assert.equal(buyer.system.finances.ryo, 40);
  assert.equal(merchant.system.details.funds, 130);
  assert.equal(potion.system.quantity, 1);
  assert.equal(buyer.items.length, 1);
  assert.equal(buyer.items[0].system.quantity, 2);

  // Troca para modo Tesouro e pilhar tudo
  merchant.system.lootSheetType = 'loot';
  const looted = await lootAllItems(merchant, buyer);
  assert.equal(looted.itemsMoved, 2);
  assert.equal(looted.ryoMoved, 130);
  assert.equal(buyer.system.finances.ryo, 170);
  assert.equal(merchant.system.details.funds, 0);
  assert.equal(merchant.items.length, 0);

  // Empilha p1 com os 2 já no comprador => quantity 3
  const buyerPotion = buyer.items.find(i => i.name === 'Pílula de Sangue');
  assert.equal(buyerPotion.system.quantity, 3);

  // Transferência direta entre atores
  const other = makeActor('pj3', 'shinobi', 0, []);
  await transferInventoryItem(buyer, other, buyerPotion.id, { quantity: 1 });
  assert.equal(buyerPotion.system.quantity, 2);
  assert.equal(other.items[0].system.quantity, 1);
});
