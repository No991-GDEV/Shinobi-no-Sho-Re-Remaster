import { declareDefenses } from '../../../defense-workflow.mjs';
import { declareJutsuDefenses } from '../../../pre-defense.mjs';
import { damageTargets } from '../../../damage-source.mjs';
import { defenseChoices, defenseSpec, mayRespondToDefense } from '../../../defense-choices.mjs';
import { fixedDefensePrecision } from '../../../defense-context.mjs';
import { characteristicEffects } from '../../../characteristic-effects.mjs';
import { attackOutcome, rolledCheck } from '../../../jutsu-outcomes.mjs';
import { rollWithLegado } from '../../../legado-fortune.mjs';
import { checkFlavor } from '../../../chat-card.mjs';
import { isProcessor } from '../../../processor-authority.mjs';
import { isGeneratedMinion } from '../../../npc-minion-policy.mjs';
import { withEffectLock } from '../../../effect-lifecycle.mjs';
import { inheritMessageMode } from '../../../message-mode.mjs';

const ns = 'sns-v14-dev';
const safeKey = uuid => uuid.replaceAll('.', '~');

export function defenseFlowMode() {
  try {
    const mode = globalThis.game?.settings?.get?.(ns, 'defenseFlowMode');
    return mode === 'post-roll' ? 'post-roll' : 'pre-roll';
  } catch {
    return 'pre-roll';
  }
}

export async function prepareAttackDefense(
  actor,
  item,
  profile,
  targets,
  { messageMode = 'public', useJutsuPreDefense = false } = {}
) {
  const selected = damageTargets(targets ?? []);
  if (!profile || messageMode === 'self' || !selected.length) {
    return { defenseRequestUuid: '', postRollDefense: false };
  }
  const mode = defenseFlowMode();
  if (mode === 'post-roll' && !profile.resistance && !profile.preDefense && !profile.edgeContest) {
    return { defenseRequestUuid: '', postRollDefense: true };
  }
  const uuid = useJutsuPreDefense
    ? await declareJutsuDefenses(actor, item, profile, targets)
    : await declareDefenses(actor, item, profile, targets);
  if (uuid === null) return null;
  return { defenseRequestUuid: uuid ?? '', postRollDefense: false };
}

export async function computeInitialPostRollDefenses(message) {
  const packet = message?.getFlag?.(ns, 'damageUse');
  if (!packet?.postRollDefense || !packet.attack || !Array.isArray(packet.targets) || !packet.targets.length) {
    return null;
  }
  const existing = message.getFlag(ns, 'defenseResults');
  if (existing && Object.keys(existing).length) return existing;

  const results = {};
  const attacker = await fromUuid(packet.actorUuid).catch(() => null);
  for (const ref of packet.targets) {
    const target = await fromUuid(ref.uuid).catch(() => null);
    if (!target) continue;
    const key = safeKey(ref.uuid);
    const fixedPrec = fixedDefensePrecision(target, characteristicEffects(target), packet.profile);
    if (Number.isInteger(fixedPrec)) {
      const fixed = { total: 9 + fixedPrec, precision: fixedPrec };
      const hit = attackOutcome(packet.attack, fixed.total, {
        fixed: true,
        criticalAt: packet.profile.criticalAt ?? 15,
        criticalAllowed: !attacker || !isGeneratedMinion(attacker) || isGeneratedMinion(target)
      });
      results[key] = {
        hit,
        choice: 'Esquivar (fixa)',
        fixed,
        postRoll: true
      };
    } else {
      results[key] = {
        hit: packet.attack.natural <= 3 ? 'miss' : 'hit',
        choice: 'Sem esquiva fixa',
        postRoll: true
      };
    }
  }
  if (Object.keys(results).length && typeof message.update === 'function') {
    await message.update({ [`flags.${ns}.defenseResults`]: results });
  }
  return results;
}

export async function triggerPostRollReaction(message, targetActor, choiceId) {
  const packet = message?.getFlag?.(ns, 'damageUse');
  if (!packet?.postRollDefense || !packet.attack || !targetActor) {
    throw new Error('Reação pós-rolagem indisponível para este ataque.');
  }
  if (!mayRespondToDefense(targetActor, game.user, game.users)) {
    throw new Error('Somente o dono do alvo ou o mestre pode declarar reação.');
  }
  const choices = defenseChoices(targetActor, packet.profile).filter(c => c.kind === 'opposed');
  const choice = choices.find(c => c.id === choiceId);
  if (!choice) throw new Error('Opção de reação indisponível.');

  const spec = defenseSpec(
    targetActor,
    choice.key,
    choice.itemId ? targetActor.items.get(choice.itemId) : null,
    choice.penalty ?? 0,
    choice.environmentBonus ? [{ kind: 'flatModifier', target: 'lm', value: choice.environmentBonus, sourceId: 'environment-defense', sourceName: choice.label }] : [],
    packet.profile
  );
  if (!spec) throw new Error('Precisão de reação não informada na ficha.');

  const mode = inheritMessageMode(message);
  const roll = await rollWithLegado(targetActor, spec, { kind: 'defense', messageMode: mode });
  const rolled = rolledCheck(roll, spec);
  const attacker = await fromUuid(packet.actorUuid).catch(() => null);
  const hit = attackOutcome(packet.attack, rolled, {
    criticalAt: packet.profile.criticalAt ?? 15,
    criticalAllowed: !attacker || !isGeneratedMinion(attacker) || isGeneratedMinion(targetActor)
  });

  const payload = {
    attackUuid: message.uuid,
    targetUuid: targetActor.uuid,
    choiceId: choice.id,
    choiceLabel: choice.label,
    roll: rolled,
    hit
  };

  await roll.toMessage(
    {
      speaker: foundry.documents.ChatMessage.getSpeaker({ actor: targetActor }),
      flavor: checkFlavor({ ...spec, name: choice.label }, { tag: 'REAÇÃO' }),
      flags: {
        [ns]: {
          messageMode: mode,
          defenseOutcome: { hit, natural: rolled.natural, result: hit === 'miss' ? 'passed' : 'failed' },
          postRollDefenseReply: payload,
          check: { actorImg: targetActor.img, key: choice.key }
        }
      }
    },
    { messageMode: mode }
  );

  if (isProcessor()) {
    await applyPostRollDefenseResult(message, payload);
  }
  return payload;
}

export async function applyPostRollDefenseResult(attackMessage, payload) {
  if (!attackMessage || !payload) return;
  return withEffectLock(attackMessage, async () => {
    const packet = attackMessage.getFlag(ns, 'damageUse');
    if (!packet?.postRollDefense || !packet.targets.some(t => t.uuid === payload.targetUuid)) return;
    const key = safeKey(payload.targetUuid);
    const current = attackMessage.getFlag(ns, 'defenseResults')?.[key];
    if (current && current.postRoll === false) return;
    await attackMessage.update({
      [`flags.${ns}.defenseResults.${key}`]: {
        hit: payload.hit,
        choice: payload.choiceLabel,
        roll: payload.roll,
        postRoll: false
      }
    });
  });
}

export async function decoratePostRollReactions(message, element) {
  if (message?.isContentVisible === false) return;
  const packet = message?.getFlag?.(ns, 'damageUse');
  if (!packet?.postRollDefense || !packet.attack || element.querySelector('[data-sns-postroll-reactions]')) return;
  const results = message.getFlag(ns, 'defenseResults') ?? {};
  const box = document.createElement('section');
  box.dataset.snsPostrollReactions = '';
  box.className = 'sns-postroll-reactions';

  for (const ref of packet.targets ?? []) {
    const key = safeKey(ref.uuid);
    const res = results[key];
    if (res && res.postRoll === false) continue;
    const actor = await fromUuid(ref.uuid).catch(() => null);
    if (!actor || !mayRespondToDefense(actor, game.user, game.users)) continue;
    const opposed = defenseChoices(actor, packet.profile).filter(c => c.kind === 'opposed');
    if (!opposed.length) continue;

    const row = document.createElement('div');
    row.className = 'sns-save-controls';
    const label = document.createElement('small');
    label.textContent = `${actor.name} · Reagir: `;
    row.append(label);
    for (const c of opposed) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          await triggerPostRollReaction(message, actor, c.id);
        } catch (e) {
          ui.notifications.warn(e.message);
        } finally {
          if (b.isConnected) b.disabled = false;
        }
      });
      row.append(b);
    }
    box.append(row);
  }

  if (box.children.length) {
    (element.querySelector('.message-content') ?? element).append(box);
  }
}

export function installPostRollDefenseHooks() {
  Hooks.on('createChatMessage', message => {
    if (!isProcessor()) return;
    const packet = message.getFlag?.(ns, 'damageUse');
    if (packet?.postRollDefense && packet.attack && !message.getFlag(ns, 'defenseResults')) {
      void computeInitialPostRollDefenses(message).catch(console.error);
    }
    const reply = message.getFlag?.(ns, 'postRollDefenseReply');
    if (reply?.attackUuid) {
      void fromUuid(reply.attackUuid)
        .then(attackMsg => (attackMsg ? applyPostRollDefenseResult(attackMsg, reply) : null))
        .catch(console.error);
    }
  });
}
