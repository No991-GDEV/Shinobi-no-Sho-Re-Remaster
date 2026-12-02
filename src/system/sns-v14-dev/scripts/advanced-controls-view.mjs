import {ruleEnabled} from '../data/optional-rules.mjs';
import {ADVANCED_TRANSFORMATION_PROFILES} from '../data/transformation-profiles.mjs';
import {advancedTransformState} from './advanced-transformations.mjs';
import {byakugouState} from './byakugou-service.mjs';
import {rinneganState,RINNEGAN_PATHS} from './rinnegan-paths.mjs';

const norm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();

function actorMatches(actor,{contentIds=[],keywords=[]}={}){
 const items=Array.from(actor?.items??[]);
 return items.some(item=>{
  const cid=item.system?.contentId||item.system?.ruleId||item.system?.power?.definitionId||'';
  if(cid&&contentIds.includes(cid))return true;
  const n=norm(item.name);
  return keywords.some(k=>n.includes(k));
 });
}

export function advancedControlsView(actor,{isGM=false}={}){
 const adv=advancedTransformState(actor);
 const byakugou=byakugouState(actor);
 const rinnegan=rinneganState(actor);

 const hachimonEnabled=ruleEnabled('featureHachimonEngine');
 const senjutsuEnabled=ruleEnabled('featureSenjutsuSenninkaEngine');
 const juuinkaEnabled=ruleEnabled('featureJuuinkaEngine');
 const byakugouEnabled=ruleEnabled('featureByakugouReserve');
 const rinneganEnabled=ruleEnabled('featureRinneganPaths');

 const ownsHachimon=Boolean(adv.hachimon?.active)||actorMatches(actor,{contentIds:['sns:hijutsu:hachimon-tonkou','sns:power:hachimon-tonkou'],keywords:['hachimon','oito portoes']});
 const ownsSenjutsu=Boolean(adv.senjutsu?.active)||actorMatches(actor,{contentIds:['sns:hijutsu:senjutsu'],keywords:['senjutsu','modo sabio']});
 const ownsSenninka=Boolean(adv.senninka?.active)||actorMatches(actor,{contentIds:['sns:hijutsu:senninka','sns:power:senninka'],keywords:['senninka']});
 const ownsJuuinka=Boolean(adv.juuinka?.active)||actorMatches(actor,{contentIds:['sns:hijutsu:juuinka'],keywords:['juuinka','selo amaldicoado']});
 const ownsByakugou=Boolean(byakugou.released||(byakugou.stored??0)>0)||actorMatches(actor,{keywords:['byakugou','cem forcas']});
 const ownsRinnegan=Boolean(rinnegan.lastPath||(rinnegan.devaCooldown??0)>0)||actorMatches(actor,{contentIds:['sns:hijutsu:rinnegan','sns:apt:rinnegan'],keywords:['rinnegan']});

 const hachimonGate=Number(adv.hachimon?.gate??0);
 const hachimonStage=ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.find(s=>s.level===hachimonGate)??null;

 const showHachimon=hachimonEnabled&&ownsHachimon;
 const showSenjutsu=senjutsuEnabled&&ownsSenjutsu;
 const showSenninka=senjutsuEnabled&&ownsSenninka;
 const showJuuinka=juuinkaEnabled&&ownsJuuinka;
 const showByakugou=byakugouEnabled&&ownsByakugou;
 const showRinnegan=rinneganEnabled&&ownsRinnegan;

 const gmEngines={
  hachimon:hachimonEnabled&&!ownsHachimon,
  senjutsu:senjutsuEnabled&&!ownsSenjutsu,
  senninka:senjutsuEnabled&&!ownsSenninka,
  juuinka:juuinkaEnabled&&!ownsJuuinka,
  byakugou:byakugouEnabled&&!ownsByakugou,
  rinnegan:rinneganEnabled&&!ownsRinnegan
 };
 const hasGmHidden=Object.values(gmEngines).some(Boolean);
 const hasVisible=showHachimon||showSenjutsu||showSenninka||showJuuinka||showByakugou||showRinnegan;
 const showGmMenu=Boolean(isGM&&hasGmHidden);

 return {
  hasAnySection:hasVisible||showGmMenu,
  hasVisible,
  showGmMenu,
  gmEngines,
  hachimon:{
   visible:showHachimon,
   enabled:hachimonEnabled,
   active:Boolean(adv.hachimon?.active),
   gate:hachimonGate,
   currentLabel:hachimonStage?hachimonStage.name:'Fechados',
   stages:ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.map(s=>({...s,selected:s.level===hachimonGate}))
  },
  senjutsu:{
   visible:showSenjutsu,
   enabled:senjutsuEnabled,
   active:Boolean(adv.senjutsu?.active)
  },
  senninka:{
   visible:showSenninka,
   enabled:senjutsuEnabled,
   active:Boolean(adv.senninka?.active),
   stage:adv.senninka?.stage??'',
   stages:ADVANCED_TRANSFORMATION_PROFILES.senninka.stages.map(s=>({...s,selected:s.id===adv.senninka?.stage}))
  },
  juuinka:{
   visible:showJuuinka,
   enabled:juuinkaEnabled,
   active:Boolean(adv.juuinka?.active),
   stage:adv.juuinka?.stage??'',
   stages:ADVANCED_TRANSFORMATION_PROFILES.juuinka.stages.map(s=>({...s,selected:s.id===adv.juuinka?.stage}))
  },
  byakugou:{
   visible:showByakugou,
   enabled:byakugouEnabled,
   stored:Number(byakugou.stored??0),
   max:Number(byakugou.max??100),
   released:Boolean(byakugou.released),
   regenPerTurn:Number(byakugou.regenPerTurn??10)
  },
  rinnegan:{
   visible:showRinnegan,
   enabled:rinneganEnabled,
   devaCooldown:Number(rinnegan.devaCooldown??0),
   lastPath:rinnegan.lastPath??'',
   paths:RINNEGAN_PATHS.map(p=>({...p,disabled:p.id==='deva'&&(rinnegan.devaCooldown??0)>0}))
  }
 };
}
