import test from 'node:test';
import assert from 'node:assert/strict';
import { TRANSFORMATION_PROFILES, ADVANCED_TRANSFORMATION_PROFILES } from '../src/system/sns-v14-dev/data/transformation-profiles.mjs';
import { transformationSources } from '../src/system/sns-v14-dev/scripts/transformation-core.mjs';
import { setHachimonGate, toggleSageMode, advancedTransformationEffects } from '../src/system/sns-v14-dev/scripts/advanced-transformations.mjs';
import { storeByakugouChakra, releaseByakugouSeal, tickByakugouRegen } from '../src/system/sns-v14-dev/scripts/byakugou-service.mjs';
import { useRinneganPath, tickRinneganCooldown } from '../src/system/sns-v14-dev/scripts/rinnegan-paths.mjs';
import { coatWeaponWithPoison, consumeWeaponPoisonCharge } from '../src/system/sns-v14-dev/scripts/poison-coating.mjs';
import { ryoriEffectRulesFor } from '../src/system/sns-v14-dev/data/ryori-effects.mjs';
import { purchaseCatalogItem, missionRewardTable } from '../src/system/sns-v14-dev/scripts/economy-service.mjs';
import { killerStrikeEffects } from '../src/system/sns-v14-dev/scripts/killer-taijutsu.mjs';
import { resolveElementalClash, shieldBlockCheck } from '../src/system/sns-v14-dev/scripts/tactical-assist.mjs';
import { rechargeEntries } from '../src/system/sns-v14-dev/scripts/boss-recharge.mjs';

function makeMutableActor(extra = {}) {
  const items = extra.items ?? [];
  const actor = {
    id: 'a1',
    uuid: 'Actor.a1',
    name: 'Shinobi Teste',
    type: 'shinobi',
    isOwner: true,
    system: {
      nc: 12,
      attributes: { for: 12, des: 6, agi: 6, per: 6, vig: 6, int: 6, esp: 8 },
      resources: { vitality: { value: 80, max: 100 }, chakra: { value: 50, max: 60 } },
      finances: { ryo: 150000 },
      ...(extra.system ?? {})
    },
    flags: extra.flags ?? {},
    items: {
      [Symbol.iterator]: () => items[Symbol.iterator](),
      get: id => items.find(i => i.id === id),
      ...items
    },
    async update(patch) {
      for (const [k, v] of Object.entries(patch)) {
        const parts = k.split('.');
        let cur = actor;
        for (let i = 0; i < parts.length - 1; i++) {
          cur[parts[i]] ??= {};
          cur = cur[parts[i]];
        }
        cur[parts.at(-1)] = v;
      }
    },
    async createEmbeddedDocuments(_type, docs) {
      const created = docs.map((d, idx) => ({ ...d, id: 'it' + (items.length + idx + 1) }));
      items.push(...created);
      return created;
    }
  };
  return actor;
}

test('Perfis das 9 Bijuus + Hachimon + Senjutsu (D054) + Byakugou + Rinnegan', async () => {
  const prev = globalThis.game;
  globalThis.game = { user: { id: 'u1', isGM: true }, settings: { get: () => true } };
  try {
    for (const key of ['shukaku', 'matatabi', 'isobu', 'son_goku', 'gobi', 'saiken', 'chomei', 'gyuki', 'kyuubi']) {
      assert.ok(TRANSFORMATION_PROFILES[key], `Perfil Bijuu ausente: ${key}`);
      assert.ok(TRANSFORMATION_PROFILES[key].modes.length >= 5);
    }
    assert.equal(ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.length, 8);

    const kyuubiActor = makeMutableActor({
      items: [
        { id: 'p1', type: 'power', system: { contentId: 'sns:power:jinchuuriki', level: 6, details: { accessRule: 'jinchuuriki' }, choice: { key: 'kyuubi' } } },
        { id: 'f1', type: 'feature', system: { contentId: 'sns:feature:kyuubi', details: { accessRule: 'kyuubi' } } }
      ]
    });
    assert.equal(transformationSources(kyuubiActor)[0].def.id, 'kyuubi');

    const a = makeMutableActor();
    await setHachimonGate(a, 3);
    assert.equal(a.system.resources.vitality.value, 76);
    assert.ok(advancedTransformationEffects(a).some(e => e.target === 'for' && e.value === 3));

    await toggleSageMode(a, { activate: true });
    assert.equal(a.system.resources.chakra.max, 80);
    assert.equal(a.system.resources.vitality.max, 130);
    await toggleSageMode(a, { activate: false });
    assert.equal(a.system.resources.chakra.max, 60);
    assert.equal(a.system.resources.vitality.max, 100);

    await storeByakugouChakra(a, 20);
    await releaseByakugouSeal(a, { release: true, regenPerTurn: 10 });
    a.system.resources.vitality.value = 85;
    const regen = await tickByakugouRegen(a);
    assert.equal(regen.healed, 10);
    assert.equal(a.system.resources.vitality.value, 95);

    await useRinneganPath(a, 'deva');
    await assert.rejects(() => useRinneganPath(a, 'deva'), /recarga/);
    await tickRinneganCooldown(a);
    await useRinneganPath(a, 'preta', { absorbAmount: 5 });
  } finally {
    globalThis.game = prev;
  }
});

test('Subsistemas: Revestimento de veneno, Ryōri Buffs, Economia Killer, Taijutsu Killer, Confronto Elemental, Escudo e Boss Recharge', async () => {
  const prev = globalThis.game;
  globalThis.game = { user: { id: 'u1', isGM: true }, settings: { get: () => true } };
  try {
    const weapon = {
      id: 'w1',
      name: 'Katana',
      type: 'weapon',
      system: { details: { weaponClass: 'Leve', damageType: 'Corte' } },
      flags: {},
      async update(p) {
        for (const [k, v] of Object.entries(p)) {
          if (k.includes('-=coatedPoison')) delete weapon.flags['sns-v14-dev'].coatedPoison;
          else if (k === 'flags.sns-v14-dev.coatedPoison') {
            weapon.flags['sns-v14-dev'] = { coatedPoison: v };
          } else if (k === 'flags.sns-v14-dev.coatedPoison.charges') {
            weapon.flags['sns-v14-dev'].coatedPoison.charges = v;
          }
        }
      }
    };
    const poison = {
      id: 'p1',
      name: 'Sonífero',
      type: 'consumable',
      system: { contentId: 'sns:poison:sonifero', quantity: 2 },
      async update(p) { this.system.quantity = p['system.quantity']; }
    };
    const actor = makeMutableActor({ items: [weapon, poison] });
    const coated = await coatWeaponWithPoison(actor, 'w1', 'p1');
    assert.equal(coated.charges, 1);
    assert.equal(poison.system.quantity, 1);
    const used = await consumeWeaponPoisonCharge(weapon);
    assert.equal(used.remaining, 0);

    const meal = ryoriEffectRulesFor('Pratos Medicinais', 'great');
    assert.equal(meal.rules[0].value, 2);

    const bought = await purchaseCatalogItem(actor, { document: { name: 'Kunai', type: 'weapon', system: { details: { price: 10000 } } } }, { qty: 2 });
    assert.equal(bought.totalCost, 20000);
    assert.equal(missionRewardTable(true).S.min, 1000000);

    const strike = killerStrikeEffects({ weapon, grade: 3 });
    assert.equal(strike.bleedAdded, 1);

    const clash = resolveElementalClash('Katon', 'Fuuton');
    assert.equal(clash.relation, 'strong');
    assert.equal(shieldBlockCheck(actor, { system: { details: { hardness: 10, absorption: 50 } } }).canBlockProjectiles, true);

    const boss = makeMutableActor({
      items: [{ id: 'j1', name: 'Sopro', flags: { 'sns-v14-dev': { recharge: { die: 6, min: 5, ready: false } } } }]
    });
    assert.equal(rechargeEntries(boss).length, 1);
  } finally {
    globalThis.game = prev;
  }
});
