import { itemCategory } from '../../sheet-profiles.mjs';
import { createChatCard } from '../../message-mode.mjs';
import { escapeHtml } from '../../kernel.mjs';

export const PHYSICAL_CATEGORIES = new Set([
  'weapons',
  'armor',
  'equipment',
  'consumables',
  'ammunition',
  'treasures',
  'containers'
]);

export const PHYSICAL_TYPES = new Set([
  'weapon',
  'armor',
  'shield',
  'equipment',
  'consumable',
  'ammunition',
  'container',
  'treasure',
  'kit',
  'document',
  'formula'
]);

export function isPhysicalInventoryItem(item) {
  if (!item) return false;
  if (item.flags?.['sns-v14-dev']?.supportFists || item.flags?.['sns-v14-dev']?.bladeHand) return false;
  return PHYSICAL_CATEGORIES.has(itemCategory(item)) || PHYSICAL_TYPES.has(item.type);
}

/**
 * Computes real compartment inventory load for an Actor (canonical basic limit = 3).
 */
export function computeInventoryLoad(items, { limit = 3 } = {}) {
  let total = 0;
  let unknownCount = 0;

  for (const item of Array.from(items ?? [])) {
    if (!isPhysicalInventoryItem(item)) continue;
    const qty = Number(item.system?.quantity ?? 1);
    if (!Number.isFinite(qty) || qty <= 0) continue;
    const comp = item.system?.compartments;
    if (comp === null || comp === undefined || !Number.isFinite(Number(comp))) {
      unknownCount += 1;
      continue;
    }
    total += Number(comp) * qty;
  }

  const safeLimit = Math.max(1, Number(limit) || 3);
  const percent = Math.min(100, Math.round((total / safeLimit) * 100));
  const state = total > safeLimit ? 'overloaded' : total === safeLimit ? 'warning' : 'normal';
  const label = unknownCount > 0 ? `${total} (+${unknownCount} sem medida)` : String(total);

  return { total, unknownCount, limit: safeLimit, percent, state, label };
}

/**
 * Groups presented inventory items into nested Containers and loose items safely (cycle-free).
 */
export function buildInventoryTree(entries) {
  const list = Array.isArray(entries) ? entries : [];
  const containerIds = new Set(
    list.filter(e => e.type === 'container' || e.category === 'containers').map(e => e.id)
  );

  const byContainer = new Map();
  const looseEntries = [];

  for (const entry of list) {
    const parentId = entry.system?.containerId || '';
    if (parentId && parentId !== entry.id && containerIds.has(parentId)) {
      if (!byContainer.has(parentId)) byContainer.set(parentId, []);
      byContainer.get(parentId).push(entry);
    } else {
      looseEntries.push(entry);
    }
  }

  const containers = list
    .filter(e => containerIds.has(e.id))
    .map(c => {
      const contents = byContainer.get(c.id) ?? [];
      let contentsCompartments = 0;
      for (const child of contents) {
        const comp = Number(child.compartments);
        const qty = Number(child.quantity ?? 1);
        if (Number.isFinite(comp) && Number.isFinite(qty)) contentsCompartments += comp * qty;
      }
      return {
        ...c,
        collapsed: Boolean(c.system?.collapsed),
        contents,
        contentsCount: contents.length,
        contentsCompartments
      };
    });

  return { containers, looseEntries };
}

export async function moveItemToContainer(actor, itemId, containerId = '') {
  if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM)) {
    throw new Error('Sem permissão para organizar este inventário.');
  }
  const item = actor.items?.get?.(itemId);
  if (!item) throw new Error('Item não encontrado.');
  const targetId = String(containerId || '').trim();
  if (targetId) {
    if (targetId === item.id) throw new Error('Um recipiente não pode conter a si mesmo.');
    const target = actor.items?.get?.(targetId);
    if (!target || (target.type !== 'container' && itemCategory(target) !== 'containers')) {
      throw new Error('Recipiente de destino inválido.');
    }
    let cursor = target;
    const visited = new Set([item.id]);
    while (cursor?.system?.containerId) {
      if (visited.has(cursor.system.containerId)) {
        throw new Error('Movimento recusado para evitar aninhamento circular.');
      }
      visited.add(cursor.system.containerId);
      cursor = actor.items?.get?.(cursor.system.containerId);
    }
  }
  await item.update({ 'system.containerId': targetId });
  return item;
}

export async function toggleContainerCollapsed(actor, containerId) {
  if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM)) return null;
  const item = actor.items?.get?.(containerId);
  if (!item) return null;
  await item.update({ 'system.collapsed': !item.system?.collapsed });
  return !item.system?.collapsed;
}

/**
 * Computes unit price in Ryo for an inventory item (respecting merchant priceModifier%).
 */
export function effectiveItemPrice(item, priceModifier = 100) {
  const direct = item?.system?.price;
  const detailRaw = item?.system?.details?.price;
  const base = Number.isFinite(Number(direct)) && direct !== null && direct !== ''
    ? Number(direct)
    : Number(String(detailRaw ?? '').replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(base) || base <= 0) return 0;
  const mult = Number.isFinite(Number(priceModifier)) ? Math.max(0, Number(priceModifier)) / 100 : 1;
  return Math.max(0, Math.round(base * mult));
}

export function readActorRyo(actor) {
  if (!actor) return null;
  if (actor.type === 'shinobi') return actor.system?.finances?.ryo ?? null;
  return actor.system?.details?.funds ?? null;
}

function ryoUpdatePath(actor) {
  return actor?.type === 'shinobi' ? 'system.finances.ryo' : 'system.details.funds';
}

/**
 * Transfers an inventory item (with optional quantity stacking) between two actors.
 */
export async function transferInventoryItem(sourceActor, targetActor, itemId, { quantity = null } = {}) {
  if (!sourceActor || !targetActor || sourceActor.uuid === targetActor.uuid) {
    throw new Error('Origem ou destino inválido para transferência.');
  }
  const sourceItem = sourceActor.items?.get?.(itemId);
  if (!sourceItem || !isPhysicalInventoryItem(sourceItem)) {
    throw new Error('Somente itens físicos podem ser transferidos.');
  }
  if (
    !globalThis.game?.user?.isGM &&
    (!sourceActor.isOwner || !targetActor.isOwner)
  ) {
    throw new Error('Você precisa de permissão nas duas fichas para transferir itens.');
  }

  const available = Math.max(1, Number(sourceItem.system?.quantity ?? 1));
  const moveQty =
    quantity === null
      ? available
      : Math.min(available, Math.max(1, Math.trunc(Number(quantity) || 1)));

  const existing = Array.from(targetActor.items ?? []).find(
    i =>
      i.type === sourceItem.type &&
      i.name === sourceItem.name &&
      (i.system?.contentId ?? '') === (sourceItem.system?.contentId ?? '') &&
      i.type !== 'container'
  );

  let targetItem;
  if (existing) {
    const nextQty = Number(existing.system?.quantity ?? 0) + moveQty;
    await existing.update({ 'system.quantity': nextQty });
    targetItem = existing;
  } else {
    const raw = sourceItem.toObject ? sourceItem.toObject() : structuredClone(sourceItem);
    delete raw._id;
    raw.system ??= {};
    raw.system.containerId = '';
    raw.system.equipped = false;
    raw.system.quantity = moveQty;
    const [created] = await targetActor.createEmbeddedDocuments('Item', [raw]);
    targetItem = created;
  }

  if (moveQty >= available) {
    await sourceItem.delete();
  } else {
    await sourceItem.update({ 'system.quantity': available - moveQty });
  }

  return { movedQuantity: moveQty, targetItem };
}

/**
 * Purchases an item from a merchant Loot actor, deducting Ryo from buyer and transferring item.
 */
export async function purchaseLootItem(merchantActor, buyerActor, itemId, { quantity = 1 } = {}) {
  if (!merchantActor || merchantActor.type !== 'loot') {
    throw new Error('A origem não é uma ficha de depósito/loja.');
  }
  if ((merchantActor.system?.lootSheetType ?? 'loot') !== 'merchant') {
    throw new Error('Esta ficha não está configurada como Loja/Mercador.');
  }
  if (!buyerActor) throw new Error('Selecione um comprador válido.');
  const item = merchantActor.items?.get?.(itemId);
  if (!item) throw new Error('Item indisponível na loja.');

  const qty = Math.max(1, Math.trunc(Number(quantity) || 1));
  const unitPrice = effectiveItemPrice(item, merchantActor.system?.priceModifier ?? 100);
  const totalCost = unitPrice * qty;
  const buyerFunds = Number(readActorRyo(buyerActor) ?? 0);

  if (!Number.isFinite(buyerFunds) || buyerFunds < totalCost) {
    throw new Error(`Ryo insuficiente: ${buyerActor.name} precisa de ${totalCost} Ryo.`);
  }

  const transferred = await transferInventoryItem(merchantActor, buyerActor, itemId, { quantity: qty });
  await buyerActor.update({ [ryoUpdatePath(buyerActor)]: buyerFunds - totalCost });

  const merchantFunds = readActorRyo(merchantActor);
  if (Number.isFinite(merchantFunds)) {
    await merchantActor.update({ [ryoUpdatePath(merchantActor)]: Number(merchantFunds) + totalCost });
  }

  await createChatCard?.({
    speaker: globalThis.foundry?.documents?.ChatMessage?.getSpeaker?.({ actor: buyerActor }) ?? {},
    content: `<p><strong>Compra · ${escapeHtml(merchantActor.name)}</strong></p><p>${escapeHtml(buyerActor.name)} comprou ${qty}× ${escapeHtml(item.name)} por ${totalCost} Ryo.</p>`
  });

  return { ...transferred, totalCost };
}

/**
 * Loots all physical items (and available Ryo in loot mode) from a Loot sheet to targetActor.
 */
export async function lootAllItems(lootActor, targetActor) {
  if (!lootActor || !targetActor || lootActor.uuid === targetActor.uuid) {
    throw new Error('Selecione o personagem que vai recolher os itens.');
  }
  const items = Array.from(lootActor.items ?? []).filter(
    i => isPhysicalInventoryItem(i) && (i.system?.quantity ?? 1) > 0
  );
  let itemsMoved = 0;
  for (const item of items) {
    await transferInventoryItem(lootActor, targetActor, item.id);
    itemsMoved += 1;
  }

  let ryoMoved = 0;
  if ((lootActor.system?.lootSheetType ?? 'loot') === 'loot') {
    const lootFunds = Number(readActorRyo(lootActor) ?? 0);
    if (Number.isFinite(lootFunds) && lootFunds > 0) {
      const targetFunds = Number(readActorRyo(targetActor) ?? 0);
      await targetActor.update({ [ryoUpdatePath(targetActor)]: targetFunds + lootFunds });
      await lootActor.update({ [ryoUpdatePath(lootActor)]: 0 });
      ryoMoved = lootFunds;
    }
  }

  return { itemsMoved, ryoMoved };
}

/**
 * Adds or subtracts Ryo for an Actor (usable by editable owners like PF2e Add/Remove Coins).
 */
export async function adjustActorRyo(actor, delta, { allowNegative = false } = {}) {
  if (!actor) throw new Error('Ator inválido para ajuste de Ryo.');
  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    throw new Error('Sem permissão para alterar Ryo nesta ficha.');
  }
  const amount = Math.trunc(Number(delta));
  if (!Number.isFinite(amount) || amount === 0) {
    throw new Error('Informe um valor inteiro diferente de zero.');
  }
  const rawCur = readActorRyo(actor);
  const before = Number.isFinite(Number(rawCur)) && rawCur !== null ? Math.trunc(Number(rawCur)) : 0;
  const after = before + amount;
  if (!allowNegative && after < 0) {
    throw new Error(`Ryo insuficiente: saldo atual é ${before} Ryo.`);
  }
  await actor.update({ [ryoUpdatePath(actor)]: after });
  return { before, after, delta: amount };
}

/**
 * Sets an explicit Ryo balance on an Actor (or null if cleared).
 */
export async function setActorRyo(actor, value) {
  if (!actor) throw new Error('Ator inválido para definir Ryo.');
  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    throw new Error('Sem permissão para alterar Ryo nesta ficha.');
  }
  if (value === null || value === undefined || String(value).trim() === '') {
    await actor.update({ [ryoUpdatePath(actor)]: null });
    return null;
  }
  const next = Math.trunc(Number(value));
  if (!Number.isFinite(next) || next < 0) {
    throw new Error('Informe um saldo inteiro não negativo.');
  }
  await actor.update({ [ryoUpdatePath(actor)]: next });
  return next;
}

/**
 * Sells a physical inventory item for a percentage of its unit price (PF2e default 50%).
 */
export async function sellInventoryItem(actor, itemId, { quantity = 1, ratio = 0.5, overrideUnitPrice = null } = {}) {
  if (!actor) throw new Error('Ator inválido para vender item.');
  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    throw new Error('Sem permissão para vender itens nesta ficha.');
  }
  const item = actor.items?.get?.(itemId);
  if (!item || !isPhysicalInventoryItem(item)) {
    throw new Error('Item não encontrado ou não vendável.');
  }
  const available = Math.max(1, Math.trunc(Number(item.system?.quantity ?? 1) || 1));
  const qty = Math.min(available, Math.max(1, Math.trunc(Number(quantity) || 1)));
  const unitPrice = Number.isFinite(Number(overrideUnitPrice)) && overrideUnitPrice !== null
    ? Math.max(0, Math.round(Number(overrideUnitPrice)))
    : effectiveItemPrice(item, 100);
  if (unitPrice <= 0) {
    throw new Error(`${item.name} não possui preço informado para venda.`);
  }
  const safeRatio = Math.max(0, Math.min(1, Number.isFinite(Number(ratio)) ? Number(ratio) : 0.5));
  const payout = Math.floor(unitPrice * qty * safeRatio);

  const money = payout > 0 ? await adjustActorRyo(actor, payout) : { before: readActorRyo(actor) ?? 0, after: readActorRyo(actor) ?? 0 };
  if (qty >= available) {
    await item.delete();
  } else {
    await item.update({ 'system.quantity': available - qty });
  }
  return { itemName: item.name, quantity: qty, unitPrice, payout, ratio: safeRatio, newRyo: money.after };
}

/**
 * Sells all treasure items ("treasures" category) that have a known positive price at 100% value.
 */
export async function sellAllTreasureItems(actor, { ratio = 1 } = {}) {
  if (!actor) throw new Error('Ator inválido para vender tesouros.');
  if (!actor.isOwner && !globalThis.game?.user?.isGM) {
    throw new Error('Sem permissão para vender tesouros nesta ficha.');
  }
  const treasures = Array.from(actor.items ?? []).filter(
    i => itemCategory(i) === 'treasures' && effectiveItemPrice(i, 100) > 0 && Number(i.system?.quantity ?? 1) > 0
  );
  let count = 0;
  let totalPayout = 0;
  let newRyo = readActorRyo(actor) ?? 0;
  for (const item of treasures) {
    const qty = Math.max(1, Math.trunc(Number(item.system?.quantity ?? 1) || 1));
    const res = await sellInventoryItem(actor, item.id, { quantity: qty, ratio });
    count += qty;
    totalPayout += res.payout;
    newRyo = res.newRyo;
  }
  return { count, totalPayout, newRyo };
}
