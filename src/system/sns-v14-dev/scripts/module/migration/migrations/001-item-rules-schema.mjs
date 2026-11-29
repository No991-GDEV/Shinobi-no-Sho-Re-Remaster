import { SnsMigrationBase } from '../base.mjs';

/**
 * Migration 001: guarantees item.system.rules is always an Array across existing items.
 */
export class Migration001ItemRulesSchema extends SnsMigrationBase {
  static version = 1;
  static label = 'Garantir system.rules em itens existentes';

  async updateItem(item) {
    if (!item?.system || Array.isArray(item.system.rules)) return null;
    return { 'system.rules': [] };
  }
}
