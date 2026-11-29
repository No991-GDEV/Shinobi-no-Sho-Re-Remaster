import { SnsMigrationBase } from '../base.mjs';

const ns = 'sns-v14-dev';

/**
 * Migration 003: validates world defenseFlowMode setting for v3 Card-First pipeline.
 */
export class Migration003JutsuCardFlags extends SnsMigrationBase {
  static version = 3;
  static label = 'Validar configurações de combate v3';

  async updateWorld() {
    try {
      const mode = globalThis.game?.settings?.get?.(ns, 'defenseFlowMode');
      if (mode !== 'pre-roll' && mode !== 'post-roll') {
        await globalThis.game?.settings?.set?.(ns, 'defenseFlowMode', 'pre-roll');
        return true;
      }
    } catch {
      return false;
    }
    return false;
  }
}
