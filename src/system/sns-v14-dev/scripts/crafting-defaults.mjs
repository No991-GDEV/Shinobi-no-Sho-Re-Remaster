import {RECIPE_SOURCES,POISON_RECIPES} from '../data/crafting-sources.mjs';
import {CULINARY_STAGES,poisonProfileFields} from './poison-crafting.mjs';
import {SKILLS} from './rules.mjs';

const ns='sns-v14-dev';
const CRAFT_PHYSICAL_TYPES=new Set(['weapon','armor','shield','equipment','consumable','ammunition','container','treasure','kit','document']);
const VALID_SKILLS=new Set(SKILLS.map(s=>s.key));

export const rawCraftProfile=item=>item?.flags?.[ns]?.craftProfile??null;

function parsePriceRyo(raw){
 if(typeof raw==='number'&&Number.isFinite(raw)&&raw>=0)return Math.round(raw);
 const match=String(raw??'').replace(/\./g,'').match(/\d+/);
 return match?Number(match[0]):null;
}

function defaultSystemStep(type,price){
 const dc=price<=50?10:price<=200?12:price<=1000?15:18;
 const skill=type==='consumable'?(VALID_SKILLS.has('medicina')?'medicina':'arte'):(['weapon','armor','shield','kit','ammunition','container'].includes(type)?(VALID_SKILLS.has('mecanismos')?'mecanismos':'arte'):'arte');
 const label=type==='consumable'?'Preparo':(['weapon','armor','shield'].includes(type)?'Forja e Armamento':'Fabricação');
 return [{label,key:'skill:'+skill,dc}];
}

function isRecipeDishItem(item){
 const id=item?.system?.contentId??'';
 if(RECIPE_SOURCES[id])return true;
 return item?.type==='formula'&&!!item?.flags?.[ns]?.craftAutoTarget?.recipeId&&!!RECIPE_SOURCES[item.flags[ns].craftAutoTarget.recipeId];
}

function resolveRecipeSource(item){
 const id=item?.flags?.[ns]?.craftAutoTarget?.recipeId||item?.system?.contentId||'';
 return RECIPE_SOURCES[id]||null;
}

/**
 * Resolves an automatic craft profile for Ryori recipes, poisons, or physical system items
 * whenever no GM-configured profile flag exists yet.
 * Blank custom formulas (`type === 'formula'` without known recipe/poison/target) remain `null`.
 */
export function resolveDefaultCraftProfile(item){
 if(!item)return null;
 const saved=rawCraftProfile(item);
 if(saved)return saved;

 const contentId=item.system?.contentId||'';
 const recipe=resolveRecipeSource(item);
 if(recipe){
  const band=Array.isArray(recipe.band)&&recipe.band.length===4?recipe.band:[15,35,10,20];
  const cost=Math.max(1,Math.round((Number(band[0])+Number(band[1]))/2));
  const minutes=Math.max(5,Math.round((Number(band[2])+Number(band[3]))/2));
  const dc=Number.isInteger(recipe.difficulty)&&recipe.difficulty>=1?recipe.difficulty:10;
  return {
   version:1,
   revision:1,
   kind:'cooking',
   source:recipe.source||'Ryōri no Sho 1.2',
   note:recipe.effect||'Receita culinária do Ryōri no Sho (custo e tempo médios da faixa).',
   requirementsReviewed:true,
   minutes,
   cost,
   yield:1,
   failure:'all',
   steps:CULINARY_STAGES.map(s=>({label:s.label,key:s.key,dc})),
   ingredients:[],
   tools:[],
   output:{kind:'formula'},
   autoDerived:true
  };
 }

 const poisonId=item.flags?.[ns]?.craftAutoTarget?.poisonId||contentId;
 const poison=POISON_RECIPES[poisonId];
 if(poison){
  const fields=poisonProfileFields({poison:{id:poison.id,mode:'field',idealMinutes:160}});
  return {
   version:1,
   revision:1,
   kind:'poison',
   source:poison.source||'Guia Avançado',
   note:'Veneno pré-configurado automaticamente pelas regras do Guia.',
   requirementsReviewed:true,
   failure:'all',
   ingredients:[],
   tools:[],
   ...fields,
   autoDerived:true
  };
 }

 // Physical items (either owned or formula shell pointing to a canonical system item)
 const targetType=item.type==='formula'?(item.flags?.[ns]?.craftAutoTarget?.itemType||''):item.type;
 const targetId=item.flags?.[ns]?.craftAutoTarget?.contentId||contentId;
 if(!CRAFT_PHYSICAL_TYPES.has(targetType))return null;
 if(item.flags?.[ns]?.craftProduct)return null;

 const rawPrice=item.flags?.[ns]?.craftAutoTarget?.price??item.system?.details?.price;
 const parsedPrice=parsePriceRyo(rawPrice);
 const basePrice=parsedPrice!==null?parsedPrice:20;
 const cost=parsedPrice===0?0:Math.max(1,Math.floor(basePrice/2));
 const minutes=basePrice<=50?30:basePrice<=200?60:basePrice<=1000?120:240;
 const output=targetId?{kind:'reference',uuid:'canonical:'+targetId}:{kind:'formula'};
 return {
  version:1,
  revision:1,
  kind:'simple',
  source:item.system?.source?.id||'Sistema SNS',
  note:'Matéria-prima padrão a 50% do preço do item.',
  requirementsReviewed:true,
  minutes,
  cost,
  yield:1,
  failure:'all',
  steps:defaultSystemStep(targetType,basePrice),
  ingredients:[],
  tools:[],
  output,
  autoDerived:true
 };
}

export function isCraftableItem(item){
 return !!(rawCraftProfile(item)||resolveDefaultCraftProfile(item));
}

export function buildCatalogCraftGroups(library,ryoriPackDocs=[]){
 const ryoriSeen=new Set();
 const ryoriPackById=new Map(ryoriPackDocs.map(d=>[d.system?.contentId||d.flags?.[ns]?.canonicalContent?.id||d.id,d]));
 const ryori=Object.values(RECIPE_SOURCES).map(r=>{
  ryoriSeen.add(r.id);
  const packDoc=ryoriPackById.get(r.id);
  const band=Array.isArray(r.band)&&r.band.length===4?r.band:[15,35,10,20];
  const cost=Math.max(1,Math.round((band[0]+band[1])/2));
  const minutes=Math.max(5,Math.round((band[2]+band[3])/2));
  return {
   id:r.id,
   kind:'ryori',
   name:r.name,
   category:r.category||'Refeição',
   dc:r.difficulty||10,
   cost,
   minutes,
   effect:r.effect||'',
   img:packDoc?.img||'icons/svg/pill.svg',
   packUuid:packDoc?.uuid||'',
   description:packDoc?.system?.description||`<p><strong>${r.category||'Refeição'}</strong> (Dif ${r.difficulty||10})</p><p>${r.effect||''}</p>`
  };
 }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));

 const entries=Array.isArray(library)?library:(library?.entries??[]);
 const poisons=Object.values(POISON_RECIPES).map(p=>{
  const libEntry=entries.find(e=>e.id===p.id);
  return {
   id:p.id,
   kind:'poison',
   name:libEntry?.document?.name||p.name,
   category:'Veneno Cat. '+p.category,
   dc:p.dc,
   cost:p.cost,
   minutes:10,
   effect:`Venefício mín. ${p.minimum}${p.dokujutsu?` · Dokujutsu ${p.dokujutsu}`:''}`,
   img:libEntry?.document?.img||'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/sickened.webp',
   packUuid:'',
   description:libEntry?.document?.system?.description||''
  };
 }).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));

 const system=entries
  .filter(e=>CRAFT_PHYSICAL_TYPES.has(e.document?.type)&&!e.id.startsWith('sns:poison:')&&!ryoriSeen.has(e.id)&&!e.document?.system?.appliedCondition?.managed)
  .map(e=>{
   const doc=e.document;
   const price=parsePriceRyo(doc.system?.details?.price);
   const cost=price===0?0:Math.max(1,Math.floor((price??20)/2));
   const basePrice=price??20;
   const minutes=basePrice<=50?30:basePrice<=200?60:basePrice<=1000?120:240;
   const dc=basePrice<=50?10:basePrice<=200?12:basePrice<=1000?15:18;
   return {
    id:e.id,
    kind:'system',
    itemType:doc.type,
    name:doc.name,
    category:doc.type==='weapon'?'Arma':(['armor','shield'].includes(doc.type)?'Proteção':(doc.type==='consumable'?'Consumível':'Equipamento')),
    dc,
    cost,
    minutes,
    price:basePrice,
    effect:doc.system?.details?.effect||doc.system?.details?.damage||'',
    img:doc.img||'icons/svg/item-bag.svg',
    description:doc.system?.description||''
   };
  })
  .sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));

 return {ryori,poisons,system};
}
