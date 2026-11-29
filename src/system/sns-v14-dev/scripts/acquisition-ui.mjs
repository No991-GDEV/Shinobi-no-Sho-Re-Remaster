import {escapeHtml} from './kernel.mjs';
import {COSTABLE_FEATURE_TYPES} from './power-investment.mjs';
import {acquisitionOf,freeEligible,investmentBudget,acquisitionProblems} from './investment-budget.mjs';
import {kuchiyoseLink} from './kuchiyose-core.mjs';
const ns='sns-v14-dev';
export async function promptGmFeatureCost(actor,item){
 if(!game.user.isGM)return null;
 const current=acquisitionOf(item);
 const defaultCost=Number.isInteger(item?.system?.details?.powerCost)&&item.system.details.powerCost>=0?item.system.details.powerCost:0;
 const initialCost=current?.mode==='manual'&&Number.isInteger(current.cost)?current.cost:defaultCost;
 const isFreeInitial=current?.mode==='granted'&&current?.gmFree===true||(current?.mode==='manual'&&current?.cost===0);
 const initialMode=isFreeInitial?'free':(initialCost>0?'paid':'free');
 const reasonVal=current?.reason??'Concessão / custo definido pelo mestre';
 const content=`<form class="sns-ryo-dialog"><p>Defina como <strong>${escapeHtml(item.name)}</strong> será contabilizado em <strong>${escapeHtml(actor.name)}</strong>.</p><label>Modalidade (Mestre)<select name="mode"><option value="paid" ${initialMode==='paid'?'selected':''}>Cobrar custo em Pontos de Poder (PP)</option><option value="free" ${initialMode==='free'?'selected':''}>Conceder gratuitamente (0 PP)</option></select></label><label>Custo em PP<input type="number" name="cost" min="0" step="1" value="${initialCost>0?initialCost:(defaultCost>0?defaultCost:2)}"></label><label>Motivo / registro<input type="text" name="reason" value="${escapeHtml(reasonVal)}" required></label></form>`;
 const res=await foundry.applications.api.DialogV2.prompt({
  classes:['sns-editor-dialog','sns-ryo-dialog'],
  window:{title:`Custo em PP · ${item.name}`},
  content,
  ok:{label:'Aplicar',callback:(_e,b)=>({mode:b.form.elements.mode.value,cost:Math.max(0,Math.trunc(Number(b.form.elements.cost.value)||0)),reason:b.form.elements.reason.value.trim()||'Ajuste do mestre'})}
 }).catch(()=>null);
 if(!res||!game.user.isGM)return null;
 const stamp={authorizedBy:game.user.id,reason:res.reason,user:game.user.id,at:new Date().toISOString()};
 if(res.mode==='free')return {mode:'manual',cost:0,gmFree:true,...stamp};
 return {mode:'manual',cost:res.cost,...stamp};
}
export async function chooseAcquisition(actor,item){
 const a=acquisitionOf(item),budget=investmentBudget(actor.system,actor.items);
 const remaining=budget.freeLimit-budget.freeUsed+(a?.mode==='free'?1:0);
 const canFree=freeEligible(item)&&remaining>0;
 const options=[...(canFree?[['free','Escolha gratuita · '+remaining+' vaga(s) disponível(is)']]:[]),...(!canFree&&game.user.isGM&&remaining>0?[['free-gm','Gratuita · liberação individual do mestre']]:[]),['paid','Comprar com pontos de poder · 2 PP']];
 const mode=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Aquisição · '+item.name},content:'<p>Três aptidões elegíveis são gratuitas. Cada aptidão adicional custa 2 PP.</p><p>Saldo atual: <strong>'+((kuchiyoseLink(actor)?.mode==='calculated'?Math.floor(actor.system.nc/2):actor.system.derived?.budgets?.powers?.granted??actor.system.budgets?.grants?.filter(g=>g.category==='powers').reduce((n,g)=>n+g.amount,0)??0)-budget.spent)+' PP</strong>.</p><label>Como adquirir<select name="mode">'+options.map(([value,label])=>'<option value="'+value+'" '+(value===a?.mode?'selected':'')+'>'+escapeHtml(label)+'</option>').join('')+'</select></label>'+(!canFree?'<p>Sem vaga gratuita elegível para esta aptidão.</p>':''),ok:{label:'Adicionar',callback:(e,b)=>b.form.elements.mode.value}});
 if(!mode)return null;
 if(mode==='free-gm'){
  if(!game.user.isGM)return null;
  const reason=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Liberação individual de gratuidade'},content:'<p>Esta aptidão não está na lista publicada. A liberação ocupa uma das três vagas.</p><label>Motivo<input name="reason" required></label>',ok:{label:'Liberar esta aptidão',callback:(e,b)=>b.form.elements.reason.value.trim()}});
  if(!reason||!game.user.isGM)return null;return {mode:'free',freeAuthorization:true,authorizedBy:game.user.id,reason,user:game.user.id,at:new Date().toISOString()};
 }
 return {mode,user:game.user.id,at:new Date().toISOString()};
}
export async function configureAcquisition(actor,id){
 if(!actor.isOwner&&!game.user.isGM)return;const item=actor.items.get(id);if(!item)return;
 if(COSTABLE_FEATURE_TYPES.has(item.type)){
  if(!game.user.isGM)return ui.notifications.info('O custo ou gratuidade de características especiais é definido pelo mestre.');
  const a=await promptGmFeatureCost(actor,item);if(!a)return;
  await item.update({['flags.'+ns+'.acquisition']:a});
  return;
 }
 if(!['power','aptitude'].includes(item.type))return;
 if(['manual','granted'].includes(acquisitionOf(item)?.mode)||acquisitionOf(item)?.freeAuthorization)return ui.notifications.info('Aquisição personalizada pelo mestre.');
 const a=item.type==='aptitude'?await chooseAcquisition(actor,item):{mode:'paid',user:game.user.id,at:new Date().toISOString()};
 if(!a)return;const after={...item.toObject(),id:item.id,flags:{...item.flags,[ns]:{...item.flags?.[ns],acquisition:a}}};
 const problems=acquisitionProblems(after,actor.items);if(problems.length)return ui.notifications.warn(problems.join(' '));
 await item.update({['flags.'+ns+'.acquisition']:a});
}
