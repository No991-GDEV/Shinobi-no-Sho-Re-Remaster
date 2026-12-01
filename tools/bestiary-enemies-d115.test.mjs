import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const contentRoot = new URL('../src/system/sns-v14-dev/content/', import.meta.url);
const readLib = name => JSON.parse(fs.readFileSync(new URL(name, contentRoot), 'utf8'));

test('Bestiário de Inimigos Originais possui 32 fichas inéditas (16 ninjas + 16 criaturas) sem colisões e com contentIds válidos', () => {
  const basico = readLib('basico-canonico-v1.json');
  const anime = readLib('bestiario-anime-v1.json');
  const canonico = readLib('bestiario-canonico-v1.json');
  const inimigos = readLib('bestiario-inimigos-v1.json');

  assert.equal(inimigos.entries.length, 32);
  const basicoIds = new Set(basico.entries.map(e => e.id));
  const forbiddenIds = new Set([...anime.entries.map(e => e.id), ...canonico.entries.map(e => e.id)]);
  const forbiddenNames = new Set([...anime.entries.map(e => e.document.name.toLowerCase()), ...canonico.entries.map(e => e.document.name.toLowerCase())]);

  let ninjas = 0, criaturas = 0;
  for (const e of inimigos.entries) {
    assert.equal(e.publicationPack, 'bestiario-inimigos');
    assert.equal(e.document.type, 'npc');
    assert.ok(!forbiddenIds.has(e.id), `ID colide: ${e.id}`);
    assert.ok(!forbiddenNames.has(e.document.name.toLowerCase()), `Nome colide: ${e.document.name}`);
    assert.ok(e.document.system.nc >= 4 && e.document.system.nc <= 19);
    assert.ok(e.document.items.length >= 1, `${e.document.name} sem ações/itens`);

    const cat = e.document.flags['sns-v14-dev'].enemyCategory;
    if (cat === 'ninja') ninjas++;
    else if (cat === 'criatura') criaturas++;

    for (const item of e.document.items) {
      assert.match(item._id, /^[0-9a-f]{16}$/);
      if (item.system?.contentId) {
        assert.ok(basicoIds.has(item.system.contentId), `contentId inválido em ${e.document.name}: ${item.system.contentId}`);
      }
    }
  }
  assert.equal(ninjas, 16);
  assert.equal(criaturas, 16);
});

test('Bibliotecas D115 completas (Kibaku Revisado 8 + Pergaminho Canônico 39) preservam os 19 IDs anteriores', () => {
  const kibaku = readLib('kibaku-revisado-v1.json');
  const pergaminho = readLib('pergaminho-canonico-v1.json');

  assert.equal(kibaku.entries.length, 8);
  assert.equal(pergaminho.entries.length, 39);

  const legacyIds = [
    'sns:kibaku-rev:hijutsu:kibaku-nendo',
    'sns:kibaku-rev:apt:boca-de-moldagem',
    'sns:kibaku-rev:power:kibaku-nendo',
    'sns:kibaku-rev:jutsu:montaria',
    'sns:kibaku-rev:jutsu:passaros-explosivos',
    'sns:kibaku-rev:jutsu:c3-humano-gigante-explosivo',
    'sns:kibaku-rev:jutsu:c4-explosao-celular',
    'sns:kibaku-rev:jutsu:c0-arte-final',
    'sns:pergaminho:apt:de-pe',
    'sns:pergaminho:apt:trespassar',
    'sns:pergaminho:apt:arremessar',
    'sns:pergaminho:apt:rasteira',
    'sns:pergaminho:apt:dominio-da-terra',
    'sns:pergaminho:apt:shunjutsu-revisado',
    'sns:pergaminho:apt:controle-de-caloria',
    'sns:pergaminho:apt:armadura-de-raios',
    'sns:pergaminho:hijutsu:fuuinjutsu-hijutsu',
    'sns:pergaminho:hijutsu:iryou-hijutsu',
    'sns:pergaminho:hijutsu:shinchi-tenkoho'
  ];
  const allIds = new Set([...kibaku.entries, ...pergaminho.entries].map(e => e.id));
  for (const id of legacyIds) {
    assert.ok(allIds.has(id), `ID legado D115 ausente: ${id}`);
  }
});
