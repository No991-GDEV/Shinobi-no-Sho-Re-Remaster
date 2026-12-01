import {ATTRIBUTES,calculate,escapeHtml} from './kernel.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
import {createChatCard,rollMessageMode} from './message-mode.mjs';

const ns='sns-v14-dev';

// Guia Avançado do Shinobi (2026) pp. 90–96: Yin e Yang e 11 ações sociais.
export const YIN_YANG_ACTIONS=Object.freeze([
 {id:'acalmar',name:'Acalmar',polarity:'yin',attrs:['int','esp'],combatAllowed:true,hint:'Neutraliza surtos ou reduz em 1 turno as condições Assustado, Amedrontado ou Aterrorizado (Dif do efeito ou NC+9).'},
 {id:'compostura',name:'Compostura',polarity:'yin',attrs:['int','esp'],combatAllowed:false,hint:'Mantém firmeza contra Convencer, Encorajar, Intimidar, Presença e Provocar.'},
 {id:'convencer',name:'Convencer',polarity:'yang',attrs:['int','esp'],combatAllowed:false,hint:'Persuade por argumentos (INT) ou força de carisma (ESP); disputado contra Compostura.'},
 {id:'empatia',name:'Empatia',polarity:'yin',attrs:['per'],combatAllowed:false,hint:'Lê emoções e detecta inconsistências; oposto a Enganar.'},
 {id:'encorajar',name:'Encorajar',polarity:'yang',attrs:['esp'],combatAllowed:false,hint:'Ergue o moral e ajuda alguém abatido ou intimidado.'},
 {id:'enganar',name:'Enganar',polarity:'both',attrs:['per','int'],combatAllowed:false,hint:'Blefa ou manipula (Yin ou Yang); disputado contra Empatia.'},
 {id:'etiqueta',name:'Etiqueta',polarity:'yin',attrs:['per','int'],combatAllowed:false,hint:'Portar-se adequadamente em qualquer círculo social, da corte ao submundo.'},
 {id:'intimidar',name:'Intimidar',polarity:'yang',attrs:['int','esp','for'],combatAllowed:false,hint:'Impõe medo por argumentação, presença ou demonstração física; oposto a Compostura.'},
 {id:'boatos',name:'Ouvir e Espalhar Boatos',polarity:'both',attrs:['per'],combatAllowed:false,hint:'Ouvir informações (Yin) ou fazer boatos circularem (Yang).'},
 {id:'presenca',name:'Presença',polarity:'yang',attrs:['int','esp'],combatAllowed:false,hint:'Atrair atenções, liderar ou impor autoridade.'},
 {id:'provocar',name:'Provocar',polarity:'yang',attrs:['int','esp'],combatAllowed:false,hint:'Desestabiliza o alvo para atrair foco ou reação; oposto a Compostura.'}
]);

export function socialYinYangState(actor){
 const enabled=ruleEnabled('ruleSocialYinYang');
 const s=actor?.system??{};
 const calc=calculate(s,[],actor?.items??null);
 const yin=Number.isInteger(s.social?.yin)?s.social.yin:Number(s.attributes?.car??0);
 const yang=Number.isInteger(s.social?.yang)?s.social.yang:Number(s.attributes?.man??0);
 const minAttr=calc.evolution?.minimo_atributo??0;
 const budget=s.nc>=4?Math.max(2,2*minAttr):0;
 const cap=calc.evolution?.limite_poder_pericia??Math.floor((s.nc??4)/2);
 return {
  enabled,
  yin,
  yang,
  spent:yin+yang,
  budget,
  balance:budget-(yin+yang),
  cap,
  overCap:yin>cap||yang>cap,
  actions:YIN_YANG_ACTIONS
 };
}

export function socialActionSpec(actor,actionId,{polarity=null,attrKey=null,adjustment=0}={}){
 const action=YIN_YANG_ACTIONS.find(a=>a.id===actionId);
 if(!action)throw Error('Ação social Yin/Yang desconhecida.');
 const state=socialYinYangState(actor);
 const chosenPolarity=action.polarity==='both'?(polarity==='yin'?'yin':'yang'):action.polarity;
 const chosenAttr=action.attrs.includes(attrKey)?attrKey:action.attrs[0];
 const attrValue=Number(actor?.system?.attributes?.[chosenAttr]??0);
 const baseVal=chosenPolarity==='yin'?state.yin:state.yang;
 const precision=baseVal+Math.floor(attrValue/2)+Number(adjustment||0);
 const attrLabel=ATTRIBUTES.find(([k])=>k===chosenAttr)?.[1]??chosenAttr.toUpperCase();
 return {
  key:'social:'+action.id,
  name:`${action.name} (${chosenPolarity==='yin'?'Yin':'Yang'} + ½ ${attrLabel})`,
  precision,
  die:'2d8',
  formula:`2d8 + ${precision}`,
  polarity:chosenPolarity,
  attrKey:chosenAttr,
  combatAllowed:action.combatAllowed,
  detail:`${chosenPolarity==='yin'?'Yin':'Yang'} ${baseVal} + ⌊${attrLabel} ${attrValue}/2⌋${adjustment?` + ajuste ${adjustment}`:''}`
 };
}

export async function rollSocialYinYangAction(actor,actionId,{polarity=null,attrKey=null,adjustment=0,dc=null,messageMode=null}={}){
 if(!ruleEnabled('ruleSocialYinYang'))throw Error('Ative Regras Sociais Revisadas — Yin e Yang nas configurações do sistema.');
 const spec=socialActionSpec(actor,actionId,{polarity,attrKey,adjustment});
 const roll=await new foundry.dice.Roll(spec.formula).evaluate();
 const natural=roll.dice?.[0]?.results?.filter(r=>r.active!==false).reduce((a,r)=>a+r.result,0)??0;
 const success=Number.isInteger(dc)?(natural<=3?false:natural>=15?true:roll.total>=dc):null;
 const verdict=success===null?'':(success?'<span class="sns-tag is-success">Sucesso</span>':'<span class="sns-tag is-failure">Falha</span>');
 const mode=rollMessageMode(messageMode);
 const card=await createChatCard({
  speaker:foundry.documents.ChatMessage.getSpeaker({actor}),
  rolls:[roll],
  content:`<div class="sns-chat-flavor"><strong>${escapeHtml(spec.name)}</strong><p><small>${escapeHtml(spec.detail)}</small></p>${Number.isInteger(dc)?`<p>Dificuldade ${dc} · Total <strong>${roll.total}</strong> ${verdict}</p>`:`<p>Total <strong>${roll.total}</strong></p>`}</div>`,
  flags:{[ns]:{messageMode:mode,socialCheck:{actionId,polarity:spec.polarity,attrKey:spec.attrKey,total:roll.total,natural,dc}}}
 },{messageMode:mode});
 return {spec,roll,natural,total:roll.total,success,message:card};
}
