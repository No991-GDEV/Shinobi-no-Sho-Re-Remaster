import {RECIPE_SOURCES} from '../data/crafting-sources.mjs';
import {ryoriEffectRulesFor} from '../data/ryori-effects.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
import {CRAFT_BENEFITS} from './crafting-core.mjs';
import {durationRule} from './effect-duration.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';
export const MAX_ACTIVE_MEAL_EFFECTS=3;
const SAFE_MEAL_ICON='systems/sns-v14-dev/assets/library/pf2e/icons/conditions/helpful.webp';

export function mealData(item){
 return item?.flags?.[ns]?.mealEffect??null;
}

export function activeMealEffects(actor){
 return Array.from(actor?.items??[]).filter(i=>i.type==='effect'&&i.system?.appliedCondition?.active&&mealData(i)?.kind==='dish');
}

export function hasWellFed(actor){
 return Array.from(actor?.items??[]).some(i=>i.type==='effect'&&i.system?.appliedCondition?.active&&mealData(i)?.kind==='well-fed');
}

export function isRyoriConsumable(item){
 const id=item?.system?.contentId||'';
 return Boolean(item?.flags?.[ns]?.ryoriMeal||RECIPE_SOURCES[id]);
}

function buildDishEffectData(item,ryoriMeta){
 const qualityLabel=ryoriMeta.qualityLabel||'Bom';
 const benefitText=ryoriMeta.benefit&&CRAFT_BENEFITS[ryoriMeta.benefit]?` Benefício: ${CRAFT_BENEFITS[ryoriMeta.benefit]}.`:'';
 const effectText=ryoriMeta.effect||item.system?.details?.effect||'Consulte os efeitos da receita do Ryōri no Sho.';
 const ryoriBuff=ruleEnabled('featureRyoriMechanicalBuffs')?ryoriEffectRulesFor(ryoriMeta.category,ryoriMeta.quality||'good'):{rules:[],aromaPenalty:0,spoilHours:24};
 const note=`${ryoriMeta.category||'Refeição'} · Preparo ${qualityLabel}.${benefitText} ${effectText}`.trim();
 return {
  name:`Refeição: ${ryoriMeta.name||item.name}`,
  type:'effect',
  img:item.img||SAFE_MEAL_ICON,
  system:{
   category:'effects',
   description:`<p><strong>Efeito de Refeição (${escapeHtml(ryoriMeta.category||'Ryōri no Sho')})</strong></p><p>${escapeHtml(effectText)}</p><p><small>Qualidade: ${escapeHtml(qualityLabel)}${escapeHtml(benefitText)} · Limite máximo de ${MAX_ACTIVE_MEAL_EFFECTS} efeitos de refeição ativos.</small></p>`,
   source:structuredClone(item.system?.source??{}),
   details:{duration:'Conforme receita'},
   effectRules:[],
   rules:ryoriBuff.rules,
   appliedCondition:{
    managed:true,
    active:true,
    scope:'all',
    origin:item.name,
    sourceUuid:item.uuid||'',
    casterUuid:'',
    duration:'Refeição',
    durationRule:durationRule({mode:'manual'}),
    durationClock:{},
    note,
    applicationKey:'',
    appliedBy:globalThis.game?.user?.id??'',
    appliedAt:new Date().toISOString(),
    endedAt:''
   }
  },
  flags:{
   [ns]:{
    mealEffect:{
     kind:'dish',
     sourceId:ryoriMeta.sourceId||item.system?.contentId||item.name,
     dishName:ryoriMeta.name||item.name,
     category:ryoriMeta.category||'Refeição',
     quality:ryoriMeta.quality||'good',
     benefit:ryoriMeta.benefit||'',
     endsAtRest:ryoriMeta.benefit==='memory'?false:true
    }
   }
  }
 };
}

function buildWellFedEffectData(actor){
 return {
  name:'Bem Alimentado',
  type:'effect',
  img:SAFE_MEAL_ICON,
  system:{
   category:'effects',
   description:'<p><strong>Bem Alimentado (Ryōri no Sho)</strong></p><p>Concede <strong>+1</strong> em testes para resistir à fadiga e efeitos de exaustão até o próximo descanso completo (8 horas).</p>',
   source:{id:'Ryōri no Sho',pages:''},
   details:{duration:'Até descanso completo'},
   effectRules:[],
   rules:[],
   appliedCondition:{
    managed:true,
    active:true,
    scope:'all',
    origin:'Ryōri no Sho',
    sourceUuid:actor.uuid||'',
    casterUuid:'',
    duration:'Até descanso completo',
    durationRule:durationRule({mode:'manual'}),
    durationClock:{},
    note:'+1 em testes contra fadiga até o próximo descanso completo.',
    applicationKey:'sns:meal:well-fed',
    appliedBy:globalThis.game?.user?.id??'',
    appliedAt:new Date().toISOString(),
    endedAt:''
   }
  },
  flags:{
   [ns]:{
    mealEffect:{
     kind:'well-fed',
     endsAtRest:true
    }
   }
  }
 };
}

async function chooseMealToReplace(currentMeals,incomingName){
 if(!globalThis.foundry?.applications?.api?.DialogV2)return currentMeals[0].id;
 const options=currentMeals.map((m,idx)=>`<label class="sns-meal-replace-option"><input type="radio" name="replaceId" value="${escapeHtml(m.id)}" ${idx===0?'checked':''}> <span><strong>${escapeHtml(m.name)}</strong><small>${escapeHtml(m.system?.appliedCondition?.note||'')}</small></span></label>`).join('');
 return foundry.applications.api.DialogV2.prompt({
  classes:['sns-editor-dialog','sns-meal-dialog'],
  window:{title:`Limite de ${MAX_ACTIVE_MEAL_EFFECTS} Efeitos de Refeição`},
  content:`<p>Você já possui <strong>${MAX_ACTIVE_MEAL_EFFECTS} Efeitos de Refeição</strong> ativos. Escolha qual deseja substituir ao comer <strong>${escapeHtml(incomingName)}</strong>:</p><div class="sns-meal-replace-list">${options}</div>`,
  ok:{label:'Substituir e comer',callback:(_e,b)=>b.form.elements.replaceId?.value||currentMeals[0].id}
 });
}

export async function consumeInventoryItem(actor,itemId,{chooseReplacement=chooseMealToReplace}={}){
 if(!actor?.isOwner)throw Error('Você precisa controlar esta ficha para usar consumíveis.');
 const item=actor.items.get(itemId);
 if(!item||item.type!=='consumable')throw Error('Consumível não encontrado na ficha.');
 const qty=Number(item.system?.quantity??0);
 const uses=Number(item.system?.details?.uses??0);
 if(qty<=0)throw Error('Não há unidades restantes deste item.');

 const contentId=item.system?.contentId||'';
 const recipeFallback=RECIPE_SOURCES[contentId];
 const ryoriMeta=item.flags?.[ns]?.ryoriMeal||(recipeFallback?{
  sourceId:recipeFallback.id,
  name:recipeFallback.name,
  category:recipeFallback.category,
  difficulty:recipeFallback.difficulty,
  effect:recipeFallback.effect,
  quality:item.flags?.[ns]?.craftProduct?.quality||'good',
  qualityLabel:item.flags?.[ns]?.craftProduct?.quality==='edible'?'Comestível':'Bom',
  benefit:item.flags?.[ns]?.craftProduct?.benefit||''
 }:null);

 const updates=[];
 const creations=[];
 const toDeactivate=[];
 let replacedName='';
 let summaryNote='';

 if(ryoriMeta){
  const isEdibleOnly=ryoriMeta.quality==='edible';
  if(!isEdibleOnly){
   const current=activeMealEffects(actor);
   const sameDish=current.find(m=>(mealData(m)?.sourceId&&mealData(m).sourceId===(ryoriMeta.sourceId||contentId))||m.name===`Refeição: ${ryoriMeta.name||item.name}`);
   if(sameDish){
    toDeactivate.push(sameDish);
    replacedName=sameDish.name;
   }else if(current.length>=MAX_ACTIVE_MEAL_EFFECTS){
    const chosenId=await chooseReplacement(current,item.name);
    if(!chosenId)return null;
    const victim=current.find(m=>m.id===chosenId)||current[0];
    toDeactivate.push(victim);
    replacedName=victim.name;
   }
   creations.push(buildDishEffectData(item,ryoriMeta));
   summaryNote=ryoriMeta.effect||item.system?.details?.effect||'Efeito de refeição ativado.';
  }else{
   summaryNote='Preparo Comestível: alimenta normalmente (sem Efeito de Refeição especial).';
  }
  const existingWellFed=Array.from(actor.items??[]).find(i=>mealData(i)?.kind==='well-fed'&&i.system?.appliedCondition?.active);
  if(existingWellFed){
   updates.push({_id:existingWellFed.id,'system.appliedCondition.appliedAt':new Date().toISOString()});
  }else{
   creations.push(buildWellFedEffectData(actor));
  }
 }else{
  summaryNote=item.system?.details?.effect||'Consumível utilizado.';
 }

 // Apply meal effects first so a validation failure never consumes the item silently
 if(toDeactivate.length){
  const at=new Date().toISOString();
  await actor.updateEmbeddedDocuments('Item',toDeactivate.map(m=>({_id:m.id,'system.appliedCondition.active':false,'system.appliedCondition.endedAt':at})));
 }
 if(updates.length)await actor.updateEmbeddedDocuments('Item',updates);
 if(creations.length)await actor.createEmbeddedDocuments('Item',creations);

 // Decrement uses or quantity cleanly after effects succeed
 if(item.system?.details?.usesMax>0&&uses>1){
  await item.update({'system.details.uses':uses-1});
 }else if(qty>1){
  await item.update({'system.quantity':qty-1,...(item.system?.details?.usesMax>0?{'system.details.uses':item.system.details.usesMax}:{})});
 }else{
  await item.delete();
 }

 if(globalThis.ChatMessage?.create){
  const badges=ryoriMeta
   ?(ryoriMeta.quality==='edible'?'<p><span class="sns-tag">Bem Alimentado (+1 vs fadiga)</span></p>':'<p><span class="sns-tag">Efeito de Refeição ativo</span> <span class="sns-tag">Bem Alimentado (+1 vs fadiga)</span></p>')
   :'';
  const replacedLine=replacedName?`<p><small>Substituiu: ${escapeHtml(replacedName)}</small></p>`:'';
  await createChatCard({
   actor,
   content:`<section class="sns-technique-card sns-meal-card"><header class="sns-technique-title"><i class="fa-solid fa-utensils" aria-hidden="true"></i><strong>${escapeHtml(item.name)}</strong></header><p>${escapeHtml(summaryNote)}</p>${badges}${replacedLine}</section>`
  });
 }

 return {consumed:true,ryori:Boolean(ryoriMeta),wellFed:Boolean(ryoriMeta),replacedName,summaryNote};
}
