import {combatEvents} from './effect-duration.mjs';
import {queueCombatEvents,isTimekeeper} from './effect-lifecycle.mjs';
import {resetCombatantReactionOnTurn} from './module/encounter/combat-tracker-ui.mjs';
import {characteristicEffects} from './characteristic-effects.mjs';
import {conditionCheckRows} from './condition-effects.mjs';
import {recordedTransformationRows} from './transformation-core.mjs';
import {checkComponents,resolveCheck,resolveRecordedCheck} from './roll-components.mjs';
import {rollBossRecharges} from './boss-recharge.mjs';

export function actorInitiativeSpec(actor){
 const fallback={key:'initiative',name:'Iniciativa',precision:0,adjustment:0,die:'1d8',formula:'1d8'};
 if(!actor)return fallback;
 try{
  const source=actor.system?.toObject?actor.system.toObject():actor.system;
  if(actor.type==='shinobi'){
   const effects=characteristicEffects(actor),rows=checkComponents(source,'initiative',effects);
   return resolveCheck(source,'initiative',rows,effects);
  }
  if(['npc','companion'].includes(actor.type)){
   const precision=source?.stats?.initiative;
   if(!Number.isInteger(precision))return fallback;
   const effects=characteristicEffects(actor);
   const rows=conditionCheckRows(recordedTransformationRows([{id:'recorded',label:'Precisão',value:precision,type:'base',enabled:true}],effects,'initiative',source),effects,'initiative');
   return resolveRecordedCheck({key:'initiative',name:'Iniciativa',precision,die:'1d8'},rows);
  }
 }catch{}
 return fallback;
}

export async function syncInitiativeToCombat(actor,total){
 const combat=globalThis.game?.combat;
 if(!combat||!actor||!Number.isFinite(total))return null;
 const combatants=Array.from(combat.combatants??[]);
 const matches=combatants.filter(c=>{
  if(actor.isToken&&actor.token){
   return c.tokenId===actor.token.id&&(!c.sceneId||!actor.token.parent?.id||c.sceneId===actor.token.parent.id);
  }
  return c.actorId===actor.id||c.actor?.uuid===actor.uuid;
 });
 if(matches.length){
  const owned=matches.filter(c=>c.isOwner||globalThis.game?.user?.isGM);
  for(const c of owned)await combat.setInitiative(c.id,total);
  return owned;
 }
 if(!(actor.isOwner||globalThis.game?.user?.isGM))return null;
 const sceneId=combat.scene?.id??globalThis.canvas?.scene?.id??null;
 const tokens=actor.isToken&&actor.token
  ?[actor.token]
  :Array.from(actor.getActiveTokens?.(true,true)??[]).filter(t=>!sceneId||!(t.parent?.id??t.scene?.id)||(t.parent?.id??t.scene?.id)===sceneId);
 const data=tokens.length
  ?tokens.map(t=>({actorId:actor.id,tokenId:t.id,sceneId:t.parent?.id??t.scene?.id??sceneId,initiative:total}))
  :(globalThis.game?.user?.isGM?[{actorId:actor.id,...(sceneId?{sceneId}:{}),initiative:total}]:[]);
 if(!data.length)return null;
 try{return await combat.createEmbeddedDocuments('Combatant',data);}
 catch{return null;}
}

const BaseCombat=globalThis.foundry?.documents?.Combat??class{};
const BaseCombatant=globalThis.foundry?.documents?.Combatant??class{};

export class SnsCombatant extends BaseCombatant {
 _getInitiativeFormula(){
  return actorInitiativeSpec(this.actor).formula||'1d8';
 }
}

export class SnsCombat extends BaseCombat {
 _onUpdate(changed,options,userId){
  const prior={...this.current};
  super._onUpdate(changed,options,userId);
  if(!isTimekeeper()||options.turnEvents===false||!['round','turn'].some(k=>Object.hasOwn(changed,k)))return;
  if(this.current?.combatantId){
   void resetCombatantReactionOnTurn(this,this.current.combatantId).catch(console.warn);
   const currentCombatant=this.combatants?.get?.(this.current.combatantId);
   const turnActor=currentCombatant?.actor;
   if(turnActor?.type==='npc')void rollBossRecharges(turnActor).catch(console.warn);
  }
  try{const events=combatEvents(prior,this.current,Array.from(this.turns),this.id);if(events.length)queueCombatEvents(this,events);}
  catch(error){ui.notifications.error(error.message);}
 }
}
