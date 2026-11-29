import { SnsConditionManager } from '../system/condition-manager.mjs';
import { D115_OPTIONAL_LIBRARIES } from '../../../data/homebrew-d115-sources.mjs';
import { loadCanonicalLibrary } from '../../canonical-content.mjs';
import { copyDroppedCanonicalChoice } from '../../canonical-dialog.mjs';
import { jinchuurikiFeatureEntry } from '../../jinchuuriki-bundle.mjs';
import { displayItemArt } from '../../item-art.mjs';

const EFFECT_TYPES = new Set(['condition', 'effect', 'affliction']);

/**
 * Resolves a dropped Item document or virtual catalog entry (Compendium, World, Actor, or sns-d115/jinchuuriki).
 */
export async function resolveDroppedItemDocument(data) {
  if (!data) return null;
  if (data.data && typeof data.data === 'object') return data.data;
  const uuid = String(data.uuid ?? '').trim();
  if (!uuid) return null;

  if (uuid.startsWith('sns-d115:')) {
    const entryId = uuid.slice('sns-d115:'.length);
    for (const lib of Object.values(D115_OPTIONAL_LIBRARIES)) {
      const entry = lib?.entries?.find(e => e.id === entryId);
      if (entry?.document) return structuredClone(entry.document);
    }
    return null;
  }

  if (uuid.startsWith('sns-jinchuuriki:')) {
    const entryId = uuid.slice('sns-jinchuuriki:'.length);
    const lib = await loadCanonicalLibrary().catch(() => null);
    const found = lib?.entries?.find(e => e.id === entryId) ?? jinchuurikiFeatureEntry();
    return found?.document ? structuredClone(found.document) : null;
  }

  if (typeof globalThis.fromUuid === 'function') {
    return (await globalThis.fromUuid(uuid).catch(() => null)) ?? null;
  }
  return null;
}

/**
 * Applies a dropped condition/effect/affliction item to a specific target actor with permission checks.
 */
export async function applyDroppedEffectToToken(itemData, tokenOrActor) {
  const actor = tokenOrActor?.actor ?? tokenOrActor;
  if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) return false;
  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    globalThis.ui?.notifications?.warn?.(`Sem permissão para aplicar ${itemData?.name ?? 'efeito'} em ${actor.name}.`);
    return false;
  }

  const conditionId = itemData?.system?.contentId || '';
  if (itemData?.type === 'condition' && conditionId) {
    await SnsConditionManager.apply(actor, conditionId, {
      origin: 'Aplicação rápida no canvas',
      duration: itemData.system?.details?.duration || itemData.system?.details?.time || '',
      note: itemData.system?.details?.summary || ''
    });
    globalThis.ui?.notifications?.info?.(`${itemData.name} aplicado em ${actor.name}.`);
    return true;
  }

  const copy = structuredClone(itemData);
  delete copy._id;
  copy.img = displayItemArt(copy) || copy.img;
  copy.system ??= {};
  copy.system.appliedCondition ??= {};
  copy.system.appliedCondition.managed = true;
  copy.system.appliedCondition.active = true;
  copy.system.appliedCondition.origin ||= 'Arrastado para o canvas';
  copy.system.appliedCondition.appliedAt = new Date().toISOString();
  await actor.createEmbeddedDocuments('Item', [copy]);
  globalThis.ui?.notifications?.info?.(`${copy.name} aplicado em ${actor.name}.`);
  return true;
}

/**
 * Applies or transfers any regular dropped Item onto a target token actor (PF2e dropCanvasData pattern).
 */
export async function applyDroppedItemToToken(doc, tokenOrActor, dropData = {}, event = {}) {
  const actor = tokenOrActor?.actor ?? tokenOrActor;
  if (!doc || !actor) return false;
  if (EFFECT_TYPES.has(doc.type)) {
    const raw = doc.toObject ? doc.toObject() : doc;
    return applyDroppedEffectToToken(raw, actor);
  }

  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    globalThis.ui?.notifications?.warn?.(`Sem permissão para adicionar ${doc.name ?? 'item'} em ${actor.name}.`);
    return false;
  }

  // Prefer forwarding to Foundry's sheet drop pipeline when dropping a real document onto a rendered/headless sheet.
  const isRealDoc = typeof doc.toObject === 'function' && Boolean(doc.uuid);
  if (isRealDoc && typeof actor.sheet?._onDrop === 'function' && typeof globalThis.DragEvent === 'function' && typeof globalThis.DataTransfer === 'function') {
    const dt = new globalThis.DataTransfer();
    dt.setData('text/plain', JSON.stringify({ ...dropData, type: 'Item', uuid: doc.uuid }));
    const syntheticDrop = new globalThis.DragEvent('drop', {
      altKey: Boolean(event?.altKey),
      shiftKey: Boolean(event?.shiftKey),
      ctrlKey: Boolean(event?.ctrlKey),
      dataTransfer: dt
    });
    await actor.sheet._onDrop(syntheticDrop);
    globalThis.ui?.notifications?.info?.(`${doc.name} adicionado em ${actor.name}.`);
    return true;
  }

  const raw = doc.toObject ? doc.toObject() : structuredClone(doc);
  if (typeof copyDroppedCanonicalChoice === 'function' && typeof doc.toObject === 'function') {
    const choice = await copyDroppedCanonicalChoice(actor, doc).catch(() => ({ handled: false }));
    if (choice?.handled) {
      globalThis.ui?.notifications?.info?.(`${doc.name} adicionado em ${actor.name}.`);
      return true;
    }
  }
  delete raw._id;
  raw.img = displayItemArt(raw) || raw.img;
  await actor.createEmbeddedDocuments('Item', [raw]);
  globalThis.ui?.notifications?.info?.(`${raw.name ?? 'Item'} adicionado em ${actor.name}.`);
  return true;
}

export function findTokenAtCanvasPoint(x, y) {
  const quad = globalThis.canvas?.tokens?.quadtree;
  const Rect = globalThis.PIXI?.Rectangle;
  if (quad && typeof quad.getObjects === 'function' && Rect) {
    const found = Array.from(quad.getObjects(new Rect(x, y)) ?? [])
      .filter(t => t?.visible !== false && t?.actor)
      .sort((a, b) => (b.document?.elevation ?? 0) - (a.document?.elevation ?? 0) || (b.document?.sort ?? 0) - (a.document?.sort ?? 0))[0];
    if (found) return found;
  }

  const grid = globalThis.canvas?.scene?.grid?.size ?? 100;
  const tokens = Array.from(globalThis.canvas?.tokens?.placeables ?? []);
  return (
    tokens
      .filter(t => t?.visible !== false)
      .sort((a, b) => (b.document?.elevation ?? 0) - (a.document?.elevation ?? 0) || (b.document?.sort ?? 0) - (a.document?.sort ?? 0))
      .find(t => {
        const doc = t.document ?? {};
        const tx = doc.x ?? t.x ?? 0;
        const ty = doc.y ?? t.y ?? 0;
        const tw = (doc.width ?? 1) * grid;
        const th = (doc.height ?? 1) * grid;
        return x >= tx && x <= tx + tw && y >= ty && y <= ty + th;
      }) ?? null
  );
}

export function installCanvasDropHooks() {
  Hooks.on('dropCanvasData', (canvasObj, data, event) => {
    if (!data || data.type !== 'Item' || (!data.uuid && !data.data)) return true;
    const token = findTokenAtCanvasPoint(data.x, data.y);
    if (!token?.actor) return true;

    void (async () => {
      try {
        const doc = await resolveDroppedItemDocument(data);
        if (!doc) return;
        await applyDroppedItemToToken(doc, token, data, event);
      } catch (error) {
        globalThis.ui?.notifications?.warn?.(error.message);
      }
    })();
    return false;
  });
}
