import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export const RINNEGAN_PATHS=Object.freeze([
 {id:'deva',name:'Caminho Deva (Tendō)',effect:'Shinra Tensei / Banshō Ten’in / Chibaku Tensei',cooldownTurns:1,chakraCost:4},
 {id:'asura',name:'Caminho Asura (Shuradō)',effect:'Armamentos mecânicos e projéteis de chakra',cooldownTurns:0,chakraCost:3},
 {id:'human',name:'Caminho Humano (Ningendō)',effect:'Leitura mental e extração espiritual em toque',cooldownTurns:0,chakraCost:4},
 {id:'animal',name:'Caminho Animal (Chikushōdō)',effect:'Invocações sem contrato de sangue (Múltiplas)',cooldownTurns:0,chakraCost:3},
 {id:'preta',name:'Caminho Preta (Gakidō)',effect:'Absorção de Ninjutsu e reservas de Chakra',cooldownTurns:0,chakraCost:2},
 {id:'naraka',name:'Caminho Naraka (Jigokudō)',effect:'Rei do Inferno: interrogatório e restauração',cooldownTurns:0,chakraCost:5}
]);

export function rinneganState(actor){
 return actor?.flags?.[ns]?.rinnegan??{devaCooldown:0,absorbedChakra:0,lastPath:''};
}

export async function useRinneganPath(actor,pathId,{absorbAmount=0}={}){
 if(!ruleEnabled('featureRinneganPaths'))throw Error('O painel dos Seis Caminhos (Rinnegan) está desativado.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const path=RINNEGAN_PATHS.find(p=>p.id===pathId);
 if(!path)throw Error('Caminho do Rinnegan desconhecido.');
 const state=structuredClone(rinneganState(actor));
 if(path.id==='deva'&&state.devaCooldown>0)throw Error(`Caminho Deva em recarga (${state.devaCooldown} rodada restante).`);
 const ch=Number(actor.system?.resources?.chakra?.value??0);
 if(ch<path.chakraCost)throw Error(`Chakra insuficiente (${ch}/${path.chakraCost}) para ${path.name}.`);
 let nextCh=ch-path.chakraCost;
 if(path.id==='preta'&&absorbAmount>0){
  const maxCh=Number(actor.system?.resources?.chakra?.max??Infinity);
  nextCh=Math.min(maxCh,nextCh+Number(absorbAmount));
  state.absorbedChakra=(state.absorbedChakra??0)+Number(absorbAmount);
 }
 if(path.cooldownTurns>0)state.devaCooldown=path.cooldownTurns;
 state.lastPath=path.id;
 await actor.update({'system.resources.chakra.value':nextCh,[`flags.${ns}.rinnegan`]:state});
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-activation-card"><strong>${escapeHtml(path.name)}</strong><p>${escapeHtml(path.effect)}</p><small>Custo ${path.chakraCost} CH${path.id==='preta'&&absorbAmount>0?` · Absorvido +${absorbAmount} CH`:''}</small></div>`});
 }
 return {path,state,chakraAfter:nextCh};
}

export async function tickRinneganCooldown(actor){
 const state=structuredClone(rinneganState(actor));
 if((state.devaCooldown??0)<=0)return state;
 state.devaCooldown=Math.max(0,state.devaCooldown-1);
 await actor.update({[`flags.${ns}.rinnegan`]:state});
 return state;
}
