import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export const SPECIAL_PUPPET_TEMPLATES=Object.freeze({
 shirohigi:{id:'shirohigi',name:'Shirohigi · Técnica Branca Secreta (Dez Marionetes de Chikamatsu)',maxActive:10,note:'Requer controle avançado (Fios de Chakra); permite ações coordenadas em formação.'},
 akahigi:{id:'akahigi',name:'Akahigi · Técnica Vermelha Secreta (Cem Marionetes)',maxActive:100,note:'Controle em massa de capangas marionete (1 Vit cada, sem perda de foco individual).'},
 hitokugutsu:{id:'hitokugutsu',name:'Hitokugutsu · Marionete Humana',maxActive:1,note:'Preserva o Kekkei Genkai / poderes do corpo original dentro da marionete.'}
});

export async function spawnLinkedToken(summoner,companionActor,{scene=null,x=0,y=0}={}){
 if(!ruleEnabled('featureAdvancedSummonLinks'))throw Error('Vínculos avançados de tokens estão desativados.');
 if(!summoner?.isOwner&&!globalThis.game?.user?.isGM)throw Error('Sem permissão para convocar token.');
 const targetScene=scene??globalThis.canvas?.scene;
 if(!targetScene)throw Error('Nenhuma cena ativa disponível para posicionar o token.');
 const tokenData={
  name:companionActor.name,
  actorId:companionActor.id,
  x,
  y,
  actorLink:false,
  flags:{[ns]:{summonLink:{summonerUuid:summoner.uuid,companionUuid:companionActor.uuid,createdAt:new Date().toISOString()}}}
 };
 const created=await targetScene.createEmbeddedDocuments('Token',[tokenData]);
 return created?.[0]??tokenData;
}

export async function splitCloneChakra(caster,cloneCount,{costPerClone=2}={}){
 if(!ruleEnabled('featureAdvancedSummonLinks'))throw Error('Vínculos avançados de clones estão desativados.');
 if(!caster?.isOwner)throw Error('Sem permissão.');
 const count=Math.max(1,Math.floor(Number(cloneCount)||1));
 const curCh=Number(caster.system?.resources?.chakra?.value??0);
 const totalCost=count*Math.max(1,Number(costPerClone)||1);
 if(curCh<totalCost)throw Error(`Chakra insuficiente (${curCh}/${totalCost}) para criar ${count} clone(s).`);
 const afterCaster=curCh-totalCost;
 const perClone=Math.floor(totalCost/count);
 await caster.update({'system.resources.chakra.value':afterCaster});
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor:caster}),content:`<div class="sns-chat-flavor"><strong>Divisão de Chakra · Clones</strong><p>${escapeHtml(caster.name)} dividiu ${totalCost} CH entre ${count} clone(s) (${perClone} CH cada). Chakra restante: ${afterCaster}.</p></div>`});
 }
 return {cloneCount:count,totalCost,perClone,casterChakraAfter:afterCaster};
}
