import {SnsHandlebarsApplicationMixin} from './view-state.mjs';
import {OPTIONAL_SOURCES,sourceEnabled,optionalPackOwnership} from '../data/optional-sources.mjs';
import {isProcessor} from './processor-authority.mjs';
import {CURRENT_SCHEMA_VERSION,runWorldMigrations} from './module/migration/runner.mjs';
const ns='sns-v14-dev';
export class SnsSystemSettings extends SnsHandlebarsApplicationMixin(foundry.applications.api.ApplicationV2){
 static DEFAULT_OPTIONS={tag:'form',classes:['sns-editor-dialog','sns-system-settings'],position:{width:650,height:'auto'},window:{title:'Configurações do sistema',resizable:true},form:{handler:SnsSystemSettings.save,closeOnSubmit:false},actions:{runWorldMigration:SnsSystemSettings.runWorldMigration}};
 static PARTS={settings:{template:'systems/sns-v14-dev/templates/system-settings.hbs',scrollable:['']}};
 async _prepareContext(){
  const defenseFlowMode=(()=>{try{return game.settings.get(ns,'defenseFlowMode');}catch{return 'pre-roll';}})();
  const worldSchemaVersion=(()=>{try{return Number(game.settings.get(ns,'worldSchemaVersion')??0)||0;}catch{return 0;}})();
  return {
   customEyes:game.settings.get(ns,'legadoCustomEyes'),isGM:game.user.isGM,sources:OPTIONAL_SOURCES.map(s=>({...s,enabled:sourceEnabled(s.id)})),gobi:game.settings.get(ns,'gobiVaporRevision'),showPartyStats:game.settings.get(ns,'showPartyStats')!==false,animation:game.settings.get(ns,'vitalityAnimation'),dialogs:game.user.getFlag(ns,'showCheckDialogs')!==false,
   worldSchemaVersion,currentSchemaVersion:CURRENT_SCHEMA_VERSION,migrationPending:worldSchemaVersion<CURRENT_SCHEMA_VERSION,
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
 static async save(event,form){
  const value=name=>form.elements.namedItem(name)?.checked===true;
  let reload=false;
  if(game.user.isGM){for(const source of OPTIONAL_SOURCES){const next=value(source.key);if(next!==sourceEnabled(source.id)){await game.settings.set(ns,source.key,next);reload=true;}}
   if(value('legadoCustomEyes')!==game.settings.get(ns,'legadoCustomEyes')){await game.settings.set(ns,'legadoCustomEyes',value('legadoCustomEyes'));reload=true;}
   if(value('gobiVaporRevision')!==game.settings.get(ns,'gobiVaporRevision')){await game.settings.set(ns,'gobiVaporRevision',value('gobiVaporRevision'));reload=true;}
   if(value('showPartyStats')!==(game.settings.get(ns,'showPartyStats')!==false))await game.settings.set(ns,'showPartyStats',value('showPartyStats'));
   const flow=form.elements.namedItem('defenseFlowMode')?.value;if(['pre-roll','post-roll'].includes(flow)&&flow!==game.settings.get(ns,'defenseFlowMode'))await game.settings.set(ns,'defenseFlowMode',flow);
  }
  await game.settings.set(ns,'vitalityAnimation',value('vitalityAnimation'));
  if(value('showCheckDialogs')!==(game.user.getFlag(ns,'showCheckDialogs')!==false))await game.user.setFlag(ns,'showCheckDialogs',value('showCheckDialogs'));
  if(game.user.isGM)await reconcileOptionalPacks();
  await this.close();if(reload)await foundry.applications.settings.SettingsConfig.reloadConfirm({world:true});else ui.notifications.info('Configurações salvas.');
 }
}
export async function reconcileOptionalPacks(){
 if(!isProcessor())return;
 const saved=game.settings.get('core','compendiumConfiguration')??{};
 for(const source of OPTIONAL_SOURCES){
  const desired=optionalPackOwnership(sourceEnabled(source.id));
  for(const packId of [source.pack,...(source.legacyPacks??[])]){
   const pack=game.packs.get(packId);if(!pack)continue;
   const current=saved[packId]?.ownership??pack.metadata.ownership;
   if(JSON.stringify(current)!==JSON.stringify(desired))await pack.configure({ownership:desired,locked:true});
  }
 }
}
export function hideDisabledSourcePacks(app){
 const root=app.element;if(!root)return;
 for(const node of root.querySelectorAll('[data-pack],[data-pack-id],[data-entry-id]')){const id=node.dataset.pack??node.dataset.packId??node.dataset.entryId,source=OPTIONAL_SOURCES.find(s=>s.pack===id||s.legacyPacks?.includes(id));if(source)node.hidden=!sourceEnabled(source.id);}
}
export function installSystemSettingsHooks(){
 Hooks.once('init',()=>{
  game.settings.registerMenu(ns,'settingsPanel',{name:'Configurações do sistema',label:'Abrir configurações',hint:'Fontes opcionais, regras da mesa e preferências de interface.',icon:'fa-solid fa-sliders',type:SnsSystemSettings,restricted:false});
  for(const s of OPTIONAL_SOURCES)game.settings.register(ns,s.key,{name:s.label,hint:s.hint,scope:'world',config:true,type:Boolean,default:s.default,requiresReload:true});
  game.settings.register(ns,'legadoCustomEyes',{name:'Legado: par de olhos customizado',hint:'Permite escolher as técnicas de cada olho individualmente. Regra opcional do Legado, desativada por padrão.',scope:'world',config:true,type:Boolean,default:false,requiresReload:true});
  game.settings.register(ns,'gobiVaporRevision',{name:'Gobi: Aceleração-Vapor revisada',hint:'AGI +1/+2/+3 nos níveis 6/7/8. Desativada: regra original do Livro de Hijutsus.',scope:'world',config:true,type:Boolean,default:false,requiresReload:true});
  game.settings.register(ns,'defenseFlowMode',{name:'Fluxo de defesa em ataques',hint:'Pré-rolagem (SNS): declara defesa antes do dado. Pós-rolagem (PF2e): rola direto contra Esquiva fixa e oferece reações no card.',scope:'world',config:true,type:String,choices:{'pre-roll':'Pré-rolagem (regra do livro)','post-roll':'Pós-rolagem ágil (estilo PF2e)'},default:'pre-roll'});
  game.settings.register(ns,'vitalityAnimation',{name:'Números de dano e cura nos tokens',hint:'Mostra a variação de Vitalidade sobre os tokens visíveis. Preferência deste navegador.',scope:'client',config:true,type:Boolean,default:true});
 });
 Hooks.on('snsProcessorReady',()=>reconcileOptionalPacks().catch(console.error));
 Hooks.on('renderCompendiumDirectory',hideDisabledSourcePacks);
}
