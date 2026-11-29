import {defenseChoices,defenseSpec,mayRespondToDefense} from './defense-choices.mjs';
import {requestDefenseChoice} from './defense-workflow.mjs';
import {transformationProjection,canControlTransformation} from './transformation-core.mjs';
import {rollWithLegado} from './legado-fortune.mjs';
import {checkFlavor} from './chat-card.mjs';
import {escapeHtml} from './kernel.mjs';
import {actorSizeId} from './actor-defenses.mjs';
import {eventToRollParams,resolveInitialRollMode,rollMessageMode} from './message-mode.mjs';
import {signed} from './roll-components.mjs';
const ns='sns-v14-dev';
const sizeOf=actor=>transformationProjection(actor).size?.name||actor.system.identity?.size||actor.system.details?.size||'';

export function sheetBlockSummary(actor,messages=[]){
 try{
  if(!actor?.items)return {available:false,label:'Bloquear',signedPrecision:'',hint:'Reação · Combate corporal',tooltip:'Declara o bloqueio contra um ataque pendente ou faz um teste avulso.'};
  const state=sheetBlockOptions(actor,messages);
  if(!state.options.length){
   const missingSize=!actorSizeId({details:{size:sizeOf(actor)}});
   return {
    available:false,
    label:'Bloquear',
    signedPrecision:'',
    hint:missingSize?'Informe o tamanho na aba Personagem':state.linked?'Bloqueio indisponível para o ataque pendente':'Equipe uma arma corpo a corpo',
    tooltip:missingSize?'Informe o tamanho do personagem para habilitar bloqueio.':'Equipe uma arma corpo a corpo para poder bloquear.'
   };
  }
  let bestPrecision=null,bestLabel='';
  for(const opt of state.options){
   const c=opt.choice,item=c.itemId?actor.items?.get?.(c.itemId):null;
   const spec=defenseSpec(actor,c.key,item,c.penalty??0,c.environmentBonus?[{kind:'flatModifier',target:'lm',value:c.environmentBonus,sourceName:c.label}]:[],opt.profile);
   const total=spec?(spec.precision+(spec.adjustment??0)):null;
   if(total!==null&&(bestPrecision===null||total>bestPrecision)){bestPrecision=total;bestLabel=opt.label;}
  }
  const sig=bestPrecision!==null?signed(bestPrecision):'';
  const hint=state.options.length>1?`${state.options.length} opções · ${bestLabel}`:(bestLabel||'Reação · Combate corporal');
  return {
   available:true,
   label:state.linked?'Bloquear ataque pendente':'Bloquear',
   signedPrecision:sig,
   hint,
   tooltip:'Declara o bloqueio contra um ataque pendente ou faz um teste avulso.'
  };
 }catch{
  return {available:false,label:'Bloquear',signedPrecision:'',hint:'Reação · Combate corporal',tooltip:'Declara o bloqueio contra um ataque pendente ou faz um teste avulso.'};
 }
}

// Pending attacks use their exact profile. The free roll has no opponent or
// outcome and must never create an attack, damage card or successful defense.
export function sheetBlockOptions(actor,messages=game.messages){
 const pending=Array.from(messages).filter(m=>{const r=m.getFlag(ns,'defenseRequest');return r?.status==='pending'&&r.targets?.some(t=>t.uuid===actor.uuid)&&!r.responses?.[actor.uuid.replaceAll('.','~')];});
 if(pending.length)return {linked:true,options:pending.flatMap(message=>{const r=message.getFlag(ns,'defenseRequest');if(!mayRespondToDefense(actor,game.user,game.users))return [];return defenseChoices(actor,r.profile).filter(c=>c.id.startsWith('block-')).map(choice=>({message,choice,label:(pending.length>1?r.name+' · ':'')+choice.label}));})};
 const profile={attackKind:'melee',weaponClass:'Desarmado',attackerSize:sizeOf(actor)};
 return {linked:false,options:defenseChoices(actor,profile).filter(c=>c.id.startsWith('block-')).map(choice=>({choice,profile,label:choice.label}))};
}
async function chooseBlock(options,linked){
 if(options.length===1)return options[0];
 const selected=await foundry.applications.api.DialogV2.wait({classes:['sns-editor-dialog','sns-block-choice'],window:{title:'Bloquear'},position:{width:400},content:'<p>'+(linked?'Escolha a defesa para este ataque.':'Escolha a arma ou defesa para o teste avulso.')+'</p>',buttons:options.map((option,index)=>({action:'block-'+index,label:escapeHtml(option.label),callback:()=>index}))});
 return Number.isInteger(selected)?options[selected]:null;
}
export async function useSheetBlock(actor,{choose=chooseBlock,declare=requestDefenseChoice,roll=rollWithLegado,event=null}={}){
 if(!actor?.isOwner||!canControlTransformation(actor))throw Error('Somente o dono da ficha pode bloquear.');
 const state=sheetBlockOptions(actor);
 if(!state.options.length){if(!actorSizeId({details:{size:sizeOf(actor)}}))throw Error('Informe o tamanho do personagem na ficha para conferir o Bloqueio.');throw Error(state.linked?'Bloqueio não é permitido nos ataques pendentes.':'Equipe uma arma ou ative uma defesa apropriada para bloquear.');}
 const selected=await choose(state.options,state.linked);if(!selected||!state.options.includes(selected))return null;
 if(!actor.isOwner||!canControlTransformation(actor))throw Error('A ficha não está disponível para bloquear.');
 if(state.linked){await declare(selected.message,actor,selected.choice.id);return {linked:true};}
 // Revalidate equipment, conditions and active modes after a choice dialog.
 const current=sheetBlockOptions(actor);if(current.linked)throw Error('Há um ataque pendente. Clique em Bloquear para declarar a defesa.');
 const selectedNow=current.options.find(o=>o.choice.id===selected.choice.id);if(!selectedNow)throw Error('Essa defesa não está mais disponível.');
 const c=selectedNow.choice;let spec=defenseSpec(actor,c.key,c.itemId?actor.items.get(c.itemId):null,c.penalty??0,c.environmentBonus?[{kind:'flatModifier',target:'lm',value:c.environmentBonus,sourceName:c.label}]:[],selectedNow.profile);
 if(!spec)throw Error('Informe a precisão de combate para bloquear.');
 spec.name=c.label;
 let messageMode=resolveInitialRollMode({event});
 if(roll===rollWithLegado){
  const eventParams=eventToRollParams(event);
  if(!eventParams.skipDialog){
   const {SnsCheckDialog}=await import('./check-dialog.mjs');
   const prompted=await SnsCheckDialog.promptRecorded(actor,{...spec,die:'2d8'},spec.components,{messageMode});
   if(!prompted)return null;
   spec=prompted.spec;
   messageMode=rollMessageMode(prompted.messageMode??messageMode);
  }
 }
 const result=await roll(actor,spec,{kind:'defense',messageMode});
 await result.toMessage({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),flavor:checkFlavor(spec,{tag:'DEFESA'})+'<p class="sns-roll-context">Teste avulso · sem ataque vinculado</p>',flags:{[ns]:{messageMode,check:{actorImg:actor.img,key:c.key,defense:true},sheetBlock:{version:1,actorUuid:actor.uuid,itemId:c.itemId??'',mode:'free'}}}},{messageMode});
 return {linked:false,spec};
}
