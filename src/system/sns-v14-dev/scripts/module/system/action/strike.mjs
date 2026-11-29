import { weaponChecks, weaponCheckComponents } from '../../../weapon-checks.mjs';
import { weaponDamageProfile, recordedDamageProfile, damageSnapshot } from '../../../damage-source.mjs';
import { SnsCheckDialog } from '../../../check-dialog.mjs';
import { checkComponents, resolveCheck, resolveRecordedCheck } from '../../../roll-components.mjs';
import { characteristicEffects } from '../../../characteristic-effects.mjs';
import { conditionCheckRows } from '../../../condition-effects.mjs';
import { rollWithLegado } from '../../../legado-fortune.mjs';
import { checkFlavor, attackTraitLabels } from '../../../chat-card.mjs';
import { illusionActionBlock, senseContext } from '../../../magen-core.mjs';
import { postSheetDamage } from '../../../sheet-damage.mjs';
import { SnsPredicate } from '../../rules/predicate.mjs';
import { eventToRollParams, resolveInitialRollMode, rollMessageMode } from '../../../message-mode.mjs';
import { prepareAttackDefense } from './defense-flow.mjs';

const ns = 'sns-v14-dev';

export function applySyntheticsToDamageProfile(actor, profile) {
  if (!profile || !actor?.synthetics?.damageModifiers?.length) return profile;
  const domain = actor.synthetics.rollOptions ?? new Set();
  let next = { ...profile };
  for (const mod of actor.synthetics.damageModifiers) {
    const matchesSelector =
      mod.selector === 'all' ||
      mod.selector === next.attackKind ||
      (mod.selector === 'unarmed' && next.weaponClass === 'Desarmado');
    if (!matchesSelector || !SnsPredicate.test(mod.predicate, domain)) continue;
    next.base = Math.max(0, (next.base ?? 0) + (mod.base ?? 0));
    next.fixed = Math.max(0, (next.fixed ?? 0) + (mod.fixed ?? 0));
    if (mod.gradeBonus) next.gradeBonus = (next.gradeBonus ?? 0) + mod.gradeBonus;
    if (mod.ignoreHardness) next.ignoreHardness = (next.ignoreHardness ?? 0) + mod.ignoreHardness;
  }
  return next;
}

/**
 * PF2e-style Strike action representing any weapon, recorded NPC attack, or unarmed attack on an Actor.
 */
export class SnsStrike {
  constructor({ actor, slug, label, item = null, img = '', traits = [], variants = [], kind = 'melee' }) {
    this.actor = actor;
    this.slug = slug;
    this.label = label;
    this.item = item;
    this.img = img || item?.img || 'icons/svg/sword.svg';
    this.traits = traits;
    this.variants = variants;
    this.kind = kind;
  }

  get defaultVariant() {
    return this.variants.find(v => v.available) ?? this.variants[0] ?? null;
  }

  damageProfile(variantKey = null) {
    const vKey = variantKey ?? this.defaultVariant?.key ?? 'cc';
    let profile = null;
    if (this.item?.type === 'attack') profile = recordedDamageProfile(this.item);
    else if (this.item) profile = weaponDamageProfile(this.actor, this.item, vKey);
    return applySyntheticsToDamageProfile(this.actor, profile);
  }

  async attack({ variant = null, event = null, targets = null, messageMode = null } = {}) {
    if (!this.actor?.isOwner && !globalThis.game?.user?.isGM) {
      throw new Error('Sem permissão para atacar com esta ficha.');
    }
    const chosen = this.variants.find(v => v.key === variant) ?? this.defaultVariant;
    if (!chosen || !chosen.available) {
      throw new Error('Forma de ataque indisponível.');
    }
    const key = chosen.key;
    const blocked = illusionActionBlock(this.actor, { attack: true, key });
    if (blocked) {
      globalThis.ui?.notifications?.warn?.(blocked);
      return null;
    }

    const capturedTargets = Array.from(targets ?? globalThis.game?.user?.targets ?? []);
    const source = this.actor.system?.toObject ? this.actor.system.toObject() : this.actor.system;
    const effects = characteristicEffects(this.actor);
    const title = this.item ? `${this.item.name} · ${chosen.label}` : chosen.label;
    const eventParams = eventToRollParams(event);
    const initialMode = resolveInitialRollMode({ messageMode, event });

    let result;
    if (this.actor.type === 'shinobi') {
      const rows = this.item
        ? weaponCheckComponents(source, key, this.item, this.actor.items)
        : checkComponents(source, key, effects);
      const needDialog = !eventParams.skipDialog || senseContext(this.actor, key).required;
      result = needDialog
        ? await SnsCheckDialog.prompt(this.actor, key, title, rows, {
            allowAcuity: !this.item && key === 'cc',
            messageMode: initialMode
          })
        : { spec: resolveCheck(source, key, rows, effects), messageMode: initialMode };
    } else {
      const rows = this.item && this.item.type === 'weapon'
        ? weaponCheckComponents(source, key, this.item, this.actor.items)
        : conditionCheckRows([{ id: 'recorded', label: 'Precisão', value: chosen.precision, type: 'base', enabled: true }], effects, key);
      const needDialog = !eventParams.skipDialog;
      result = needDialog
        ? await SnsCheckDialog.promptRecorded(this.actor, { key, name: title, precision: chosen.precision, die: '2d8' }, rows, { messageMode: initialMode })
        : { spec: resolveRecordedCheck({ key, name: title, precision: chosen.precision, die: '2d8' }, rows), messageMode: initialMode };
    }

    if (!result) return null;
    const spec = result.spec;
    if (title) spec.name = title;
    const resolvedMode = rollMessageMode(result.messageMode);
    const profile = this.damageProfile(key);

    const defState = await prepareAttackDefense(this.actor, this.item, profile, capturedTargets, {
      messageMode: resolvedMode
    });
    if (defState === null) return null;

    const roll = await rollWithLegado(this.actor, spec, { kind: 'attack', messageMode: resolvedMode });
    const damageUse = profile ? damageSnapshot(this.actor, this.item, profile, capturedTargets, roll, spec) : null;
    if (damageUse && defState.defenseRequestUuid) damageUse.defenseRequestUuid = defState.defenseRequestUuid;
    if (damageUse && defState.postRollDefense) damageUse.postRollDefense = true;

    const natural = roll.dice?.[0]?.results?.filter(r => r.active !== false).reduce((a, r) => a + r.result, 0) ?? null;
    return roll.toMessage(
      {
        speaker: foundry.documents.ChatMessage.getSpeaker({ actor: this.actor }),
        flavor: checkFlavor(spec, { traits: attackTraitLabels(this.item) }),
        flags: {
          [ns]: {
            messageMode: resolvedMode,
            ...(damageUse ? { damageUse } : {}),
            check: { actorImg: this.actor.img, key: spec.key, natural }
          }
        }
      },
      { messageMode: resolvedMode }
    );
  }

  async damage({ variant = null, grade = 1 } = {}) {
    if (!this.item) throw new Error('Ataque sem item vinculado para dano direto.');
    const vKey = variant ?? this.defaultVariant?.key ?? 'cc';
    return postSheetDamage(this.actor, this.item, vKey, grade);
  }

  async critical({ variant = null } = {}) {
    return this.damage({ variant, grade: 4 });
  }
}

export function buildActorStrikes(actor) {
  if (!actor || !['shinobi', 'npc', 'companion'].includes(actor.type)) return [];
  const source = actor.system?.toObject ? actor.system.toObject() : actor.system;
  const stats = actor.type === 'shinobi'
    ? Object.fromEntries(Object.entries(source?.derived?.combat ?? {}).map(([k, v]) => [k, v?.precision]))
    : (source?.stats ?? {});
  const strikes = [];

  for (const item of actor.items ?? []) {
    if (item.type === 'weapon' && item.system?.equipped) {
      const checks = weaponChecks(item, stats, source, actor.items);
      const variants = checks.map(c => ({ key: c.key, label: c.label, precision: c.precision, available: c.available }));
      if (variants.length) {
        strikes.push(new SnsStrike({
          actor,
          slug: item.id,
          label: item.name,
          item,
          traits: attackTraitLabels(item),
          variants,
          kind: variants.some(v => v.key === 'cd') && !variants.some(v => v.key === 'cc') ? 'projectile' : 'melee'
        }));
      }
    } else if (item.type === 'attack') {
      const precision = item.system?.details?.precision;
      if (Number.isInteger(precision)) {
        strikes.push(new SnsStrike({
          actor,
          slug: item.id,
          label: item.name,
          item,
          traits: attackTraitLabels(item),
          variants: [{ key: 'attack', label: 'Ataque', precision, available: true }]
        }));
      }
    }
  }

  // Always expose basic unarmed/combat strikes when precision is defined.
  for (const [key, label] of [['cc', 'Corpo a corpo'], ['cd', 'À distância']]) {
    const precision = stats[key];
    if (Number.isInteger(precision)) {
      strikes.push(new SnsStrike({
        actor,
        slug: `unarmed-${key}`,
        label,
        item: null,
        variants: [{ key, label, precision, available: true }],
        kind: key === 'cc' ? 'melee' : 'projectile'
      }));
    }
  }

  return strikes;
}
