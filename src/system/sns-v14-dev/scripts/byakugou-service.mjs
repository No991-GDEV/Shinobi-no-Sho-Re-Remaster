import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export function byakugouState(actor){
 return actor?.flags?.[ns]?.byakugou??{stored:0,max:100,released:false,regenPerTurn:10};
}

export async function storeByakugouChakra(actor,amount,{max=100}={}){
 if(!ruleEnabled('featureByakugouReserve'))throw Error('O sistema do Byakugou no In está desativado nas configurações.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const qty=Math.floor(Number(amount)||0);
 if(qty<=0)throw Error('Informe uma quantidade positiva de Chakra para armazenar no selo.');
 const curCh=Number(actor.system?.resources?.chakra?.value??0);
 if(curCh<qty)throw Error(`Chakra atual insuficiente (${curCh}/${qty}) para armazenar.`);
 const state=structuredClone(byakugouState(actor));
 const cap=Math.max(state.max||100,max);
 const space=Math.max(0,cap-state.stored);
 const added=Math.min(qty,space);
 if(!added)throw Error('O selo Byakugou já está no limite máximo.');
 state.stored+=added;
 state.max=cap;
 await actor.update({'system.resources.chakra.value':curCh-added,[`flags.${ns}.byakugou`]:state});
 return state;
}

export async function releaseByakugouSeal(actor,{release=true,regenPerTurn=10}={}){
 if(!ruleEnabled('featureByakugouReserve'))throw Error('O sistema do Byakugou no In está desativado nas configurações.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const state=structuredClone(byakugouState(actor));
 state.released=Boolean(release);
 state.regenPerTurn=Math.max(0,Number(regenPerTurn)||10);
 await actor.update({[`flags.${ns}.byakugou`]:state});
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-activation-card"><strong>Byakugou no In</strong><p>${state.released?`Selo liberado! Reserva: ${state.stored}/${state.max} CH · Regeneração: ${state.regenPerTurn} Vit/turno.`:'Selo fechado.'}</p></div>`});
 }
 return state;
}

export async function tickByakugouRegen(actor){
 if(!ruleEnabled('featureByakugouReserve'))throw Error('O sistema do Byakugou no In está desativado.');
 const state=structuredClone(byakugouState(actor));
 if(!state.released||state.stored<=0)return {healed:0,spent:0,state};
 const vit=actor.system?.resources?.vitality??{value:0,max:0};
 const missing=Math.max(0,(vit.max??0)-(vit.value??0));
 if(missing<=0)return {healed:0,spent:0,state};
 const heal=Math.min(state.regenPerTurn||10,state.stored,missing);
 const spend=Math.min(state.stored,heal);
 state.stored-=spend;
 await actor.update({'system.resources.vitality.value':Math.min(vit.max??Infinity,(vit.value??0)+heal),[`flags.${ns}.byakugou`]:state});
 return {healed:heal,spent:spend,state};
}
