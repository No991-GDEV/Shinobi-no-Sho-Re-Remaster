import { transformationView } from '../../transformation-service.mjs';
import { activeAptitudeView } from '../../active-aptitudes.mjs';
import { actorItemActivations } from '../../item-automation.mjs';
import { displayItemArt } from '../../item-art.mjs';
import { traitLabels } from '../../traits.mjs';

const ns = 'sns-v14-dev';

/**
 * Parses PF2e-style numeric inputs that accept direct numbers or relative deltas (+5 / -10).
 */
export function parseDeltaInput(rawValue, currentValue = 0, { min = null, nullable = true } = {}) {
  if (rawValue === null || rawValue === undefined) {
    return nullable ? null : min !== null ? Math.max(min, 0) : 0;
  }
  const trimmed = String(rawValue).trim();
  if (trimmed === '') {
    return nullable ? null : min !== null ? Math.max(min, 0) : 0;
  }
  const base = Number.isFinite(Number(currentValue)) ? Number(currentValue) : 0;
  let parsed;
  if (/^[+-]\d+$/.test(trimmed)) {
    parsed = base + Number(trimmed);
  } else {
    const n = Number(trimmed);
    parsed = Number.isFinite(n) ? Math.trunc(n) : base;
  }
  return min !== null ? Math.max(min, parsed) : parsed;
}

/**
 * Wraps HTML tables inside a scrollable container so narrow chat/drawer panels never collapse columns letter-by-letter.
 */
export function wrapChatTables(html) {
  const src = String(html ?? '');
  if (!/<table\b/i.test(src) || /sns-chat-table-wrap/i.test(src)) return src;
  return src.replace(/<table\b[\s\S]*?<\/table>/gi, match => `<div class="sns-chat-table-wrap">${match}</div>`);
}

/**
 * Computes visual meter metrics and qualitative health state for Vitality/Chakra bars.
 */
export function resourceMeter(value, max) {
  const cur = Number.isFinite(Number(value)) ? Number(value) : null;
  const cap = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : null;
  if (cur === null || cap === null) {
    return { value: cur, max: cap, percent: 0, state: 'unknown', known: false };
  }
  const ratio = Math.max(0, Math.min(1, cur / cap));
  const percent = Math.round(ratio * 100);
  let state = 'healthy';
  if (cur <= 0) state = 'down';
  else if (ratio < 0.25) state = 'critical';
  else if (ratio < 0.75) state = 'wounded';
  return { value: cur, max: cap, percent, state, known: true };
}

/**
 * Produces clean plain-text preview from HTML descriptions without broken markup.
 */
export function stripHtmlSummary(html, maxLen = 220) {
  const clean = String(html ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:x27|0*39);/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean || clean.length <= maxLen) return clean;
  return clean.slice(0, Math.max(0, maxLen - 1)).trimEnd() + '…';
}

/**
 * Extracts rich PF2e-style inline drawer metadata for any item row.
 */
export function inlineItemSummary(item) {
  const rawHtml = String(item?.system?.description ?? '').trim();
  const notes = String(item?.system?.personalNotes ?? '').trim();
  const summary = stripHtmlSummary(rawHtml || notes, 220);
  const traits = traitLabels(item?.system ?? {}).map(t => t.label);
  const d = item?.system?.details ?? {};
  const duration = d.duration || item?.system?.appliedCondition?.duration || '';
  const source = [item?.system?.source?.id, item?.system?.source?.pages].filter(Boolean).join(' · ');

  const facts = [];
  if (d.action) facts.push(`Ação: ${d.action}`);
  if (d.chakraCost) facts.push(`Chakra: ${d.chakraCost}`);
  if (d.range) facts.push(`Alcance: ${d.range}`);
  if (d.damage) facts.push(`Dano/DB: ${d.damage}`);
  if (duration) facts.push(`Duração: ${duration}`);
  if (d.price !== undefined && d.price !== null && String(d.price).trim() !== '') {
    facts.push(`Preço: ${d.price} Ryo`);
  }

  let descriptionHtml = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  if (!descriptionHtml && notes) {
    descriptionHtml = `<p>${notes.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</p>`;
  } else if (!descriptionHtml) {
    descriptionHtml = '<p>Sem descrição cadastrada.</p>';
  }
  descriptionHtml = wrapChatTables(descriptionHtml);

  return {
    summary: summary || 'Sem descrição cadastrada.',
    hasDescription: Boolean(rawHtml || notes),
    descriptionHtml,
    facts,
    notes,
    duration,
    source,
    traits
  };
}

/**
 * Resolves a distinct display icon for sidebar/HUD effects.
 */
export function resolveEffectDisplayImg(item, fallback = 'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/dazzled.webp') {
  if (!item) return fallback;
  const resolved = displayItemArt(item);
  if (resolved && !String(resolved).startsWith('icons/svg/')) return resolved;
  return item.img && item.img !== 'icons/svg/aura.svg' && item.img !== 'icons/svg/item-bag.svg'
    ? item.img
    : fallback;
}

/**
 * Summarizes active conditions, temporary effects, transformations and active aptitudes for the sidebar.
 */
export function sidebarActiveConditions(actor) {
  if (!actor) return [];
  const out = [];
  const itemLookup = id => (id ? Array.from(actor.items ?? []).find(i => i.id === id) ?? null : null);
  for (const item of Array.from(actor.items ?? [])) {
    const cond = item.system?.appliedCondition;
    const active = cond?.active === true || (['effect', 'condition'].includes(item.type) && !cond?.endedAt && cond?.managed !== false && cond?.active !== false);
    if (!['condition', 'effect', 'affliction'].includes(item.type) && !cond?.active) continue;
    if (['condition', 'effect'].includes(item.type) && cond?.managed && !cond?.active) continue;
    if (!active && !cond?.active) continue;
    const rem = cond?.durationClock?.remaining;
    const durationText = Number.isInteger(rem) ? `${rem}t` : (cond?.duration || '');
    out.push({
      id: item.id,
      name: item.name,
      img: resolveEffectDisplayImg(item, item.type === 'condition'
        ? 'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/enfeebled.webp'
        : 'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/dazzled.webp'),
      durationText,
      kind: item.type === 'condition' ? 'condition' : 'effect'
    });
  }
  try {
    for (const tr of transformationView(actor) ?? []) {
      if (!tr.active) continue;
      const srcItem = itemLookup(tr.itemId ?? tr.sourceId);
      out.push({
        id: tr.itemId ?? tr.sourceId ?? tr.id ?? '',
        name: tr.name,
        img: resolveEffectDisplayImg(srcItem, tr.img || 'systems/sns-v14-dev/assets/library/pf2e/icons/spells/fireball.webp'),
        durationText: tr.durationLabel || 'Ativa',
        kind: 'transformation'
      });
    }
  } catch { /* optional */ }
  try {
    for (const ap of activeAptitudeView(actor) ?? []) {
      if (!ap.active) continue;
      const srcItem = itemLookup(ap.sourceId);
      out.push({
        id: ap.sourceId ?? ap.id ?? '',
        name: ap.label || ap.name,
        img: resolveEffectDisplayImg(srcItem, ap.img || ap.sourceImg || 'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/observed.webp'),
        durationText: 'Ativa',
        kind: 'aptitude'
      });
    }
  } catch { /* optional */ }
  try {
    for (const act of actorItemActivations(actor) ?? []) {
      if (!act.active) continue;
      const srcItem = itemLookup(act.itemId);
      out.push({
        id: act.itemId ?? '',
        name: act.label,
        img: resolveEffectDisplayImg(srcItem, act.img || act.sourceImg || 'systems/sns-v14-dev/assets/library/pf2e/icons/spells/magic-weapon.webp'),
        durationText: 'Ativa',
        kind: 'activation'
      });
    }
  } catch { /* optional */ }
  return out;
}

/**
 * Collects toggleable RollOption elements declared across an actor's owned items.
 */
export function actorRollOptionToggles(actor) {
  if (!actor) return [];
  const activeFlags = actor.flags?.[ns]?.rollOptions ?? {};
  const list = [];
  const seen = new Set();

  for (const item of Array.from(actor.items ?? [])) {
    const rules = Array.isArray(item.system?.rules) ? item.system.rules : [];
    if (!rules.length) continue;
    const isPhysical = ['weapon', 'armor', 'shield', 'equipment'].includes(item.type);
    if (isPhysical && !item.system?.equipped) continue;

    for (const rule of rules) {
      if (rule?.key !== 'RollOption' || !rule.toggleable || !rule.option) continue;
      const option = String(rule.option).trim();
      if (!option || seen.has(option)) continue;
      seen.add(option);
      const active = Object.hasOwn(activeFlags, option) ? Boolean(activeFlags[option]) : Boolean(rule.value ?? false);
      list.push({
        option,
        label: rule.label || option,
        active,
        sourceId: item.id,
        sourceName: item.name,
        suboptions: Array.isArray(rule.suboptions) ? rule.suboptions : []
      });
    }
  }
  return list;
}

/**
 * Attaches client-side inline description drawer toggling on item title clicks (PF2e style, no separate chevron).
 */
export function bindInlineExpansions(root) {
  if (!root) return;
  for (const btn of root.querySelectorAll('[data-sns-inline-toggle]')) {
    if (btn.dataset.snsInlineBound === '1') continue;
    btn.dataset.snsInlineBound = '1';
    btn.disabled = false;
    btn.addEventListener('click', event => {
      const interactive = event.target?.closest?.('button, a, input, select');
      if (interactive && interactive !== btn) return;
      const container = btn.closest('li, article, .inventory-row, .ability-entry');
      const drawer = container?.querySelector('.sns-inline-drawer');
      if (!drawer) return;
      const next = !drawer.hidden;
      drawer.hidden = next;
      btn.setAttribute('aria-expanded', String(!next));
      container.classList.toggle('is-expanded', !next);
    });
  }
}

/**
 * Attaches real-time search & category filter pills to the Jutsus tab.
 */
export function bindJutsuFilters(root) {
  if (!root) return;
  const search = root.querySelector('[data-jutsu-search]');
  const pills = Array.from(root.querySelectorAll('[data-jutsu-filter]'));
  if (!search && !pills.length) return;

  let activeKind = pills.find(p => p.classList.contains('is-active'))?.dataset.jutsuFilter || 'all';

  const applyFilter = () => {
    const query = (search?.value ?? '').trim().toLocaleLowerCase('pt-BR');
    for (const row of root.querySelectorAll('.sns-jutsu-row')) {
      const text = (row.dataset.jutsuSearchText || row.textContent || '').toLocaleLowerCase('pt-BR');
      const action = (row.dataset.jutsuAction || '').toLocaleLowerCase('pt-BR');
      const matchesText = !query || text.includes(query);
      let matchesKind = true;
      const hasDmg = row.dataset.hasDamage === 'true';
      if (activeKind === 'attack') {
        matchesKind = /padrão|padrao|completa|ataque|dano|db/.test(action) || hasDmg;
      } else if (activeKind === 'reaction') {
        matchesKind = /reação|reacao|livre|movimento/.test(action);
      } else if (activeKind === 'support') {
        matchesKind = !hasDmg && !/reação|reacao/.test(action);
      }
      row.hidden = !(matchesText && matchesKind);
    }
  };

  if (search && search.dataset.snsFilterBound !== '1') {
    search.dataset.snsFilterBound = '1';
    search.disabled = false;
    search.addEventListener('input', applyFilter);
  }
  for (const pill of pills) {
    if (pill.dataset.snsFilterBound === '1') continue;
    pill.dataset.snsFilterBound = '1';
    pill.disabled = false;
    pill.addEventListener('click', () => {
      activeKind = pill.dataset.jutsuFilter || 'all';
      pills.forEach(p => p.classList.toggle('is-active', p === pill));
      applyFilter();
    });
  }
}
