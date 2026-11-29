import { applyCondition, endCondition } from '../../condition-application.mjs';
import { loadCanonicalLibrary } from '../../canonical-content.mjs';

/**
 * PF2e-style centralized condition API (exposed on game.sns.ConditionManager).
 */
export class SnsConditionManager {
  static getCondition(actor, conditionId) {
    if (!actor || !conditionId) return null;
    const needle = String(conditionId).trim();
    return (
      Array.from(actor.items ?? []).find(
        i =>
          (i.type === 'condition' || i.system?.appliedCondition?.managed) &&
          i.system?.appliedCondition?.active !== false &&
          (i.id === needle || i.system?.contentId === needle || i.name === needle)
      ) ?? null
    );
  }

  static async apply(actor, conditionId, options = {}) {
    if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) {
      throw new Error('Somente personagens, NPCs ou companheiros podem receber condições.');
    }
    const library = options.library ?? (await loadCanonicalLibrary().catch(() => null));
    return applyCondition(actor, conditionId, options, library);
  }

  static async end(actor, itemIdOrConditionId) {
    if (!actor || !itemIdOrConditionId) return null;
    const item =
      actor.items?.get?.(itemIdOrConditionId) ??
      SnsConditionManager.getCondition(actor, itemIdOrConditionId);
    if (!item) return null;
    if (item.system?.appliedCondition?.managed) {
      return endCondition(actor, item.id);
    }
    if (typeof item.delete === 'function') {
      await item.delete();
      return item;
    }
    return null;
  }

  static async applyToSelectedTokens(conditionId, options = {}) {
    const tokens = Array.from(globalThis.canvas?.tokens?.controlled ?? []);
    if (!tokens.length) {
      globalThis.ui?.notifications?.warn?.('Selecione ao menos um token na cena.');
      return [];
    }
    const library = options.library ?? (await loadCanonicalLibrary().catch(() => null));
    const results = [];
    for (const token of tokens) {
      const actor = token?.actor;
      if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM)) continue;
      results.push(await applyCondition(actor, conditionId, options, library));
    }
    return results;
  }
}
