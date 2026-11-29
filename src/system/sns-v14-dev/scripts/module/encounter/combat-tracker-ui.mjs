import { isTimekeeper } from '../../effect-lifecycle.mjs';
import { resourceMeter, sidebarActiveConditions } from '../actor/sheet-enhancements.mjs';

const ns = 'sns-v14-dev';

const STATE_LABELS = Object.freeze({
  healthy: 'Saudável',
  wounded: 'Ferido',
  critical: 'Crítico',
  down: 'Caído',
  unknown: 'Indefinido'
});

/**
 * Pure health/chakra visibility resolver (PF2e-style balanced visibility):
 * Exact values for GM/Observers; qualitative band for enemies viewed by players.
 */
export function combatantHealthBadge(actor, { canSeeExact = false } = {}) {
  if (!actor) return { mode: 'qualitative', label: STATE_LABELS.unknown, state: 'unknown' };
  const v = actor.system?.resources?.vitality ?? {};
  const c = actor.system?.resources?.chakra ?? {};
  const vMax = v.max ?? actor.system?.derived?.vitalityMax ?? null;
  const cMax = c.max ?? actor.system?.derived?.chakraMax ?? null;
  const vit = resourceMeter(v.value, vMax);
  const chk = resourceMeter(c.value, cMax);

  if (canSeeExact) {
    return {
      mode: 'exact',
      state: vit.state,
      vitality: vit.value,
      vitalityMax: vit.max,
      vitalityPct: vit.percent,
      chakra: chk.value,
      chakraMax: chk.max,
      chakraPct: chk.percent
    };
  }
  return {
    mode: 'qualitative',
    state: vit.state,
    label: STATE_LABELS[vit.state] ?? STATE_LABELS.unknown
  };
}

/**
 * Resets turn reaction tracker flag when a combatant begins its turn.
 */
export async function resetCombatantReactionOnTurn(combat, combatantId) {
  if (!combat || !combatantId) return false;
  const combatant = combat.combatants?.get?.(combatantId) ?? null;
  if (!combatant) return false;
  if (combatant.getFlag?.(ns, 'reactionUsed') === true && typeof combatant.setFlag === 'function') {
    await combatant.setFlag(ns, 'reactionUsed', false);
    return true;
  }
  return false;
}

export async function decorateCombatTracker(app, html) {
  const root = html instanceof HTMLElement ? html : html?.[0] ?? app?.element;
  const combat = app?.viewed ?? globalThis.game?.combat;
  if (!root || !combat) return;

  for (const li of root.querySelectorAll('li.combatant[data-combatant-id]')) {
    if (li.querySelector('.sns-tracker-extras')) continue;
    const combatant = combat.combatants?.get?.(li.dataset.combatantId);
    const actor = combatant?.actor;
    if (!combatant || !actor) continue;

    const isGM = Boolean(globalThis.game?.user?.isGM);
    const canSeeExact = isGM || Boolean(actor.testUserPermission?.(globalThis.game?.user, 'OBSERVER'));
    const canControl = isGM || Boolean(combatant.isOwner || actor.isOwner);
    const badge = combatantHealthBadge(actor, { canSeeExact });
    const conditions = canSeeExact || !combatant.hidden ? sidebarActiveConditions(actor).slice(0, 6) : [];
    const reactionUsed = combatant.getFlag?.(ns, 'reactionUsed') === true;

    const box = document.createElement('div');
    box.className = 'sns-tracker-extras';

    if (badge.mode === 'exact') {
      const bars = document.createElement('span');
      bars.className = 'sns-tracker-bars';
      bars.textContent = `VIT ${badge.vitality ?? '—'}/${badge.vitalityMax ?? '—'} · CHK ${badge.chakra ?? '—'}/${badge.chakraMax ?? '—'}`;
      box.append(bars);
    } else {
      const state = document.createElement('span');
      state.className = `sns-tracker-state is-${badge.state}`;
      state.textContent = badge.label;
      box.append(state);
    }

    if (conditions.length) {
      const condWrap = document.createElement('span');
      condWrap.className = 'sns-tracker-conditions';
      for (const cond of conditions) {
        const img = document.createElement('img');
        img.src = cond.img;
        img.alt = cond.name;
        img.title = cond.durationText ? `${cond.name} (${cond.durationText})` : cond.name;
        condWrap.append(img);
      }
      box.append(condWrap);
    }

    const reactBtn = document.createElement('button');
    reactBtn.type = 'button';
    reactBtn.className = `sns-tracker-reaction ${reactionUsed ? 'is-used' : ''}`;
    reactBtn.innerHTML = `<i class="fa-solid fa-reply" aria-hidden="true"></i> ${reactionUsed ? 'Reação usada' : 'Reação'}`;
    reactBtn.title = reactionUsed ? 'Reação já gasta neste turno' : 'Reação disponível neste turno';
    reactBtn.disabled = !canControl;
    reactBtn.addEventListener('click', async event => {
      event.stopPropagation();
      if (!canControl) return;
      await combatant.setFlag?.(ns, 'reactionUsed', !reactionUsed);
    });
    box.append(reactBtn);

    li.append(box);
  }
}

export function installCombatTrackerUI() {
  Hooks.on('renderCombatTracker', (app, html) => {
    void decorateCombatTracker(app, html).catch(console.warn);
  });
}
