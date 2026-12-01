import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard,rollMessageMode} from './message-mode.mjs';

const ns='sns-v14-dev';

// Guia Avançado do Shinobi (2026) pp. 97–98: Furtividade em Grupo.
export function evaluateGroupStealth(results,dc){
 if(!Number.isInteger(dc))throw Error('Informe uma dificuldade inteira para Furtividade em Grupo.');
 if(!Array.isArray(results)||!results.length)throw Error('Selecione ao menos um integrante para o teste.');
 const rows=results.map(r=>{
  const total=Number(r.total);
  if(!Number.isFinite(total))throw Error('Resultado inválido para '+r.name);
  const margin=total-dc;
  return {actorUuid:r.actorUuid??'',name:String(r.name??'Shinobi'),total,natural:r.natural??null,margin};
 });
 const netMargin=rows.reduce((sum,r)=>sum+r.margin,0);
 return {dc,rows,netMargin,success:netMargin>=0};
}

export async function rollGroupStealth(actors,dc,{hiddenDc=true,messageMode=null}={}){
 if(!ruleEnabled('ruleGroupStealth'))throw Error('Ative Furtividade em Grupo nas configurações do sistema.');
 if(!Array.isArray(actors)||!actors.length)throw Error('Nenhum integrante selecionado.');
 const rows=[];
 const rolls=[];
 for(const actor of actors){
  const precision=actor.type==='shinobi'
   ?(actor.system?.derived?.skills?.furtividade?.precision??0)
   :(actor.system?.skillLevels?.furtividade??0);
  const roll=await new foundry.dice.Roll(`2d8 + ${Number(precision)||0}`).evaluate();
  rolls.push(roll);
  const natural=roll.dice?.[0]?.results?.filter(r=>r.active!==false).reduce((a,r)=>a+r.result,0)??0;
  rows.push({actorUuid:actor.uuid??'',name:actor.name,precision:Number(precision)||0,total:roll.total,natural});
 }
 const result=evaluateGroupStealth(rows,dc);
 const mode=rollMessageMode(messageMode);
 const list=result.rows.map(r=>`<li><strong>${escapeHtml(r.name)}</strong>: ${r.total} (${r.margin>=0?'+':''}${r.margin})</li>`).join('');
 const card=await createChatCard({
  rolls,
  content:`<section class="sns-technique-card"><strong>Furtividade em Grupo (GAS)</strong>${hiddenDc?'':'<p><small>Dif '+dc+'</small></p>'}<ul>${list}</ul><p>Margem coletiva: <strong>${result.netMargin>=0?'+':''}${result.netMargin}</strong> — <strong>${result.success?'Sucesso em Grupo':'Descobertos'}</strong></p></section>`,
  flags:{[ns]:{messageMode:mode,groupStealth:result}}
 },{messageMode:mode});
 return {...result,message:card};
}
