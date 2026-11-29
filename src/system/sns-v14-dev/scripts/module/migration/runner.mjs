import { Migration001ItemRulesSchema } from './migrations/001-item-rules-schema.mjs';
import { Migration002ActorSchemaV3 } from './migrations/002-actor-schema-v3.mjs';
import { Migration003JutsuCardFlags } from './migrations/003-jutsu-card-flags.mjs';
import { Migration004InventoryContainersLoot } from './migrations/004-inventory-containers-loot.mjs';

const ns = 'sns-v14-dev';

export const CURRENT_SCHEMA_VERSION = 4;
export const MIGRATIONS = Object.freeze([
  new Migration001ItemRulesSchema(),
  new Migration002ActorSchemaV3(),
  new Migration003JutsuCardFlags(),
  new Migration004InventoryContainersLoot()
]);

function gmUserIds() {
  return Array.from(globalThis.game?.users ?? [])
    .filter(u => u.isGM)
    .map(u => u.id);
}

function getWorldSchemaVersion() {
  try {
    return Number(globalThis.game?.settings?.get?.(ns, 'worldSchemaVersion') ?? 0) || 0;
  } catch {
    return 0;
  }
}

async function setWorldSchemaVersion(version) {
  try {
    await globalThis.game?.settings?.set?.(ns, 'worldSchemaVersion', version);
  } catch (error) {
    console.warn('SNS · migration version write', error);
  }
}

async function collectActorAndItemPatches(actor, migrations, errors) {
  const actorPatch = {};
  for (const migration of migrations) {
    try {
      const patch = await migration.updateActor(actor);
      if (patch && typeof patch === 'object') Object.assign(actorPatch, patch);
    } catch (error) {
      errors.push(`${actor.name ?? actor.id}: ${error.message}`);
    }
  }
  let actorChanged = 0;
  if (Object.keys(actorPatch).length) {
    try {
      await actor.update(actorPatch);
      actorChanged = 1;
    } catch (error) {
      errors.push(`${actor.name ?? actor.id}: ${error.message}`);
    }
  }

  let itemsChanged = 0;
  const embeddedUpdates = [];
  for (const item of Array.from(actor.items ?? [])) {
    const itemPatch = {};
    for (const migration of migrations) {
      try {
        const patch = await migration.updateItem(item);
        if (patch && typeof patch === 'object') Object.assign(itemPatch, patch);
      } catch (error) {
        errors.push(`${actor.name ?? actor.id} -> ${item.name ?? item.id}: ${error.message}`);
      }
    }
    if (Object.keys(itemPatch).length) {
      embeddedUpdates.push({ _id: item.id, ...itemPatch });
    }
  }
  if (embeddedUpdates.length) {
    try {
      if (typeof actor.updateEmbeddedDocuments === 'function') {
        await actor.updateEmbeddedDocuments('Item', embeddedUpdates);
        itemsChanged = embeddedUpdates.length;
      } else {
        for (const u of embeddedUpdates) {
          const item = actor.items?.get?.(u._id);
          if (item?.update) {
            const { _id, ...rest } = u;
            await item.update(rest);
            itemsChanged += 1;
          }
        }
      }
    } catch (error) {
      errors.push(`${actor.name ?? actor.id} (itens): ${error.message}`);
    }
  }

  return { actorChanged, itemsChanged };
}

async function postMigrationSummary(report) {
  const create = globalThis.foundry?.documents?.ChatMessage?.create;
  if (typeof create !== 'function') return null;
  const gms = gmUserIds();
  const errorLine = report.errors.length
    ? `<p class="sns-undo-reason">Avisos (${report.errors.length}): ${report.errors.slice(0, 5).join(' · ')}</p>`
    : '';
  return create({
    whisper: gms,
    content: `<section class="sns-migration-summary"><strong>SNS · Migração do mundo (esquema v${report.toVersion})</strong><p>Fichas atualizadas: ${report.actorsUpdated} · Itens atualizados: ${report.itemsUpdated} · Tokens desvinculados: ${report.tokensUpdated}.</p>${errorLine}</section>`,
    flags: { [ns]: { migrationReport: report } }
  });
}

/**
 * Runs idempotent world migrations for actors, items, embedded items, and unlinked scene tokens.
 */
export async function runWorldMigrations({ force = false, silent = false } = {}) {
  const fromVersion = getWorldSchemaVersion();
  if (!globalThis.game?.user?.isGM) {
    return {
      skipped: true,
      fromVersion,
      toVersion: CURRENT_SCHEMA_VERSION,
      actorsUpdated: 0,
      itemsUpdated: 0,
      tokensUpdated: 0,
      errors: ['Apenas o mestre pode executar a migração do mundo.']
    };
  }

  const actors = Array.from(globalThis.game?.actors ?? []);
  const worldItems = Array.from(globalThis.game?.items ?? []);
  const scenes = Array.from(globalThis.game?.scenes ?? []);
  const unlinkedActors = [];
  for (const scene of scenes) {
    for (const token of Array.from(scene?.tokens ?? [])) {
      if (!token?.actorLink && token?.actor) {
        unlinkedActors.push(token.actor);
      }
    }
  }

  if (!force && fromVersion === 0 && !actors.length && !worldItems.length && !unlinkedActors.length) {
    await setWorldSchemaVersion(CURRENT_SCHEMA_VERSION);
    return {
      skipped: false,
      emptyWorld: true,
      fromVersion: 0,
      toVersion: CURRENT_SCHEMA_VERSION,
      actorsUpdated: 0,
      itemsUpdated: 0,
      tokensUpdated: 0,
      errors: []
    };
  }

  const applicable = force ? MIGRATIONS : MIGRATIONS;
  const errors = [];
  let actorsUpdated = 0;
  let itemsUpdated = 0;
  let tokensUpdated = 0;

  for (const actor of actors) {
    const res = await collectActorAndItemPatches(actor, applicable, errors);
    actorsUpdated += res.actorChanged;
    itemsUpdated += res.itemsChanged;
  }

  for (const item of worldItems) {
    const patch = {};
    for (const migration of applicable) {
      try {
        const next = await migration.updateItem(item);
        if (next && typeof next === 'object') Object.assign(patch, next);
      } catch (error) {
        errors.push(`${item.name ?? item.id}: ${error.message}`);
      }
    }
    if (Object.keys(patch).length && typeof item.update === 'function') {
      try {
        await item.update(patch);
        itemsUpdated += 1;
      } catch (error) {
        errors.push(`${item.name ?? item.id}: ${error.message}`);
      }
    }
  }

  for (const tokenActor of unlinkedActors) {
    const res = await collectActorAndItemPatches(tokenActor, applicable, errors);
    if (res.actorChanged || res.itemsChanged) tokensUpdated += 1;
    itemsUpdated += res.itemsChanged;
  }

  for (const migration of applicable) {
    try {
      await migration.updateWorld();
    } catch (error) {
      errors.push(`${migration.label}: ${error.message}`);
    }
  }

  if (!errors.length) {
    await setWorldSchemaVersion(CURRENT_SCHEMA_VERSION);
  }

  const report = {
    skipped: false,
    emptyWorld: false,
    fromVersion,
    toVersion: CURRENT_SCHEMA_VERSION,
    actorsUpdated,
    itemsUpdated,
    tokensUpdated,
    errors
  };

  if (!silent && (force || actorsUpdated > 0 || itemsUpdated > 0 || tokensUpdated > 0 || errors.length > 0)) {
    await postMigrationSummary(report);
  }

  return report;
}

export function installMigrationHooks() {
  Hooks.once('init', () => {
    globalThis.game?.settings?.register?.(ns, 'worldSchemaVersion', {
      name: 'Versão do esquema do mundo SNS',
      scope: 'world',
      config: false,
      type: Number,
      default: 0
    });
  });

  Hooks.on('snsProcessorReady', () => {
    const current = getWorldSchemaVersion();
    if (current < CURRENT_SCHEMA_VERSION) {
      void runWorldMigrations({ force: false, silent: false }).catch(console.error);
    }
  });
}
