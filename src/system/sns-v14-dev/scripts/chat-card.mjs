import {decorateLegacyUiCopy} from './ui-copy.mjs';
import {messageModeOf} from './message-mode.mjs';
import {energyFor,creationData} from './support-core.mjs';
import {escapeHtml} from './kernel.mjs';
import {signed,COMPONENT_TYPES} from './roll-components.mjs';
import {traitLabels} from './traits.mjs';
import {damageGrade} from './damage-core.mjs';
import {actionGlyph,elementTone,specialPowerTheme} from './ui-tokens.mjs';

export const attackTraitLabels=item=>item?[...(energyFor(item.actor,item,'cc')||energyFor(item.actor,item,'cd')?['Energizar']:[]),...(creationData(item)?['Arma criada']:[]),...traitLabels(item.system).filter(t=>/^(arma-|dano-tipo|arte|elemento|finalidade|aplicacao|execucao)/.test(t.id)).map(t=>t.label)]:[];

export function checkFlavor(spec,{compact=false,traits=[],tag:customTag=''}={}){
  const tag=customTag||(spec.key==='initiative'?'INICIATIVA':spec.key.startsWith('skill:')?'PERÍCIA':spec.key.startsWith('attribute:')?'ATRIBUTO':spec.key==='lm'?'LER MOVIMENTO':'ATAQUE');
  const rows=spec.components.map(r=>{
    const tone=r.enabled&&r.value>0?' is-bonus':r.enabled&&r.value<0?' is-penalty':'';
    return '<span class="sns-chat-modifier is-type-'+escapeHtml(r.type??'base')+tone+(r.enabled?'':' off')+'" title="'+escapeHtml((COMPONENT_TYPES[r.type]??'Modificador')+(r.enabled?'':' · Não aplicado'))+'">'+escapeHtml(r.label)+' '+signed(r.value)+'</span>';
  }).join('');
  const modifiers='<div class="sns-chat-modifiers">'+rows+'</div>',tags=[...new Set(traits)].map(t=>'<span>'+escapeHtml(t)+'</span>').join('');
  const tone=elementTone([spec.name,...traits,tag]);
  const glyphAction=tag==='REAÇÃO'||tag==='DEFESA'?'Reação':tag==='ATAQUE'?'Padrão':'';
  const glyph=glyphAction?actionGlyph(glyphAction):null;
  const glyphHtml=glyph?'<span class="sns-action-glyph '+escapeHtml(glyph.cssClass)+'" title="'+escapeHtml(glyph.label)+'">'+escapeHtml(glyph.symbol)+'</span>':'';
  const headerLine=compact?'':'<div class="sns-check-header"><strong class="sns-check-name">'+escapeHtml(spec.name)+'</strong>'+glyphHtml+'</div><div class="sns-chat-tags"><span>'+escapeHtml(tag)+'</span></div>';
  return '<div class="sns-chat-flavor'+(tone.key!=='neutral'?' '+escapeHtml(tone.cssClass):'')+'">'+headerLine+(spec.automaticFailure?'<p class="sns-save-verdict is-affected">Falha automática · Capanga</p>':'')+(compact?modifiers:'<details class="sns-check-details"><summary>Precisão '+signed(spec.precision+(spec.adjustment??0))+'</summary>'+(tags?'<div class="sns-chat-tags">'+tags+'</div>':'')+modifiers+'</details>')+'</div>';
}

export function decorateChatCard(message,element){
  if(message.isContentVisible===false)return;
  decorateLegacyUiCopy(message,element);
  const saved=message.getFlag('sns-v14-dev','check'),actor=game.actors.get(message.speaker?.actor),meta=saved??{actorImg:actor?.visible?actor.img:'icons/svg/mystery-man.svg'};
  if(!element.querySelector('.sns-chat-flavor,.sns-technique-card,.sns-activation-card')&&!message.getFlag('sns-v14-dev','jutsuUse'))return;
  element.classList.add('sns-chat-message');
  const mode=messageModeOf(message,'public');
  if(['gm','blind','self'].includes(mode))element.classList.add('sns-mode-'+mode);
  element.querySelectorAll('.sns-chat-modifier').forEach(row=>{row.textContent=row.textContent.replace(/^Precisão registrada(?=\s|$)/,'Precisão');});
  element.querySelectorAll('.sns-chat-tags span').forEach(tag=>{if(tag.textContent==='TESTE')tag.remove();});

  // Older messages keep their saved data; only their presentation is folded.
  element.querySelectorAll('.sns-chat-flavor').forEach(flavor=>{
    if(![...flavor.classList].some(c=>c.startsWith('tone-'))){
      const tags=[...flavor.querySelectorAll('.sns-chat-tags span')].map(s=>s.textContent);
      const name=flavor.querySelector('.sns-check-name')?.textContent??'';
      const energyEl=message.getFlag('sns-v14-dev','damageUse')?.profile?.energy?.element??'';
      const tone=elementTone([name,energyEl,...tags]);
      if(tone.key!=='neutral')flavor.classList.add(tone.cssClass);
    }
    if(flavor.querySelector('.sns-check-details'))return;
    const modifiers=flavor.querySelector('.sns-chat-modifiers');if(!modifiers)return;
    const details=document.createElement('details'),summary=document.createElement('summary');details.className='sns-check-details';summary.textContent='Detalhes do teste';modifiers.before(details);details.append(summary);
    const tags=flavor.querySelector('.sns-chat-tags'),first=tags?.firstElementChild;
    if(tags&&first&&tags.children.length>1){const extra=document.createElement('div');extra.className='sns-chat-tags';while(tags.children.length>1)extra.append(tags.children[1]);details.append(extra);}
    details.append(modifiers);
  });

  // Ensure technique cards and activation cards receive thematic tones & Shinobi crests.
  element.querySelectorAll('.sns-technique-card').forEach(card=>{
    if(![...card.classList].some(c=>c.startsWith('tone-'))){
      const tags=[...card.querySelectorAll('.sns-chat-tags span')].map(s=>s.textContent);
      const title=card.querySelector('.sns-technique-title strong')?.textContent??'';
      const tone=elementTone([title,...tags]);
      if(tone.key!=='neutral')card.classList.add(tone.cssClass);
    }
  });

  element.querySelectorAll('.sns-activation-card').forEach(card=>{
    const header=card.querySelector('header');
    const titleText=header?.querySelector('strong')?.textContent??'';
    const bodyText=card.textContent??'';
    const hasTheme=[...card.classList].some(c=>c.startsWith('theme-'));
    const theme=specialPowerTheme({name:titleText,text:bodyText});
    if(!hasTheme)card.classList.add(theme.cssClass);
    if(header&&!header.querySelector('.sns-power-crest')){
      const wrap=header.querySelector('div:not(.sns-activation-crest)');
      if(wrap){
        const crest=document.createElement('span');
        crest.className='sns-power-crest';
        const icon=document.createElement('i');
        icon.className=theme.icon;
        icon.setAttribute('aria-hidden','true');
        crest.append(icon,document.createTextNode(' '+theme.label));
        wrap.append(crest);
      }
    }
  });

  const header=element.querySelector('.message-header');
  if(header&&!header.querySelector('.sns-chat-portrait')){
    const portrait=document.createElement('img');
    portrait.className='sns-chat-portrait';
    portrait.src=meta.actorImg||(actor?.visible?actor.img:'')||'icons/svg/mystery-man.svg';
    portrait.alt='';
    header.prepend(portrait);
    const author=document.createElement('span');author.className='sns-chat-author';author.textContent=message.author?.name??'';header.append(author);
  }
  if(header&&['gm','blind','self'].includes(mode)&&!header.querySelector('.sns-visibility-badge')){
    const labels={gm:['Privado · GM','fa-user-secret'],blind:['Cego · GM','fa-eye-slash'],self:['Pessoal','fa-user']};
    const [text,iconClass]=labels[mode];
    const badge=document.createElement('span');badge.className='sns-visibility-badge is-'+mode;
    const icon=document.createElement('i');icon.className='fa-solid '+iconClass;icon.setAttribute('aria-hidden','true');
    badge.append(icon,document.createTextNode(' '+text));
    header.append(badge);
  }
  const natural=saved?.natural??message.getFlag('sns-v14-dev','damageUse')?.attack?.natural;
  if(Number.isInteger(natural)&&!element.querySelector('.sns-grade-badge')){
    const critAt=message.getFlag('sns-v14-dev','damageUse')?.profile?.criticalAt??15;
    const grade=damageGrade(natural,{criticalAt:critAt});
    const pill=document.createElement('span');
    pill.className='sns-grade-badge'+(natural<=3?' is-fumble':grade===4?' is-crit':` is-grade-${grade}`);
    pill.textContent=natural<=3?`Natural ${natural} · Erro Crítico`:grade===4?`Natural ${natural} · Grau 4 · Crítico`:`Natural ${natural} · Grau ${grade}`;
    const target=element.querySelector('.sns-chat-flavor')??element.querySelector('.message-content');
    target?.append(pill);
  }
}
