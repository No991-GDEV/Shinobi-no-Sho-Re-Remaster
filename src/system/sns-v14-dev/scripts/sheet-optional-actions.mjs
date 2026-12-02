import {escapeHtml} from './kernel.mjs';
import {applySceneRecovery} from './rest-service.mjs';
import {declareHeroicAction,resetHeroicActionSession} from './heroic-action.mjs';
import {rollSocialYinYangAction,YIN_YANG_ACTIONS} from './social-yinyang.mjs';
import {heroicFlawGrant} from './initial-grants.mjs';
import {setHachimonGate,toggleSageMode,setSenninkaStage,setJuuinkaStage,advancedTransformState} from './advanced-transformations.mjs';
import {storeByakugouChakra,releaseByakugouSeal,tickByakugouRegen,byakugouState} from './byakugou-service.mjs';
import {useRinneganPath,tickRinneganCooldown} from './rinnegan-paths.mjs';
import {coatWeaponWithPoison,consumeWeaponPoisonCharge,administerAntidote} from './poison-coating.mjs';
import {coupleExplosiveTagToKunai} from './killer-taijutsu.mjs';
import {resolveElementalClash,resolveElementalCombo,shieldBlockCheck,reloadFirearm} from './tactical-assist.mjs';

const {DialogV2}=foundry.applications.api;

export async function actSceneRecovery(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const rec=await applySceneRecovery(this.actor);
  ui.notifications.info(`Recuperação de cena: +${rec.vitality.gain} Vit, +${rec.chakra.gain} CH.`);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actDeclareHeroicAction(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const res=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Declarar Ação Heróica (1×/sessão)'},
   content:'<p>Concede crítico automático para proteger, apoiar ou salvar um aliado (sem causar dano).</p><label>Aliado beneficiado<input name="ally" required placeholder="Ex.: Naruto"></label><label>Resumo da ação<input name="summary" placeholder="Ex.: Interceptar ataque ou cura emergencial"></label>',
   ok:{label:'Declarar Ação Heróica',callback:(_e,b)=>({allyName:b.form.elements.ally.value.trim(),actionSummary:b.form.elements.summary.value.trim()})}
  }).catch(()=>null);
  if(!res)return;
  const out=await declareHeroicAction(this.actor,{allyName:res.allyName,actionSummary:res.actionSummary,causesDamage:false});
  if(out?.pending)ui.notifications.info('Solicitação de Ação Heróica enviada ao mestre.');
  else ui.notifications.info('Ação Heróica registrada para a sessão.');
  await this.render({force:true});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actResetHeroicAction(){
 if(!game.user.isGM)return;
 try{
  await resetHeroicActionSession();
  ui.notifications.info('Ação Heróica da sessão reiniciada.');
  await this.render({force:true});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actRollSocialYinYang(event,target){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const actionId=target.dataset.socialAction;
  const def=YIN_YANG_ACTIONS.find(a=>a.id===actionId);
  if(!def)return;
  if(def.attrs.length===1&&def.polarity!=='both'){
   await rollSocialYinYangAction(this.actor,actionId);
   return;
  }
  const attrOpts=def.attrs.map(k=>`<option value="${k}">${k.toUpperCase()}</option>`).join('');
  const polHtml=def.polarity==='both'
   ?'<label>Polaridade<select name="polarity"><option value="yin">Yin</option><option value="yang">Yang</option></select></label>'
   :'';
  const picked=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:def.name+' · Yin e Yang'},
   content:`<p><small>${escapeHtml(def.hint)}</small></p>${polHtml}<label>Atributo<select name="attrKey">${attrOpts}</select></label><label>Ajuste<input name="adjustment" type="number" step="1" value="0"></label><label>Dificuldade (opcional)<input name="dc" type="number" step="1" placeholder="—"></label>`,
   ok:{label:'Rolar',callback:(_e,b)=>{
    const f=b.form.elements;
    const rawDc=f.dc.value.trim();
    return {polarity:f.polarity?.value??null,attrKey:f.attrKey.value,adjustment:Number(f.adjustment.value)||0,dc:rawDc===''?null:Number(rawDc)};
   }}
  }).catch(()=>null);
  if(!picked)return;
  await rollSocialYinYangAction(this.actor,actionId,picked);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actAddHeroicFlaw(){
 if(!game.user.isGM||!this.isEditable)return;
 try{
  await this.submit();
  const res=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Registrar Desvantagem Heróica (+2 PP)'},
   content:'<label>Nome da desvantagem<input name="name" required placeholder="Ex.: Código de Honra, Fobia, Rancor"></label><label>Descrição (opcional)<input name="desc"></label>',
   ok:{label:'Conceder +2 PP',callback:(_e,b)=>({name:b.form.elements.name.value,desc:b.form.elements.desc.value})}
  }).catch(()=>null);
  if(!res)return;
  const grant=heroicFlawGrant(res.name,res.desc);
  await this.actor.update({'system.budgets.grants':[...(this.actor.system.budgets?.grants??[]),grant]});
  ui.notifications.info('Desvantagem Heróica registrada (+2 PP).');
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actSetHachimonGate(event,target){
 if(!this.isEditable)return;
 try{await this.submit();await setHachimonGate(this.actor,Number(target.dataset.gate??0));}
 catch(e){ui.notifications.warn(e.message);}
}

export async function actToggleSageMode(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const active=Boolean(advancedTransformState(this.actor).senjutsu?.active);
  await toggleSageMode(this.actor,{activate:!active});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actSetSenninkaStage(event,target){
 if(!this.isEditable)return;
 try{await this.submit();await setSenninkaStage(this.actor,target.dataset.stage??'');}
 catch(e){ui.notifications.warn(e.message);}
}

export async function actSetJuuinkaStage(event,target){
 if(!this.isEditable)return;
 try{await this.submit();await setJuuinkaStage(this.actor,target.dataset.stage??'');}
 catch(e){ui.notifications.warn(e.message);}
}

export async function actByakugouStore(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const amt=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Byakugou · Armazenar Chakra'},
   content:`<p>Chakra atual: <strong>${this.actor.system.resources?.chakra?.value??0}</strong></p><label>Quantidade a armazenar<input name="amount" type="number" min="1" step="1" value="5" autofocus></label>`,
   ok:{label:'Armazenar',callback:(_e,b)=>Number(b.form.elements.amount.value)}
  }).catch(()=>null);
  if(!amt)return;
  await storeByakugouChakra(this.actor,amt);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actByakugouRelease(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const st=byakugouState(this.actor);
  await releaseByakugouSeal(this.actor,{release:!st.released,regenPerTurn:st.regenPerTurn||10});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actByakugouTick(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const res=await tickByakugouRegen(this.actor);
  ui.notifications.info(res.healed>0?`Byakugou regenerou +${res.healed} Vit.`:'Vitalidade já está completa ou reserva esgotada.');
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actUseRinneganPath(event,target){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const pathId=target.dataset.pathId;
  let absorbAmount=0;
  if(pathId==='preta'){
   const val=await DialogV2.prompt({
    classes:['sns-editor-dialog'],
    window:{title:'Caminho Preta · Absorver Chakra'},
    content:'<label>Chakra absorvido da técnica<input name="absorb" type="number" min="0" step="1" value="0" autofocus></label>',
    ok:{label:'Usar Caminho Preta',callback:(_e,b)=>Number(b.form.elements.absorb.value)||0}
   }).catch(()=>null);
   if(val===null)return;
   absorbAmount=val;
  }
  await useRinneganPath(this.actor,pathId,{absorbAmount});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actTickRinneganCooldown(){
 if(!this.isEditable)return;
 try{await this.submit();await tickRinneganCooldown(this.actor);}
 catch(e){ui.notifications.warn(e.message);}
}

export async function actCoatWeaponPoison(event,target){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const weaponId=target.dataset.itemId;
  const poisons=this.actor.items.filter(i=>i.type==='consumable'&&(i.system?.contentId?.includes('veneno')||i.system?.tags?.some(t=>/veneno|toxina/i.test(t))||/veneno|toxina/i.test(i.name))&&Number(i.system?.quantity??0)>0);
  if(!poisons.length)return ui.notifications.warn('Nenhum veneno disponível no inventário.');
  const opts=poisons.map(p=>`<option value="${p.id}">${escapeHtml(p.name)} (×${p.system.quantity})</option>`).join('');
  const poisonId=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Revestir com Veneno'},
   content:`<label>Veneno do inventário<select name="poisonId">${opts}</select></label>`,
   ok:{label:'Aplicar na arma',callback:(_e,b)=>b.form.elements.poisonId.value}
  }).catch(()=>null);
  if(!poisonId)return;
  const coated=await coatWeaponWithPoison(this.actor,weaponId,poisonId);
  ui.notifications.info(`Aplicado: ${coated.poisonName} (${coated.charges} carga(s), Dif ${coated.dc}).`);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actConsumePoisonCharge(event,target){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const weapon=this.actor.items.get(target.dataset.itemId);
  if(!weapon)return;
  const res=await consumeWeaponPoisonCharge(weapon);
  if(res)ui.notifications.info(`Veneno ${res.poisonName}: ${res.remaining} carga(s) restante(s).`);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actAdministerAntidote(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const antidotes=this.actor.items.filter(i=>i.type==='consumable'&&/ant[ií]doto/i.test(i.name)&&Number(i.system?.quantity??0)>0);
  const antOpts=['<option value="">Sem item (+0)</option>',...antidotes.map(a=>`<option value="${a.id}">${escapeHtml(a.name)} (+2 · ×${a.system.quantity})</option>`)].join('');
  const targetToken=Array.from(game.user.targets??[])[0]?.actor??this.actor;
  const res=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Administrar Antídoto'},
   content:`<p>Alvo: <strong>${escapeHtml(targetToken.name)}</strong></p><label>Dificuldade do veneno<input name="dc" type="number" min="1" step="1" value="14"></label><label>Antídoto do inventário<select name="antidoteId">${antOpts}</select></label>`,
   ok:{label:'Rolar Antídoto',callback:(_e,b)=>({dc:Number(b.form.elements.dc.value)||14,antidoteId:b.form.elements.antidoteId.value})}
  }).catch(()=>null);
  if(!res)return;
  const antItem=res.antidoteId?this.actor.items.get(res.antidoteId):null;
  await administerAntidote(this.actor,targetToken,{poisonDc:res.dc,antidoteItem:antItem});
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actCoupleExplosiveTag(event,target){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const weaponId=target.dataset.itemId;
  const tags=this.actor.items.filter(i=>/papel bomba|tarja explosiva|kibaku/i.test(i.name)&&Number(i.system?.quantity??0)>0);
  if(!tags.length)return ui.notifications.warn('Nenhum Papel Bomba disponível no inventário.');
  const opts=tags.map(t=>`<option value="${t.id}">${escapeHtml(t.name)} (×${t.system.quantity})</option>`).join('');
  const tagId=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Acoplar Papel Bomba (Ação Parcial)'},
   content:`<label>Papel Bomba<select name="tagId">${opts}</select></label>`,
   ok:{label:'Acoplar',callback:(_e,b)=>b.form.elements.tagId.value}
  }).catch(()=>null);
  if(!tagId)return;
  await coupleExplosiveTagToKunai(this.actor,weaponId,tagId);
 }catch(e){ui.notifications.warn(e.message);}
}

export async function actOpenTacticalTools(){
 if(!this.isEditable)return;
 try{
  await this.submit();
  const shields=this.actor.items.filter(i=>i.type==='shield');
  const weapons=this.actor.items.filter(i=>i.type==='weapon');
  const elements=['Katon','Fuuton','Raiton','Doton','Suiton'];
  const elOpts=elements.map(e=>`<option value="${e.toLowerCase()}">${e}</option>`).join('');
  const shOpts=shields.map(s=>`<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  const wpOpts=weapons.map(w=>`<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  const choice=await DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Ferramentas Táticas SNS'},
   content:`
    <label>Ferramenta<select name="tool">
      <option value="clash">Confronto Elemental</option>
      <option value="combo">Combo Elemental</option>
      ${shields.length?'<option value="shield">Conferir Bloqueio com Escudo</option>':''}
      ${weapons.length?'<option value="reload">Recarregar Arma de Fogo</option>':''}
    </select></label>
    <label>Elemento A<select name="elA">${elOpts}</select></label>
    <label>Elemento B<select name="elB">${elOpts}</select></label>
    ${shields.length?`<label>Escudo<select name="shieldId">${shOpts}</select></label>`:''}
    ${weapons.length?`<label>Arma<select name="weaponId">${wpOpts}</select></label>`:''}
   `,
   ok:{label:'Executar',callback:(_e,b)=>{
    const f=b.form.elements;
    return {tool:f.tool.value,elA:f.elA.value,elB:f.elB.value,shieldId:f.shieldId?.value??'',weaponId:f.weaponId?.value??''};
   }}
  }).catch(()=>null);
  if(!choice)return;
  if(choice.tool==='clash'){
   const res=resolveElementalClash(choice.elA,choice.elB);
   ui.notifications.info(res.note);
  }else if(choice.tool==='combo'){
   const res=resolveElementalCombo(choice.elA,choice.elB);
   ui.notifications.info(res.note);
  }else if(choice.tool==='shield'){
   const sh=this.actor.items.get(choice.shieldId);
   const res=shieldBlockCheck(this.actor,sh);
   ui.notifications.info(`${sh.name}: Dureza ${res.hardness}, Absorção ${res.absorption}. ${res.requirementNote}`);
  }else if(choice.tool==='reload'){
   const res=await reloadFirearm(this.actor,choice.weaponId);
   ui.notifications.info(`Arma recarregada (${res.loaded} munições).`);
  }
 }catch(e){ui.notifications.warn(e.message);}
}

export const OPTIONAL_SHEET_ACTIONS=Object.freeze({
 sceneRecovery:actSceneRecovery,
 declareHeroicAction:actDeclareHeroicAction,
 resetHeroicAction:actResetHeroicAction,
 rollSocialYinYang:actRollSocialYinYang,
 addHeroicFlaw:actAddHeroicFlaw,
 setHachimonGate:actSetHachimonGate,
 toggleSageMode:actToggleSageMode,
 setSenninkaStage:actSetSenninkaStage,
 setJuuinkaStage:actSetJuuinkaStage,
 byakugouStore:actByakugouStore,
 byakugouRelease:actByakugouRelease,
 byakugouTick:actByakugouTick,
 useRinneganPath:actUseRinneganPath,
 tickRinneganCooldown:actTickRinneganCooldown,
 coatWeaponPoison:actCoatWeaponPoison,
 consumePoisonCharge:actConsumePoisonCharge,
 administerAntidote:actAdministerAntidote,
 coupleExplosiveTag:actCoupleExplosiveTag,
 openTacticalTools:actOpenTacticalTools
});
