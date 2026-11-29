import { SnsCheckDialog } from '../../../check-dialog.mjs';
import { checkFlavor } from '../../../chat-card.mjs';
import { rollWithLegado } from '../../../legado-fortune.mjs';
import { characteristicEffects } from '../../../characteristic-effects.mjs';
import { conditionCheckRows } from '../../../condition-effects.mjs';
import { illusionActionBlock, senseContext } from '../../../magen-core.mjs';
import { checkComponents, resolveCheck, resolveRecordedCheck } from '../../../roll-components.mjs';
import { recordedSkills } from '../../../recorded-skills.mjs';
import { virtualRecordedSkills } from '../../../advanced-core.mjs';
import { ATTRIBUTES, testSpec, escapeHtml } from '../../../kernel.mjs';
import { SKILLS } from '../../../rules.mjs';
import { rolledCheck, versusDifficulty } from '../../../jutsu-outcomes.mjs';
import { syncInitiativeToCombat } from '../../../combat.mjs';
import { eventToRollParams, resolveInitialRollMode, rollMessageMode } from '../../../message-mode.mjs';

const ns = 'sns-v14-dev';

const CHECK_LABELS = {
  initiative: 'Iniciativa',
  lm: 'Ler movimento',
  cc: 'Corpo a corpo',
  cd: 'À distância',
  esq: 'Esquiva'
};

export function checkLabelForKey(key) {
  if (key.startsWith('skill:')) return SKILLS.find(s => s.key === key.slice(6))?.name ?? key;
  if (key.startsWith('attribute:')) return ATTRIBUTES.find(([id]) => id === key.slice(10))?.[2] ?? key;
  return CHECK_LABELS[key] ?? key;
}

function resolveRecordedPrecision(actor, source, effects, key, fallbackLabel) {
  if (key.startsWith('attribute:')) return source.attributes?.[key.slice(10)] ?? null;
  if (key.startsWith('skill:')) {
    const row = virtualRecordedSkills(recordedSkills(source), effects).find(r => r.key === key.slice(6) && !r.untrained);
    return row?.precision ?? null;
  }
  if (['cc', 'cd', 'lm', 'esq', 'initiative'].includes(key)) return source.stats?.[key] ?? null;
  throw new Error(`${actor.name}: teste desconhecido (${fallbackLabel}).`);
}

function appendRollNotesFlavor(flavor, notes = []) {
  if (!Array.isArray(notes) || !notes.length) return flavor;
  const items = notes
    .map(n => `<p class="sns-roll-note"><strong>${escapeHtml(n.title || 'Nota')}:</strong> ${escapeHtml(n.text)}</p>`)
    .join('');
  return `${flavor}<div class="sns-roll-notes">${items}</div>`;
}

/**
 * Unified PF2e-style Check.roll() entrypoint for attributes, skills, LM, initiative, and inline @Check rolls.
 */
export class SnsCheck {
  static async roll(
    actor,
    keyOrStatistic,
    {
      name = null,
      rows = null,
      precisionOverride = null,
      dc = null,
      secret = false,
      event = null,
      showDialog = null,
      allowAcuity = false,
      messageMode = null,
      traits = [],
      tag = '',
      extraFlags = {},
      kind = null,
      notes = null
    } = {}
  ) {
    if (!actor || (!actor.isOwner && !globalThis.game?.user?.isGM)) {
      throw new Error('Sem permissão para rolar por esta ficha.');
    }
    const stat = typeof keyOrStatistic === 'string' ? null : keyOrStatistic;
    const key = typeof keyOrStatistic === 'string' ? keyOrStatistic : stat?.key;
    if (!key) throw new Error('Teste inválido.');

    const isAttack = ['attack', 'cc', 'cd'].includes(key);
    const blocked = illusionActionBlock(actor, { attack: isAttack, key });
    if (blocked) {
      globalThis.ui?.notifications?.warn?.(blocked);
      return null;
    }

    const label = name || stat?.label || checkLabelForKey(key);
    const die = stat?.die || (key === 'initiative' ? '1d8' : '2d8');
    const source = actor.system?.toObject ? actor.system.toObject() : actor.system;
    const effects = characteristicEffects(actor);

    const eventParams = eventToRollParams(event);
    const mustSense = actor.type === 'shinobi' ? senseContext(actor, key).required : false;
    const openDialog = typeof showDialog === 'boolean' ? showDialog : (!eventParams.skipDialog || mustSense);
    const initialMode = resolveInitialRollMode({ secret, messageMode, event });

    let spec;
    let resolvedMode = initialMode;
    const lockBlind = secret && !globalThis.game?.user?.isGM;

    if (actor.type === 'shinobi' && precisionOverride === null) {
      const baseRows = rows ?? checkComponents(source, key, effects);
      if (openDialog) {
        const res = await SnsCheckDialog.prompt(actor, key, label, rows ? baseRows : null, {
          allowAcuity,
          messageMode: initialMode
        });
        if (!res) return null;
        spec = res.spec;
        if (name) spec.name = name;
        resolvedMode = lockBlind ? 'blind' : rollMessageMode(res.messageMode);
      } else {
        spec = resolveCheck(source, key, baseRows, effects);
        if (name) spec.name = name;
      }
    } else {
      const precision = Number.isInteger(precisionOverride)
        ? precisionOverride
        : resolveRecordedPrecision(actor, source, effects, key, label);
      if (!Number.isInteger(precision)) {
        throw new Error(`${actor.name}: teste de ${label} não informado na ficha.`);
      }
      if (openDialog) {
        const res = await SnsCheckDialog.promptRecorded(
          actor,
          { key, name: label, precision, die },
          rows,
          { messageMode: initialMode }
        );
        if (!res) return null;
        spec = res.spec;
        resolvedMode = lockBlind ? 'blind' : rollMessageMode(res.messageMode);
      } else {
        const baseRows =
          rows ??
          conditionCheckRows(
            [{ id: 'recorded', label: 'Precisão', value: precision, type: 'base', enabled: true }],
            effects,
            key
          );
        spec = resolveRecordedCheck({ key, name: label, precision, die }, baseRows);
      }
    }

    const rollKind = kind ?? (isAttack ? 'attack' : 'test');
    const roll = await rollWithLegado(actor, spec, { kind: rollKind, messageMode: resolvedMode });
    const natural = roll.dice?.[0]?.results?.filter(r => r.active !== false).reduce((a, r) => a + r.result, 0) ?? null;

    const checkNotes = notes ?? actor.synthetics?.notes?.filter(n => n.selector === key || n.selector === 'all') ?? [];
    const tagText = tag || (dc ? `Dif ${dc}` : '');
    let flavor = checkFlavor(spec, { traits, tag: tagText });
    flavor = appendRollNotesFlavor(flavor, checkNotes);

    const outcome = Number.isInteger(dc) ? versusDifficulty(rolledCheck(roll, spec), dc) : null;

    const msg = await roll.toMessage(
      {
        speaker: foundry.documents.ChatMessage.getSpeaker({ actor }),
        flavor,
        flags: {
          ...(key === 'initiative' ? { core: { initiativeRoll: true } } : {}),
          [ns]: {
            messageMode: resolvedMode,
            ...(outcome ? { testOutcome: { dc, result: outcome } } : {}),
            check: { actorImg: actor.img, key: spec.key, natural },
            ...extraFlags
          }
        }
      },
      { messageMode: resolvedMode }
    );

    if (key === 'initiative') {
      await syncInitiativeToCombat(actor, roll.total);
    }
    return msg;
  }
}
