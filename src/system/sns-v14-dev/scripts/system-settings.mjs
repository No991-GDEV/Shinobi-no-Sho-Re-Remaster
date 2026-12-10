import {SnsHandlebarsApplicationMixin} from './view-state.mjs';
import {OPTIONAL_SOURCES,sourceEnabled,optionalPackOwnership} from '../data/optional-sources.mjs';
import {OPTIONAL_RULE_GROUPS,OPTIONAL_RULES,ACCELERATED_RECOVERY_PROFILES,ruleEnabled,ruleValue,detectRuleConflicts} from '../data/optional-rules.mjs';
import {isProcessor} from './processor-authority.mjs';
import {CURRENT_SCHEMA_VERSION,runWorldMigrations} from './module/migration/runner.mjs';
import {V2_MODES,V2_COUNTRIES,getClientV2Prefs,setClientV2Prefs} from './v2/theme.mjs';
import {applyV2GlobalChrome,rerenderOpenV2Sheets} from './v2/chrome.mjs';

const ns='sns-v14-dev';

export class SnsSystemSettings extends SnsHandlebarsApplicationMixin(foundry.applications.api.ApplicationV2){
 static DEFAULT_OPTIONS={
  tag:'form',
  classes:['sns-editor-dialog','sns-system-settings'],
  position:{width:720,height:'auto'},
  window:{title:'Configurações do sistema',resizable:true},
  form:{handler:SnsSystemSettings.save,closeOnSubmit:false},
  actions:{
   runWorldMigration:SnsSystemSettings.runWorldMigration,
   resetBasicDefaults:SnsSystemSettings.resetBasicDefaults
  }
 };
 static PARTS={settings:{template:'systems/sns-v14-dev/templates/system-settings.hbs',scrollable:['']}};

 async _prepareContext(){
  const defenseFlowMode=(()=>{try{return game.settings.get(ns,'defenseFlowMode');}catch{return 'pre-roll';}})();
  const worldSchemaVersion=(()=>{try{return Number(game.settings.get(ns,'worldSchemaVersion')??0)||0;}catch{return 0;}})();
  const acceleratedProfile=ruleValue('acceleratedRecoveryProfile','2nc');
  const ruleValues={};
  for(const rule of OPTIONAL_RULES)ruleValues[rule.key]=ruleEnabled(rule.key);
  const ruleGroups=OPTIONAL_RULE_GROUPS.map(group=>({
   ...group,
   open:group.id==='gas',
   rules:OPTIONAL_RULES.filter(r=>r.group===group.id).map(r=>({
    ...r,
    enabled:ruleValues[r.key],
    hasAcceleratedSelect:r.key==='ruleAcceleratedRecovery'
   }))
  }));
  const conflicts=detectRuleConflicts(ruleValues);
  return {
   customEyes:game.settings.get(ns,'legadoCustomEyes'),
   isGM:game.user.isGM,
   sources:OPTIONAL_SOURCES.map(s=>({...s,enabled:sourceEnabled(s.id)})),
   ruleGroups,
   conflicts,
   acceleratedProfiles:ACCELERATED_RECOVERY_PROFILES.map(p=>({...p,selected:p.id===acceleratedProfile})),
   gobi:game.settings.get(ns,'gobiVaporRevision'),
   showPartyStats:game.settings.get(ns,'showPartyStats')!==false,
   animation:game.settings.get(ns,'vitalityAnimation'),
   dialogs:game.user.getFlag(ns,'showCheckDialogs')!==false,
   v2Prefs:getClientV2Prefs(),
   v2GlobalChromeDefault:(()=>{try{return game.settings.get(ns,'v2GlobalChromeDefault')===true;}catch{return false;}})(),
   v2Modes:Object.values(V2_MODES).map(m=>({...m,selected:m.id===getClientV2Prefs().mode})),
   v2Countries:Object.values(V2_COUNTRIES).map(c=>({...c,selected:c.id===getClientV2Prefs().country})),
   worldSchemaVersion,
   currentSchemaVersion:CURRENT_SCHEMA_VERSION,
   migrationPending:worldSchemaVersion<CURRENT_SCHEMA_VERSION,
   defenseFlowModes:[
    {value:'pre-roll',label:'Pré-rolagem (regra do livro)',selected:defenseFlowMode!=='post-roll'},
    {value:'post-roll',label:'Pós-rolagem ágil (estilo PF2e)',selected:defenseFlowMode==='post-roll'}
   ]
  };
 }

 static async runWorldMigration(){
  if(!game.user.isGM)return ui.notifications.warn('Apenas o mestre pode migrar o mundo.');
  const report=await runWorldMigrations({force:true});
  ui.notifications.info(`Migração concluída (v${report.toVersion}): ${report.actorsUpdated} fichas, ${report.itemsUpdated} itens, ${report.tokensUpdated} tokens.`);
  await this.render({force:true});
 }

 static async resetBasicDefaults(){
  if(!game.user.isGM)return ui.notifications.warn('Apenas o mestre pode restaurar padrões do mundo.');
  let reload=false;
  for(const source of OPTIONAL_SOURCES){
   if(sourceEnabled(source.id)!==source.default){
    await game.settings.set(ns,source.key,source.default);
    reload=true;
   }
  }
  for(const rule of OPTIONAL_RULES){
   if(ruleEnabled(rule.key)!==rule.default){
    await game.settings.set(ns,rule.key,rule.default);
    if(rule.requiresReload)reload=true;
   }
  }
  if(ruleValue('acceleratedRecoveryProfile','2nc')!=='2nc')await game.settings.set(ns,'acceleratedRecoveryProfile','2nc');
  if(game.settings.get(ns,'legadoCustomEyes')){await game.settings.set(ns,'legadoCustomEyes',false);reload=true;}
  if(game.settings.get(ns,'gobiVaporRevision')){await game.settings.set(ns,'gobiVaporRevision',false);reload=true;}
  if(game.settings.get(ns,'defenseFlowMode')!=='pre-roll')await game.settings.set(ns,'defenseFlowMode','pre-roll');
  await reconcileOptionalPacks();
  if(reload)await foundry.applications.settings.SettingsConfig.reloadConfirm({world:true});
  else{
   ui.notifications.info('Padrões do Livro Básico 4.1b restaurados.');
   await this.render({force:true});
  }
 }

 static async save(event,form){
  const value=name=>form.elements.namedItem(name)?.checked===true;
  let reload=false;
  if(game.user.isGM){
   for(const source of OPTIONAL_SOURCES){
    const next=value(source.key);
    if(next!==sourceEnabled(source.id)){await game.settings.set(ns,source.key,next);reload=true;}
   }
   for(const rule of OPTIONAL_RULES){
    const el=form.elements.namedItem(rule.key);
    if(!el)continue;
    const next=el.checked===true;
    if(next!==ruleEnabled(rule.key)){
     await game.settings.set(ns,rule.key,next);
     if(rule.requiresReload)reload=true;
    }
   }
   const accel=form.elements.namedItem('acceleratedRecoveryProfile')?.value;
   if(ACCELERATED_RECOVERY_PROFILES.some(p=>p.id===accel)&&accel!==ruleValue('acceleratedRecoveryProfile','2nc')){
    await game.settings.set(ns,'acceleratedRecoveryProfile',accel);
   }
   if(value('legadoCustomEyes')!==game.settings.get(ns,'legadoCustomEyes')){await game.settings.set(ns,'legadoCustomEyes',value('legadoCustomEyes'));reload=true;}
   if(value('gobiVaporRevision')!==game.settings.get(ns,'gobiVaporRevision')){await game.settings.set(ns,'gobiVaporRevision',value('gobiVaporRevision'));reload=true;}
   if(value('showPartyStats')!==(game.settings.get(ns,'showPartyStats')!==false))await game.settings.set(ns,'showPartyStats',value('showPartyStats'));
   const flow=form.elements.namedItem('defenseFlowMode')?.value;
   if(['pre-roll','post-roll'].includes(flow)&&flow!==game.settings.get(ns,'defenseFlowMode'))await game.settings.set(ns,'defenseFlowMode',flow);
   if(form.elements.namedItem('v2GlobalChromeDefault')&&value('v2GlobalChromeDefault')!==(game.settings.get(ns,'v2GlobalChromeDefault')===true))await game.settings.set(ns,'v2GlobalChromeDefault',value('v2GlobalChromeDefault'));
  }
  await game.settings.set(ns,'vitalityAnimation',value('vitalityAnimation'));
  if(value('showCheckDialogs')!==(game.user.getFlag(ns,'showCheckDialogs')!==false))await game.user.setFlag(ns,'showCheckDialogs',value('showCheckDialogs'));
  const v2Mode=form.elements.namedItem('v2ThemeMode')?.value;
  const v2Country=form.elements.namedItem('v2ThemeCountry')?.value;
  const v2Global=form.elements.namedItem('v2GlobalChrome')?.checked===true;
  await setClientV2Prefs({mode:v2Mode,country:v2Country,globalChrome:v2Global});
  applyV2GlobalChrome();
  rerenderOpenV2Sheets();
  if(game.user.isGM)await reconcileOptionalPacks();
  await this.close();
  if(reload)await foundry.applications.settings.SettingsConfig.reloadConfirm({world:true});
  else ui.notifications.info('Configurações salvas.');
 }
}

export async function reconcileOptionalPacks(){
 if(!isProcessor())return;
 const saved=game.settings.get('core','compendiumConfiguration')??{};
 for(const source of OPTIONAL_SOURCES){
  const desired=optionalPackOwnership(sourceEnabled(source.id),source);
  for(const packId of [source.pack,...(source.legacyPacks??[])]){
   const pack=game.packs.get(packId);if(!pack)continue;
   const current=saved[packId]?.ownership??pack.metadata.ownership;
   if(JSON.stringify(current)!==JSON.stringify(desired))await pack.configure({ownership:desired,locked:true});
  }
 }
}

export function hideDisabledSourcePacks(app){
 const root=app.element;if(!root)return;
 for(const node of root.querySelectorAll('[data-pack],[data-pack-id],[data-entry-id]')){
  const id=node.dataset.pack??node.dataset.packId??node.dataset.entryId;
  const source=OPTIONAL_SOURCES.find(s=>s.pack===id||s.legacyPacks?.includes(id));
  if(source)node.hidden=!sourceEnabled(source.id);
 }
}

export function installSystemSettingsHooks(){
 Hooks.once('init',()=>{
  game.settings.registerMenu(ns,'settingsPanel',{name:'Configurações do sistema',label:'Abrir configurações',hint:'Fontes opcionais, regras da mesa e preferências de interface.',icon:'fa-solid fa-sliders',type:SnsSystemSettings,restricted:false});
  for(const s of OPTIONAL_SOURCES){
   game.settings.register(ns,s.key,{name:s.label,hint:s.hint,scope:'world',config:true,type:Boolean,default:s.default,requiresReload:true});
  }
  for(const rule of OPTIONAL_RULES){
   game.settings.register(ns,rule.key,{name:rule.label,hint:rule.hint,scope:'world',config:false,type:Boolean,default:rule.default,requiresReload:Boolean(rule.requiresReload)});
  }
  game.settings.register(ns,'acceleratedRecoveryProfile',{
   name:'Perfil da Recuperação Acelerada',
   hint:'Fórmula usada quando Recuperação Acelerada por Cena estiver ativa.',
   scope:'world',config:false,type:String,
   choices:Object.fromEntries(ACCELERATED_RECOVERY_PROFILES.map(p=>[p.id,p.label])),
   default:'2nc'
  });
  game.settings.register(ns,'heroicActionSessionState',{
   name:'Estado de Ação Heróica na sessão',
   scope:'world',config:false,type:Object,
   default:{used:false,byActorUuid:'',byUserId:'',byName:'',at:''}
  });
  game.settings.register(ns,'legadoCustomEyes',{name:'Legado: par de olhos customizado',hint:'Permite escolher as técnicas de cada olho individualmente. Regra opcional do Legado, desativada por padrão.',scope:'world',config:true,type:Boolean,default:false,requiresReload:true});
  game.settings.register(ns,'gobiVaporRevision',{name:'Gobi: Aceleração-Vapor revisada',hint:'AGI +1/+2/+3 nos níveis 6/7/8. Desativada: regra original do Livro de Hijutsus.',scope:'world',config:true,type:Boolean,default:false,requiresReload:true});
  game.settings.register(ns,'defenseFlowMode',{name:'Fluxo de defesa em ataques',hint:'Pré-rolagem (SNS): declara defesa antes do dado. Pós-rolagem (PF2e): rola direto contra Esquiva fixa e oferece reações no card.',scope:'world',config:true,type:String,choices:{'pre-roll':'Pré-rolagem (regra do livro)','post-roll':'Pós-rolagem ágil (estilo PF2e)'},default:'pre-roll'});
  game.settings.register(ns,'vitalityAnimation',{name:'Números de dano e cura nos tokens',hint:'Mostra a variação de Vitalidade sobre os tokens visíveis. Preferência deste navegador.',scope:'client',config:true,type:Boolean,default:true});
  game.settings.register(ns,'v2ThemeMode',{name:'Ficha V2 · Aparência',hint:'Modo claro (pergaminho) ou escuro (tinta noturna) para este navegador.',scope:'client',config:true,type:String,choices:Object.fromEntries(Object.values(V2_MODES).map(m=>[m.id,m.label])),default:'light',onChange:()=>{applyV2GlobalChrome();rerenderOpenV2Sheets();}});
  game.settings.register(ns,'v2ThemeCountry',{name:'Ficha V2 · País / Vila',hint:'Paleta regional das fichas V2 neste navegador (ou automático pela vila de origem).',scope:'client',config:true,type:String,choices:Object.fromEntries(Object.values(V2_COUNTRIES).map(c=>[c.id,c.label])),default:'auto',onChange:()=>{applyV2GlobalChrome();rerenderOpenV2Sheets();}});
  game.settings.register(ns,'v2GlobalChromeDefault',{name:'Tema Shinobi no Foundry (padrão do mundo)',hint:'Ativa por padrão o tema Shinobi completo (chat, rolagens, sidebar, hotbar e janelas) para quem ainda não definiu preferência local.',scope:'world',config:true,type:Boolean,default:false,onChange:()=>{applyV2GlobalChrome();rerenderOpenV2Sheets();}});
  game.settings.register(ns,'v2GlobalChromeExplicit',{name:'Preferência local explícita do tema global V2',scope:'client',config:false,type:Boolean,default:false});
  game.settings.register(ns,'v2GlobalChrome',{name:'Tema Shinobi no Foundry (diálogos, chat, rolagens e HUD)',hint:'Estende o estilo Shinobi da Ficha V2 para todo o Foundry (chat, rolagens hanko, sidebar, hotbar, controles, diálogos e HUD) neste navegador.',scope:'client',config:true,type:Boolean,default:false,onChange:()=>{applyV2GlobalChrome();rerenderOpenV2Sheets();}});
 });
 Hooks.on('snsProcessorReady',()=>reconcileOptionalPacks().catch(console.error));
 Hooks.on('renderCompendiumDirectory',hideDisabledSourcePacks);
}
