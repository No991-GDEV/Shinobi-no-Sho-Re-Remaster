import { resolveEffectiveTheme } from './theme.mjs';
import { actionGlyph, elementTone } from '../ui-tokens.mjs';

export const ACTOR_TYPE_BADGES = Object.freeze({
 shinobi: 'PJ Shinobi',
 npc: 'NPC · Adversário',
 companion: 'Companheiro',
 party: 'Grupo / Equipe',
 loot: 'Espólio / Mercador',
 hazard: 'Perigo',
 vehicle: 'Veículo',
 squad: 'Esquadrão'
});

export function enrichShinobiV2Context(context, actor, prefs = null) {
 const theme = resolveEffectiveTheme(actor, prefs);
 const containersById = new Map((context.inventoryContainers ?? []).map(c => [c.id, c.name]));
 const items = Array.from(actor?.items ?? []);
 for (const item of items) {
  if (item.type === 'container' && !containersById.has(item.id)) containersById.set(item.id, item.name);
 }
 const stowedWeapons = (context.stowedWeapons ?? []).map(w => {
  const cid = w.containerId || w.system?.containerId || actor?.items?.get?.(w.id)?.system?.containerId || '';
  return {
   ...w,
   containerId: cid,
   containerName: cid ? (containersById.get(cid) ?? '') : '',
   stowed: true
  };
 });
 const readyWeapons = (context.readyWeapons ?? []).map(w => ({ ...w, stowed: false }));
 const weaponById = new Map();
 for (const w of readyWeapons) weaponById.set(w.id, w);
 for (const w of stowedWeapons) if (!weaponById.has(w.id)) weaponById.set(w.id, w);
 const seenWeaponIds = new Set();
 const v2UnifiedWeapons = [];
 for (const item of items) {
  const entry = weaponById.get(item.id);
  if (entry && !seenWeaponIds.has(entry.id)) {
   seenWeaponIds.add(entry.id);
   v2UnifiedWeapons.push(entry);
  }
 }
 for (const w of [...readyWeapons, ...stowedWeapons]) {
  if (!seenWeaponIds.has(w.id)) {
   seenWeaponIds.add(w.id);
   v2UnifiedWeapons.push(w);
  }
 }
 const activeConditionsCount = (context.sidebarConditions ?? []).length;
 return {
  ...context,
  v2Theme: theme,
  readyWeapons,
  stowedWeapons,
  v2UnifiedWeapons,
  hasActiveConditions: activeConditionsCount > 0,
  actorTypeBadge: ACTOR_TYPE_BADGES.shinobi
 };
}

export function splitSupportingWeapons(groups = [], stowedWeaponsOpen = false) {
 const readyWeapons = [];
 const stowedWeapons = [];
 const remainingGroups = [];

 for (const group of groups) {
  const isAttackBucket = group.id === 'standard' && /ataques/i.test(group.label ?? '');
  if (!isAttackBucket) {
   remainingGroups.push(group);
   continue;
  }
  const nonWeaponEntries = [];
  for (const entry of group.entries ?? []) {
   if (entry.weapon) {
    if (entry.equipped || entry.temporaryFists) readyWeapons.push(entry);
    else stowedWeapons.push(entry);
   } else {
    nonWeaponEntries.push(entry);
   }
  }
  if (nonWeaponEntries.length) {
   remainingGroups.push({ ...group, entries: nonWeaponEntries });
  }
 }

 return {
  readyWeapons,
  stowedWeapons,
  hasStowableWeapons: readyWeapons.some(w => !w.temporaryFists) || stowedWeapons.length > 0,
  stowedWeaponsOpen: Boolean(stowedWeaponsOpen),
  remainingGroups
 };
}

export function enrichSupportingV2Context(context, actor, prefs = null, { stowedWeaponsOpen = false } = {}) {
 const type = actor?.type ?? context.type ?? 'npc';
 const theme = resolveEffectiveTheme(actor, prefs);
 const sourceGroups = context.isCombatStatblock ? (context.statblockGroups ?? []) : (context.groups ?? []);
 const weaponSplit = splitSupportingWeapons(sourceGroups, stowedWeaponsOpen);

 return {
  ...context,
  v2Theme: theme,
  actorTypeBadge: ACTOR_TYPE_BADGES[type] ?? context.profile?.label ?? 'Ator de Apoio',
  v2NpcReadyWeapons: weaponSplit.readyWeapons,
  v2NpcStowedWeapons: weaponSplit.stowedWeapons,
  hasNpcStowableWeapons: weaponSplit.hasStowableWeapons,
  stowedWeaponsOpen: weaponSplit.stowedWeaponsOpen,
  v2RemainingGroups: weaponSplit.remainingGroups,
  v2HasCombatJutsus: (context.statblockJutsus?.length ?? 0) > 0,
  hasActiveEffects: (context.temporaryEffects?.length ?? 0) > 0 || (context.appliedEffectEntries?.length ?? 0) > 0
 };
}

export function enrichItemV2Context(context, item, prefs = null) {
 const theme = resolveEffectiveTheme(item?.actor ?? null, prefs);
 const source = context.source ?? item?.system ?? {};
 const isConsumable = item?.type === 'consumable';
 const quantityCount = Number(source.quantity ?? 0) || 0;
 const editable = Boolean(context.editable);
 const hasActor = Boolean(context.hasActor ?? item?.actor);
 const factsMap = new Map((context.sidebarFacts ?? []).map(f => [f.label, f.value]));
 const details = { ...(source.details ?? {}), ...(context.mechanics?.data ?? {}) };

 let jutsuHighlights = null;
 if (context.isJutsu) {
  const action = String(factsMap.get('Ação') ?? details.action ?? '').trim();
  const chakraCost = String(factsMap.get('Chakra') ?? details.chakraCost ?? '').trim();
  const range = String(factsMap.get('Alcance') ?? details.range ?? '').trim();
  const duration = String(factsMap.get('Duração') ?? details.duration ?? '').trim();
  const damage = String(factsMap.get('Dano / DB') ?? details.damage ?? '').trim();
  jutsuHighlights = {
   chakraCost: chakraCost || '—',
   action: action || '—',
   range: range || '—',
   duration: duration || '',
   damage: damage || '',
   glyph: actionGlyph(action),
   tone: elementTone(item ?? source)
  };
 }

 return {
  ...context,
  v2Theme: theme,
  isConsumable,
  quantityCount,
  canUseConsumable: isConsumable && hasActor && editable && quantityCount > 0,
  showConsumableEmptyHint: isConsumable && hasActor && quantityCount <= 0,
  isWeaponItem: item?.type === 'weapon',
  isArmorItem: item?.type === 'armor',
  jutsuHighlights
 };
}

export function enrichEffectV2Context(context, item, prefs = null) {
 const theme = resolveEffectiveTheme(item?.actor ?? null, prefs);
 return {
  ...context,
  v2Theme: theme,
  typeBadge: item?.type === 'condition' ? 'Condição' : 'Efeito'
 };
}
