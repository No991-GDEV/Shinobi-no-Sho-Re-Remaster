import { SnsMigrationBase } from '../base.mjs';

const TARGET_TYPES = new Set(['shinobi', 'npc', 'companion', 'party']);

/**
 * Migration 002: upgrades actor schemaVersion to 3 non-destructively.
 */
export class Migration002ActorSchemaV3 extends SnsMigrationBase {
  static version = 2;
  static label = 'Atualizar fichas para esquema v3';

  async updateActor(actor) {
    if (!actor || !TARGET_TYPES.has(actor.type)) return null;
    const current = Number(actor.system?.schemaVersion ?? 0);
    if (Number.isInteger(current) && current >= 3) return null;
    return { 'system.schemaVersion': 3 };
  }
}
