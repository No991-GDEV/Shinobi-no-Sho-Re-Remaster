import {POISON_RECIPES} from '../data/crafting-sources.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export function weaponPoisonState(weapon){
 return weapon?.flags?.[ns]?.coatedPoison??null;
}

export async function coatWeaponWithPoison(actor,weaponId,poisonItemId,{projectilesCount=10}={}){
 if(!ruleEnabled('featureAdvancedPoisons'))throw Error('O sistema avançado de venenos está desativado nas configurações.');
 if(!actor?.isOwner)throw Error('Sem permissão para aplicar veneno nesta ficha.');
 const weapon=actor.items?.get?.(weaponId);
 const poison=actor.items?.get?.(poisonItemId);
 if(!weapon||!['weapon','ammunition'].includes(weapon.type))throw Error('Selecione uma arma ou munição válida.');
 if(!poison)throw Error('Dose de veneno não encontrada no inventário.');
 const qty=Number(poison.system?.quantity??0);
 if(qty<1)throw Error('Não há doses disponíveis deste veneno.');
 const recipe=POISON_RECIPES[poison.system?.contentId]??null;
 const dc=recipe?.dc??Number(poison.system?.details?.dc??12);
 const isRanged=weapon.type==='ammunition'||['cd','arremesso','disparo'].some(k=>String(weapon.system?.details?.weaponClass??'').toLowerCase().includes(k));
 const charges=isRanged?Math.max(1,Number(projectilesCount)||10):1;
 const coated={
  poisonName:poison.name,
  poisonContentId:poison.system?.contentId||'',
  dc,
  category:recipe?.category??1,
  charges,
  maxCharges:charges,
  coatedAt:new Date().toISOString()
 };
 await weapon.update({[`flags.${ns}.coatedPoison`]:coated});
 if(qty>1)await poison.update({'system.quantity':qty-1});
 else await poison.delete();
 return coated;
}

export async function consumeWeaponPoisonCharge(weapon){
 const coated=weaponPoisonState(weapon);
 if(!coated||coated.charges<=0)return null;
 const remaining=coated.charges-1;
 if(remaining<=0){
  await weapon.update({[`flags.${ns}.-=coatedPoison`]:null});
 }else{
  await weapon.update({[`flags.${ns}.coatedPoison.charges`]:remaining});
 }
 return {...coated,remaining};
}

export async function administerAntidote(healer,target,{poisonDc=14,antidoteItem=null}={}){
 if(!ruleEnabled('featureAdvancedPoisons'))throw Error('O sistema avançado de venenos está desativado.');
 if(!healer?.isOwner)throw Error('Sem permissão.');
 const medSkill=healer.type==='shinobi'?(healer.system?.derived?.skills?.medicina?.precision??0):(healer.system?.skillLevels?.medicina??0);
 const venSkill=healer.type==='shinobi'?(healer.system?.derived?.skills?.veneficio?.precision??0):(healer.system?.skillLevels?.veneficio??0);
 const hasMedicApt=Array.from(healer.items??[]).some(i=>(i.system?.contentId||i.system?.ruleId)==='sns:apt:ninja-medico');
 const bonus=(hasMedicApt?2:0)+(antidoteItem?2:0);
 const precision=Math.max(Number(medSkill)||0,Number(venSkill)||0)+bonus;
 const roll=await new foundry.dice.Roll(`2d8 + ${precision}`).evaluate();
 const natural=roll.dice?.[0]?.results?.filter(r=>r.active!==false).reduce((a,r)=>a+r.result,0)??0;
 const success=natural<=3?false:natural>=15?true:roll.total>=poisonDc;
 if(antidoteItem){
  const qty=Number(antidoteItem.system?.quantity??1);
  if(qty>1)await antidoteItem.update({'system.quantity':qty-1});
  else await antidoteItem.delete();
 }
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor:healer}),rolls:[roll],content:`<div class="sns-chat-flavor"><strong>Administrar Antídoto</strong><p>Alvo: ${escapeHtml(target?.name||'—')} · Dif ${poisonDc} · Total ${roll.total} — <strong>${success?'Neutralizado':'Resistiu ao antídoto'}</strong></p></div>`});
 }
 return {success,total:roll.total,natural,dc:poisonDc};
}
