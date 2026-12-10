import {legadoView} from './legado-ui.mjs';
import {originGrant,ACCESS_ORIGINS} from './restricted-access.mjs';
import {weaponDamageProfile} from './damage-source.mjs';
import {poisonRecipe,RECIPE_SOURCES} from './poison-crafting.mjs';
import {craftJobs,craftProfile} from './crafting-core.mjs';
import {buildCatalogCraftGroups} from './crafting-defaults.mjs';
import {activeMealEffects,hasWellFed,isRyoriConsumable} from './ryori-meals.mjs';
import {transformationView} from './transformation-service.mjs';
import {isManagedCondition} from './condition-effects.mjs';
import {itemPresentation} from './item-view.mjs';
import {isAptitudePower} from './aptitude-jutsus.mjs';
import {weaponChecks} from './weapon-checks.mjs';
import {skillColor} from './stat-editor-state.mjs';
import {groupPowers} from './power-groups.mjs';
import {specialResourceView} from './special-resources.mjs';
import {activeAptitudeView} from './active-aptitudes.mjs';
import {temporaryEffects} from './temporary-effects.mjs';
import {characteristicEffects} from './characteristic-effects.mjs';
import {actorItemActivations} from './item-automation.mjs';
import {actorDefenseView} from './actor-defenses.mjs';
import {resourceMeter,inlineItemSummary,sidebarActiveConditions,actorRollOptionToggles} from './module/actor/sheet-enhancements.mjs';
import {computeInventoryLoad,buildInventoryTree,effectiveItemPrice} from './module/item/inventory-service.mjs';
import {sheetBlockSummary} from './sheet-block.mjs';
import {COSTABLE_FEATURE_TYPES} from './power-investment.mjs';
import {acquisitionOf} from './investment-budget.mjs';
import { ATTRIBUTES, COMBAT, TABS, calculate, displayValue } from "./kernel.mjs";
import { ruleEnabled } from '../data/optional-rules.mjs';
import { socialYinYangState } from './social-yinyang.mjs';
import { advancedControlsView } from './advanced-controls-view.mjs';
import { heroicActionState } from './heroic-action.mjs';
import { weaponPoisonState } from './poison-coating.mjs';
import { equipmentControl } from './equipment-use.mjs';
import { signed } from './roll-components.mjs';
import {itemCategory} from './sheet-profiles.mjs';
import {actionGlyph, elementTone} from './ui-tokens.mjs';

const TAB_SHORT_LABELS = Object.freeze({
  character: 'Ficha',
  actions: 'Ações',
  inventory: 'Itens',
  jutsus: 'Jutsus',
  crafting: 'Ofício',
  skills: 'Perícias',
  features: 'Traços',
  effects: 'Efeitos',
  bio: 'Bio'
});

const withMeterClass = (meter, extra = '') => ({
  ...meter,
  cssClass: [extra, `is-${meter.state}`].filter(Boolean).join(' ')
});

const defaultActionForItem = pres => {
  if (pres.details?.action) return pres.details.action;
  if (pres.category === 'weapons') return 'Padrão';
  if (pres.category === 'reaction') return 'Reação';
  if (pres.category === 'free') return 'Livre';
  if (pres.category === 'standard') return 'Padrão';
  return '';
};

const inheritTone = (entry, fallbackTone) =>
  entry?.elementTone?.key && entry.elementTone.key !== 'neutral'
    ? entry.elementTone
    : (fallbackTone ?? entry?.elementTone ?? elementTone(''));

export function sheetView(actor, { activeTab = "character", actionTab = "encounter", jutsuTab = "powers", isGM = false, editable = true, stowedWeaponsOpen = false } = {}) {
  const source = typeof actor.system.toObject === "function" ? actor.system.toObject() : actor.system;
  const d = calculate(source,characteristicEffects(actor),actor.items??[]), basePath = "systems/sns-v14-dev";
  for(const budget of Object.values(d.budgets))budget.excess=Math.max(0,-budget.balance);
  const budgetLabels={attributes:'Atributos',skills:'Perícias',powers:'Poderes',social:'Sociais'};
  const skills=Object.values(d.skills).map(s=>({...s,signedPrecision:signed(s.precision),
    badgeColor:skillColor(s)}));
  const identityLabels = { clan: "Clã / Hijutsu · anotação", rank: "Nível shinobi", origin: "Vila de origem", village: "Vila atuante", tendency: "Tendência", gender: "Gênero", age: "Idade", size: "Tamanho", hand: "Lateralidade", nature: "Natureza principal · anotação", nature2: "Natureza secundária · anotação" };
  const itemsById = new Map(Array.from(actor.items ?? []).map(i => [i.id, i]));
  const items=Array.from(actor.items??[]).filter(item=>!item.flags?.['sns-v14-dev']?.craftProduct?.undone).map(item=>{const pres=itemPresentation(item);const unitPrice=effectiveItemPrice(item,100);const acq=acquisitionOf(item);const rawCost=Number(item.system?.details?.powerCost);const gmFree=COSTABLE_FEATURE_TYPES.has(item.type)&&((acq?.mode==='granted'&&acq?.gmFree===true)||(acq?.mode==='manual'&&acq?.cost===0));const featurePpCost=COSTABLE_FEATURE_TYPES.has(item.type)?(gmFree?0:(acq?.mode==='manual'&&Number.isInteger(acq.cost)?acq.cost:(Number.isInteger(rawCost)&&rawCost>0?rawCost:null))):null;const isConsumable=item.type==='consumable';const isRyoriMeal=isConsumable&&isRyoriConsumable(item);const isWeaponOrAmmo=['weapon','ammunition'].includes(item.type);const coatedPoison=isWeaponOrAmmo?weaponPoisonState(item):null;const coupledExplosiveTag=item.flags?.['sns-v14-dev']?.coupledExplosiveTag??null;const craftedQuality=item.flags?.['sns-v14-dev']?.ryoriMeal?.qualityLabel||item.flags?.['sns-v14-dev']?.craftProduct?.quality||'';const glyph=actionGlyph(defaultActionForItem(pres));const tone=elementTone({name:pres.name,traits:pres.system?.traits,details:pres.details,contentId:pres.system?.contentId,type:pres.type,category:pres.category});return {...pres,equipmentControl:equipmentControl(item),unitPrice,priceDisplay:unitPrice>0?`${unitPrice} Ryo`:'—',canSell:unitPrice>0,isConsumable,isRyoriMeal,isWeaponOrAmmo,coatedPoison,coupledExplosiveTag,craftedQuality,tagsText:pres.tags.join(' '),inlineSummary:inlineItemSummary(item),isCostableFeature:COSTABLE_FEATURE_TYPES.has(item.type),featurePpCost,featureGmFree:gmFree,hasFeatureCost:gmFree||Number.isInteger(featurePpCost)&&featurePpCost>0,actionGlyph:glyph,elementTone:tone};});
  const inventoryCategories = [["weapons","Armas"],["armor","Armaduras"],["equipment","Equipamentos"],["consumables","Consumíveis"],["ammunition","Munição"],["treasures","Objetos especiais"],["containers","Recipientes"]];
  const physicalItems = items.filter(x => inventoryCategories.some(([id]) => id === x.category) && !x.temporaryFists);
  const inventoryTree = buildInventoryTree(physicalItems);
  const inventoryGroups = inventoryCategories.filter(([id])=>id!=='containers'||inventoryTree.containers.length===0).map(([id,label])=>({id,label,entries:inventoryTree.looseEntries.filter(x=>x.category===id)}));
  const inventoryLoad = computeInventoryLoad(actor.items ?? []);
  const hasSellableTreasure = physicalItems.some(i => i.category === 'treasures' && i.unitPrice > 0);
  const actionGroups=[["standard","Ações"],["reaction","Reações"],["free","Ações livres"]].map(([id,label])=>({id,label,entries:items.filter(x=>x.category===id)}));
  const weapons=items.filter(i=>i.category==='weapons').map(i=>({...i,img:i.img==='icons/svg/item-bag.svg'?'icons/svg/sword.svg':i.img}));
  const stowedWeapons=weapons.filter(i=>!i.equipped&&!i.temporaryFists);
  const precisions=Object.fromEntries(Object.entries(d.combat).map(([key,value])=>[key,value.precision]));
  const readyWeapons=weapons.filter(i=>i.equipped||i.temporaryFists).map(i=>{
    const item=actor.items.get(i.id);
    const checks=weaponChecks(i,precisions,source,actor.items).map(check=>{
      const profile=weaponDamageProfile(actor,item,check.key);
      return {...check,hasDamage:!!profile,damageBase:profile?.base,damageFormula:profile?.formula};
    });
    return {...i,weaponChecks:checks,primaryCheck:checks[0]??null};
  });
  const activeAptitudes=activeAptitudeView(actor),itemActivations=actorItemActivations(actor);
  const activeAptitudeCount=activeAptitudes.length+itemActivations.length;
  const activeAptitudeRunningCount=activeAptitudes.filter(a=>a.active).length+itemActivations.filter(a=>a.active).length;
  const groupedPowers = groupPowers(items);
  const powerGroups = groupedPowers.powerGroups.map(pg => {
    const tone = elementTone(pg);
    return {
      ...pg,
      elementTone: tone,
      techniques: pg.techniques.map(t => ({ ...t, elementTone: inheritTone(t, tone) }))
    };
  });
  const powerToneById = new Map(powerGroups.map(pg => [pg.id, pg.elementTone]));
  const aptitudePowerGroups = groupedPowers.aptitudePowerGroups.map(ap => {
    const tone = elementTone(ap.name === 'Shunjutsu' ? 'taijutsu' : ap);
    return { ...ap, elementTone: tone, techniques: ap.techniques.map(t => ({ ...t, elementTone: inheritTone(t, tone) })) };
  });
  const grantGroups = groupedPowers.grantGroups.map(gg => {
    const tone = elementTone(gg);
    return { ...gg, elementTone: tone, techniques: gg.techniques.map(t => ({ ...t, elementTone: inheritTone(t, tone) })) };
  });
  const combatJutsus = items
    .filter(x => (x.category === 'techniques' || x.type === 'jutsu') && !x.referenceOnly && x.canUse)
    .map(x => {
      const parentTone = powerToneById.get(x.details?.powerId);
      const tone = inheritTone(x, parentTone);
      const glyph = x.actionGlyph ?? actionGlyph(x.details?.action || '');
      const hasDmg = Boolean(x.details?.damage);
      const isCombatCode = ['standard', 'reaction', 'full', 'move'].includes(glyph.code);
      const priority = (hasDmg ? 4 : 0) + (glyph.code === 'reaction' ? 3 : glyph.code === 'standard' ? 2 : glyph.code === 'full' ? 2 : glyph.code === 'move' ? 1 : 0);
      return {
        id: x.id,
        name: x.name,
        img: x.img,
        noRoll: x.noRoll,
        actionGlyph: glyph,
        elementTone: tone,
        chakraCost: x.details?.chakraCost || '—',
        range: x.details?.range || '',
        damage: x.details?.damage || '',
        details: x.details,
        inlineSummary: x.inlineSummary,
        _isCombat: hasDmg || isCombatCode,
        _priority: priority
      };
    })
    .filter(x => x._isCombat)
    .sort((a, b) => b._priority - a._priority)
    .slice(0, 8)
    .map(({ _isCombat, _priority, ...row }) => row);
  const temporaryEffectsList = temporaryEffects(actor);
  const appliedEffectEntriesList = items.filter(i=>i.category==='effects'&&!isManagedCondition(actor.items.find(s=>s.id===i.id)));
  const activeEffectsCount = temporaryEffectsList.length + appliedEffectEntriesList.length;
  const socialYY = socialYinYangState(actor);
  const heroicState = heroicActionState();
  const hasHeroicFlaw = (source.budgets?.grants ?? []).some(g => g.id === 'heroic-flaw');
  return {
    defenseGroups:actorDefenseView(actor),hardness:source.damageState?.hardness??0,hardnessSource:source.damageState?.hardnessSource??'',
    vitalityMeter:withMeterClass(resourceMeter(source.resources?.vitality?.value,d.vitalityMax)),
    chakraMeter:withMeterClass(resourceMeter(source.resources?.chakra?.value,d.chakraMax),'is-chakra'),
    sidebarConditions:sidebarActiveConditions(actor),rollOptionToggles:actorRollOptionToggles(actor),
    mechanicalOrigins:[...new Set(Array.from(actor.items??[]).map(originGrant).filter(Boolean))].map(id=>ACCESS_ORIGINS[id]).join(' · '),mechanicalNatures:Array.from(actor.items??[]).filter(i=>i.type==='power'&&i.system.level>0&&['katon','suiton','doton','raiton','fuuton'].some(e=>i.system.contentId==='sns:power:'+e)).map(i=>i.name.replace(/ \(.*$/, '')).join(' · '),
    legado:legadoView(actor),actor, source, d, basePath, investment:d.investment,investmentRows:d.investment.rows.filter(r=>['power','aptitude'].includes(r.type)).map(r=>({...r,canChoose:r.type==='aptitude',costLabel:r.pending?'Definir aquisição':r.free?'Gratuita':r.cost+' PP'})),transformations:transformationView(actor), isGM, editable, activeTab,specialResources:specialResourceView(actor),activeAptitudes,itemActivations,activeAptitudeCount,activeAptitudeRunningCount,temporaryEffects:temporaryEffectsList,appliedEffectEntries:appliedEffectEntriesList,activeEffectsCount,
    tabs: TABS.map(([id, label, icon]) => ({ id, label, shortLabel: TAB_SHORT_LABELS[id] ?? label, icon, active: id === activeTab, badge: id === 'effects' && activeEffectsCount > 0 ? activeEffectsCount : 0 })),
    activeLabel: TABS.find(([id]) => id === activeTab)?.[1] ?? "Character",
    actionTab,jutsuTab,encounter:actionTab==="encounter",exploration:actionTab==="exploration",
    downtime:actionTab==="downtime",powers:jutsuTab==="powers",techniques:jutsuTab==="techniques",
    aptitudesTab:jutsuTab==="aptitudes",effects:jutsuTab==="effects",inventoryGroups,actionGroups,aptitudePowerGroups,grantGroups,powerGroups,looseTechniques:groupedPowers.looseTechniques,combatJutsus,languages:source.identity?.languages??"",senses:source.identity?.senses??"",
    techniqueEntries:items.filter(i=>i.category==='techniques'),
    readyWeapons,stowedWeapons,stowedWeaponsOpen,hasStowableWeapons:weapons.some(item=>!item.temporaryFists),hasSellableTreasure,blockSummary:sheetBlockSummary(actor,globalThis.game?.messages??[]),
    featureGroups:[['features','Clãs e características'],['aptitudes','Aptidões']].map(([id,label])=>({id,label,icon:id==='aptitudes'?'fa-medal':'fa-dna',entries:items.filter(i=>i.category===id&&!isAptitudePower(i))})),
    explorationEntries:items.filter(x=>x.category==="exploration"),downtimeEntries:items.filter(x=>x.category==="downtime"),
    formulas:items.filter(x=>{const doc=itemsById.get(x.id);return x.category==="formula"||(poisonRecipe(doc)&&!doc?.flags?.['sns-v14-dev']?.craftProduct);}).map(x=>{const doc=itemsById.get(x.id);const cp=craftProfile(doc);const job=Object.values(craftJobs(actor)).find(j=>j.formulaId===x.id&&['working','committing'].includes(j.state));return {...x,craftSummary:cp?`${cp.cost} Ryo · ${cp.minutes} min · Dif ${cp.steps?.[0]?.dc??'—'}`:'Sem configuração',activeJobState:job?({working:'Em preparo',committing:'Pronto para concluir'}[job.state]||''):''};}),
    mealSummary:(()=>{const meals=activeMealEffects(actor);const wellFed=hasWellFed(actor);return {count:meals.length,max:3,wellFed,entries:meals.map(m=>({id:m.id,name:m.name,note:m.system?.appliedCondition?.note||''}))};})(),
    craftCatalog:activeTab==='crafting'?buildCatalogCraftGroups(null):{ryori:[],poisons:[],system:[]},
    craftCatalogTab:'ryori',
    jutsuEntries:items.filter(x=>x.category===jutsuTab),
    load: inventoryLoad.label,
    inventoryLoad,
    inventoryContainers: inventoryTree.containers,
    attributes: ATTRIBUTES.map(([key, abbr, label], idx) => {
      if (socialYY.enabled && idx >= 7) {
        return key === 'car'
          ? { key: 'yin', abbr: 'YIN', label: 'Yin', value: socialYY.yin, socialAttr: true }
          : { key: 'yang', abbr: 'YANG', label: 'Yang', value: socialYY.yang, socialAttr: true };
      }
      return { key, abbr, label, value: d.attributes[key], socialAttr: false };
    }),
    identity: Object.entries(identityLabels).slice(0,5).map(([key, label]) => ({ key, label, value: source.identity?.[key] ?? "" })),
    demographics: ["gender","age","size","hand"].map(key => ({key,label:identityLabels[key],value:source.identity?.[key] ?? ""})),
    natures: ["nature","nature2"].map(key => ({key,label:identityLabels[key],value:source.identity?.[key] ?? ""})),
    combat: COMBAT.map(([key, label]) => ({ key, label, ...d.combat[key],signedPrecision:signed(d.combat[key].precision), fixed: key === "esq", plain: key === "esq" || key === "lm", actionGlyph: actionGlyph(key === 'esq' ? 'Reação' : key === 'lm' ? 'Livre' : 'Padrão') })),
    skills,generalSkills:skills.filter(s=>!s.special),specialSkills:skills.filter(s=>s.special),
    budgets: Object.entries(d.budgets).map(([key, v]) => ({key,label:budgetLabels[key],shortLabel:{attributes:'PA',skills:'Perícias',powers:'PP',social:'Sociais'}[key],...v})),
    biography: ["appearance", "history", "personality", "allies", "notes"].map((key, i) => ({
      key, label: ["Aparência", "História", "Personalidade", "Aliados e vínculos", "Notas de campanha"][i], value: source.biography?.[key] ?? ""
    })),
    vitality: source.resources?.vitality?.value ?? null, chakra: source.resources?.chakra?.value ?? null,
    vitalityDisplay: displayValue(source.resources?.vitality?.value), chakraDisplay: displayValue(source.resources?.chakra?.value),
    phaseLabel: source.phase === "evolution" ? "Evolução" : "Criação · rascunho",
    creation: source.phase !== "evolution",creationGuideStarted:!!actor.flags?.['sns-v14-dev']?.creationGuide?.step,
    evolutionGuideStarted:actor.flags?.['sns-v14-dev']?.evolutionGuide?.nc===source.nc&&!actor.flags?.['sns-v14-dev']?.evolutionGuide?.completed,
    ncAlertCount:source.phase!=="evolution"?(d.issues.length||"!"):(d.issues.length||0),
    ncActionTooltip:source.phase!=="evolution"?(actor.flags?.['sns-v14-dev']?.creationGuide?.step?"Retomar criação do personagem":"Abrir assistente de criação do personagem"):(d.issues.length?`Abrir evolução · ${d.issues.length} pendência(s)`:"Abrir evolução e conferir pontos"),
    movementAvailable: source.movement?.available ?? "",
    hasMovementAvailable:source.movement?.available!==null&&source.movement?.available!==undefined,
    ryo: displayValue(source.finances?.ryo),
    grants: (source.budgets?.grants ?? []).map(g=>({...g,label:budgetLabels[g.category]})),
    ncHistory:[...(actor.flags?.['sns-v14-dev']?.progressionHistory??[])].reverse().map(row=>({from:row.from,to:row.to})),
    issues:d.issues.map(i=>i.replace(/attributes|skills|powers|social|vitality|chakra/g,k=>({...budgetLabels,vitality:'Vitalidade',chakra:'Chakra'})[k])),
    issueCount:d.issues.length,
    socialYinYang: socialYY,
    advancedControls: advancedControlsView(actor, { isGM }),
    heroicAction: { enabled: ruleEnabled('ruleHeroicAction'), state: heroicState, used: Boolean(heroicState?.used) },
    canAddHeroicFlaw: ruleEnabled('ruleHeroicFlaw') && !hasHeroicFlaw,
    featurePoisons: ruleEnabled('featureAdvancedPoisons'),
    featureTacticalTools: ruleEnabled('featureElementalClashAndTools'),
    killerTaijutsuEnabled: ruleEnabled('ruleKillerAdvancedTaijutsu'),
    optionalFlags:{
     acceleratedRecovery:ruleEnabled('ruleAcceleratedRecovery'),
     heroicAction:ruleEnabled('ruleHeroicAction'),
     heroicFlaw:ruleEnabled('ruleHeroicFlaw'),
     gridBoard:ruleEnabled('ruleGridBoardMode'),
     autoExtraDamage:Boolean(d.autoExtraDamage?.any)
    },
    items
  };
}
