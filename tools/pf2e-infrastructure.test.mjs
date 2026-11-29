import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

globalThis.Hooks = { on() {}, once() {}, off() {} };
globalThis.foundry = {
  applications: {
    api: { ApplicationV2: class {}, HandlebarsApplicationMixin: B => B, DialogV2: class {} },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} }
  }
};
globalThis.game = {
  user: { id: 'u-gm', isGM: true }
};

const { SnsConditionManager } = await import(
  '../src/system/sns-v14-dev/scripts/module/system/condition-manager.mjs'
);
const { SnsCompendiumBrowser, PACK_FOLDER_DEFINITIONS } = await import(
  '../src/system/sns-v14-dev/scripts/module/compendium-browser/index.mjs'
);

test('SnsConditionManager localiza e encerra condições ativas com consistência', async () => {
  let deleted = false;
  const actor = {
    id: 'a1',
    type: 'shinobi',
    isOwner: true,
    items: Object.assign(
      [
        {
          id: 'cond1',
          name: 'Atordoado',
          type: 'condition',
          system: {
            contentId: 'sns:condition:atordoado',
            appliedCondition: { managed: false, active: true }
          },
          async delete() {
            deleted = true;
          }
        }
      ],
      {
        get(id) {
          return this.find(i => i.id === id) ?? null;
        }
      }
    )
  };

  const found = SnsConditionManager.getCondition(actor, 'sns:condition:atordoado');
  assert.equal(found.id, 'cond1');

  await SnsConditionManager.end(actor, 'sns:condition:atordoado');
  assert.equal(deleted, true);
});

test('system.json define os 14 packs e 4 packFolders embutidos sem depender de sns-conteudo-dev e pt-BR.json é válido', () => {
  const sourceSystem = JSON.parse(
    fs.readFileSync(new URL('../src/system/sns-v14-dev/system.json', import.meta.url), 'utf8')
  );
  const publicSystem = JSON.parse(
    fs.readFileSync(new URL('../system.json', import.meta.url), 'utf8')
  );

  assert.equal(publicSystem.id, sourceSystem.id);
  assert.deepEqual(publicSystem.packs, sourceSystem.packs);
  assert.deepEqual(publicSystem.packFolders, sourceSystem.packFolders);
  for (const manifest of [sourceSystem, publicSystem]) {
    assert.equal(manifest.packs.length, 14);
    assert(Array.isArray(manifest.packFolders) && manifest.packFolders.length === 4);
    const packNames = new Set(manifest.packs.map(p => p.name));
    const folderPacks = new Set(manifest.packFolders.flatMap(f => f.packs));
    for (const p of packNames) {
      assert(folderPacks.has(p), `Pack ${p} ausente de packFolders`);
    }
    assert.ok(!(manifest.relationships?.requires ?? []).some(r => r.id === 'sns-conteudo-dev'));
  }
  assert.equal(PACK_FOLDER_DEFINITIONS.length, 4);
  assert.equal(typeof SnsCompendiumBrowser.openTab, 'function');

  const lang = JSON.parse(
    fs.readFileSync(new URL('../src/system/sns-v14-dev/lang/pt-BR.json', import.meta.url), 'utf8')
  );
  assert.equal(lang.TYPES.Actor.shinobi, 'Shinobi');
  assert.equal(lang.TYPES.Item.jutsu, 'Técnica / jutsu');
  assert.equal(lang.SNS.Compendium.BrowserTitle, 'Navegador SNS');
  assert.equal(lang.SNS.Loot.MerchantMode, 'Loja (Mercador)');
});
