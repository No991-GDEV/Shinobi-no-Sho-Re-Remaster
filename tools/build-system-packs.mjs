import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const toolsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(toolsDir, '../..');
const modRoot = path.join(repoRoot, 'implementacao/sns-v14/foundry-test/Data/modules/sns-conteudo-dev');
const sysRoot = path.join(repoRoot, 'implementacao/sns-v14/system/sns-v14-dev');
const pkgConfig = JSON.parse(await fs.readFile(path.join(repoRoot, 'distribuicao-beta/release.config.json'), 'utf8'));

const require = createRequire(process.env.SNS_CLASSIC_LEVEL_PACKAGE ?? path.join(repoRoot, 'distribuicao-beta/package.json'));
const { ClassicLevel } = require('classic-level');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');

// 1. Copy bestiary art assets into the system
const srcBestiario = path.join(modRoot, 'assets/bestiario');
const dstBestiario = path.join(sysRoot, 'assets/bestiario');
await fs.rm(dstBestiario, { recursive: true, force: true });
await fs.cp(srcBestiario, dstBestiario, { recursive: true });

// 2. Copy content JSONs into system/sns-v14-dev/content rewriting module asset paths -> system asset paths
const srcContent = path.join(modRoot, 'content');
const dstContent = path.join(sysRoot, 'content');
await fs.rm(dstContent, { recursive: true, force: true });
await fs.mkdir(dstContent, { recursive: true });
let replacedRefs = 0;
for (const file of await fs.readdir(srcContent)) {
  if (!file.endsWith('.json')) continue;
  let text = await fs.readFile(path.join(srcContent, file), 'utf8');
  const matches = text.match(/modules\/sns-conteudo-dev\/assets\//g);
  if (matches) replacedRefs += matches.length;
  text = text.replaceAll('modules/sns-conteudo-dev/assets/', 'systems/sns-v14-dev/assets/');
  JSON.parse(text);
  await fs.writeFile(path.join(dstContent, file), text, 'utf8');
}

// 3. Merge packs and packFolders into system.json
const modManifest = JSON.parse(await fs.readFile(path.join(modRoot, 'module.json'), 'utf8'));
const sysManifestPath = path.join(sysRoot, 'system.json');
const sysManifest = JSON.parse(await fs.readFile(sysManifestPath, 'utf8'));
sysManifest.packs = modManifest.packs;
sysManifest.packFolders = modManifest.packFolders;
await fs.writeFile(sysManifestPath, JSON.stringify(sysManifest, null, 2) + '\n', 'utf8');

// 4. Build all 14 ClassicLevel compendium packs inside system/sns-v14-dev/packs
const packFiles = ['basico-canonico-v1.json', 'bestiario-canonico-v1.json', 'bestiario-anime-v1.json', 'legado-do-odio-v1.json', 'kibaku-revisado-v1.json', 'pergaminho-canonico-v1.json', 'bestiario-inimigos-v1.json'];
const libraries = await Promise.all(packFiles.map(async f => JSON.parse(await fs.readFile(path.join(dstContent, f), 'utf8'))));
const entries = libraries.flatMap(l => l.entries);
const packFor = e => e.publicationPack ?? 'basico';

await fs.rm(path.join(sysRoot, 'packs'), { recursive: true, force: true });
const summary = [];
for (const def of sysManifest.packs) {
  const selected = entries.filter(e => packFor(e) === def.name);
  if (!selected.length) throw new Error('Pack vazio: ' + def.name);
  const documents = selected.map((e, n) => ({
    ...structuredClone(e.document),
    _id: hash(e.id).slice(0, 16),
    folder: null,
    sort: (n + 1) * 100000,
    ownership: { default: 0 },
    effects: [],
    flags: {
      ...structuredClone(e.document.flags ?? {}),
      [pkgConfig.systemId]: {
        ...structuredClone(e.document.flags?.[pkgConfig.systemId] ?? {}),
        canonicalContent: {
          id: e.id,
          revision: e.revision,
          bodySha256: e.verifiedSource.bodySha256
        }
      }
    },
    _stats: {
      coreVersion: '14.367',
      systemId: pkgConfig.systemId,
      systemVersion: pkgConfig.version,
      createdTime: null,
      modifiedTime: null,
      lastModifiedBy: null,
      compendiumSource: null,
      duplicateSource: null,
      exportSource: null
    }
  }));

  const packDir = path.join(sysRoot, def.path);
  await fs.mkdir(packDir, { recursive: true });
  const db = new ClassicLevel(packDir, { keyEncoding: 'utf8', valueEncoding: 'json' });
  await db.open();
  let embeddedCount = 0;
  try {
    const store = db.sublevel(def.type === 'Actor' ? 'actors' : 'items', { keyEncoding: 'utf8', valueEncoding: 'json' });
    const records = structuredClone(documents);
    const embedded = [];
    if (def.type === 'Actor') {
      for (const actor of records) {
        for (const item of actor.items ?? []) {
          embedded.push({ type: 'put', key: actor._id + '.' + item._id, value: item });
        }
        actor.items = (actor.items ?? []).map(i => i._id);
      }
    }
    if (embedded.length) {
      await db.sublevel('actors.items', { keyEncoding: 'utf8', valueEncoding: 'json' }).batch(embedded);
      embeddedCount = embedded.length;
    }
    await store.batch(records.map(d => ({ type: 'put', key: d._id, value: d })));
    const saved = await store.values().all();
    if (saved.length !== records.length) throw new Error('Falha de contagem: ' + def.name);
    summary.push({ name: def.name, type: def.type, count: records.length, embedded: embeddedCount });
  } finally {
    await db.close();
  }
  for (const name of await fs.readdir(packDir)) {
    if (name === 'LOCK' || name === 'LOG' || name.startsWith('LOG.old')) {
      await fs.unlink(path.join(packDir, name));
    }
  }
}

console.log(JSON.stringify({ built: true, replacedRefs, totalEntries: entries.length, packs: summary }, null, 2));
