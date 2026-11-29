import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.ui = { notifications: { info() {}, warn() {} } };
globalThis.game = { user: { id: 'gm1', isGM: true } };

const { filterCatalog } = await import('../src/system/sns-v14-dev/scripts/catalog-core.mjs');
const { loadCatalogEntryPreview, clearCatalogPreviewCache } = await import(
  '../src/system/sns-v14-dev/scripts/module/compendium-browser/preview.mjs'
);
const { applyDroppedEffectToToken } = await import(
  '../src/system/sns-v14-dev/scripts/module/compendium-browser/canvas-drop.mjs'
);

test('filterCatalog suporta filtros de ação, elemento, chakra máximo e preço máximo', () => {
  const rows = [
    {
      id: 'j1',
      name: 'Katon: Housenka',
      type: 'jutsu',
      category: 'techniques',
      contentId: 'sns:jutsu:katon-housenka',
      traits: ['arte:ninjutsu', 'elemento:fogo'],
      tags: [],
      level: 2,
      source: 'Básico',
      ruleSystem: { details: { action: 'Ação padrão', chakraCost: '3', nature: 'Fogo' } }
    },
    {
      id: 'j2',
      name: 'Kawarimi no Jutsu',
      type: 'jutsu',
      category: 'techniques',
      contentId: 'sns:jutsu:kawarimi',
      traits: ['arte:ninjutsu'],
      tags: [],
      level: 1,
      source: 'Básico',
      ruleSystem: { details: { action: 'Reação', chakraCost: '2' } }
    },
    {
      id: 'e1',
      name: 'Kunai',
      type: 'weapon',
      category: 'weapons',
      traits: [],
      tags: [],
      level: 1,
      source: 'Básico',
      ruleSystem: { details: { price: 15 } }
    },
    {
      id: 'e2',
      name: 'Armadura Shinobi Completa',
      type: 'armor',
      category: 'armor',
      traits: [],
      tags: [],
      level: 4,
      source: 'Básico',
      ruleSystem: { details: { price: 800 } }
    }
  ];

  const fireStandard = filterCatalog(rows, { tab: 'jutsus', actionType: 'padrão', element: 'katon', chakraMax: '4' });
  assert.deepEqual(fireStandard.map(r => r.id), ['j1']);

  const cheapGear = filterCatalog(rows, { tab: 'equipment', priceMax: '50' });
  assert.deepEqual(cheapGear.map(r => r.id), ['e1']);
});

test('loadCatalogEntryPreview carrega resumo e fatos e applyDroppedEffectToToken aplica efeito em token', async () => {
  clearCatalogPreviewCache();
  const preview = await loadCatalogEntryPreview({
    id: 'row-eff',
    name: 'Foco Shinobi',
    type: 'effect',
    source: 'Manual',
    traits: [],
    tags: [],
    inMemoryEntry: {
      document: {
        system: {
          description: '<p>Concede concentração ampliada.</p>',
          details: { action: 'Livre', duration: '1 cena' }
        }
      }
    }
  });
  assert.equal(preview.canApplyCondition, true);
  assert.match(preview.facts.join(' | '), /Duração: 1 cena/);
  assert.match(preview.summary, /concentração ampliada/);

  const created = [];
  const token = {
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
  const ok = await applyDroppedEffectToToken({ name: 'Bônus de Moral', type: 'effect', system: {} }, token);
  assert.equal(ok, true);
  assert.equal(created.length, 1);
  assert.equal(created[0].docs[0].system.appliedCondition.active, true);
});
