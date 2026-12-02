import {ADVANCED_TRANSFORMATION_PROFILES} from '../data/transformation-profiles.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export function advancedTransformState(actor){
 return actor?.flags?.[ns]?.advancedTransformations??{
  hachimon:{active:false,gate:0,turns:0},
  senjutsu:{active:false,naturalEnergy:0,appliedBonuses:false},
  senninka:{active:false,stage:''},
  juuinka:{active:false,stage:''}
 };
}

export function advancedTransformationEffects(actor){
 const state=advancedTransformState(actor);
 const effects=[];
 if(ruleEnabled('featureHachimonEngine')&&state.hachimon?.active&&state.hachimon.gate>0){
  const stage=ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.find(s=>s.level===state.hachimon.gate);
  if(stage){
   if(stage.for)effects.push({kind:'attributeModifier',target:'for',value:stage.for,scope:'all',sourceId:'hachimon',sourceName:stage.name});
   if(stage.agi)effects.push({kind:'attributeModifier',target:'agi',value:stage.agi,scope:'all',sourceId:'hachimon',sourceName:stage.name});
   if(stage.movement)effects.push({kind:'flatModifier',target:'movement',value:stage.movement,sourceId:'hachimon',sourceName:stage.name});
   if(stage.accelerated)effects.push({kind:'condition',key:'acelerado',sourceId:'hachimon',sourceName:stage.name,automated:true});
  }
 }
 if(ruleEnabled('featureSenjutsuSenninkaEngine')){
  if(state.senjutsu?.active){
   const p=ADVANCED_TRANSFORMATION_PROFILES.senjutsu;
   effects.push({kind:'attributeModifier',target:'for',value:p.forBonus,scope:'all',sourceId:'senjutsu',sourceName:'Modo Sábio'});
   effects.push({kind:'attributeModifier',target:'per',value:p.perBonus,scope:'all',sourceId:'senjutsu',sourceName:'Modo Sábio'});
   effects.push({kind:'flatModifier',target:'movement',value:p.movementBonus,sourceId:'senjutsu',sourceName:'Modo Sábio'});
   effects.push({kind:'hardness',value:p.hardnessBonus,sourceId:'senjutsu',sourceName:'Modo Sábio'});
   if(state.senjutsu.appliedBonuses){
    effects.push({kind:'resourceMaximumBonus',target:'vitality',value:p.vitalityBonus,sourceId:'senjutsu',sourceName:'Modo Sábio'});
    effects.push({kind:'resourceMaximumBonus',target:'chakra',value:p.chakraBonus,sourceId:'senjutsu',sourceName:'Modo Sábio'});
   }
  }
  if(state.senninka?.active&&state.senninka.stage){
   const stage=ADVANCED_TRANSFORMATION_PROFILES.senninka.stages.find(s=>s.id===state.senninka.stage);
   if(stage){
    effects.push({kind:'attributeModifier',target:'for',value:stage.for,scope:'all',sourceId:'senninka',sourceName:stage.name});
    effects.push({kind:'attributeModifier',target:'vig',value:stage.vig,scope:'all',sourceId:'senninka',sourceName:stage.name});
    effects.push({kind:'hardness',value:stage.hardness,sourceId:'senninka',sourceName:stage.name});
   }
  }
 }
 if(ruleEnabled('featureJuuinkaEngine')&&state.juuinka?.active&&state.juuinka.stage){
  const stage=ADVANCED_TRANSFORMATION_PROFILES.juuinka.stages.find(s=>s.id===state.juuinka.stage);
  if(stage){
   effects.push({kind:'attributeModifier',target:'for',value:stage.for,scope:'all',sourceId:'juuinka',sourceName:stage.name});
   effects.push({kind:'attributeModifier',target:'agi',value:stage.agi,scope:'all',sourceId:'juuinka',sourceName:stage.name});
   effects.push({kind:'attributeModifier',target:'esp',value:stage.esp,scope:'all',sourceId:'juuinka',sourceName:stage.name});
   if(stage.hardness)effects.push({kind:'hardness',value:stage.hardness,sourceId:'juuinka',sourceName:stage.name});
  }
 }
 return effects;
}

export function advancedTransformationHardness(actor){
 return advancedTransformationEffects(actor).filter(e=>e.kind==='hardness').reduce((max,e)=>Math.max(max,e.value||0),0);
}

export async function setHachimonGate(actor,gate){
 if(!ruleEnabled('featureHachimonEngine'))throw Error('O motor de Hachimon Tonkou está desativado nas configurações.');
 if(!actor?.isOwner)throw Error('Sem permissão para controlar os Portões desta ficha.');
 const targetGate=Number(gate)||0;
 const state=structuredClone(advancedTransformState(actor));
 if(targetGate<=0){
  const prevGate=state.hachimon?.gate??0;
  const prevStage=ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.find(s=>s.level===prevGate);
  state.hachimon={active:false,gate:0,turns:0};
  await actor.update({[`flags.${ns}.advancedTransformations`]:state});
  if(globalThis.ChatMessage?.create){
   await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-activation-card"><strong>Hachimon Tonkou · Encerrado</strong><p>${prevStage?`Sequela prevista (${prevStage.name}): ${prevStage.aftermath}.`:'Portões fechados.'}</p></div>`});
  }
  return {active:false,gate:0,aftermath:prevStage?.aftermath??''};
 }
 const stage=ADVANCED_TRANSFORMATION_PROFILES.hachimon.stages.find(s=>s.level===targetGate);
 if(!stage)throw Error('Portão inválido (use 0 a 8).');
 const vit=Number(actor.system?.resources?.vitality?.value??0);
 if(vit<stage.wearVitality)throw Error(`Vitalidade insuficiente (${vit}/${stage.wearVitality}) para abrir ${stage.name}.`);
 state.hachimon={active:true,gate:targetGate,turns:(state.hachimon?.turns??0)+1};
 await actor.update({
  'system.resources.vitality.value':vit-stage.wearVitality,
  [`flags.${ns}.advancedTransformations`]:state
 });
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-activation-card"><strong>${escapeHtml(stage.name)}</strong><p>FOR +${stage.for} · AGI +${stage.agi} · Desl. +${stage.movement} m · Desgaste −${stage.wearVitality} Vitalidade.</p></div>`});
 }
 return {active:true,gate:targetGate,stage,wear:stage.wearVitality};
}

export async function toggleSageMode(actor,{activate=true}={}){
 if(!ruleEnabled('featureSenjutsuSenninkaEngine'))throw Error('O motor de Senjutsu / Modo Sábio está desativado.');
 if(!actor?.isOwner)throw Error('Sem permissão para ativar o Modo Sábio.');
 const state=structuredClone(advancedTransformState(actor));
 const p=ADVANCED_TRANSFORMATION_PROFILES.senjutsu;
 const vit=actor.system?.resources?.vitality??{value:0,max:0};
 const ch=actor.system?.resources?.chakra??{value:0,max:0};
 const isDerivedShinobi=actor.type==='shinobi'&&Boolean(actor.system?.derived);
 const hasDerivedChakra=isDerivedShinobi||Object.hasOwn(ch,'baseMax');
 if(activate){
  if(state.senjutsu?.active)return {active:true,alreadyActive:true};
  state.senjutsu={active:true,naturalEnergy:0,appliedBonuses:true};
  const patch={
   'system.resources.vitality.value':(vit.value??0)+p.vitalityBonus,
   'system.resources.chakra.value':(ch.value??0)+p.chakraBonus,
   [`flags.${ns}.advancedTransformations`]:state
  };
  if(!isDerivedShinobi)patch['system.resources.vitality.max']=(vit.max??0)+p.vitalityBonus;
  if(!hasDerivedChakra)patch['system.resources.chakra.max']=(ch.max??0)+p.chakraBonus;
  await actor.update(patch);
  return {active:true,vitalityBonus:p.vitalityBonus,chakraBonus:p.chakraBonus};
 }
 if(!state.senjutsu?.active)return {active:false};
 const applied=Boolean(state.senjutsu.appliedBonuses);
 const curVitMax=isDerivedShinobi?(actor.system.derived.vitalityMax??0):(vit.max??0);
 const curChMax=isDerivedShinobi?(actor.system.derived.chakraMax??0):(ch.max??0);
 const nextVitMax=Math.max(0,curVitMax-(applied?p.vitalityBonus:0));
 const nextChMax=Math.max(0,curChMax-(applied?p.chakraBonus:0));
 state.senjutsu={active:false,naturalEnergy:0,appliedBonuses:false};
 // D054: withdraw temporary maximum and clamp current to new maximum.
 const patch={
  'system.resources.vitality.value':Math.min(vit.value??0,nextVitMax),
  'system.resources.chakra.value':Math.min(ch.value??0,nextChMax),
  [`flags.${ns}.advancedTransformations`]:state
 };
 if(!isDerivedShinobi)patch['system.resources.vitality.max']=nextVitMax;
 if(!hasDerivedChakra)patch['system.resources.chakra.max']=nextChMax;
 await actor.update(patch);
 return {active:false,vitMax:nextVitMax,chMax:nextChMax};
}

export async function setSenninkaStage(actor,stageId=''){
 if(!ruleEnabled('featureSenjutsuSenninkaEngine'))throw Error('O motor de Senninka está desativado.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const state=structuredClone(advancedTransformState(actor));
 if(!stageId){state.senninka={active:false,stage:''};await actor.update({[`flags.${ns}.advancedTransformations`]:state});return state.senninka;}
 const stage=ADVANCED_TRANSFORMATION_PROFILES.senninka.stages.find(s=>s.id===stageId);
 if(!stage)throw Error('Estágio de Senninka inválido.');
 state.senninka={active:true,stage:stage.id};
 await actor.update({[`flags.${ns}.advancedTransformations`]:state});
 return state.senninka;
}

export async function setJuuinkaStage(actor,stageId=''){
 if(!ruleEnabled('featureJuuinkaEngine'))throw Error('O motor de Juuinka está desativado.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const state=structuredClone(advancedTransformState(actor));
 if(!stageId){state.juuinka={active:false,stage:''};await actor.update({[`flags.${ns}.advancedTransformations`]:state});return state.juuinka;}
 const stage=ADVANCED_TRANSFORMATION_PROFILES.juuinka.stages.find(s=>s.id===stageId);
 if(!stage)throw Error('Estágio de Juuinka inválido.');
 const vit=Number(actor.system?.resources?.vitality?.value??0);
 if(vit<stage.wearVitality)throw Error('Vitalidade insuficiente para ativar o Selo Amaldiçoado.');
 state.juuinka={active:true,stage:stage.id};
 await actor.update({'system.resources.vitality.value':vit-stage.wearVitality,[`flags.${ns}.advancedTransformations`]:state});
 return state.juuinka;
}
