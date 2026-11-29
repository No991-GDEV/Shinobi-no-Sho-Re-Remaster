import { evaluateActorRules } from '../rules/index.mjs';
import { SnsModifierCollection } from './modifiers.mjs';
import { createChatCard } from '../../message-mode.mjs';

const ns = 'sns-v14-dev';
const escapeHtml = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function buildActorSynthetics(actor) {
  const synthetics = evaluateActorRules(actor);
  synthetics.modifierCollection = new SnsModifierCollection(synthetics.modifiers);
  return synthetics;
}

export function syntheticsToLegacyEffects(actorOrSynthetics) {
  const synthetics = actorOrSynthetics?.rollOptions instanceof Set
    ? actorOrSynthetics
    : actorOrSynthetics?.synthetics ?? evaluateActorRules(actorOrSynthetics);
  const effects = [];
  for (const m of synthetics.modifiers ?? []) {
    effects.push({
      kind: m.selector.startsWith('attribute:') ? 'attributeModifier' : 'flatModifier',
      target: m.selector.replace(/^attribute:/, ''),
      scope: 'all',
      value: m.modifier,
      sourceId: m.sourceId,
      sourceName: m.label
    });
  }
  if ((synthetics.hardness ?? 0) > 0) {
    effects.push({
      kind: 'hardness',
      value: synthetics.hardness,
      sourceName: 'Regras dos itens'
    });
  }
  return effects;
}

export async function toggleActorRollOption(
  actor,
  optionKey,
  { suboption = '', active = null, cost = 0, label = '', action = 'Livre', duration = 'Sustentada', note = '', itemId = '' } = {}
) {
  if (!actor?.isOwner) throw new Error('Somente o dono da ficha pode alternar esta opção.');
  const current = actor.flags?.[ns]?.rollOptions?.[optionKey] ?? actor.flags?.[ns]?.itemModes?.[optionKey] ?? {};
  const nextActive = typeof active === 'boolean' ? active : !current.active;
  const numericCost = Number(cost ?? 0) || 0;
  const patch = {
    [`flags.${ns}.rollOptions.${optionKey}`]: {
      active: nextActive,
      suboption: nextActive ? String(suboption || current.suboption || '') : '',
      itemId: String(itemId || current.itemId || ''),
      at: new Date().toISOString()
    }
  };
  if (nextActive && numericCost > 0) {
    const chakra = actor.system?.resources?.chakra?.value;
    if (!Number.isInteger(chakra) || chakra < numericCost) {
      throw new Error(`Chakra insuficiente (${chakra ?? '—'}/${numericCost}) para ativar ${label || optionKey}.`);
    }
    patch['system.resources.chakra.value'] = chakra - numericCost;
  }
  await actor.update(patch);
  const title = label || optionKey;
  await createChatCard({
    speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
    content: `<div class="sns-activation-card"><header><div><strong>${escapeHtml(title)}${suboption && nextActive ? ` · ${escapeHtml(suboption)}` : ''}</strong><span>${nextActive ? 'Ativado' : 'Encerrado'}</span></div></header><div class="sns-activation-facts"><span>${escapeHtml(action)}</span><span>Chakra ${nextActive ? numericCost : 0}</span><span>${escapeHtml(duration)}</span></div>${note ? `<p><small>${escapeHtml(note)}</small></p>` : ''}</div>`,
    flags: { [ns]: { rollOptionToggle: { option: optionKey, active: nextActive, suboption, cost: nextActive ? numericCost : 0 } } }
  });
  return { active: nextActive, suboption };
}
