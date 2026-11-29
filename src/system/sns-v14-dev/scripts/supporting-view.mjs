import {actionGlyph,elementTone} from './ui-tokens.mjs';
import {itemPresentation} from './item-view.mjs';
import {weaponDamageProfile} from './damage-source.mjs';
import {isManagedCondition} from './condition-effects.mjs';
import {selectedAptitudeName,aptitudeChoiceStatus} from './aptitude-choices.mjs';
import {CATEGORIES,itemCategory,itemProfile} from './sheet-profiles.mjs';
import {weaponChecks} from './weapon-checks.mjs';
import {isAptitudePower} from './aptitude-jutsus.mjs';
import {itemAutomationSummary} from './item-automation.mjs';
import {inlineItemSummary,resourceMeter} from './module/actor/sheet-enhancements.mjs';
import {computeInventoryLoad,effectiveItemPrice} from './module/item/inventory-service.mjs';
import {traitLabels} from './traits.mjs';
import {ACTOR_SIZES,actorSizeId} from './actor-defenses.mjs';

const physical=['weapons','armor','equipment','consumables','ammunition','treasures','containers'];
const COMBAT_SHORT_LABELS={cc:'CC',cd:'CD',esq:'Esq',lm:'LM'};

export function supportingNavigation(type,{restricted=false}={}){
 if(type==='hazard')return [];
 if(type==='party')return restricted?[['exploration','Exploração'],['inventory','Depósito'],['notes','Notas']]:[['details','Visão geral'],['exploration','Exploração'],['inventory','Depósito'],['notes','Notas']];
 if(type==='loot')return [['inventory','Inventário'],['details','Configuração'],['notes','Descrição']];
 if(['npc','companion'].includes(type))return [['details','Principal'],['inventory','Inventário'],['jutsus','Jutsus'],['effects','Efeitos'],['features','Características'],['notes','Notas']];
 return [['details','Detalhes'],['actions','Ações'],['inventory','Inventário'],['notes','Descrição'],['effects','Efeitos']];
}

export function supportingItems(items,tab,stats={},system=null){
 const rows=items.map(i=>({temporaryFists:!!(i.flags?.['sns-v14-dev']?.supportFists||i.flags?.['sns-v14-dev']?.bladeHand),id:i.id,name:i.name,displayName:selectedAptitudeName(i),selectionLabel:aptitudeChoiceStatus(i).label,img:i.img,tags:i.system.tags??[],category:itemCategory(i),type:i.type,label:itemProfile(i).label,quantity:i.system.quantity,compartments:i.system.compartments??'—',unitPrice:effectiveItemPrice(i,system?.priceModifier??100),details:i.system.details,weapon:itemCategory(i)==='weapons',equipped:i.system.equipped,automation:i.actor?itemAutomationSummary(i.actor,i):null,inlineSummary:inlineItemSummary(i),weaponChecks:weaponChecks(i,stats,system,items).map(c=>{const p=i.actor&&weaponDamageProfile(i.actor,i,c.key);return {...c,hasDamage:!!p,damageBase:p?.base,damageFormula:p?.formula};}),canRoll:Number.isInteger(i.system.details?.precision),signedPrecision:(i.system.details?.precision>=0?'+':'−')+Math.abs(i.system.details?.precision??0)}));
 const group=(id,label,entries,createType='')=>({id,label,entries,createType});
 if(tab==='inventory')return physical.map(id=>group(id,CATEGORIES[id],rows.filter(i=>i.category===id&&!i.temporaryFists)));
 if(tab==='effects'){const visible=rows.filter(r=>!isManagedCondition(items.find(i=>i.id===r.id)));return [group('effects','Condições',visible.filter(i=>i.type==='condition'),'condition'),group('effects','Efeitos',visible.filter(i=>i.category==='effects'&&i.type!=='condition'))];}
 if(tab==='features')return [group('features','Clãs e características',rows.filter(i=>i.category==='features'),'feature'),group('aptitudes','Aptidões',rows.filter(i=>i.category==='aptitudes'&&!isAptitudePower(items.find(s=>s.id===i.id))))];
 if(tab==='details')return [group('standard','Ataques',rows.filter(i=>i.type==='attack'||i.weapon),'attack'),group('standard','Ações',rows.filter(i=>i.category==='standard'&&i.type!=='attack')),group('reaction','Reações',rows.filter(i=>i.category==='reaction')),group('free','Ações livres',rows.filter(i=>i.category==='free'))];
 const ids=tab==='jutsus'?['powers','techniques']:['standard','reaction','free','aptitudes'];
 return ids.map(id=>group(id,CATEGORIES[id],rows.filter(i=>i.category===id)));
}

export function recordedInventory(items){
 const rows=items.filter(i=>physical.includes(itemCategory(i))&&!i.flags?.['sns-v14-dev']?.supportFists&&!i.flags?.['sns-v14-dev']?.bladeHand);
 const load=computeInventoryLoad(rows);
 return {count:rows.length,compartments:load.unknownCount&&!load.total?'—':load.label,load};
}

/**
 * Maps NPC/companion castable jutsus into compact statblock rows for Principal tab.
 */
export function supportingStatblockJutsus(items=[],presented=null){
 const list=Array.from(items??[]);
 const rows=presented??list.map(i=>i?.category&&i?.details?i:itemPresentation(i));
 const powerNames=new Map(rows.filter(r=>r.category==='powers').map(p=>[p.id,p.displayName||p.name]));
 const byId=new Map(list.map(i=>[i.id,i]));
 return rows
  .filter(i=>i.category==='techniques'&&!i.referenceOnly)
  .map(i=>{
   const rawItem=byId.get(i.id)??i;
   const action=String(i.details?.action??'').trim();
   const glyph=actionGlyph(action);
   const powerName=powerNames.get(i.details?.powerId)||'';
   const tone=elementTone([i,powerName]);
   const rawCost=String(i.details?.chakraCost??'').trim();
   const rawRange=String(i.details?.range??'').trim();
   const damage=String(i.details?.damage??'').trim();
   return {
    id:i.id,
    name:i.displayName||i.name,
    img:i.img||'icons/svg/aura.svg',
    powerId:i.details?.powerId||'',
    powerName,
    action,
    actionGlyph:glyph,
    elementTone:tone,
    chakraCost:rawCost||'—',
    hasChakraCost:Boolean(rawCost&&rawCost!=='—'),
    range:rawRange||'—',
    hasRange:Boolean(rawRange&&rawRange!=='—'),
    damage,
    hasDamage:Boolean(damage&&damage!=='—'&&damage!=='Nenhum'),
    canUse:Boolean(i.canUse),
    noRoll:Boolean(i.noRoll),
    consultOnly:Boolean(i.consultOnly),
    blockedReason:i.blockedReason||'',
    inlineSummary:inlineItemSummary(rawItem)
   };
  });
}

function collectStatblockTraits(source){
 const seen=new Set();
 const out=[];
 const push=label=>{
  const text=String(label??'').trim();
  if(!text)return;
  const key=text.toLocaleLowerCase('pt-BR');
  if(seen.has(key))return;
  seen.add(key);
  out.push(text);
 };
 const sizeId=actorSizeId(source);
 if(sizeId){
  const sizeName=ACTOR_SIZES.find(s=>s.id===sizeId)?.name;
  if(sizeName)push(sizeName);
 }else if(source?.details?.size){
  push(source.details.size);
 }
 for(const t of traitLabels(source??{}))push(t.label);
 for(const tag of source?.tags??[])push(tag);
 return out;
}

function signedStat(val){
 return Number.isInteger(val)?(val>=0?'+':'−')+Math.abs(val):'—';
}

/**
 * Pure presentation helper for PF2e Dual-Mode NPC/Companion Statblock vs Edit view.
 */
export function supportingStatblockView({actor=null,source={},profile=null,items=[],presented=null,npcEditMode=false,stats=[],attributes=[],recordedSkills=[],groups=[]}={}){
 const isCombat=Boolean(profile?.combat);
 const modeEdit=Boolean(isCombat&&npcEditMode);
 const isCombatStatblock=Boolean(isCombat&&!modeEdit);
 const vitalityVal=source?.resources?.vitality?.value;
 const vitalityMax=actor?.system?.resources?.vitality?.max??source?.resources?.vitality?.max;
 const chakraVal=source?.resources?.chakra?.value;
 const chakraMax=actor?.system?.resources?.chakra?.max??source?.resources?.chakra?.baseMax;
 const vitalityMeter=resourceMeter(vitalityVal,vitalityMax);
 const chakraMeter=resourceMeter(chakraVal,chakraMax);

 const ncRaw=source?.nc;
 const ncDisplay=ncRaw===null||ncRaw===undefined||ncRaw===''?'—':String(ncRaw);
 const subtitleParts=[source?.details?.rank,source?.details?.village,source?.details?.role]
  .map(v=>String(v??'').trim())
  .filter(Boolean);

 const statblockCombat=stats
  .filter(s=>!['initiative','movement'].includes(s.key))
  .map(s=>({
   ...s,
   isEsq:s.key==='esq',
   shortLabel:COMBAT_SHORT_LABELS[s.key]||s.label,
   displayValue:signedStat(Number.isInteger(s.effectiveValue)?s.effectiveValue:s.value)
  }));

 const primaryAttributes=attributes.slice(0,7);
 const extraAttributes=attributes.slice(7).filter(a=>a.value!==null&&a.value!==undefined);
 const statblockAttributes=[...primaryAttributes,...extraAttributes];

 const statblockGroups=(groups??[]).filter(g=>g.id==='reaction'||(g.entries?.length??0)>0);
 const statblockJutsus=isCombat?supportingStatblockJutsus(items,presented):[];
 const sensesText=String(source?.details?.senses??'').trim();
 const languagesText=String(source?.details?.languages??'').trim();

 return {
  npcEditMode:modeEdit,
  isCombatStatblock,
  vitalityMeter,
  chakraMeter,
  ncDisplay,
  npcSubtitle:subtitleParts.join(' · '),
  statblockTraits:isCombat?collectStatblockTraits(source):[],
  statblockCombat,
  statblockAttributes,
  statblockGroups,
  statblockJutsus,
  hasStatblockJutsus:statblockJutsus.length>0,
  hasSensesOrLanguages:Boolean(sensesText||languagesText),
  sensesText,
  languagesText,
  hasRecordedSkills:recordedSkills.length>0
 };
}
