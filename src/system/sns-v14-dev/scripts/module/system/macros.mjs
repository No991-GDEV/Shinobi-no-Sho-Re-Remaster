import { useJutsu } from '../../jutsu-use.mjs';
import { SnsCheck } from './check/check.mjs';
import { toggleActorRollOption } from '../actor/synthetics.mjs';

function resolveActor(actorId) {
  if (actorId) {
    const byId = globalThis.game?.actors?.get?.(actorId);
    if (byId) return byId;
  }
  const controlled = Array.from(globalThis.canvas?.tokens?.controlled ?? []);
  return controlled[0]?.actor ?? globalThis.game?.user?.character ?? null;
}

/**
 * Runtime API called by hotbar macros (game.sns.macros).
 */
export const snsMacroApi = Object.freeze({
  async rollStrike(actorId, itemId = null, variant = null) {
    const actor = resolveActor(actorId);
    if (!actor) return globalThis.ui?.notifications?.warn?.('Ator não encontrado para a macro.');
    const strike = (actor.system?.actions ?? []).find(s => s.slug === (itemId || variant) || s.item?.id === itemId);
    if (!strike) return globalThis.ui?.notifications?.warn?.('Ataque não encontrado na ficha.');
    return strike.attack({ variant });
  },

  async useJutsu(actorId, itemId) {
    const actor = resolveActor(actorId);
    const item = actor?.items?.get?.(itemId);
    if (!actor || !item) return globalThis.ui?.notifications?.warn?.('Jutsu não encontrado na ficha.');
    return useJutsu(actor, item);
  },

  async rollCheck(actorId, checkKey) {
    const actor = resolveActor(actorId);
    if (!actor || !checkKey) return globalThis.ui?.notifications?.warn?.('Teste indisponível para a macro.');
    return SnsCheck.roll(actor, checkKey);
  },

  async toggleOption(actorId, option) {
    const actor = resolveActor(actorId);
    if (!actor || !option) return;
    return toggleActorRollOption(actor, option);
  }
});

/**
 * Pure payload generator converting sheet drag data into an executable Foundry Macro script.
 */
export function buildMacroPayload(data = {}) {
  const actorId = String(data.actorId ?? '');
  if (data.type === 'SnsMacro') {
    if (data.macroKind === 'strike') {
      const slug = JSON.stringify(data.slug ?? data.itemId ?? '');
      const variant = JSON.stringify(data.variant ?? null);
      return {
        name: data.label || 'Ataque SNS',
        type: 'script',
        img: data.img || 'icons/svg/sword.svg',
        command: `game.sns.macros.rollStrike(${JSON.stringify(actorId)}, ${slug}, ${variant});`
      };
    }
    if (data.macroKind === 'jutsu') {
      return {
        name: data.label || 'Jutsu SNS',
        type: 'script',
        img: data.img || 'icons/svg/fire.svg',
        command: `game.sns.macros.useJutsu(${JSON.stringify(actorId)}, ${JSON.stringify(data.itemId ?? '')});`
      };
    }
    if (data.macroKind === 'check') {
      return {
        name: data.label || 'Teste SNS',
        type: 'script',
        img: data.img || 'icons/svg/d20-grey.svg',
        command: `game.sns.macros.rollCheck(${JSON.stringify(actorId)}, ${JSON.stringify(data.checkKey ?? '')});`
      };
    }
    if (data.macroKind === 'toggle') {
      return {
        name: data.label || 'Alternar Opção',
        type: 'script',
        img: data.img || 'icons/svg/aura.svg',
        command: `game.sns.macros.toggleOption(${JSON.stringify(actorId)}, ${JSON.stringify(data.option ?? '')});`
      };
    }
  }
  return null;
}

export function installHotbarDropHooks() {
  Hooks.on('hotbarDrop', (bar, data, slot) => {
    if (!data) return true;
    if (data.type === 'SnsMacro') {
      const payload = buildMacroPayload(data);
      if (!payload) return true;
      void (async () => {
        const MacroCls = globalThis.Macro ?? globalThis.foundry?.documents?.Macro;
        const existing = globalThis.game?.macros?.find?.(m => m.name === payload.name && m.command === payload.command);
        const macro = existing ?? (await MacroCls?.create?.(payload));
        if (macro) await globalThis.game?.user?.assignHotbarMacro?.(macro, slot);
      })();
      return false;
    }

    if (data.type === 'Item' && data.uuid) {
      void (async () => {
        const item = await globalThis.fromUuid?.(data.uuid);
        if (!item?.actor) return;
        const kind = item.type === 'jutsu' ? 'jutsu' : ['weapon', 'attack'].includes(item.type) ? 'strike' : null;
        if (!kind) return;
        const payload = buildMacroPayload({
          type: 'SnsMacro',
          macroKind: kind,
          actorId: item.actor.id,
          itemId: item.id,
          slug: item.id,
          label: item.name,
          img: item.img
        });
        if (!payload) return;
        const MacroCls = globalThis.Macro ?? globalThis.foundry?.documents?.Macro;
        const macro = await MacroCls?.create?.(payload);
        if (macro) await globalThis.game?.user?.assignHotbarMacro?.(macro, slot);
      })();
      return false;
    }
    return true;
  });
}
