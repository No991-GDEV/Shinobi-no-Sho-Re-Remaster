import {ruleEnabled,ruleValue} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard,rollMessageMode} from './message-mode.mjs';

const ns='sns-v14-dev';

// Enciclopédia das Artes Shinobi 2.4.0 pp. 92–93: Ação Heróica (1x/sessão global, sem causar dano).
export function heroicActionState(){
 return ruleValue('heroicActionSessionState',{used:false,byActorUuid:'',byUserId:'',byName:'',at:''});
}

export function validateHeroicAction(actor,{causesDamage=false}={}){
 if(!ruleEnabled('ruleHeroicAction'))throw Error('A regra opcional Ação Heróica não está ativada nesta mesa.');
 if(causesDamage)throw Error('Ação Heróica só pode proteger, apoiar ou salvar um aliado — nunca causar dano.');
 const state=heroicActionState();
 if(state?.used)throw Error(`Ação Heróica já utilizada nesta sessão por ${state.byName||'outro jogador'}.`);
 if(!actor?.isOwner)throw Error('Você precisa controlar a ficha para declarar Ação Heróica.');
 return true;
}

export async function declareHeroicAction(actor,{allyName='',actionSummary='',causesDamage=false,messageMode=null}={}){
 validateHeroicAction(actor,{causesDamage});
 const nextState={used:true,byActorUuid:actor.uuid??'',byUserId:globalThis.game?.user?.id??'',byName:actor.name,at:new Date().toISOString()};
 if(globalThis.game?.settings?.set)await game.settings.set(ns,'heroicActionSessionState',nextState);
 const mode=rollMessageMode(messageMode);
 const card=await createChatCard({
  speaker:foundry.documents.ChatMessage.getSpeaker({actor}),
  content:`<section class="sns-technique-card sns-heroic-card"><header class="sns-technique-title"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><strong>Ação Heróica · Crítico Automático</strong></header><p><strong>${escapeHtml(actor.name)}</strong> age em benefício de <strong>${escapeHtml(allyName||'um aliado')}</strong>.</p>${actionSummary?`<p>${escapeHtml(actionSummary)}</p>`:''}<p><small>Regra da Enciclopédia: acerto/defesa/cura tratado como crítico máximo sem causar dano. Uso único da sessão consumido.</small></p></section>`,
  flags:{[ns]:{messageMode:mode,heroicAction:nextState}}
 },{messageMode:mode});
 return {state:nextState,message:card};
}

export async function resetHeroicActionSession(){
 if(!globalThis.game?.user?.isGM)throw Error('Somente o mestre pode reiniciar o uso da Ação Heróica da sessão.');
 const clean={used:false,byActorUuid:'',byUserId:'',byName:'',at:''};
 if(globalThis.game?.settings?.set)await game.settings.set(ns,'heroicActionSessionState',clean);
 return clean;
}
