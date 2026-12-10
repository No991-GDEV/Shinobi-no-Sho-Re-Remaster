import {payStructuredJutsu} from './cast-undo-service.mjs';
import {createChatCard,rollMessageMode} from './message-mode.mjs';
import {createStructuredJutsuCard} from './module/system/jutsu/cast-pipeline.mjs';
import {isLegado} from './legado-core.mjs';
import {jutsuAreas} from './area-core.mjs';
import {chooseCastLevel} from './jutsu-level.mjs';
import {techniqueRestriction} from './transformation-core.mjs';
import {jutsuProjection} from './item-view.mjs';
import {useSnapshot} from './jutsu-outcomes.mjs';
import {afterJutsuMessage} from './jutsu-application.mjs';
import {illusionActionBlock} from './magen-core.mjs';
import {techniqueCard} from './technique-card.mjs';
import {isDirectCastTechnique} from './standalone-technique.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
const pending=new WeakSet();
const pendingConfirm=new Set();
export function expandedChakraBlock(actor,item){
 if(!ruleEnabled('ruleExpandedChakraRestriction'))return '';
 const hasExpanded=Array.from(actor?.items??[]).some(i=>['sns:apt:chakra-expandido','sns:feature:jinchuuriki','sns:hijutsu:hb-f05-jinchuuriki-falso'].includes(i.system?.contentId));
 if(!hasExpanded)return '';
 const cid=item?.system?.contentId||item?.system?.jutsu?.effectId||'';
 if(['sns:jutsu:bunshin-no-jutsu','sns:effect:bunshin'].includes(cid)){
  return 'Restrição de Chakra Expandido: seu chakra denso impede o uso do Bunshin Básico (use um Bunshin elemental ou Kage Bunshin).';
 }
 return '';
}
export async function useJutsu(actor,item){
 if(!actor?.isOwner||item?.actor!==actor)return;
 const expandedBlock=expandedChakraBlock(actor,item);if(expandedBlock)return ui.notifications.warn(expandedBlock);
 if(isLegado(item)||actor.type==='npc'||item.flags?.['sns-v14-dev']?.sharedRecipe||isDirectCastTechnique(item))return (await import('./npc-jutsu-service.mjs')).useNpcJutsu(actor,item);
 if(pending.has(actor))return;
 const actionBlock=illusionActionBlock(actor);if(actionBlock)return ui.notifications.warn(actionBlock);
 const restricted=techniqueRestriction(actor,item);if(restricted)return ui.notifications.warn(restricted);
 pending.add(actor);
 try{
  let paymentUuid='';
  const usedLevel=await chooseCastLevel(item);if(usedLevel===null)return;
  const project=()=>jutsuProjection(item,{usedLevel});
  let projection=project();
  if(projection?.valid&&projection.environment)return await (await import('./environment-service.mjs')).postEnvironmentUse(actor,item,{usedLevel});
  if(projection?.valid&&projection.support)return await (await import('./support-service.mjs')).postSupportUse(actor,item,{usedLevel});
  if(!projection?.valid)return ui.notifications.warn(projection?.problems.join(' ')||'Configure um efeito aprendido para usar este jutsu.');
  const attackBlock=illusionActionBlock(actor,{attack:!!projection.magen||!projection.noRoll&&projection.data.damage!=='Nenhum'});if(attackBlock)return ui.notifications.warn(attackBlock);
  if(projection.phantasm){const {activatePhantasm}=await import('./phantasm-service.mjs');return await activatePhantasm(actor,item,projection);}
  const targetCount=new Set(Array.from(game.user.targets??[]).filter(t=>t.actor).map(t=>t.actor.uuid)).size;if(projection.combatProfile?.maxTargets&&targetCount>projection.combatProfile.maxTargets)return ui.notifications.warn('Esta técnica permite até '+projection.combatProfile.maxTargets+' alvo(s) neste estágio.');
  if(!projection.noRoll){const {submerged}=await import('./advanced-core.mjs');if(Array.from(game.user.targets??[]).some(t=>t.actor&&submerged(t.actor)))return ui.notifications.warn('Alvos submersos em Colisão de Ondas não podem receber outros ataques físicos. Desmarque-os.');}
  let use;try{use=useSnapshot(actor,item,projection,Array.from(game.user.targets??[]),{allowUntargeted:true});}catch(error){return ui.notifications.warn(error.message);}
  const initialBindings=JSON.stringify(item.system.targetEffects??[]),definition=p=>JSON.stringify({bindings:p?.autoBindings??[],combat:p?.combatProfile??{},magen:p?.magen??null}),initialDefinition=definition(projection);
  if(projection.resistanceCast){
   const current=actor.system.resources.chakra.value,cost=projection.cost,verified=project();
   if(!game.users.activeGM)return ui.notifications.warn('Um mestre ativo precisa acompanhar as resistências.');
   if(!verified?.valid||definition(verified)!==initialDefinition||!Number.isInteger(current)||current<cost)return ui.notifications.warn('Revise os requisitos e o chakra antes de usar esta técnica.');
   paymentUuid=await payStructuredJutsu(actor,item,projection,current);
   const message=await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:techniqueCard(item,projection,use),flags:{'sns-v14-dev':{jutsuPayment:paymentUuid,areaUse:jutsuAreas(item,projection),jutsuUse:use,check:{actorImg:actor.img,key:'jutsu'},jutsu:{itemId:item.id,usedLevel:projection.usedLevel,chakraCost:cost,noAttack:true}}}});
   await afterJutsuMessage(message);return message;
  }
  if(projection.noRoll){
   const message=await createChatCard({
    speaker:foundry.documents.ChatMessage.getSpeaker({actor}),
    content:techniqueCard(item,projection,use),
    flags:{'sns-v14-dev':{
     check:{actorImg:actor.img,key:'jutsu'},
     pendingNoRollJutsu:{
      actorUuid:actor.uuid,
      itemUuid:item.uuid,
      itemId:item.id,
      usedLevel:projection.usedLevel,
      cost:projection.cost,
      initialBindings,
      initialData:projection.data,
      use:use??null,
      confirmed:false
     },
     jutsu:{itemId:item.id,usedLevel:projection.usedLevel,chakraCost:projection.cost,noRoll:true,pending:true}
    }}
   });
   return message;
  }
  const key=projection.data.test,precision=actor.type==='shinobi'?actor.system.derived.combat[key]?.precision:actor.system.stats[key];
  if(!Number.isInteger(precision))return ui.notifications.warn('Informe a precisão de '+key.toUpperCase()+' do ator antes do teste.');
  if(initialBindings!==JSON.stringify(item.system.targetEffects??[]))return ui.notifications.warn('Os efeitos mudaram. Reabra o uso.');
  projection=project();if(definition(projection)!==initialDefinition)return ui.notifications.warn('A regra ou evolução mudou. Reabra o uso.');if(!projection?.valid)return ui.notifications.warn('O poder ou o efeito mudou. Revise o jutsu.');
  const current=actor.system.resources.chakra.value,cost=projection.cost;
  if(!Number.isInteger(current)||!Number.isInteger(cost)||cost<0||current<cost)return ui.notifications.warn('Chakra atual desconhecido ou insuficiente. Nenhum gasto realizado.');
  paymentUuid=await payStructuredJutsu(actor,item,projection,current);
  const {ambientCombustions,triggerAmbientCombustion}=await import('./advanced-service.mjs'),ambient=await ambientCombustions(actor,projection);
  for(const root of ambient)if(!await triggerAmbientCombustion(root,actor,item))return ui.notifications.warn('A combustão interrompeu a técnica. O chakra de sua tentativa foi gasto.');
  const message=await createStructuredJutsuCard(actor,item,{projection,paymentUuid,targets:Array.from(game.user.targets??[]),messageMode:rollMessageMode()});
  return message;
 }catch(error){ui.notifications.warn(error.message);}finally{pending.delete(actor);}
}

export async function confirmPendingNoRollJutsu(message){
 const pendingData=message?.getFlag?.('sns-v14-dev','pendingNoRollJutsu');
 if(!pendingData||pendingData.confirmed)return null;
 if(!message.isAuthor)throw Error('Apenas quem publicou o cartão pode confirmar este uso.');
 const lockId=message.uuid||message.id;
 if(pendingConfirm.has(lockId))return null;
 pendingConfirm.add(lockId);
 try{
  const item=await fromUuid(pendingData.itemUuid),actor=item?.actor;
  if(!actor?.isOwner||actor.uuid!==pendingData.actorUuid)throw Error('Somente quem controla o personagem pode confirmar este uso.');
  if(pendingData.initialBindings!==JSON.stringify(item.system.targetEffects??[]))throw Error('Os efeitos mudaram. Reabra o uso.');
  const currentProjection=jutsuProjection(item,{usedLevel:pendingData.usedLevel});
  if(!currentProjection?.valid||!currentProjection.noRoll||currentProjection.cost!==pendingData.cost||JSON.stringify(currentProjection.data)!==JSON.stringify(pendingData.initialData))throw Error('A técnica ou seus requisitos mudaram. Reabra o uso.');
  const current=actor.system.resources.chakra.value;
  if(!Number.isInteger(current)||current<currentProjection.cost)throw Error('Chakra atual desconhecido ou insuficiente. Nenhum gasto realizado.');
  const paymentUuid=await payStructuredJutsu(actor,item,currentProjection,current);
  await message.update({
   'flags.sns-v14-dev.jutsuPayment':paymentUuid,
   'flags.sns-v14-dev.areaUse':jutsuAreas(item,currentProjection),
   ...(pendingData.use?{'flags.sns-v14-dev.jutsuUse':pendingData.use}:{}),
   'flags.sns-v14-dev.jutsu':{itemId:item.id,usedLevel:currentProjection.usedLevel,chakraCost:currentProjection.cost,noRoll:true},
   'flags.sns-v14-dev.pendingNoRollJutsu.confirmed':true,
   'flags.sns-v14-dev.pendingNoRollJutsu.confirmedAt':new Date().toISOString()
  });
  await afterJutsuMessage(message);
  return message;
 }finally{
  pendingConfirm.delete(lockId);
 }
}

export function decoratePendingNoRollJutsu(message,element){
 if(!element||message?.isContentVisible===false)return;
 const pendingData=message?.getFlag?.('sns-v14-dev','pendingNoRollJutsu');
 if(!pendingData)return;
 element.querySelectorAll('.sns-pending-jutsu-bar').forEach(node=>node.remove());
 const host=element.querySelector('.sns-technique-card')??element.querySelector('.message-content')??element;
 const bar=document.createElement('div');
 bar.className='sns-pending-jutsu-bar'+(pendingData.confirmed?' is-confirmed':'');
 const cost=Number(pendingData.cost??0)||0;
 if(pendingData.confirmed){
  const icon=document.createElement('i');
  icon.className='fa-solid fa-check';
  icon.setAttribute('aria-hidden','true');
  bar.append(icon,document.createTextNode(' Técnica utilizada · '+cost+' Chakra gasto'));
 }else{
  if(!message.isAuthor)return;
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='sns-confirm-jutsu-btn';
  btn.dataset.action='confirmJutsuUse';
  const icon=document.createElement('i');
  icon.className='fa-solid fa-hand-sparkles';
  icon.setAttribute('aria-hidden','true');
  btn.append(icon,document.createTextNode(' Usar e gastar '+cost+' Chakra'));
  btn.addEventListener('click',async event=>{
   event.preventDefault();
   if(btn.disabled)return;
   btn.disabled=true;
   try{
    await confirmPendingNoRollJutsu(message);
   }catch(error){
    if(btn.isConnected)btn.disabled=false;
    ui.notifications?.warn?.(error.message);
   }
  });
  bar.append(btn);
 }
 host.append(bar);
}
