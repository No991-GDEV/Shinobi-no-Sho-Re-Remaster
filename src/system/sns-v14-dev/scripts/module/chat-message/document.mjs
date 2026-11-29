const ns = 'sns-v14-dev';
const BaseChatMessage =
  typeof globalThis.foundry?.documents?.ChatMessage === 'function'
    ? globalThis.foundry.documents.ChatMessage
    : class {};

/**
 * PF2e-style ChatMessage subclass exposing typed accessors for SNS flags.
 */
export class SnsChatMessage extends BaseChatMessage {
  get snsFlags() {
    return this.flags?.[ns] ?? {};
  }

  get isDamageRoll() {
    return Boolean(this.snsFlags.damageUse || this.snsFlags.damagePresentation);
  }

  get isCheckRoll() {
    return Boolean(this.snsFlags.check && this.rolls?.length);
  }

  get isJutsuCard() {
    return Boolean(this.snsFlags.jutsuCard || this.snsFlags.npcJutsuCast || this.snsFlags.jutsuUse);
  }

  get targets() {
    return (
      this.snsFlags.jutsuCard?.targets ??
      this.snsFlags.damageUse?.targets ??
      this.snsFlags.npcJutsuCast?.targets ??
      this.snsFlags.jutsuUse?.targets ??
      []
    );
  }

  get item() {
    const itemUuid =
      this.snsFlags.jutsuCard?.itemUuid ??
      this.snsFlags.damageUse?.itemUuid ??
      this.snsFlags.npcJutsuCast?.itemUuid ??
      this.snsFlags.jutsuUse?.itemUuid;
    if (itemUuid && typeof globalThis.fromUuidSync === 'function') {
      try {
        return globalThis.fromUuidSync(itemUuid) ?? null;
      } catch {
        return null;
      }
    }
    const actorId = this.speaker?.actor;
    const itemId = this.snsFlags.jutsu?.itemId;
    if (actorId && itemId) {
      return globalThis.game?.actors?.get?.(actorId)?.items?.get?.(itemId) ?? null;
    }
    return null;
  }
}
