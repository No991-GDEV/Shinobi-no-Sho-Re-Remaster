import {ruleEnabled,ruleValue} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard,resolveInitialRollMode,rollMessageMode,withMessageModeFlag} from './message-mode.mjs';
import {isProcessor} from './processor-authority.mjs';
import {withEffectLock} from './effect-lifecycle.mjs';

const ns='sns-v14-dev';
const sessionLock={};

// Enciclopédia das Artes Shinobi 2.4.0 pp. 92–93: Ação Heróica (1x/sessão global, sem causar dano).
export function heroicActionState(){
 return ruleValue('heroicActionSessionState',{used:false,byActorUuid:'',byUserId:'',byName:'',at:''});
}

export function validateHeroicAction(actor,{causesDamage=false,user=null}={}){
 if(!ruleEnabled('ruleHeroicAction'))throw Error('A regra opcional Ação Heróica não está ativada nesta mesa.');
 if(causesDamage)throw Error('Ação Heróica só pode proteger, apoiar ou salvar um aliado — nunca causar dano.');
 const state=heroicActionState();
 if(state?.used)throw Error(`Ação Heróica já utilizada nesta sessão por ${state.byName||'outro jogador'}.`);
 const permitted=user?actor?.testUserPermission?.(user,'OWNER'):actor?.isOwner;
 if(!permitted)throw Error('Você precisa controlar a ficha para declarar Ação Heróica.');
 return true;
}

async function commitHeroicAction(actor,{allyName='',actionSummary='',userId='',messageMode=null}={}){
 const nextState={used:true,byActorUuid:actor.uuid??'',byUserId:userId||globalThis.game?.user?.id||'',byName:actor.name,at:new Date().toISOString()};
 if(globalThis.game?.settings?.set)await game.settings.set(ns,'heroicActionSessionState',nextState);
 const mode=rollMessageMode(messageMode);
 const data={
  speaker:foundry.documents.ChatMessage.getSpeaker({actor}),
  content:`<section class="sns-technique-card sns-heroic-card"><header class="sns-technique-title"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i><strong>Ação Heróica · Crítico Automático</strong></header><p><strong>${escapeHtml(actor.name)}</strong> age em benefício de <strong>${escapeHtml(allyName||'um aliado')}</strong>.</p>${actionSummary?`<p>${escapeHtml(actionSummary)}</p>`:''}<p><small>Regra da Enciclopédia: acerto/defesa/cura tratado como crítico máximo sem causar dano. Uso único da sessão consumido.</small></p></section>`,
  flags:{[ns]:{messageMode:mode,heroicAction:nextState}}
 };
 const delegated=userId&&userId!==game.user.id;
 if(delegated&&mode==='gm')data.whisper=[userId,...game.users.filter(u=>u.isGM).map(u=>u.id)];
 const card=delegated&&mode==='self'
  ?await ChatMessage.create(withMessageModeFlag({...data,whisper:[userId]},mode))
  :await createChatCard(data,{messageMode:mode});
 return {state:nextState,message:card};
}

export async function declareHeroicAction(actor,{allyName='',actionSummary='',causesDamage=false,messageMode=null}={}){
 validateHeroicAction(actor,{causesDamage});
 const user=globalThis.game?.user;
 const mode=resolveInitialRollMode({messageMode});
 if(user&&!user.isGM){
  const activeGM=globalThis.game?.users?.activeGM;
  if(!activeGM)throw Error('Um mestre conectado precisa registrar a Ação Heróica da sessão.');
  const req=await ChatMessage.create({
   speaker:foundry.documents.ChatMessage.getSpeaker({actor}),
   whisper:[...new Set([user.id,activeGM.id])],
   content:`<section class="sns-technique-card sns-heroic-card"><strong>Solicitando Ação Heróica…</strong><p>${escapeHtml(actor.name)} → ${escapeHtml(allyName||'aliado')}</p></section>`,
   flags:{[ns]:{heroicActionRequest:{version:1,actorUuid:actor.uuid,allyName:String(allyName??''),actionSummary:String(actionSummary??''),causesDamage:false,messageMode:mode,userId:user.id}}}
  });
  return {pending:true,request:req};
 }
 return withEffectLock(sessionLock,()=>{
  validateHeroicAction(actor,{causesDamage});
  return commitHeroicAction(actor,{allyName,actionSummary,userId:user?.id??'',messageMode:mode});
 });
}

export async function processHeroicActionRequest(message){
 if(!message?.getFlag?.(ns,'heroicActionRequest')||!isProcessor())return;
 return withEffectLock(sessionLock,async()=>{
  if(!isProcessor()||message.getFlag(ns,'heroicActionResult'))return;
  const req=message.getFlag(ns,'heroicActionRequest');
  if(!req)return;
  try{
   const author=message.author;
   if(req.version!==1||!author||author.id!==req.userId)throw Error('Autor da solicitação de Ação Heróica inválido.');
   const actor=await fromUuid(req.actorUuid);
   if(!isProcessor())return;
   validateHeroicAction(actor,{causesDamage:Boolean(req.causesDamage),user:author});
   const committed=await commitHeroicAction(actor,{allyName:req.allyName,actionSummary:req.actionSummary,userId:author.id,messageMode:req.messageMode});
   await message.update({content:`Ação Heróica registrada para ${escapeHtml(actor.name)}.`,[`flags.${ns}.heroicActionResult`]:{status:'done',state:committed.state}});
   return committed;
  }catch(e){
   await message.update({content:escapeHtml(e.message),[`flags.${ns}.heroicActionResult`]:{status:'blocked',reason:e.message}});
  }
 });
}

export function installHeroicActionHooks(){
 Hooks.on('createChatMessage',m=>{void processHeroicActionRequest(m).catch(console.error);});
 Hooks.on('snsProcessorReady',()=>{for(const m of game.messages??[])void processHeroicActionRequest(m).catch(console.error);});
 Hooks.on('preUpdateChatMessage',(m,changes,options,userId)=>{
  if(game.users?.get?.(userId)?.isGM)return;
  if(m.getFlag(ns,'heroicActionRequest'))return false;
 });
}

export async function resetHeroicActionSession(){
 if(!globalThis.game?.user?.isGM)throw Error('Somente o mestre pode reiniciar o uso da Ação Heróica da sessão.');
 const clean={used:false,byActorUuid:'',byUserId:'',byName:'',at:''};
 return withEffectLock(sessionLock,async()=>{
  if(globalThis.game?.settings?.set)await game.settings.set(ns,'heroicActionSessionState',clean);
  return clean;
 });
}
