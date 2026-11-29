import { SnsMigrationBase } from '../base.mjs';

const TARGET_TYPES = new Set([
  'shinobi',
  'npc',
  'companion',
  'party',
  'loot',
  'hazard',
  'vehicle',
  'squad'
]);

/**
 * Migration 004: initializes containerId/collapsed on items and Loot/Merchant fields + schemaVersion v4.
 */
export class Migration004InventoryContainersLoot extends SnsMigrationBase {
  static version = 4;
  static label = 'Atualizar inventário (containers/loot) para esquema v4';

  async updateItem(item) {
    if (!item?.system) return null;
    const patch = {};
    if (typeof item.system.containerId !== 'string') {
      patch['system.containerId'] = '';
    }
    if (typeof item.system.collapsed !== 'boolean') {
      patch['system.collapsed'] = false;
    }
    return Object.keys(patch).length ? patch : null;
  }

  async updateActor(actor) {
    if (!actor || !TARGET_TYPES.has(actor.type)) return null;
    const patch = {};
    const current = Number(actor.system?.schemaVersion ?? 0);
    if (!Number.isInteger(current) || current < 4) {
      patch['system.schemaVersion'] = 4;
    }
    if (actor.type === 'loot') {
      if (!['loot', 'merchant'].includes(actor.system?.lootSheetType)) {
        patch['system.lootSheetType'] = 'loot';
      }
      if (!Number.isInteger(actor.system?.priceModifier)) {
        patch['system.priceModifier'] = 100;
      }
    }
    return Object.keys(patch).length ? patch : null;
  }
}
