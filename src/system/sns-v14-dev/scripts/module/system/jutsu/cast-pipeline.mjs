import { assertCastActive } from '../../../cast-undo-core.mjs';
import { damageTargets, damageSnapshot, jutsuDamageProfile } from '../../../damage-source.mjs';
import { jutsuAreas } from '../../../area-core.mjs';
import { createChatCard, rollMessageMode, inheritMessageMode } from '../../../message-mode.mjs';
import { techniqueCard } from '../../../technique-card.mjs';
import { checkFlavor } from '../../../chat-card.mjs';
import { jutsuProjection } from '../../../item-view.mjs';
import { SnsCheckDialog } from '../../../check-dialog.mjs';
import { useSnapshot, rolledCheck } from '../../../jutsu-outcomes.mjs';
import { afterJutsuMessage } from '../../../jutsu-application.mjs';
import { prepareProjectilePacket } from '../../../projectile-allocation.mjs';
import { rollWithLegado } from '../../../legado-fortune.mjs';
import { illusionActionBlock } from '../../../magen-core.mjs';
import { techniqueRestriction } from '../../../transformation-core.mjs';
import { prepareAttackDefense } from '../action/defense-flow.mjs';
import { applySyntheticsToDamageProfile } from '../action/strike.mjs';

const ns = 'sns-v14-dev';
const busy = new Set();

function testPrecision(actor, key) {
  if (!actor || !key) return null;
  if (actor.type === 'shinobi') return actor.system?.derived?.combat?.[key]?.precision ?? null;
  return actor.system?.stats?.[key] ?? null;
}

async function resolveCardTargets(card) {
  const userTargets = Array.from(globalThis.game?.user?.targets ?? []).filter(t => t?.actor);
  if (userTargets.length) return userTargets;
  const saved = Array.isArray(card?.targets) ? card.targets : [];
  if (!saved.length || typeof globalThis.fromUuid !== 'function') return [];
  const resolved = await Promise.all(
    saved.map(async t => ({ actor: await globalThis.fromUuid(t.uuid).catch(() => null), name: t.name }))
  );
  return resolved.filter(t => t.actor);
}

/**
 * Step 1 of unified Card-First Jutsu Flow:
 * Pays chakra up front (protected by Cast-Undo) and posts a single tactical card
 * in order: [1. Area] -> [2. Attack / Targets] -> [3. Damage] -> [4. Effects].
 */
export async function createStructuredJutsuCard(
  actor,
  item,
  { projection, paymentUuid = '', targets = [], messageMode = null } = {}
) {
  const mode = rollMessageMode(messageMode);
  const areaUse = jutsuAreas(item, projection);
  const selected = damageTargets(targets ?? []);
  const jutsuCard = {
    version: 1,
    status: 'ready',
    actorUuid: actor.uuid,
    itemUuid: item.uuid,
    usedLevel: projection.usedLevel,
    testKey: projection.data.test,
    targets: selected,
    hasArea: Boolean(areaUse?.choices?.length),
    attackUuid: ''
  };
  return createChatCard(
    {
      speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
      content: techniqueCard(item, projection, null),
      flags: {
        [ns]: {
          ...(paymentUuid ? { jutsuPayment: paymentUuid } : {}),
          jutsuCard,
          ...(areaUse ? { areaUse } : {}),
          messageMode: mode,
          check: { actorImg: actor.img, key: 'jutsu' },
          jutsu: { itemId: item.id, usedLevel: projection.usedLevel, chakraCost: projection.cost }
        }
      }
    },
    { messageMode: mode }
  );
}

/**
 * Updates stored targets on a ready Card-First structured jutsu message from current user targets.
 */
export async function updateStructuredJutsuTargets(message) {
  assertCastActive(message);
  const card = message?.getFlag?.(ns, 'jutsuCard');
  if (!card || card.status !== 'ready') {
    throw new Error('Os alvos só podem mudar antes da rolagem de ataque.');
  }
  const actor = await globalThis.fromUuid?.(card.actorUuid);
  if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM)) {
    throw new Error('Sem permissão para atualizar os alvos desta técnica.');
  }
  const selected = damageTargets(Array.from(globalThis.game?.user?.targets ?? []));
  await message.update({ [`flags.${ns}.jutsuCard.targets`]: selected });
  return selected;
}

/**
 * Step 2 of unified Card-First Jutsu Flow:
 * Validates caster/projection, reads targets (from scene selection or auto-targeted region),
 * opens the check dialog, prepares pre-roll or post-roll defenses, rolls, and posts the attack card.
 */
export async function rollStructuredJutsuAttack(message) {
  assertCastActive(message);
  const card = message?.getFlag?.(ns, 'jutsuCard');
  if (!card || card.status !== 'ready' || busy.has(message.uuid)) return null;
  const actor = await globalThis.fromUuid?.(card.actorUuid);
  const item = await globalThis.fromUuid?.(card.itemUuid);
  if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM) || item?.actor !== actor) {
    throw new Error('Somente o controlador do personagem pode rolar este ataque.');
  }
  const key = card.testKey;
  const precision = testPrecision(actor, key);
  if (!Number.isInteger(precision)) {
    throw new Error(`Informe a precisão de ${String(key).toUpperCase()} do ator antes do teste.`);
  }

  busy.add(message.uuid);
  try {
    const restricted =
      illusionActionBlock(actor, { attack: true }) || techniqueRestriction(actor, item);
    if (restricted) throw new Error(restricted);

    const projection = jutsuProjection(item, { usedLevel: card.usedLevel });
    if (!projection?.valid || projection.noRoll || projection.resistanceCast) {
      throw new Error(projection?.problems?.join(' ') || 'A técnica mudou e não permite mais este ataque.');
    }

    const targets = await resolveCardTargets(card);
    const targetCount = new Set(targets.filter(t => t?.actor).map(t => t.actor.uuid)).size;
    if (projection.combatProfile?.maxTargets && targetCount > projection.combatProfile.maxTargets) {
      throw new Error(`Esta técnica permite até ${projection.combatProfile.maxTargets} alvo(s) neste estágio.`);
    }
    const { submerged } = await import('../../../advanced-core.mjs');
    if (targets.some(t => t?.actor && submerged(t.actor))) {
      throw new Error('Alvos submersos em Colisão de Ondas não podem receber outros ataques físicos. Desmarque-os.');
    }

    const defaultMode = inheritMessageMode(message);
    const title = `${item.name} · Chakra ${projection.cost}`;
    const dialog =
      actor.type === 'shinobi'
        ? await SnsCheckDialog.prompt(actor, key, title, null, { messageMode: defaultMode })
        : await SnsCheckDialog.promptRecorded(
            actor,
            { key, name: title, precision, die: '2d8' },
            null,
            { messageMode: defaultMode }
          );
    if (!dialog || (!actor.isOwner && !globalThis.game?.user?.isGM)) return null;

    const latest = message.getFlag(ns, 'jutsuCard');
    if (!latest || latest.status !== 'ready') return null;
    assertCastActive(message);

    const messageMode = rollMessageMode(dialog.messageMode);
    const use = useSnapshot(actor, item, projection, targets, { allowUntargeted: true });
    const rawProfile = jutsuDamageProfile(projection);
    const profile = applySyntheticsToDamageProfile(actor, rawProfile);
    const damageUse = damageSnapshot(actor, item, profile, targets);
    if (!(await prepareProjectilePacket(damageUse))) return null;

    const defensePrep = await prepareAttackDefense(actor, item, damageUse?.profile, targets, {
      messageMode,
      useJutsuPreDefense: true
    });
    if (defensePrep === null) return null;

    assertCastActive(message);
    const roll = await rollWithLegado(actor, dialog.spec, { kind: 'attack', messageMode });
    const attack = rolledCheck(roll, dialog.spec);
    if (damageUse) {
      damageUse.attack = attack;
      if (defensePrep.defenseRequestUuid) damageUse.defenseRequestUuid = defensePrep.defenseRequestUuid;
      if (defensePrep.postRollDefense) damageUse.postRollDefense = true;
    }
    if (use) use.attack = attack;

    const child = await roll.toMessage(
      {
        speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
        flavor: techniqueCard(item, projection, use) + checkFlavor(dialog.spec, { compact: true }),
        flags: {
          [ns]: {
            castRootUuid: message.uuid,
            ...(damageUse ? { damageUse } : {}),
            ...(use ? { jutsuUse: use } : {}),
            messageMode,
            check: { actorImg: actor.img, key },
            jutsu: { itemId: item.id, usedLevel: projection.usedLevel, chakraCost: projection.cost }
          }
        }
      },
      { messageMode }
    );

    await message.update({
      [`flags.${ns}.jutsuCard.status`]: 'attacked',
      [`flags.${ns}.jutsuCard.attackUuid`]: child.uuid,
      [`flags.${ns}.jutsuCard.targets`]: damageTargets(targets)
    });
    await afterJutsuMessage(child);
    return child;
  } finally {
    busy.delete(message.uuid);
  }
}
