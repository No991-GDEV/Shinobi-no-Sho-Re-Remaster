import { assertCastActive } from '../../../cast-undo-core.mjs';
import { damageTargets } from '../../../damage-source.mjs';
import { regionShape } from '../../../area-core.mjs';
import { escapeHtml as esc } from '../../../kernel.mjs';

const ns = 'sns-v14-dev';

/**
 * Returns active scene tokens whose center lies within a Foundry V14 Region.
 */
export function tokensInRegion(region, { excludeActorUuid = '', includeSelf = !excludeActorUuid } = {}) {
  const tokens = Array.from(globalThis.canvas?.tokens?.placeables ?? []);
  if (!region || typeof region.testPoint !== 'function') return [];
  return tokens.filter(token => {
    const actor = token?.actor;
    if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) return false;
    if (!includeSelf && excludeActorUuid && actor.uuid === excludeActorUuid) return false;
    const doc = token.document ?? {};
    if (doc.hidden && !globalThis.game?.user?.isGM) return false;
    const center = token.center ?? {
      x: (doc.x ?? 0) + ((doc.width ?? 1) * (globalThis.canvas?.scene?.grid?.size ?? 100)) / 2,
      y: (doc.y ?? 0) + ((doc.height ?? 1) * (globalThis.canvas?.scene?.grid?.size ?? 100)) / 2
    };
    return region.testPoint({ x: center.x, y: center.y, elevation: doc.elevation ?? 0 });
  });
}

/**
 * Marks detected tokens as current user targets (PF2e style) and returns normalized target descriptors.
 */
export function applyAutoTargets(tokens = []) {
  const list = Array.isArray(tokens) ? tokens.filter(Boolean) : [];
  if (list.length && typeof list[0]?.setTarget === 'function') {
    list.forEach((token, idx) => {
      token.setTarget(true, {
        user: globalThis.game?.user,
        releaseOthers: idx === 0,
        groupSelection: idx > 0
      });
    });
  } else if (!list.length && globalThis.game?.user?.targets?.size) {
    for (const t of Array.from(globalThis.game.user.targets)) {
      t?.setTarget?.(false, { user: globalThis.game.user, releaseOthers: false });
    }
  }
  return damageTargets(list);
}

/**
 * Synchronizes auto-detected targets into pending/ready jutsu cards before attack/save resolution.
 */
export async function syncAreaTargetsToMessage(message, targets = []) {
  if (!message) return targets;
  const selected = Array.isArray(targets) ? targets : [];
  const patch = {};
  const npcCast = message.getFlag?.(ns, 'npcJutsuCast');
  if (npcCast && ['pending', 'paid'].includes(npcCast.status) && !Object.keys(npcCast.saves ?? {}).length) {
    patch[`flags.${ns}.npcJutsuCast.targets`] = selected;
  }
  const jutsuCard = message.getFlag?.(ns, 'jutsuCard');
  if (jutsuCard && jutsuCard.status === 'ready') {
    patch[`flags.${ns}.jutsuCard.targets`] = selected;
  }
  const dmg = message.getFlag?.(ns, 'damageUse');
  if (dmg && !dmg.attack && !message.getFlag?.(ns, 'defenseResults')) {
    patch[`flags.${ns}.damageUse.targets`] = selected;
  }
  if (Object.keys(patch).length && typeof message.update === 'function') {
    await message.update(patch);
  }
  return selected;
}

/**
 * Places a standalone region template (used by inline @Template[...] enrichers) with auto-targeting.
 */
export async function placeStandaloneTemplate(choice, { name = 'Área' } = {}) {
  if (!globalThis.canvas?.ready) {
    throw new Error('Abra uma cena antes de posicionar a área.');
  }
  const normalized = {
    shape: choice.shape,
    label: choice.label || name,
    ...(choice.diameter ? { diameter: choice.diameter } : {}),
    ...(choice.length ? { length: choice.length } : {}),
    ...(choice.width ? { width: choice.width } : {})
  };
  const units = canvas.scene.grid.units;
  const pixelsPerUnit = canvas.scene.grid.size / canvas.scene.grid.distance;
  const make = (x, y, direction) => regionShape(normalized, { units, pixelsPerUnit, x, y, direction });
  make(0, 0, 0);
  const prior = canvas.activeLayer;
  const regionData = {
    name: `${name} · ${normalized.label}`,
    color: game.user.color?.css ?? String(game.user.color ?? '#a93c22'),
    shapes: [make(0, 0, 0)],
    visibility: CONST.REGION_VISIBILITY?.ALWAYS ?? 0,
    highlightMode: 'coverage',
    displayMeasurements: true,
    ownership: { default: 0, [game.user.id]: 3 }
  };
  const doc = new CONFIG.Region.documentClass(regionData, { parent: canvas.scene });
  const preview = new CONFIG.Region.objectClass(doc);
  await preview.draw();
  canvas.regions.activate();
  canvas.regions.preview.addChild(preview);

  return new Promise((resolve, reject) => {
    let x = 0;
    let y = 0;
    let direction = 0;
    let finished = false;
    const refresh = () => {
      doc.updateSource({ shapes: [make(x, y, direction)] });
      preview.renderFlags.set({ refreshShapes: true });
    };
    const cleanup = () => {
      finished = true;
      canvas.stage.off('pointermove', move);
      canvas.stage.off('pointerdowncapture', down);
      window.removeEventListener('keydown', key, true);
      preview.destroy({ children: true });
      prior?.activate();
    };
    const move = e => {
      const p = e.getLocalPosition(canvas.stage);
      x = p.x;
      y = p.y;
      refresh();
    };
    const key = e => {
      if (['Escape', 'r', 'R'].includes(e.key)) {
        e.preventDefault?.();
        e.stopImmediatePropagation?.();
      }
      if (e.key === 'Escape') {
        cleanup();
        resolve(null);
      } else if (e.key === 'r' || e.key === 'R') {
        direction = (direction + (e.shiftKey ? -15 : 15) + 360) % 360;
        refresh();
      }
    };
    const down = async e => {
      if (finished) return;
      e.stopPropagation();
      if (e.button === 2) {
        cleanup();
        return resolve(null);
      }
      if (e.button !== 0) return;
      const p = e.getLocalPosition(canvas.stage);
      x = p.x;
      y = p.y;
      refresh();
      const data = doc.toObject();
      cleanup();
      try {
        const [region] = await canvas.scene.createEmbeddedDocuments('Region', [data]);
        const hits = tokensInRegion(region);
        const targets = applyAutoTargets(hits);
        globalThis.ui?.notifications?.info?.(`${targets.length} alvo(s) marcados na área.`);
        resolve(region);
      } catch (error) {
        reject(error);
      }
    };
    canvas.stage.on('pointermove', move);
    canvas.stage.on('pointerdowncapture', down);
    window.addEventListener('keydown', key, true);
    globalThis.ui?.notifications?.info?.(`Clique para posicionar ${normalized.label}. R: girar · Esc: cancelar.`);
  });
}

export async function refreshAreaTargets(message) {
  assertCastActive(message);
  const region = Array.from(globalThis.canvas?.scene?.regions ?? []).find(
    r => r.getFlag?.(ns, 'areaTemplate')?.messageUuid === message.uuid
  );
  if (!region) throw new Error('Posicione a área na cena primeiro.');
  const area = message.getFlag(ns, 'areaUse');
  const hits = tokensInRegion(region, { excludeActorUuid: area?.actorUuid ?? '' });
  const targets = applyAutoTargets(hits);
  await syncAreaTargetsToMessage(message, targets);
  globalThis.ui?.notifications?.info?.(`${targets.length} alvo(s) marcados na área.`);
  return targets;
}
