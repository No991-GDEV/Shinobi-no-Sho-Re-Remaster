import {rollWithLegado} from './legado-fortune.mjs';
import {resolveInitialRollMode,rollMessageMode} from './message-mode.mjs';
import {SnsCheck} from './module/system/check/check.mjs';
import {prepareAttackDefense} from './module/system/action/defense-flow.mjs';
import {applySyntheticsToDamageProfile} from './module/system/action/strike.mjs';
import {configureLegado,legadoControl} from './legado-ui.mjs';
import {legadoView} from './legado-ui.mjs';
import {SnsActorDefenseEditor,editActorSize} from './actor-defense-editor.mjs';
import {npcFixedDefenseKey} from './npc-generator-defense.mjs';
import {fixedDefensePrecision} from './defense-context.mjs';
import {actorDefenseView} from './actor-defenses.mjs';
import {environmentAction} from './environment-ui.mjs';
import {kuchiyoseLink,summonUseProblem} from './kuchiyose-core.mjs';
import {isPartyActor,isManagedParty,isPartyStatsVisible} from './party-core.mjs';
import {companionLinkView,changeCompanionMaster,changeCompanionOrigin,SnsKuchiyoseBuilder} from './kuchiyose-ui.mjs';
import {choosePartyMember,changePartyMembers,deleteParty,togglePartyVisibility,clearPartyActivities,restParty,promptPartyCheck,distributePartyRyo,transferPartyItem,rollActorCheckDirect} from './party-service.mjs';
import {canControlTransformation} from './transformation-core.mjs';
import {illusionAction} from './magen-ui.mjs';
import {illusionActionBlock} from './magen-core.mjs';
import {syncInitiativeToCombat} from './combat.mjs';
import {recordedAttributeView,recordedTransformationRows,recordedMovement,attributeEffect} from './transformation-core.mjs';
import {characteristicEffects} from './characteristic-effects.mjs';
import {transformationView} from './transformation-service.mjs';
import {transformationMode,configureTransformation,transformationTechnique,transformationDomain,transformationRest,transformationManualTurn} from './transformation-ui.mjs';
import {declareDefenses} from './defense-workflow.mjs';
import {conditionEffects,conditionPenalty,conditionMovement,conditionHaste} from './condition-effects.mjs';
import {promptCondition,endCondition} from './condition-application.mjs';
import {SnsHandlebarsApplicationMixin} from './view-state.mjs';
import {copyDroppedCanonicalChoice} from './canonical-dialog.mjs';
import {copyDroppedPower} from './item-drop.mjs';
import {virtualRecordedSkills} from './advanced-core.mjs';
import {recordedSkills} from './recorded-skills.mjs';
import {SnsRecordedSkillsEditor} from './recorded-skills-editor.mjs';
import {editPrerequisiteData} from './prerequisite-data.mjs';
import {weaponChecks,weaponCheckComponents} from './weapon-checks.mjs';
import {itemPresentation} from './item-view.mjs';
import {groupPowers} from './power-groups.mjs';
import {specialResourceView} from './special-resources.mjs';
import {activeAptitudeView} from './active-aptitudes.mjs';
import {temporaryEffects} from './temporary-effects.mjs';
import {mountTraitPicker} from './trait-picker.mjs';
import {ACTOR_PROFILES,normalizeTags} from './sheet-profiles.mjs';
import {ShinobiSheet} from './sheet.mjs';
import {escapeHtml} from './kernel.mjs';
import {checkFlavor,attackTraitLabels} from './chat-card.mjs';
import {SnsCheckDialog} from './check-dialog.mjs';
import {ATTRIBUTES,displayValue} from './kernel.mjs';
import {supportingNavigation,supportingItems,recordedInventory,supportingStatblockView} from './supporting-view.mjs';
import {bindInlineExpansions,bindJutsuFilters,actorRollOptionToggles,parseDeltaInput,resourceMeter} from './module/actor/sheet-enhancements.mjs';
import {toggleActorRollOption} from './module/actor/synthetics.mjs';
import {isPhysicalInventoryItem,transferInventoryItem,purchaseLootItem,lootAllItems,adjustActorRyo,setActorRyo,readActorRyo} from './module/item/inventory-service.mjs';
import {memberView,partyView} from './party-view.mjs';
import {damageSnapshot,weaponDamageProfile,recordedDamageProfile} from './damage-source.mjs';
import {itemCategory} from './sheet-profiles.mjs';
import {ruleEnabled} from '../data/optional-rules.mjs';
import {rollBossRecharges,rollCreatureVitalityFormula} from './boss-recharge.mjs';
import {advancedControlsView} from './advanced-controls-view.mjs';
import {OPTIONAL_SHEET_ACTIONS} from './sheet-optional-actions.mjs';
import {rollGroupStealth} from './group-stealth.mjs';
import {applySceneRecovery} from './rest-service.mjs';
import {rollCollectiveCheck} from './tactical-assist.mjs';
import {payMissionReward,missionRewardTable} from './economy-service.mjs';
import {SKILLS} from './rules.mjs';
const statLabels={cc:'Corpo a corpo',cd:'À distância',esq:'Esquiva',lm:'Ler movimento',initiative:'Iniciativa',movement:'Deslocamento (m)'};
const readShowPartyStats=()=>{try{return globalThis.game?.settings?.get?.('sns-v14-dev','showPartyStats')!==false;}catch{return true;}};
export class SupportingActorSheet extends SnsHandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2){
 get isEditable(){return super.isEditable&&canControlTransformation(this.actor);}
 _getHeaderControls(){
  const controls=super._getHeaderControls();
  if(this.isEditable&&game.user.isGM&&['npc','companion'].includes(this.actor.type))controls.push({action:'damageHistory',icon:'fa-solid fa-clock-rotate-left',label:'Ferramentas de dano'});
  if(this.isEditable&&this.actor.type==='companion')controls.push({action:'restActor',icon:'fa-solid fa-bed',label:'Descanso completo'});
  if(this.isEditable&&game.user.isGM&&this.actor.type==='npc'&&ruleEnabled('featureBestiaryBossMechanics')&&(this.actor.system?.details?.vitalityFormula||this.actor.flags?.['sns-v14-dev']?.vitalityFormula)){
   controls.push({action:'rollCreatureVitality',icon:'fa-solid fa-dice-d8',label:'Rolar Vitalidade'});
  }
  return controls;
 }
 static async rollCreatureVitality(){
  if(!game.user.isGM||!this.isEditable)return;
  try{
   const res=await rollCreatureVitalityFormula(this.actor);
   if(res)ui.notifications.info(`Vitalidade rolada (${res.formula}): ${res.total}`);
  }catch(e){ui.notifications.warn(e.message);}
 }
 static async deleteParty(){return deleteParty(this.actor);}
 static async togglePartyVisibility(){return togglePartyVisibility(this.actor);}
 static async clearAllActivities(){if(this.isEditable)return clearPartyActivities(this.actor);}
 static async restParty(){if(game.user.isGM)return restParty(this.actor);}
 static async promptPartyCheck(){if(game.user.isGM)return promptPartyCheck(this.actor);}
 static async distributeRyo(){if(game.user.isGM)return distributePartyRyo(this.actor);}
 static async partyGroupStealth(){
  if(!game.user.isGM||!isPartyActor(this.actor))return;
  const members=(await Promise.all((this.actor.system?.members??[]).map(u=>fromUuid(u)))).filter(m=>m&&['shinobi','npc','companion'].includes(m.type));
  if(!members.length)return ui.notifications.warn('Vincule integrantes à equipe primeiro.');
  const res=await foundry.applications.api.DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Furtividade em Grupo (GAS)'},
   content:'<label>Dificuldade (Dif)<input name="dc" type="number" step="1" value="14" required></label><label class="craft-checkbox"><input name="hiddenDc" type="checkbox" checked> Ocultar Dif dos jogadores</label>',
   ok:{label:'Rolar Furtividade em Grupo',callback:(_e,b)=>({dc:Number(b.form.elements.dc.value),hiddenDc:!!b.form.elements.hiddenDc.checked})}
  }).catch(()=>null);
  if(!res)return;
  try{await rollGroupStealth(members,res.dc,{hiddenDc:res.hiddenDc});}
  catch(e){ui.notifications.warn(e.message);}
 }
 static async partySceneRecovery(){
  if(!game.user.isGM||!isPartyActor(this.actor))return;
  const members=(await Promise.all((this.actor.system?.members??[]).map(u=>fromUuid(u)))).filter(m=>m&&['shinobi','npc','companion'].includes(m.type));
  if(!members.length)return ui.notifications.warn('Vincule integrantes à equipe primeiro.');
  let count=0;
  for(const m of members){try{await applySceneRecovery(m);count++;}catch(e){ui.notifications.warn(`${m.name}: ${e.message}`);}}
  if(count)ui.notifications.info(`Recuperação de cena aplicada em ${count} integrante(s).`);
 }
 static async partyCollectiveCheck(){
  if(!game.user.isGM||!isPartyActor(this.actor))return;
  const members=(await Promise.all((this.actor.system?.members??[]).map(u=>fromUuid(u)))).filter(m=>m&&['shinobi','npc','companion'].includes(m.type));
  if(!members.length)return ui.notifications.warn('Vincule integrantes à equipe primeiro.');
  const opts=[...SKILLS].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(s=>`<option value="${s.key}">${escapeHtml(s.name)}</option>`).join('');
  const res=await foundry.applications.api.DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Teste Coletivo da Equipe'},
   content:`<label>Perícia<select name="skillKey">${opts}</select></label><label>Dificuldade (Dif)<input name="dc" type="number" step="1" value="12" required></label>`,
   ok:{label:'Rolar Teste Coletivo',callback:(_e,b)=>({skillKey:b.form.elements.skillKey.value,dc:Number(b.form.elements.dc.value)||12})}
  }).catch(()=>null);
  if(!res)return;
  try{await rollCollectiveCheck(members,res.skillKey,res.dc,{label:'Teste Coletivo · '+this.actor.name});}
  catch(e){ui.notifications.warn(e.message);}
 }
 static async partyMissionReward(){
  if(!game.user.isGM||!isPartyActor(this.actor))return;
  const members=(await Promise.all((this.actor.system?.members??[]).map(u=>fromUuid(u)))).filter(m=>m&&m.type==='shinobi');
  if(!members.length)return ui.notifications.warn('Nenhum Shinobi vinculado à equipe para receber recompensa.');
  const table=missionRewardTable();
  const opts=Object.entries(table).map(([k,v])=>`<option value="${k}">${escapeHtml(v.label)} (${v.min}–${v.max} Ryo)</option>`).join('');
  const res=await foundry.applications.api.DialogV2.prompt({
   classes:['sns-editor-dialog'],
   window:{title:'Pagar Recompensa de Missão'},
   content:`<label>Rank da Missão<select name="rank">${opts}</select></label><label>Valor total (opcional, substitui o mínimo do Rank)<input name="amount" type="number" min="0" step="1" placeholder="Padrão do Rank"></label><label>Bônus Livro Bingo (Ryo)<input name="bingo" type="number" min="0" step="1" value="0"></label>`,
   ok:{label:'Pagar Equipe',callback:(_e,b)=>{const f=b.form.elements;const raw=f.amount.value.trim();return {rank:f.rank.value,amount:raw===''?null:Number(raw),bingoBounty:Number(f.bingo.value)||0};}}
  }).catch(()=>null);
  if(!res)return;
  try{
   const paid=await payMissionReward(members,res);
   ui.notifications.info(`Missão Rank ${paid.rank}: ${paid.perActor} Ryo pagos a cada integrante (${paid.recipients}).`);
  }catch(e){ui.notifications.warn(e.message);}
 }
 static async rollMemberCheck(event,target){if(!game.user.isGM)return;const member=await fromUuid(target.dataset.uuid);if(!member)return;try{await rollActorCheckDirect(member,target.dataset.roll,{event});}catch(e){ui.notifications.warn(e.message);}}
 static async buildCompanion(){if(this.isEditable)await new SnsKuchiyoseBuilder(this.actor).render({force:true});}
 static async editDefenses(event,target){if(this.isEditable){await this.submit();await new SnsActorDefenseEditor(this.actor,target.dataset.category).render({force:true});}}
 static async editSize(){if(this.isEditable){await this.submit();await editActorSize(this.actor);}}
 static async editPrerequisites(){if(this.isEditable&&game.user.isGM){await this.submit();await editPrerequisiteData(this.actor);}}
 activeTab='details';
 summaryTab='languages';
 jutsuTab='powers';
 npcEditMode=false;
 constructor(options){super(options);if(this.actor.type==='loot')this.activeTab='inventory';this.memberHook=Hooks.on('updateActor',a=>{if(this.rendered&&(this.actor.type==='party'&&this.actor.system.members.includes(a.uuid)||this.actor.type==='companion'&&kuchiyoseLink(this.actor)?.masterUuid===a.uuid))void this.render({force:true});});}
 async _onClose(options){Hooks.off('updateActor',this.memberHook);return super._onClose(options);}
 static DEFAULT_OPTIONS={classes:['sns-document','sns-support-sheet'],position:{width:760,height:740},window:{resizable:true},form:{submitOnChange:true,closeOnSubmit:false},actions:{toggleNpcEditMode:SupportingActorSheet.toggleNpcEditMode,quickResourceDelta:SupportingActorSheet.quickResourceDelta,rollCreatureVitality:SupportingActorSheet.rollCreatureVitality,blockReaction:ShinobiSheet.blockReaction,configureLegado,legadoControl,editDefenses:SupportingActorSheet.editDefenses,editSize:SupportingActorSheet.editSize,deleteParty:SupportingActorSheet.deleteParty,togglePartyVisibility:SupportingActorSheet.togglePartyVisibility,clearAllActivities:SupportingActorSheet.clearAllActivities,restParty:SupportingActorSheet.restParty,promptPartyCheck:SupportingActorSheet.promptPartyCheck,distributeRyo:SupportingActorSheet.distributeRyo,partyGroupStealth:SupportingActorSheet.partyGroupStealth,partySceneRecovery:SupportingActorSheet.partySceneRecovery,partyCollectiveCheck:SupportingActorSheet.partyCollectiveCheck,partyMissionReward:SupportingActorSheet.partyMissionReward,rollMemberCheck:SupportingActorSheet.rollMemberCheck,buildCompanion:SupportingActorSheet.buildCompanion,restActor:ShinobiSheet.restActor,environmentAction,illusionAction,transformationMode,configureTransformation,transformationTechnique,transformationDomain,transformationRest,transformationManualTurn,sheetDamage:ShinobiSheet.sheetDamage,conditionDuration:ShinobiSheet.conditionDuration,endActorScene:ShinobiSheet.endActorScene,damageHistory:ShinobiSheet.damageHistory,createTemporaryEffect:ShinobiSheet.createTemporaryEffect,applyCondition:ShinobiSheet.applyCondition,sustainSupport:ShinobiSheet.sustainSupport,endCondition:ShinobiSheet.endCondition,editPrerequisites:SupportingActorSheet.editPrerequisites,editChakraBase:SupportingActorSheet.editChakraBase,editFixedDefense:SupportingActorSheet.editFixedDefense,rollAttribute:SupportingActorSheet.rollAttribute,payAptitudeUpkeep:ShinobiSheet.payAptitudeUpkeep,configureActiveAptitude:ShinobiSheet.configureActiveAptitude,toggleActiveAptitude:ShinobiSheet.toggleActiveAptitude,toggleItemActivation:ShinobiSheet.toggleItemActivation,runItemQuickAction:ShinobiSheet.runItemQuickAction,adjustItemCharge:ShinobiSheet.adjustItemCharge,editSpecialResource:ShinobiSheet.editSpecialResource,createGrantedJutsu:ShinobiSheet.createGrantedJutsu,documentTab:SupportingActorSheet.tab,partySummary:SupportingActorSheet.summary,setActivity:SupportingActorSheet.setActivity,clearActivity:SupportingActorSheet.clearActivity,editTags:SupportingActorSheet.editTags,createEntry:ShinobiSheet.createEntry,editEntry:ShinobiSheet.editEntry,browseEntries:ShinobiSheet.browseEntries,removeEntry:ShinobiSheet.removeEntry,toggleEquipped:ShinobiSheet.toggleEquipped,rollStat:SupportingActorSheet.rollStat,editRecordedSkills:SupportingActorSheet.editRecordedSkills,rollRecordedSkill:SupportingActorSheet.rollRecordedSkill,addMember:SupportingActorSheet.addMember,removeMember:SupportingActorSheet.removeMember,openMember:SupportingActorSheet.openMember,configurePower:ShinobiSheet.configurePower,manageJutsus:ShinobiSheet.manageJutsus,learnEffects:ShinobiSheet.learnEffects,buildJutsu:ShinobiSheet.buildJutsu,useJutsu:ShinobiSheet.useJutsu,shareJutsu:ShinobiSheet.shareJutsu,shareItem:ShinobiSheet.shareItem,openActiveAptitudes:ShinobiSheet.openActiveAptitudes,chooseContext:ShinobiSheet.chooseContext,toggleRollOption:SupportingActorSheet.toggleRollOption,toggleLootMode:SupportingActorSheet.toggleLootMode,takeLootItem:SupportingActorSheet.takeLootItem,buyLootItem:SupportingActorSheet.buyLootItem,lootAll:SupportingActorSheet.lootAll,splitLootRyo:SupportingActorSheet.splitLootRyo,addFunds:SupportingActorSheet.addFunds,removeFunds:SupportingActorSheet.removeFunds,editFunds:SupportingActorSheet.editFunds,...OPTIONAL_SHEET_ACTIONS}};
 static PARTS={sheet:{scrollable:["", ".npc-sidebar", ".actor-panels", ".party-sidebar", ".party-main", ".loot-sidebar", ".hazard-sidebar", ".vehicle-sidebar-content", ".party-body>.inventory-panel"],template:'systems/sns-v14-dev/templates/supporting-actor.hbs',templates:['systems/sns-v14-dev/templates/partials/budget-context.hbs','systems/sns-v14-dev/templates/partials/received-effects.hbs','systems/sns-v14-dev/templates/partials/applied-states.hbs','systems/sns-v14-dev/templates/partials/transformations.hbs','systems/sns-v14-dev/templates/partials/advanced-transformations.hbs','systems/sns-v14-dev/templates/partials/active-aptitudes.hbs','systems/sns-v14-dev/templates/partials/basic-reactions.hbs','systems/sns-v14-dev/templates/partials/party.hbs','systems/sns-v14-dev/templates/partials/kuchiyose-link.hbs','systems/sns-v14-dev/templates/tabs/jutsus.hbs']}};
 async close(options={}){if(!options.force&&this.isEditable&&this.element?.isConnected)await this.submit();return super.close(options);}
 static async toggleNpcEditMode(){if(!this.isEditable||!ACTOR_PROFILES[this.actor.type]?.combat)return;if(this.npcEditMode)await this.submit();this.npcEditMode=!this.npcEditMode;await this.render({force:true});}
 static async quickResourceDelta(event,target){if(!this.isEditable)return;const key=target.dataset.resource,delta=Number(target.dataset.delta);if(!['vitality','chakra'].includes(key)||!Number.isFinite(delta)||delta===0)return;await this.submit();const res=this.actor.system.resources?.[key]??{},cur=res.value,max=this.actor.system.resources?.[key]?.max,base=cur===null||cur===undefined?(Number.isFinite(Number(max))?Number(max):0):Number(cur),next=key==='chakra'?Math.max(0,Math.trunc(base+delta)):Math.trunc(base+delta);await this.actor.update({[`system.resources.${key}.value`]:next});}
 async _prepareContext(options){
  const source=this.actor.system.toObject(),profile=ACTOR_PROFILES[this.actor.type];
  const type=this.actor.type,showPartyStats=readShowPartyStats(),partyRestricted=type==='party'&&!isPartyStatsVisible(game.user.isGM,showPartyStats);
  if(partyRestricted&&this.activeTab==='details')this.activeTab='exploration';
  const members=[];for(const uuid of source.members){const doc=await fromUuid(uuid),allowed=doc?.documentName==='Actor'&&doc.testUserPermission(game.user,'OBSERVER');const member=memberView(allowed?doc:null,uuid,{restricted:partyRestricted&&!doc?.isOwner});member.activity=source.activities.find(a=>a.member===uuid);members.push(member);}
  const companionLink=await companionLinkView(this.actor);
  const effects=characteristicEffects(this.actor),transformationAdjustment=key=>recordedTransformationRows([],effects,key,source).reduce((n,r)=>n+r.value,0),dodgePenalty=conditionPenalty(effects,'esq')+transformationAdjustment('esq');
  const nav=supportingNavigation(type,{restricted:partyRestricted}),icons={details:'fa-dharmachakra',actions:'fa-diamond',inventory:'fa-suitcase',notes:'fa-book-open-reader',effects:'fa-person-rays',exploration:'fa-compass'};
  const {actorItemActivations}=await import('./item-automation.mjs');
  const activeAptitudes=activeAptitudeView(this.actor),itemActivations=actorItemActivations(this.actor);
  const presented=this.actor.items.map(itemPresentation);
  const attributes=ATTRIBUTES.map(([key,abbr,label])=>({key,abbr,label,...recordedAttributeView(source.attributes[key],effects,key)}));
  const recordedSkillRows=virtualRecordedSkills(recordedSkills(source),effects).map(row=>({...row,signedPrecision:Number.isInteger(row.precision)?((row.precision+conditionPenalty(effects,'skill:'+row.key)+transformationAdjustment('skill:'+row.key))>=0?'+':'−')+Math.abs(row.precision+conditionPenalty(effects,'skill:'+row.key)+transformationAdjustment('skill:'+row.key)):row.signedPrecision}));
  const resources=['vitality','chakra'].map((key,i)=>{const effectiveMax=this.actor.system.resources[key].max,inputMax=key==='chakra'?source.resources.chakra.baseMax:source.resources[key].max;return {key,isVitality:key==='vitality',isChakra:key==='chakra',label:['Vitalidade','Chakra'][i],...source.resources[key],maxField:key==='chakra'?'baseMax':'max',inputMax,effectiveMax,maxAdjusted:key==='chakra'&&effectiveMax!==source.resources.chakra.baseMax,meter:resourceMeter(source.resources[key]?.value,effectiveMax)};});
  const stats=Object.entries(statLabels).map(([key,label])=>({key,label,value:source.stats[key],conditionAdjustment:conditionPenalty(effects,key)+transformationAdjustment(key)+(key==='initiative'?conditionHaste(effects):0),effectiveValue:Number.isInteger(source.stats[key])?key==='movement'?recordedMovement(source.stats[key],effects,source):source.stats[key]+conditionPenalty(effects,key)+transformationAdjustment(key)+(key==='initiative'?conditionHaste(effects):0):'—',rollable:['cc','cd','lm','initiative'].includes(key)&&source.stats[key]!==null}));
  const groups=supportingItems(this.actor.items.contents,this.activeTab,source.stats,source);
  const statblock=supportingStatblockView({actor:this.actor,source,profile,items:this.actor.items.contents,presented,npcEditMode:this.npcEditMode,stats,attributes,recordedSkills:recordedSkillRows,groups});
  return {...await super._prepareContext(options),defenseGroups:actorDefenseView(this.actor),rollOptionToggles:actorRollOptionToggles(this.actor),legado:legadoView(this.actor),actor:this.actor,source,profile,npcCanCast:this.actor.type==='npc'&&(this.actor.isOwner||game.user.isGM),editable:this.isEditable,type,companionLink,specialResources:specialResourceView(this.actor),activeAptitudes,itemActivations,activeAptitudesCount:activeAptitudes.length,activeAptitudeCount:activeAptitudes.length+itemActivations.length,
   tags:source.tags,tagText:source.tags.join(', '),isParty:type==='party',showPartyStats,partyRestricted,canTogglePartyVisibility:type==='party'&&game.user.isGM,showExplorationToolbar:type==='party'&&(this.isEditable||game.user.isGM),canGroupStealth:type==='party'&&game.user.isGM&&ruleEnabled('ruleGroupStealth'),canSceneRecovery:type==='party'&&game.user.isGM&&ruleEnabled('ruleAcceleratedRecovery'),canCollectiveCheck:type==='party'&&game.user.isGM&&ruleEnabled('featureElementalClashAndTools'),canPayMission:type==='party'&&game.user.isGM&&ruleEnabled('featureShopAndEconomy'),canDeleteParty:game.user.isGM&&isPartyActor(this.actor),isLoot:type==='loot',isMerchant:type==='loot'&&source.lootSheetType==='merchant',priceModifier:source.priceModifier??100,isHazard:type==='hazard',isVehicle:type==='vehicle',isSquad:type==='squad',isCompanion:type==='companion',members,isGM:game.user.isGM,hasFunds:['loot','party'].includes(type),inventorySummary:recordedInventory(this.actor.items.contents),partySummary:partyView(members,source.activities),summaryLanguages:this.summaryTab==='languages',summarySkills:this.summaryTab==='skills',summaryKnowledge:this.summaryTab==='knowledge',exploration:this.activeTab==='exploration',
   attributes,recordedSkills:recordedSkillRows,legacySkills:source.details.skills,
   descriptionHTML:await foundry.applications.ux.TextEditor.enrichHTML(source.description,{secrets:false,relativeTo:this.actor}),
   sections:profile.sections.map(([label,fs])=>({label,fields:fs.filter(f=>!(type==='companion'&&companionLink&&['master','control','duration','shared'].includes(f.key))).filter(f=>!(type==='vehicle'&&['integrity','resistance'].includes(f.key))&&!(type==='hazard'&&f.key==='resistance')).map(f=>({...f,value:source.details[f.key],numeric:f.kind==='number',gmOnly:['funds','reward'].includes(f.key)}))})),
   resources,stats,
   fixedDodge:fixedDefensePrecision(this.actor,effects)===null?'—':9+fixedDefensePrecision(this.actor,effects),
   defenseLabel:npcFixedDefenseKey(this.actor)==='lm'?'Defesa (LM)':'Defesa de esquiva',effectiveMovement:recordedMovement(source.stats.movement,effects,source),movementModified:Number.isFinite(source.stats.movement)&&recordedMovement(source.stats.movement,effects,source)!==source.stats.movement,
   tabs:nav.map(([id,label])=>({id,label,icon:icons[id],active:id===this.activeTab})),activeLabel:nav.find(([id])=>id===this.activeTab)?.[1],
   features:this.activeTab==='features',details:this.activeTab==='details'||this.activeTab==='exploration',actions:this.activeTab==='actions',inventory:this.activeTab==='inventory',notes:this.activeTab==='notes',
   appliedEffectEntries:presented.filter(i=>i.category==='effects'&&!i.system.appliedCondition?.managed),transformations:transformationView(this.actor),advancedControls:advancedControlsView(this.actor,{isGM:game.user.isGM}),temporaryEffects:temporaryEffects(this.actor),showAppliedStates:this.activeTab==='effects',activeTab:this.activeTab,jutsus:this.activeTab==='jutsus',jutsuTab:this.jutsuTab,powers:this.jutsuTab==='powers',techniques:this.jutsuTab==='techniques',aptitudesTab:this.jutsuTab==='aptitudes',effects:this.jutsuTab==='effects',...groupPowers(presented),jutsuEntries:presented.filter(i=>i.category===this.jutsuTab),groups,...statblock};
 }
 async _onRender(context,options){
  await super._onRender(context,options);
  if(kuchiyoseLink(this.actor)?.mode==='calculated'&&!game.user.isGM){for(const input of this.element.querySelectorAll('input[name]'))if(/^system\.(nc|attributes\.|stats\.|statsOriginal\.|skillLevels\.|recordedSkills)|^system\.resources\.(vitality\.max|chakra\.baseMax)/.test(input.name))input.readOnly=true;this.element.querySelector('[data-action="editRecordedSkills"]')?.setAttribute('disabled','');}
  this.element.querySelector('[data-companion-master]')?.addEventListener('change',changeCompanionMaster.bind(this));
  this.element.querySelector('[data-companion-origin]')?.addEventListener('change',changeCompanionOrigin.bind(this));
  mountTraitPicker(this.element,this.actor);
  bindInlineExpansions(this.element);
  bindJutsuFilters(this.element);
  if(!this.isEditable)this.element.querySelectorAll('[data-action="chooseContext"],[data-action="openActiveAptitudes"],[data-action="partySummary"],[data-action="learnEffects"],[data-action="useJutsu"],[data-action="manageJutsus"],[data-action="chooseContext"],[data-action="documentTab"],[data-action="editEntry"],[data-action="openMember"],[data-action="browseEntries"],[data-action="takeLootItem"],[data-action="buyLootItem"],[data-action="lootAll"]').forEach(b=>b.disabled=false);
  if(!this.isEditable&&(this.actor.isOwner||game.user.isGM))this.element.querySelectorAll('[data-action="shareItem"],[data-action="shareJutsu"]').forEach(b=>b.disabled=false);
  this.element.querySelector('[data-inventory-search]')?.addEventListener('input',event=>{const q=event.target.value.trim().toLocaleLowerCase('pt-BR');this.element.querySelectorAll('[data-search-text]').forEach(row=>row.hidden=!row.dataset.searchText.toLocaleLowerCase('pt-BR').includes(q));});
  for(const row of this.element.querySelectorAll('.inventory-panel .ability-entry[data-item-id]')){
   row.addEventListener('dragstart',event=>{const item=this.actor.items.get(row.dataset.itemId);if(item&&event.dataTransfer)event.dataTransfer.setData('text/plain',JSON.stringify(item.toDragData?item.toDragData():{type:'Item',uuid:item.uuid}));});
  }
  if(this.actor.type==='party'){
   for(const card of this.element.querySelectorAll('.party-economy-card[data-party-drop-member]')){
    card.addEventListener('dragover',event=>{event.preventDefault();card.classList.add('is-drop-target');});
    card.addEventListener('dragleave',()=>card.classList.remove('is-drop-target'));
    card.addEventListener('drop',async event=>{
     event.preventDefault();event.stopPropagation();card.classList.remove('is-drop-target');
     try{
      const raw=foundry.applications.ux?.TextEditor?.implementation?.getDragEventData?.(event)??JSON.parse(event.dataTransfer?.getData('text/plain')||'{}');
      const dropped=raw?.uuid?await fromUuid(raw.uuid):null;
      const targetMember=await fromUuid(card.dataset.partyDropMember);
      if(!dropped||!targetMember)return;
      await transferPartyItem(this.actor,dropped,targetMember);
     }catch(error){ui.notifications.warn(error.message);}
    });
   }
  }
 }
 async _onDropActor(event,actor){if(this.actor.type!=='party'||!this.isEditable||actor.id===this.actor.id||!actor.testUserPermission(game.user,'OBSERVER')||this.actor.system.members.includes(actor.uuid))return null;if(isPartyActor(this.actor)){await changePartyMembers(this.actor,{add:[actor.uuid]});return actor;}await this.actor.update({'system.members':[...this.actor.system.members,actor.uuid]});return actor;}
 async _onDropItem(event,item){
  const choice=await copyDroppedCanonicalChoice(this.actor,item);
  if(choice.handled)return choice.item;
  if(item.type==='power'&&item.actor!==this.actor)return copyDroppedPower(this.actor,item);
  if(item.actor&&item.actor.uuid!==this.actor.uuid&&isPhysicalInventoryItem(item)){
   try{const res=await transferInventoryItem(item.actor,this.actor,item.id,{quantity:Number(item.system?.quantity??1)});return res.targetItem;}
   catch(err){ui.notifications.warn(err.message);return null;}
  }
  return super._onDropItem(event,item);
 }
 _processFormData(event,form,formData){const data=super._processFormData(event,form,formData);const deltaFields=[['system.resources.vitality.value',this.actor.system.resources?.vitality?.value,{min:null,nullable:true}],['system.resources.chakra.value',this.actor.system.resources?.chakra?.value,{min:0,nullable:true}]];for(const [path,cur,opts]of deltaFields){const field=form.elements.namedItem(path);if(field)foundry.utils.setProperty(data,path,parseDeltaInput(field.value,cur,opts));}const tags=form.elements.namedItem('system.tags');if(tags)foundry.utils.setProperty(data,'system.tags',normalizeTags(tags.value));for(const el of form.querySelectorAll('[data-nullable]'))if(el.value===''&&!['system.resources.vitality.value','system.resources.chakra.value'].includes(el.name))foundry.utils.setProperty(data,el.name,null);return data;}
 static async tab(event,target){if(!['details','actions','inventory','notes','jutsus','effects','features','exploration'].includes(target.dataset.tab))return;if(this.actor.type==='party'&&target.dataset.tab==='details'&&!isPartyStatsVisible(game.user.isGM,readShowPartyStats()))return;if(this.isEditable)await this.submit();this.activeTab=target.dataset.tab;await this.render({force:true});}
 static async summary(event,target){if(!['languages','skills','knowledge'].includes(target.dataset.summary))return;if(this.isEditable)await this.submit();this.summaryTab=target.dataset.summary;await this.render({force:true});}
 static async editFixedDefense(){
  if(!this.isEditable)return;await this.submit();
  const result=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Defesa de esquiva'},content:'<p>Defesa fixa = 9 + precisão de esquiva. Com Sharingan ativo, usa Ler Movimento sem seus bônus de precisão, conservando os bônus de Esquiva.</p><label>Precisão de esquiva<input name="esq" type="number" step="1" value="'+(this.actor.system.stats.esq??'')+'"></label><label>Precisão de Ler Movimento<input name="lm" type="number" step="1" value="'+(this.actor.system.stats.lm??'')+'"></label>',ok:{label:'Salvar',callback:(e,b)=>({esq:b.form.elements.esq.value,lm:b.form.elements.lm.value})}});
  if(!result||!this.isEditable)return;const patch={};for(const key of ['esq','lm']){const value=result[key]===''?null:Number(result[key]);if(value!==null&&!Number.isInteger(value))return ui.notifications.warn('Informe uma precisão inteira.');patch['system.stats.'+key]=value;}await this.actor.update(patch);
 }
 static async rollAttribute(event,target){
  if(!this.isEditable)return;await this.submit();const key=target.dataset.attribute,entry=ATTRIBUTES.find(([id])=>id===key),precision=this.actor.system.attributes[key];if(!entry||!Number.isInteger(precision))return ui.notifications.warn('Informe o atributo antes de rolar.');
  return SnsCheck.roll(this.actor,'attribute:'+key,{name:entry[2],precisionOverride:precision,event,showDialog:true,extraFlags:{check:{actorImg:this.actor.img,key:'attribute:'+key}}});
 }
 static async editChakraBase(){
  if(!this.isEditable)return;await this.submit();
  const before=this.actor.system.resources.chakra.baseMax;
  const result=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Máximo base de chakra'},content:'<p>As características aplicam seus efeitos ao máximo base. Alterar o máximo não preenche nem reduz o chakra atual.</p><label>Máximo base<input name="baseMax" type="number" min="0" step="1" value="'+(before??'')+'" placeholder="Não informado"></label>',ok:{label:'Salvar máximo base',callback:(e,b)=>({value:b.form.elements.baseMax.value===''?null:Number(b.form.elements.baseMax.value)})}});
  if(!result||!this.isEditable)return;const value=result.value;
  if(this.actor.system.resources.chakra.baseMax!==before)return ui.notifications.warn('O máximo mudou. Reabra o editor.');
  if(value!==null&&(!Number.isInteger(value)||value<0))return ui.notifications.warn('Informe um máximo inteiro e não negativo.');
  await this.actor.update({'system.resources.chakra.baseMax':value});
 }
 static async setActivity(event,target){
  if(!this.isEditable||this.actor.type!=='party'||!this.actor.system.members.includes(target.dataset.uuid))return;
  const member=await fromUuid(target.dataset.uuid);if(!member?.testUserPermission(game.user,'OBSERVER'))return;
  const old=this.actor.system.activities.find(a=>a.member===target.dataset.uuid);
  const suggestions=Array.from(member.items??[]).filter(i=>itemCategory(i)==='exploration').map(i=>i.name);
  const listHtml=suggestions.length?'<datalist id="sns-party-activity-list">'+suggestions.map(n=>'<option value="'+escapeHtml(n)+'"></option>').join('')+'</datalist>':'';
  const name=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Atividade de '+member.name},content:'<label>Atividade de exploração<input name="activity" value="'+escapeHtml(old?.name??'')+'" placeholder="Ex.: vigiar o caminho" '+(suggestions.length?'list="sns-party-activity-list"':'')+'></label>'+listHtml+'<p>Descreva a atividade de exploração.</p>',ok:{label:'Salvar atividade',callback:(e,b)=>b.form.elements.activity.value.trim()}});
  if(name&&this.isEditable&&this.actor.system.members.includes(target.dataset.uuid))await this.actor.update({'system.activities':[...this.actor.system.activities.filter(a=>a.member!==target.dataset.uuid),{member:target.dataset.uuid,name,item:''}]});
 }
 static async clearActivity(event,target){if(this.isEditable)await this.actor.update({'system.activities':this.actor.system.activities.filter(a=>a.member!==target.dataset.uuid)});}
 static async editTags(){if(!this.isEditable)return;const value=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Tags do ator'},content:'<label>Separadas por vírgula<input name="tags" value="'+escapeHtml(this.actor.system.tags.join(', '))+'"></label>',ok:{label:'Salvar',callback:(e,b)=>b.form.elements.tags.value}});if(value!==null&&value!==undefined&&this.isEditable)await this.actor.update({'system.tags':normalizeTags(value)});}
 static async addMember(){
  if(isPartyActor(this.actor))return choosePartyMember(this.actor);
  if(!this.isEditable)return;
  const actors=game.actors.filter(a=>a.id!==this.actor.id&&a.testUserPermission(game.user,'OBSERVER')&&!this.actor.system.members.includes(a.uuid));
  if(!actors.length)return ui.notifications.info('Nenhum ator disponível.');
  const uuid=await foundry.applications.api.DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:'Adicionar membro'},content:'<label>Membro<select name="member">'+actors.map(a=>'<option value="'+a.uuid+'">'+escapeHtml(a.name)+'</option>').join('')+'</select></label>',ok:{label:'Vincular',callback:(e,b)=>b.form.elements.member.value}});
  if(uuid&&this.isEditable)await this.actor.update({'system.members':[...this.actor.system.members,uuid]});
 }
 static async removeMember(event,target){if(isPartyActor(this.actor))return changePartyMembers(this.actor,{remove:[target.dataset.uuid]});if(this.isEditable)await this.actor.update({'system.members':this.actor.system.members.filter(uuid=>uuid!==target.dataset.uuid)});}
 static async openMember(event,target){const actor=await fromUuid(target.dataset.uuid);if(actor?.testUserPermission(game.user,'OBSERVER'))await actor.sheet.render({force:true});}
 static async editRecordedSkills(){if(!this.isEditable)return;await this.submit();await new SnsRecordedSkillsEditor(this.actor).render({force:true});}
 static async rollRecordedSkill(event,target){
  if(!this.isEditable)return;if(summonUseProblem(this.actor))return ui.notifications.warn(summonUseProblem(this.actor));await this.submit();
  const row=virtualRecordedSkills(recordedSkills(this.actor.system),characteristicEffects(this.actor)).find(r=>r.key===target.dataset.skill);
  if(!row||row.untrained||row.precision===null)return;
  return SnsCheck.roll(this.actor,'skill:'+row.key,{name:row.name,precisionOverride:row.precision,event,showDialog:true});
 }
 static async rollStat(event,target){
  if(!this.isEditable)return;if(summonUseProblem(this.actor))return ui.notifications.warn(summonUseProblem(this.actor));if(this.actor.type==='companion'&&kuchiyoseLink(this.actor)?.mode==='calculated'&&target.dataset.stat==='initiative')return ui.notifications.info('A invocação age no turno do invocador.');await this.submit();const item=target.dataset.itemId?this.actor.items.get(target.dataset.itemId):null;
  const weapon=item&&item.system.category==='weapons'||item?.type==='weapon';
  const check=weapon?weaponChecks(item,this.actor.system.stats,this.actor.system.toObject(),this.actor.items).find(c=>c.key===target.dataset.stat):null;
  if(weapon&&!check?.available)return;
  const key=weapon?check.key:item?'attack':target.dataset.stat,value=weapon?check.precision:item?item.system.details.precision:this.actor.system.stats[key];
  if(value===null||value===undefined||!['attack','cc','cd','lm','initiative'].includes(key))return;
  const isAttack=['attack','cc','cd'].includes(key);
  if(!isAttack&&!item)return SnsCheck.roll(this.actor,key,{name:statLabels[key],precisionOverride:value,event,showDialog:true});
  const blocked=illusionActionBlock(this.actor,{attack:isAttack,key});if(blocked)return ui.notifications.warn(blocked);
  const capturedTargets=isAttack?Array.from(game.user.targets??[]):[];
  const result=await SnsCheckDialog.promptRecorded(this.actor,{key,name:item?item.name+(weapon?' · '+check.label:''):statLabels[key],precision:value,die:key==='initiative'?'1d8':'2d8'},weapon?weaponCheckComponents(this.actor.system.toObject(),key,item,this.actor.items):null,{messageMode:resolveInitialRollMode({event})});
  if(!result||!this.isEditable)return;const messageMode=rollMessageMode(result.messageMode),profile=isAttack?applySyntheticsToDamageProfile(this.actor,weapon?weaponDamageProfile(this.actor,item,key):recordedDamageProfile(item)):null,defState=isAttack&&profile?await prepareAttackDefense(this.actor,item,profile,capturedTargets,{messageMode}):{defenseRequestUuid:'',postRollDefense:false};if(defState===null)return;
  const roll=await rollWithLegado(this.actor,result.spec,{kind:profile?'attack':'test',messageMode});
  const damageUse=isAttack&&profile?damageSnapshot(this.actor,item,profile,capturedTargets,roll,result.spec):null;if(damageUse&&defState.defenseRequestUuid)damageUse.defenseRequestUuid=defState.defenseRequestUuid;if(damageUse&&defState.postRollDefense)damageUse.postRollDefense=true;
  await roll.toMessage({speaker:foundry.documents.ChatMessage.getSpeaker({actor:this.actor}),flavor:checkFlavor(result.spec,{traits:attackTraitLabels(item)}),flags:{...(key==='initiative'?{core:{initiativeRoll:true}}:{}),'sns-v14-dev':{...(damageUse?{damageUse}:{}),messageMode,check:{actorImg:this.actor.img,key}}}},{messageMode});
  if(key==='initiative')await syncInitiativeToCombat(this.actor,roll.total);
 }
 static async toggleRollOption(event,target){
  if(!this.isEditable||!target.dataset.option)return;
  await this.submit();
  await toggleActorRollOption(this.actor,target.dataset.option);
 }
 static _resolveBuyerActor(){
  const controlled=Array.from(canvas?.tokens?.controlled??[]).map(t=>t.actor).filter(a=>a&&a.type!=='loot'&&a.isOwner);
  if(controlled.length===1)return controlled[0];
  if(game.user.character?.isOwner)return game.user.character;
  return Array.from(game.actors??[]).find(a=>a.type==='shinobi'&&a.isOwner)??null;
 }
 static async toggleLootMode(){
  if(!game.user.isGM||this.actor.type!=='loot')return;
  const next=this.actor.system.lootSheetType==='merchant'?'loot':'merchant';
  await this.actor.update({'system.lootSheetType':next});
 }
 static async takeLootItem(event,target){
  if(this.actor.type!=='loot')return;
  const buyer=SupportingActorSheet._resolveBuyerActor();
  if(!buyer)return ui.notifications.warn('Selecione seu token ou vincule seu personagem.');
  try{await transferInventoryItem(this.actor,buyer,target.dataset.itemId);ui.notifications.info('Item transferido para '+buyer.name+'.');}
  catch(e){ui.notifications.warn(e.message);}
 }
 static async buyLootItem(event,target){
  if(this.actor.type!=='loot')return;
  const buyer=SupportingActorSheet._resolveBuyerActor();
  if(!buyer)return ui.notifications.warn('Selecione seu token ou vincule seu personagem para comprar.');
  try{await purchaseLootItem(this.actor,buyer,target.dataset.itemId,{quantity:1});ui.notifications.info('Compra concluída para '+buyer.name+'.');}
  catch(e){ui.notifications.warn(e.message);}
 }
 static async lootAll(){
  if(this.actor.type!=='loot')return;
  const buyer=SupportingActorSheet._resolveBuyerActor();
  if(!buyer)return ui.notifications.warn('Selecione seu token ou vincule seu personagem.');
  try{const res=await lootAllItems(this.actor,buyer);ui.notifications.info(`${res.itemsMoved} item(ns) e ${res.ryoMoved} Ryo recolhidos por ${buyer.name}.`);}
  catch(e){ui.notifications.warn(e.message);}
 }
 static async splitLootRyo(){
  if(!game.user.isGM||this.actor.type!=='loot')return;
  const funds=Number(this.actor.system.details?.funds??0);
  if(!Number.isFinite(funds)||funds<=0)return ui.notifications.warn('Sem saldo em Ryo para dividir.');
  const party=game.sns?.activeParty;
  const members=(await Promise.all((party?.system?.members??[]).map(u=>fromUuid(u)))).filter(Boolean);
  if(!members.length)return ui.notifications.warn('Nenhuma equipe ativa com integrantes para dividir o Ryo.');
  const share=Math.floor(funds/members.length);
  if(share<=0)return ui.notifications.warn('Saldo insuficiente para dividir entre todos os membros.');
  for(const m of members)await m.update({'system.finances.ryo':Number(m.system.finances?.ryo??0)+share});
  await this.actor.update({'system.details.funds':funds-share*members.length});
  ui.notifications.info(`${share} Ryo entregues para cada membro da equipe.`);
 }
 static async _promptAdjustFunds(mode){
  if(!this.isEditable||!['loot','party'].includes(this.actor.type))return;
  if(this.actor.type==='loot'&&!game.user.isGM)return;
  await this.submit();
  const isRemove=mode==='remove';
  const current=readActorRyo(this.actor);
  const content=`<form class="sns-ryo-dialog"><p>Saldo atual do depósito: <strong>${current} Ryo</strong></p><label>Quantidade de Ryo a ${isRemove?'retirar':'adicionar'}<input type="number" name="amount" min="1" step="1" value="10" autofocus></label><div class="ryo-preview"><span>${isRemove?'Retirada':'Depósito'}</span><span>Informe o valor inteiro</span></div></form>`;
  const result=await foundry.applications.api.DialogV2.prompt({window:{title:isRemove?'Remover Ryo do depósito':'Adicionar Ryo ao depósito'},content,ok:{label:isRemove?'Remover Ryo':'Adicionar Ryo',callback:(_e,button)=>button.form.elements.amount.value}}).catch(()=>null);
  if(result===null||result===undefined)return;
  const amount=Number(result);
  if(!Number.isFinite(amount)||amount<=0)return ui.notifications.warn('Informe uma quantidade positiva de Ryo.');
  try{
   const res=await adjustActorRyo(this.actor,isRemove?-amount:amount);
   ui.notifications.info(`Saldo do depósito atualizado para ${res.after} Ryo.`);
  }catch(e){ui.notifications.warn(e.message);}
 }
 static async addFunds(){return SupportingActorSheet._promptAdjustFunds.call(this,'add');}
 static async removeFunds(){return SupportingActorSheet._promptAdjustFunds.call(this,'remove');}
 static async editFunds(){
  if(!this.isEditable||!['loot','party'].includes(this.actor.type))return;
  if(this.actor.type==='loot'&&!game.user.isGM)return;
  await this.submit();
  const current=readActorRyo(this.actor);
  const content=`<form class="sns-ryo-dialog"><label>Saldo do depósito (Ryo)<input type="number" name="funds" min="0" step="1" value="${current}" autofocus></label></form>`;
  const result=await foundry.applications.api.DialogV2.prompt({window:{title:'Editar Ryo do depósito'},content,ok:{label:'Salvar',callback:(_e,button)=>button.form.elements.funds.value}}).catch(()=>null);
  if(result===null||result===undefined)return;
  const next=await setActorRyo(this.actor,result);
  ui.notifications.info(`Saldo do depósito definido para ${next} Ryo.`);
 }
}


