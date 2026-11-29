import {escapeHtml as esc} from './kernel.mjs';
import {actionGlyph,specialPowerTheme} from './ui-tokens.mjs';

const FALLBACK_ACTIVATION_IMG='systems/sns-v14-dev/assets/library/pf2e/icons/conditions/observed.webp';

export function activationCard(row,active){
 const state=row.transplanted?(active?'Olho descoberto':'Olho coberto'):(active?'Ativado':'Desativado');
 const summary=row.transplanted?'Manutenção de '+row.upkeep+' chakra por turno, enquanto descoberto.':active?(row.rule==='sharingan'?'Percepção ampliada e visão de chakra.':'Aptidão ativada.'):'Aptidão desativada.';
 const theme=specialPowerTheme({name:row.sourceName,rule:row.rule,source:row.source});
 const glyph=actionGlyph(row.action||'Parcial');
 const rawImg=String(row.sourceImg||'').trim();
 const img=rawImg&&!rawImg.startsWith('icons/svg/')?rawImg:FALLBACK_ACTIVATION_IMG;
 const actionBadge=row.action?'<span><span class="sns-action-glyph '+esc(glyph.cssClass)+'" title="'+esc(glyph.label)+'">'+esc(glyph.symbol)+'</span> '+esc(row.action)+'</span>':'';
 return '<article class="sns-activation-card '+(active?'is-active ':'')+esc(theme.cssClass)+'">'
  +'<header class="sns-activation-header">'
  +'<div class="sns-activation-crest"><img src="'+esc(img)+'" alt=""></div>'
  +'<div class="sns-activation-title-wrap">'
  +'<strong>'+esc(row.sourceName)+'</strong>'
  +'<div class="sns-activation-sub">'
  +'<span class="sns-power-crest"><i class="'+esc(theme.icon)+'" aria-hidden="true"></i> '+esc(theme.label)+'</span>'
  +'<span class="sns-activation-state '+(active?'is-active':'is-off')+'">'+esc(state)+'</span>'
  +'</div></div></header>'
  +'<div class="sns-activation-facts">'+actionBadge+'<span><i class="fa-solid fa-circle-dot" aria-hidden="true"></i> Chakra '+(active?row.cost:0)+'</span><span><i class="fa-regular fa-clock" aria-hidden="true"></i> '+esc(active?row.duration:'Encerrado')+'</span></div>'
  +'<p>'+esc(summary)+'</p>'
  +'<details><summary>Benefícios e regras</summary><p>'+esc(row.hint)+'</p>'+(row.note?'<p>'+esc(row.note)+'</p>':'')+'<small>'+esc(row.source)+'</small></details>'
  +'</article>';
}
