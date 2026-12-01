import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

export function rechargeEntries(actor){
 if(!actor)return [];
 return Array.from(actor.items??[]).filter(item=>{
  const r=item.flags?.[ns]?.recharge||item.system?.details?.recharge;
  return r&&r.min>=1&&r.die>=2;
 });
}

export async function rollBossRecharges(actor){
 if(!ruleEnabled('featureBestiaryBossMechanics'))return [];
 const items=rechargeEntries(actor);
 if(!items.length)return [];
 const results=[];
 for(const item of items){
  const cfg=item.flags?.[ns]?.recharge||item.system?.details?.recharge;
  if(cfg.ready===true)continue;
  const die=Number(cfg.die)||6,min=Number(cfg.min)||5;
  const roll=await new foundry.dice.Roll(`1d${die}`).evaluate();
  const recharged=roll.total>=min;
  if(recharged&&typeof item.update==='function'){
   await item.update({[`flags.${ns}.recharge.ready`]:true});
  }
  results.push({itemId:item.id,name:item.name,roll:roll.total,min,die,recharged});
 }
 if(results.length&&globalThis.ChatMessage?.create){
  const lines=results.map(r=>`<li><strong>${escapeHtml(r.name)}</strong>: ${r.roll} (1d${r.die}, alvo ${r.min}+) — <strong>${r.recharged?'Recarregada!':'Em recarga'}</strong></li>`).join('');
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-chat-flavor"><strong>Recarga de Chefe · ${escapeHtml(actor.name)}</strong><ul>${lines}</ul></div>`});
 }
 return results;
}

export async function rollCreatureVitalityFormula(actor){
 if(!ruleEnabled('featureBestiaryBossMechanics'))throw Error('Rolagem de Vitalidade de monstros está desativada.');
 const formula=String(actor?.system?.details?.vitalityFormula??actor?.flags?.[ns]?.vitalityFormula??'').trim();
 if(!formula)return null;
 const roll=await new foundry.dice.Roll(formula).evaluate();
 const total=Math.max(1,Math.floor(roll.total));
 await actor.update({'system.resources.vitality.value':total,'system.resources.vitality.max':total});
 return {formula,total};
}
