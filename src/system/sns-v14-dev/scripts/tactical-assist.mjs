import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard,rollMessageMode} from './message-mode.mjs';

const ns='sns-v14-dev';

// Ciclo oficial Básico p.90: Katon > Fuuton > Raiton > Doton > Suiton > Katon
const BEATS=Object.freeze({
 katon:'fuuton',
 fuuton:'raiton',
 raiton:'doton',
 doton:'suiton',
 suiton:'katon'
});

const normEl=e=>String(e??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

export function resolveElementalClash(elementA,elementB){
 if(!ruleEnabled('featureElementalClashAndTools'))throw Error('Ferramentas táticas elementais estão desativadas.');
 const a=normEl(elementA),b=normEl(elementB);
 if(!BEATS[a]||!BEATS[b])return {relation:'neutral',advantage:'none',note:'Elementos sem relação direta no ciclo básico.'};
 if(BEATS[a]===b)return {relation:'strong',advantage:'a',winner:a,loser:b,bonusGrade:1,note:`${a.toUpperCase()} supera ${b.toUpperCase()} (+1 grau / vantagem no confronto).`};
 if(BEATS[b]===a)return {relation:'weak',advantage:'b',winner:b,loser:a,bonusGrade:-1,note:`${b.toUpperCase()} supera ${a.toUpperCase()}.`};
 return {relation:'equal',advantage:'none',note:'Mesmo elemento: confronto direto pelo maior resultado.'};
}

export function resolveElementalCombo(elementA,elementB){
 const a=normEl(elementA),b=normEl(elementB);
 const pair=[a,b].sort().join('+');
 const combos={
  'fuuton+katon':'Combo Katon + Fuuton: amplia dano e área das chamas (+1 grau efetivo).',
  'doton+suiton':'Combo Suiton + Doton: cria lama/terreno difícil e aprisionamento.',
  'raiton+suiton':'Combo Suiton + Raiton: conduz eletricidade na área molhada.'
 };
 return {pair,hasSynergy:Boolean(combos[pair]),note:combos[pair]??'Combo coordenado: some bônus conforme descrição das técnicas.'};
}

export async function rollCollectiveCheck(actors,skillKey,dc,{label='Teste Coletivo',messageMode=null}={}){
 if(!ruleEnabled('featureElementalClashAndTools'))throw Error('Testes coletivos estão desativados.');
 if(!Array.isArray(actors)||!actors.length)throw Error('Selecione ao menos um participante.');
 const results=[];
 const rolls=[];
 for(const actor of actors){
  const precision=actor.type==='shinobi'?(actor.system?.derived?.skills?.[skillKey]?.precision??0):(actor.system?.skillLevels?.[skillKey]??0);
  const roll=await new foundry.dice.Roll(`2d8 + ${Number(precision)||0}`).evaluate();
  rolls.push(roll);
  const natural=roll.dice?.[0]?.results?.filter(r=>r.active!==false).reduce((a,r)=>a+r.result,0)??0;
  const success=natural<=3?false:natural>=15?true:roll.total>=dc;
  results.push({name:actor.name,total:roll.total,natural,success});
 }
 const successes=results.filter(r=>r.success).length;
 const passed=successes>=Math.ceil(results.length/2);
 const mode=rollMessageMode(messageMode);
 if(globalThis.ChatMessage?.create){
  await createChatCard({rolls,content:`<section class="sns-technique-card"><strong>${escapeHtml(label)} · ${escapeHtml(skillKey)} (Dif ${dc})</strong><p>${successes}/${results.length} sucessos — <strong>${passed?'Grupo bem-sucedido':'Grupo falhou'}</strong></p></section>`,flags:{[ns]:{messageMode:mode}}},{messageMode:mode});
 }
 return {passed,successes,totalCount:results.length,results};
}

export function shieldBlockCheck(actor,shieldItem){
 if(!ruleEnabled('featureElementalClashAndTools'))throw Error('Suporte de Escudos está desativado.');
 const str=Number(actor?.system?.attributes?.for??0);
 const canBlockProjectiles=str>=12;
 return {
  canBlockProjectiles,
  hardness:Number(shieldItem?.system?.details?.hardness??10),
  absorption:Number(shieldItem?.system?.details?.absorption??50),
  requirementNote:canBlockProjectiles?'Atende FOR 12 para bloquear projéteis.':'Requer Força 12 para bloquear projéteis com o escudo.'
 };
}

export async function reloadFirearm(actor,weaponId,ammoItemId=null){
 if(!ruleEnabled('featureElementalClashAndTools'))throw Error('Recarga de Armas de Fogo está desativada.');
 if(!actor?.isOwner)throw Error('Sem permissão.');
 const weapon=actor.items?.get?.(weaponId);
 if(!weapon)throw Error('Arma não encontrada.');
 const maxAmmo=Math.max(1,Number(weapon.system?.details?.magazineMax??6));
 if(ammoItemId){
  const ammo=actor.items?.get?.(ammoItemId);
  if(!ammo||Number(ammo.system?.quantity??0)<1)throw Error('Sem munição disponível.');
  const q=Number(ammo.system.quantity);
  if(q>1)await ammo.update({'system.quantity':q-1});
  else await ammo.delete();
 }
 await weapon.update({[`flags.${ns}.ammoLoaded`]:maxAmmo});
 return {loaded:maxAmmo};
}
