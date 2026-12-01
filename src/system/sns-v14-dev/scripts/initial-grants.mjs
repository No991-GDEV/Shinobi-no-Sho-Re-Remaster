import {EVOLUTION} from './rules.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';

export const INITIAL_POINT_LABELS={attributes:'Atributos',skills:'Perícias',powers:'Poderes',social:'Sociais'};

export function initialPointProposal(nc,{threePpPerNc=ruleEnabled('ruleThreePpPerNc'),socialYinYang=ruleEnabled('ruleSocialYinYang')}={}){
 const row=EVOLUTION.find(r=>r.nc===nc);
 if(!row)throw Error('NC inválido para a distribuição inicial.');
 const powers=threePpPerNc?(nc===20?60:Math.round(row.poderes_basico*1.5)):row.poderes_basico;
 const social=socialYinYang&&nc>=4?Math.max(2,2*row.minimo_atributo):row.sociais_genin_e_superiores;
 return {attributes:row.atributos,skills:row.pericias,powers,social};
}

export function heroicFlawGrant(name,description=''){
 if(!ruleEnabled('ruleHeroicFlaw'))throw Error('A regra opcional Desvantagem Heróica não está ativada nesta mesa.');
 const cleanName=String(name??'').trim();
 if(!cleanName)throw Error('Informe o nome da Desvantagem Heróica.');
 return {
  id:'heroic-flaw',
  category:'powers',
  amount:2,
  note:'Desvantagem Heróica · '+cleanName+(description?.trim()?` (${description.trim()})`:'')
 };
}

export function initialGrants(values,note,current=[]){
 if(current.length)throw Error('Já existem concessões nesta ficha. Use as concessões por categoria para ajustes posteriores.');
 if(typeof note!=='string'||!note.trim())throw Error('Informe o motivo da concessão.');
 const entries=Object.keys(INITIAL_POINT_LABELS).map(category=>{
  const amount=values[category];
  if(!Number.isInteger(amount)||amount<0)throw Error('Use quantidades inteiras não negativas.');
  return {id:'initial:'+category,category,amount,note:note.trim()};
 }).filter(g=>g.amount>0);
 if(!entries.length)throw Error('Informe pelo menos uma quantidade positiva.');
 return entries;
}
