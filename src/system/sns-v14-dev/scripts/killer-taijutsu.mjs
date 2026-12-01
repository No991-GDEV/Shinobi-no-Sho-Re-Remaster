import {ruleEnabled} from '../data/optional-rules.mjs';
import {KILLER_REPLACED_APTITUDES,KILLER_WEAPON_TYPES,inferKillerWeaponType} from '../data/killer-taijutsu-library.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export function isAptitudeReplacedByKiller(contentId){
 return ruleEnabled('ruleKillerAdvancedTaijutsu')&&KILLER_REPLACED_APTITUDES.includes(contentId);
}

export function killerStrikeEffects({weapon=null,grade=1}={}){
 if(!ruleEnabled('ruleKillerAdvancedTaijutsu'))return null;
 const typeId=weapon?inferKillerWeaponType(weapon):'marcial';
 const spec=KILLER_WEAPON_TYPES[typeId];
 return {
  typeId,
  label:spec.label,
  ignoresHalfHardness:true,
  bleedAdded:typeId==='cortante'&&grade>=3?1:0,
  impactTrigger:typeId==='marcial'&&grade>=3,
  noHitRoll:typeId==='utilitaria',
  note:grade>=3?spec.grade34Effect:''
 };
}

export async function coupleExplosiveTagToKunai(actor,kunaiId,tagId){
 if(!ruleEnabled('ruleKillerAdvancedTaijutsu'))throw Error('Ative Killer: Taijutsu Avançado para usar Acoplar Papel Bomba.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const kunai=actor.items?.get?.(kunaiId);
 const tag=actor.items?.get?.(tagId);
 if(!kunai||!tag)throw Error('Selecione uma Kunai e um Papel Bomba no inventário.');
 const tagQty=Number(tag.system?.quantity??1);
 if(tagQty<1)throw Error('Sem Papéis Bomba disponíveis.');
 await kunai.update({[`flags.${ns}.coupledExplosiveTag`]:{name:tag.name,at:new Date().toISOString()}});
 if(tagQty>1)await tag.update({'system.quantity':tagQty-1});
 else await tag.delete();
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-chat-flavor"><strong>Acoplar Papel Bomba (Ação Parcial)</strong><p>${escapeHtml(actor.name)} acoplou ${escapeHtml(tag.name)} em ${escapeHtml(kunai.name)}.</p></div>`});
 }
 return {kunaiId:kunai.id,coupled:true};
}
