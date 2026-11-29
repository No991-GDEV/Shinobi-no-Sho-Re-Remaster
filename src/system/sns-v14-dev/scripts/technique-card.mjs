import {displayItemArt} from './item-art.mjs';
import {escapeHtml as esc} from './kernel.mjs';
import {traitMap} from './traits.mjs';
import {CONDITION_STATUSES} from '../data/condition-statuses.mjs';
import {RUNTIME_STATES} from '../data/runtime-states.mjs';
import {jutsuRuleText,techniqueSummary,genericRule,readableRuleHtml} from './jutsu-rule-text.mjs';
import {wrapChatTables} from './module/actor/sheet-enhancements.mjs';
import {actionGlyph,elementTone} from './ui-tokens.mjs';

export const effectLabel=id=>CONDITION_STATUSES.find(s=>s.contentId===id)?.name??RUNTIME_STATES[id]?.name??'Efeito';
export const plainRule=html=>String(html??'').replace(/<\/(?:p|h\d|li|tr)>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s*\n\s*/g,'\n').replace(/[ \t]+/g,' ').trim();

export function techniqueCard(item,projection,use=null){
 const customIllusion=String(item?.flags?.['sns-v14-dev']?.customIllusionText??'').trim();
 const rule=jutsuRuleText(item),data={...projection.data},mental=projection.magen,genjutsuSave=projection.genjutsuPower&&projection.resistanceCast,definition=projection.effect??{},text=readableRuleHtml(definition.text||item.system?.description||definition.notes||'',rule.fields),plain=plainRule(text),paragraphs=plain.split('\n').filter(Boolean),summary=customIllusion||projection.summary||(techniqueSummary(text)||plainRule(definition.notes??''));
 for(const key of ['action','range','duration','target'])if(!data[key]||genericRule(data[key]))data[key]=rule.fields[key]??'';
 // Inferred prose belongs in the full description, never in the facts strip.
 for(const [key,max]of [['action',80],['chakraCost',48],['range',80],['duration',80],['target',100]])if(String(data[key]??'').length>max)data[key]=key==='chakraCost'?'Variável':'Ver descrição';
 const traits=[...new Set([...(projection.traits??[]).map(id=>traitMap.get(id)?.label).filter(Boolean),...(mental?[mental.category==='compulsao'?'Compulsão':'Aflição']:[]),...(projection.genjutsuPower?[definition.name||''].filter(Boolean):[])])].filter(t=>!['Chakra','Selos de Mão'].includes(t));
 const conditions=[...new Set((projection.autoBindings??[]).map(b=>effectLabel(b.conditionId)))],rank=item.system?.details?.rank,level=projection.legado?'Legado do Ódio':rank?'Rank '+rank:(mental||projection.phantasm)?'Magen '+(item.actor?.items?.get?.(item.system?.details?.powerId)?.system.level??projection.usedLevel):projection.genjutsuPower?'Genjutsu '+projection.usedLevel:'Nível '+projection.usedLevel;
 const targetCount=use?.targets.length??0,difficulty=use?.difficulty??data.difficulty,targetLabel=targetCount?(targetCount===1?'1 criatura':targetCount+' criaturas'):data.target;
 const fact=(label,value)=>value?'<span><b>'+esc(label)+'</b> '+esc(value)+'</span>':'';
 const hasMentalSave=(mental&&!mental.unresistable)||genjutsuSave;
 const outcomes=(mental||genjutsuSave)?'<div class="sns-technique-outcomes">'+(hasMentalSave?'<p><b>Sucesso</b> O alvo resiste à ilusão.</p>':'')+'<p><b>'+(hasMentalSave?'Falha':'Efeito')+'</b> '+conditions.map(name=>'<span class="sns-condition-chip">'+esc(name)+'</span>').join(' ')+'</p></div>':'';
 const tone=elementTone({name:item?.name,traits:[...(projection.traits??[]),...traits],details:item?.system?.details,contentId:item?.system?.contentId});
 const glyph=data.action?actionGlyph(data.action):null;
 const glyphHtml=glyph?'<span class="sns-action-glyph '+esc(glyph.cssClass)+'" title="'+esc(glyph.label)+'">'+esc(glyph.symbol)+'</span>':'';
 return '<section class="sns-technique-card '+esc(tone.cssClass)+'">'
  +'<header class="sns-technique-title"><img src="'+esc(displayItemArt(item))+'" alt=""><strong>'+esc(item.name)+'</strong><span class="sns-technique-badges">'+glyphHtml+'<span class="sns-technique-level">'+esc(level)+'</span></span></header>'
  +'<div class="sns-chat-tags">'+traits.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'
  +'<div class="sns-technique-facts">'+fact('Ação',data.action)+fact('Chakra',data.chakraCost)+fact('Alcance',data.range)+fact('Alvos',targetLabel)+fact('Duração',data.duration)+(data.damage&&data.damage!=='Nenhum'?fact(data.damageType==='fixed'?'Dano fixo':'DB',data.damage):'')+(hasMentalSave?fact('Resistência','INT · Dif '+difficulty):'')+'</div>'
  +(summary?'<p class="sns-technique-summary">'+esc(summary)+'</p>':'')
  +outcomes
  +(paragraphs.length?'<details class="sns-technique-description"><summary>Descrição completa</summary>'+wrapChatTables(paragraphs.map(p=>'<p>'+esc(p)+'</p>').join(''))+'</details>':'')
  +'</section>';
}

// Old cards also receive readable rule text. Never change their rolls/costs.
export async function decorateTechniqueText(message,element){
 if(message.isContentVisible===false)return;
 for(const card of element.querySelectorAll('.sns-technique-card')){
  if(![...card.classList].some(c=>c.startsWith('tone-'))){
   const tags=[...card.querySelectorAll('.sns-chat-tags span')].map(s=>s.textContent);
   const title=card.querySelector('.sns-technique-title strong')?.textContent??'';
   const tone=elementTone([title,...tags]);
   if(tone.key!=='neutral')card.classList.add(tone.cssClass);
  }
 }
 const cast=message.getFlag('sns-v14-dev','npcJutsuCast')??message.getFlag('sns-v14-dev','standaloneTechnique');if(!cast)return;
 const item=await fromUuid(cast.itemUuid);if(!item)return;const rule=jutsuRuleText(item),labels={'Ação':'action','Alcance':'range','Duração':'duration','Alvos':'target'};
 labels.Chakra='chakraCost';
 for(const field of element.querySelectorAll('.sns-technique-facts span')){const label=field.querySelector('b')?.textContent,key=labels[label],old=field.textContent?.slice(label?.length??0).trim();let text=key&&genericRule(old)?rule.fields[key]:old;if(!key)continue;const max=key==='chakraCost'?48:80;if(String(text??'').length>max)text=key==='chakraCost'?'Variável':'Ver descrição';if(text!==old){field.replaceChildren();const b=document.createElement('b');b.textContent=label;field.append(b,document.createTextNode(' '+text));}}
 for(const p of element.querySelectorAll('.sns-technique-summary'))if(/^[❖•▪]|^(?:Ação|Custo|Dano|Duração|Alcance):/i.test(p.textContent))p.textContent=techniqueSummary(item.system.description);
}
