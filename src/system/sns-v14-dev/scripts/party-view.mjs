import {characteristicEffects} from './characteristic-effects.mjs';
import {npcFixedDefenseKey} from './npc-generator-defense.mjs';
import {fixedDefensePrecision} from './defense-context.mjs';
import {conditionPenalty,conditionMovement} from './condition-effects.mjs';
import {calculate,displayValue} from './kernel.mjs';
import {skillColor} from './stat-editor-state.mjs';
import {signed} from './roll-components.mjs';
import {recordedInventory} from './supporting-view.mjs';
import {itemCategory} from './sheet-profiles.mjs';
import {travelPace} from './party-core.mjs';
import {recordedSkills} from './recorded-skills.mjs';
import {virtualRecordedSkills} from './advanced-core.mjs';
import {resourceMeter,sidebarActiveConditions} from './module/actor/sheet-enhancements.mjs';
import {mealData} from './ryori-meals.mjs';

const known=n=>Number.isFinite(n)?n:null;
const total=values=>values.every(n=>n!==null)?values.reduce((a,b)=>a+b,0):null;
const list=text=>String(text??'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean);
const knowledge=new Set(['arte','ciencias_naturais','cultura','mecanismos','medicina','ocultismo','veneficio']);
const TACTICAL_SKILLS=[
 {key:'prontidao',label:'Prontidão',icon:'fa-eye'},
 {key:'furtividade',label:'Furtividade',icon:'fa-user-ninja'},
 {key:'procurar',label:'Procurar',icon:'fa-magnifying-glass'}
];

function collectMemberBadges(actor,items){
 const itemMap=new Map(items.map(i=>[i.id,i]));
 const raw=sidebarActiveConditions(actor);
 return raw.map(entry=>{
  const item=entry.id?itemMap.get(entry.id):null;
  const meal=mealData(item);
  let badgeKind=entry.kind||'effect';
  let icon='fa-bolt';
  if(meal?.kind==='well-fed'||meal?.kind==='dish'){
   badgeKind='meal';
   icon='fa-utensils';
  }else if(badgeKind==='condition'){
   icon='fa-triangle-exclamation';
  }else if(badgeKind==='transformation'){
   icon='fa-fire';
  }else if(badgeKind==='aptitude'||badgeKind==='activation'){
   icon='fa-eye';
  }
  return {
   id:entry.id||'',
   name:entry.name,
   durationText:entry.durationText||'',
   badgeKind,
   cssClass:`is-${badgeKind}`,
   icon,
   tooltip:entry.durationText?`${entry.name} (${entry.durationText})`:entry.name
  };
 });
}

export function memberView(actor,uuid,{restricted=false}={}){
 if(!actor)return {uuid,name:'Ator indisponível',img:'icons/svg/mystery-man.svg',unavailable:true,restricted:!!restricted,canRoll:false,hasSkills:false,hasExtraSkills:false,nc:'—',dodge:'—',movement:null,movementDisplay:'—',vitality:'—',vitalityMax:'—',healthPercent:0,vitalityState:'unknown',chakra:'—',chakraMax:'—',chakraPercent:0,chakraState:'unknown',combat:[],tacticalChecks:[],activeBadges:[],hasActiveBadges:false,senses:'',skills:[],prontidao:null,topSkills:[],extraSkills:[],languages:[],funds:null,fundsDisplay:'—',wealth:null,wealthDisplay:'—',compartments:'—',explorationItems:[]};
 const s=typeof actor.system.toObject==='function'?actor.system.toObject():actor.system,effects=characteristicEffects(actor),d=actor.type==='shinobi'?calculate(s,effects):null;
 const stats=d?.combat??Object.fromEntries(['cc','cd','lm'].map(k=>[k,{precision:Number.isInteger(s.stats?.[k])?s.stats[k]+conditionPenalty(effects,k):s.stats?.[k]}]));
 const skills=d
  ?Object.values(d.skills).filter(x=>x.available).map(x=>({...x,signed:signed(x.precision),color:skillColor(x)}))
  :virtualRecordedSkills(recordedSkills(s),effects).filter(x=>!x.untrained&&Number.isInteger(x.precision)).map(x=>({key:x.key,name:x.name,precision:x.precision,signed:signed(x.precision),color:skillColor({precision:x.precision,trained:true}),trained:true}));
 const prontidao=skills.find(x=>x.key==='prontidao')??null,topSkills=skills.filter(s=>s.trained&&s.key!=='prontidao').sort((a,b)=>b.precision-a.precision).slice(0,5);
 const extraSkills=skills.filter(s=>s.trained&&!['prontidao','furtividade','procurar'].includes(s.key)).sort((a,b)=>b.precision-a.precision).slice(0,6);
 const tacticalChecks=TACTICAL_SKILLS.map(({key,label,icon})=>{
  const sk=skills.find(x=>x.key===key)??null;
  return {key,rollKey:`skill:${key}`,label,icon,precision:sk?.precision??null,signed:sk?sk.signed:'—',color:sk?.color??'gray',canRoll:Boolean(sk)};
 });
 const items=Array.from(actor.items??[]),load=recordedInventory(items),physical=items.filter(i=>['weapons','armor','equipment','consumables','ammunition','treasures','containers'].includes(itemCategory(i)));
 const prices=physical.map(i=>known(i.system.details?.price)===null?null:i.system.details.price*i.system.quantity),wealth=total(prices);
 const hp=s.resources?.vitality,value=known(hp?.value),max=known(hp?.max)??d?.vitalityMax??null;
 const ch=s.resources?.chakra,chVal=known(ch?.value),chMax=known(ch?.max)??d?.chakraMax??null;
 const vitalityMeter=resourceMeter(value,max),chakraMeter=resourceMeter(chVal,chMax);
 const activeBadges=restricted?[]:collectMemberBadges(actor,items);
 const senses=s.identity?.senses||s.details?.senses||'';
 const mov=known(d?.movement??conditionMovement(s.stats?.movement,effects));
 return {uuid,name:actor.name,img:actor.img,restricted:!!restricted,canRoll:true,hasSkills:!!(prontidao||topSkills.length),hasExtraSkills:extraSkills.length>0,nc:displayValue(s.nc),blurb:[s.identity?.rank||s.details?.rank,s.identity?.clan,s.identity?.village||s.details?.village].filter(Boolean).join(' · '),
  vitality:displayValue(value),vitalityMax:displayValue(max),healthPercent:vitalityMeter.percent,vitalityState:vitalityMeter.state,
  chakra:displayValue(chVal),chakraMax:displayValue(chMax),chakraPercent:chakraMeter.percent,chakraState:chakraMeter.state,
  movement:mov,movementDisplay:displayValue(mov),dodge:displayValue(npcFixedDefenseKey(actor)==='lm'?(fixedDefensePrecision(actor,effects)===null?null:9+fixedDefensePrecision(actor,effects)):(d?.fixedDodge??(known(stats.esq?.precision)===null?null:9+stats.esq.precision))),
  combat:['cc','cd','lm'].map((key,i)=>({key,label:['CC','CD','LM'][i],value:known(stats[key]?.precision)===null?'—':signed(stats[key].precision),canRoll:known(stats[key]?.precision)!==null})),tacticalChecks,activeBadges,hasActiveBadges:activeBadges.length>0,senses,skills,prontidao,topSkills,extraSkills,languages:list(s.identity?.languages||s.details?.languages),funds:known(s.finances?.ryo??s.details?.funds),fundsDisplay:displayValue(s.finances?.ryo??s.details?.funds),wealth,wealthDisplay:displayValue(wealth),compartments:load.compartments,
  explorationItems:items.filter(i=>itemCategory(i)==='exploration').map(i=>({id:i.id,name:i.name}))};
}

export function partyView(members,activities=[]){
 const lang=new Map(),best=new Map(),allSkills=new Map();
 for(const m of members){
  const seen=new Set();
  for(const name of m.languages){const key=name.toLocaleLowerCase('pt-BR');if(seen.has(key))continue;seen.add(key);const row=lang.get(key)??{name,count:0,actors:[]};row.count++;row.actors.push(m.name);lang.set(key,row);}
  for(const s of m.skills){
   const listForSkill=allSkills.get(s.key)??[];listForSkill.push({actor:m.name,uuid:m.uuid,precision:s.precision,signed:s.signed});allSkills.set(s.key,listForSkill);
   const prior=best.get(s.key);if(!prior||s.precision>prior.precision||s.precision===prior.precision&&s.trained&&!prior.trained)best.set(s.key,{...s,actor:m.name,uuid:m.uuid});
  }
 }
 const languages=[...lang.values()].map(r=>({...r,tooltip:r.actors.join(', ')})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const skills=[...best.values()].map(s=>{const entries=[...(allSkills.get(s.key)??[])].sort((a,b)=>b.precision-a.precision||a.actor.localeCompare(b.actor,'pt-BR'));return {...s,entries,tooltip:entries.map(e=>`${e.actor}: ${e.signed}`).join('\n')};}).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const speeds=members.map(m=>known(m.movement)),speed=members.length&&speeds.every(n=>n!==null)?Math.min(...speeds):null,pace=travelPace(speed);
 return {languages,skills,knowledge:skills.filter(s=>knowledge.has(s.key)),count:members.length,speed:displayValue(speed),travel:{perMinute:displayValue(pace.metersPerMinute),kmPerHour:pace.kmPerHour===null?'—':String(pace.kmPerHour).replace('.',','),kmPerDay:pace.kmPerDay===null?'—':String(pace.kmPerDay).replace('.',',')},activityCount:members.filter(m=>activities.some(a=>a.member===m.uuid&&a.name)).length,funds:displayValue(total(members.map(m=>known(m.funds)))),wealth:displayValue(total(members.map(m=>known(m.wealth))))};
}
