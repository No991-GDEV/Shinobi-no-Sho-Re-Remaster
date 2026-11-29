import { POWER_DEFINITIONS, EFFECT_DEFINITIONS } from '../../../data/power-definitions.mjs';
import { traitLabels } from '../../traits.mjs';
import { displayItemArt } from '../../item-art.mjs';
import { stripHtmlSummary, wrapChatTables } from '../actor/sheet-enhancements.mjs';

const previewCache = new Map();

/**
 * Loads preview details (description, facts, traits, source) for a SnsCatalog row without opening a sheet.
 */
export async function loadCatalogEntryPreview(row, library = null) {
  if (!row) return null;
  if (previewCache.has(row.id)) return previewCache.get(row.id);

  let doc = row.inMemoryEntry?.document ?? null;
  if (!doc && library?.entries?.length && row.contentId) {
    doc = library.entries.find(e => e.id === row.contentId)?.document ?? null;
  }
  if (!doc && row.uuid && typeof globalThis.fromUuid === 'function' && !row.uuid.startsWith('sns-')) {
    try {
      const fetched = await globalThis.fromUuid(row.uuid);
      if (fetched) doc = fetched.toObject ? fetched.toObject() : fetched;
    } catch { /* fallback below */ }
  }

  let descriptionHtml = String(doc?.system?.description ?? '');
  let notes = String(doc?.system?.personalNotes ?? '');
  const details = doc?.system?.details ?? row.ruleSystem?.details ?? {};
  const facts = [];

  const builtin = POWER_DEFINITIONS.find(d => d.id === row.id) ?? EFFECT_DEFINITIONS.find(d => d.id === row.id);
  if (!descriptionHtml && builtin) {
    descriptionHtml = `<p>${builtin.notes ?? builtin.access ?? 'Componente canônico de criação.'}</p>`;
  }

  if (details.action) facts.push(`Ação: ${details.action}`);
  if (details.range) facts.push(`Alcance: ${details.range}`);
  if (details.chakraCost) facts.push(`Chakra: ${details.chakraCost}`);
  if (details.damage) facts.push(`DB: ${details.damage}`);
  if (details.duration) facts.push(`Duração: ${details.duration}`);
  if (details.price !== undefined && details.price !== null && details.price !== '') {
    facts.push(`Preço: ${details.price} Ryo`);
  }
  if (Number.isInteger(doc?.system?.nc)) facts.push(`NC: ${doc.system.nc}`);

  const enrich = globalThis.foundry?.applications?.ux?.TextEditor?.enrichHTML;
  let enriched = descriptionHtml || (notes ? `<p>${notes}</p>` : '<p>Sem descrição detalhada.</p>');
  if (typeof enrich === 'function' && descriptionHtml) {
    try {
      enriched = await enrich(descriptionHtml, { secrets: false });
    } catch { /* keep raw clean html */ }
  }

  const traits = traitLabels({
    traits: doc?.system?.traits ?? row.traits ?? [],
    tags: doc?.system?.tags ?? row.tags ?? []
  }).map(t => t.label);

  const preview = {
    id: row.id,
    name: row.name,
    img: doc ? displayItemArt(doc) : row.img,
    levelDisplay: row.levelDisplay ?? (Number.isInteger(doc?.system?.level) && doc.system.level > 0 ? `Nível ${doc.system.level}` : ''),
    descriptionHtml: wrapChatTables(enriched),
    summary: stripHtmlSummary(descriptionHtml || notes, 260),
    source: row.source || '',
    facts,
    traits,
    canApplyCondition: ['condition', 'effect', 'affliction'].includes(row.type)
  };
  previewCache.set(row.id, preview);
  return preview;
}

export function clearCatalogPreviewCache() {
  previewCache.clear();
}
