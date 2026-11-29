import {canonicalCopy} from './canonical-content.mjs';

const ns='sns-v14-dev';
const syncLocks=new WeakSet();

export const BIJUU_CATALOG=Object.freeze([
 Object.freeze({id:'shukaku',label:'Shukaku (Ichibi · Uma Cauda)',shortName:'Shukaku',featureId:'sns:feature:ichibi-sabaku',accessRule:'ichibi-sabaku',tails:1}),
 Object.freeze({id:'matatabi',label:'Matatabi (Nibi · Duas Caudas)',shortName:'Matatabi',featureId:'sns:feature:nibi-aoi-katon',accessRule:'nibi-aoi-katon',tails:2}),
 Object.freeze({id:'isobu',label:'Isobu (Sanbi · Três Caudas)',shortName:'Isobu',featureId:'sns:feature:sanbi-sanbi-suiton',accessRule:'sanbi-sanbi-suiton',tails:3}),
 Object.freeze({id:'son_goku',label:'Son Gokū (Yonbi · Quatro Caudas)',shortName:'Son Gokū',featureId:'sns:feature:yonbi-yonbi-youton',accessRule:'yonbi-yonbi-youton',tails:4}),
 Object.freeze({id:'gobi',label:'Kokuō (Gobi · Cinco Caudas)',shortName:'Gobi',featureId:'sns:feature:gobi-gobi-futton',accessRule:'gobi-gobi-futton',tails:5}),
 Object.freeze({id:'saiken',label:'Saiken (Rokubi · Seis Caudas)',shortName:'Saiken',featureId:'sns:feature:rokubi-rokubi-suiton',accessRule:'rokubi-rokubi-suiton',tails:6}),
 Object.freeze({id:'chomei',label:'Chōmei (Nanabi · Sete Caudas)',shortName:'Chōmei',featureId:'sns:feature:nanabi',accessRule:'nanabi',tails:7}),
 Object.freeze({id:'gyuki',label:'Gyūki (Hachibi · Oito Caudas)',shortName:'Gyūki',featureId:'sns:feature:hachibi',accessRule:'hachibi',tails:8}),
 Object.freeze({id:'kyuubi',label:'Kurama (Kyuubi · Nove Caudas)',shortName:'Kurama',featureId:'sns:feature:kyuubi',accessRule:'kyuubi',tails:9})
]);

export const BIJUU_FEATURE_IDS=Object.freeze(new Set(BIJUU_CATALOG.map(b=>b.featureId)));
export const bijuuByKey=key=>BIJUU_CATALOG.find(b=>b.id===key)??null;
export const bijuuByFeatureId=contentId=>BIJUU_CATALOG.find(b=>b.featureId===contentId)??null;

export function jinchuurikiFeatureEntry(){
 return {
  id:'sns:feature:jinchuuriki',
  revision:1,
  publicationPack:'hijutsus-1',
  ruleIds:[],
  variants:[],
  choiceType:'bijuu',
  document:{
   name:'Jinchuuriki',
   type:'feature',
   img:'icons/svg/aura.svg',
   system:{
    category:'features',
    tags:['Jinchuuriki','Bijuu'],
    traits:[],
    description:'<p>Jinchuuriki é a alcunha dada ao ninja que possui uma Bijuu (Besta de Caudas) selada em seu corpo. Ao escolher esta característica, selecione a Bijuu portada para vincular sua característica específica e o poder Jinchuuriki à ficha (níveis do poder continuam custando PP normalmente).</p>',
    details:{accessRule:'jinchuuriki'},
    contentId:'sns:feature:jinchuuriki',
    source:{id:'Naruto: Shinobi no Sho — Livro de Hijutsus',edition:'4.1b',pages:'22–52'}
   }
  },
  verifiedSource:{id:'F02',sha256:'sns-feature-jinchuuriki',title:'Jinchuuriki',pages:[22],bodySha256:'sns-feature-jinchuuriki'}
 };
}

function entryData(entry,fallbackData,choiceKey=''){
 if(entry){
  const data=canonicalCopy(entry,'',choiceKey);
  delete data._id;
  return data;
 }
 const copy=structuredClone(fallbackData);
 delete copy._id;
 if(choiceKey&&copy.system){
  copy.system.choice={kind:'bijuu',key:choiceKey};
 }
 return copy;
}

function powerFallbackData(bijuu){
 return {
  name:'Jinchuuriki (Poder do Sacrifício Humano)',
  type:'power',
  img:'icons/svg/aura.svg',
  system:{
   level:0,
   category:'powers',
   tags:[],
   traits:[],
   choice:{kind:'bijuu',key:bijuu.id},
   details:{organization:'free',powerOrigin:'hijutsu',keyAttribute:'esp',accessRule:'jinchuuriki',resourceRule:'Chakra bijū'},
   contentId:'sns:power:jinchuuriki',
   source:{id:'Naruto: Shinobi no Sho — Livro Básico',edition:'4.1b',pages:'213–222'}
  }
 };
}

function subFeatureFallbackData(bijuu){
 return {
  name:bijuu.shortName,
  type:'feature',
  img:'icons/svg/sun.svg',
  system:{
   category:'features',
   tags:['Jinchuuriki',bijuu.shortName],
   traits:[],
   details:{accessRule:bijuu.accessRule},
   contentId:bijuu.featureId,
   source:{id:'Naruto: Shinobi no Sho — Livro de Hijutsus',edition:'4.1b',pages:'22–52'}
  }
 };
}

export async function syncJinchuurikiBundle(actor,triggerItem,library=null){
 if(!actor?.isOwner||!triggerItem)return {bijuu:null,createdIds:[]};
 const triggerId=triggerItem.system?.contentId;
 if(!['sns:feature:jinchuuriki','sns:power:jinchuuriki'].includes(triggerId))return {bijuu:null,createdIds:[]};
 const bijuu=bijuuByKey(triggerItem.system?.choice?.key);
 if(!bijuu)return {bijuu:null,createdIds:[]};
 if(syncLocks.has(actor))return {bijuu,createdIds:[]};
 syncLocks.add(actor);
 const createdIds=[];
 try{
  const items=Array.from(actor.items??[]);
  const findEntry=id=>library?.entries?.find?.(e=>e.id===id)??null;

  if(triggerId==='sns:feature:jinchuuriki'){
   const existingPower=items.find(i=>i.type==='power'&&i.system?.contentId==='sns:power:jinchuuriki');
   if(!existingPower){
    const powerData=entryData(findEntry('sns:power:jinchuuriki'),powerFallbackData(bijuu),bijuu.id);
    powerData.system={...(powerData.system??{}),level:0,choice:{kind:'bijuu',key:bijuu.id},details:{...(powerData.system?.details??{}),accessRule:'jinchuuriki'}};
    if(powerData.system.power)powerData.system.power={...powerData.system.power,choices:[]};
    powerData.flags={...(powerData.flags??{}),[ns]:{...(powerData.flags?.[ns]??{}),jinchuurikiLink:{bijuu:bijuu.id,role:'power'}}};
    const created=await actor.createEmbeddedDocuments('Item',[powerData]);
    for(const c of created??[])if(c?.id)createdIds.push(c.id);
   }else if(existingPower.system?.choice?.key!==bijuu.id){
    await existingPower.update({'system.choice':{kind:'bijuu',key:bijuu.id}});
   }
  }else{
   const existingFeature=items.find(i=>i.type==='feature'&&i.system?.contentId==='sns:feature:jinchuuriki');
   if(!existingFeature){
    const featureEntry=findEntry('sns:feature:jinchuuriki')??jinchuurikiFeatureEntry();
    const featureData=entryData(featureEntry,jinchuurikiFeatureEntry().document,bijuu.id);
    featureData.system={...(featureData.system??{}),choice:{kind:'bijuu',key:bijuu.id},details:{...(featureData.system?.details??{}),accessRule:'jinchuuriki'}};
    featureData.flags={...(featureData.flags??{}),[ns]:{...(featureData.flags?.[ns]??{}),jinchuurikiLink:{bijuu:bijuu.id,role:'origin'}}};
    const created=await actor.createEmbeddedDocuments('Item',[featureData]);
    for(const c of created??[])if(c?.id)createdIds.push(c.id);
   }else if(existingFeature.system?.choice?.key!==bijuu.id){
    await existingFeature.update({'system.choice':{kind:'bijuu',key:bijuu.id}});
   }
  }

  const staleSubs=Array.from(actor.items??[]).filter(i=>BIJUU_FEATURE_IDS.has(i.system?.contentId)&&i.system.contentId!==bijuu.featureId&&i.flags?.[ns]?.jinchuurikiLink?.role==='subfeature');
  if(staleSubs.length){
   const ids=staleSubs.map(i=>i.id).filter(Boolean);
   if(typeof actor.deleteEmbeddedDocuments==='function'&&ids.length)await actor.deleteEmbeddedDocuments('Item',ids);
   else await Promise.all(staleSubs.map(i=>i.delete?.()));
  }

  const hasSub=Array.from(actor.items??[]).some(i=>i.system?.contentId===bijuu.featureId);
  if(!hasSub){
   const subData=entryData(findEntry(bijuu.featureId),subFeatureFallbackData(bijuu));
   subData.system={...(subData.system??{}),details:{...(subData.system?.details??{}),accessRule:bijuu.accessRule}};
   subData.flags={...(subData.flags??{}),[ns]:{...(subData.flags?.[ns]??{}),jinchuurikiLink:{bijuu:bijuu.id,role:'subfeature'}}};
   const created=await actor.createEmbeddedDocuments('Item',[subData]);
   for(const c of created??[])if(c?.id)createdIds.push(c.id);
  }
  return {bijuu,createdIds};
 }finally{
  syncLocks.delete(actor);
 }
}
