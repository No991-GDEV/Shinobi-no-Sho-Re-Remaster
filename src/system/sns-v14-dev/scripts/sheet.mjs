import {useSheetBlock} from './sheet-block.mjs';
import {rollWithLegado} from './legado-fortune.mjs';
import {eventToRollParams,resolveInitialRollMode,rollMessageMode} from './message-mode.mjs';
import {SnsCheck} from './module/system/check/check.mjs';
import {prepareAttackDefense} from './module/system/action/defense-flow.mjs';
import {applySyntheticsToDamageProfile} from './module/system/action/strike.mjs';
import {configureLegado,legadoControl} from './legado-ui.mjs';
import {SnsCrafting} from './crafting-ui.mjs';
import {buildCatalogCraftGroups} from './crafting-defaults.mjs';
import {consumeInventoryItem} from './ryori-meals.mjs';
import {loadCanonicalLibrary} from './canonical-content.mjs';
import {RECIPE_SOURCES,POISON_RECIPES} from '../data/crafting-sources.mjs';
import {biographyMarkup,biographyFormChanges} from './biography.mjs';
import {requestRest} from './rest-service.mjs';
import {configureAcquisition,promptGmFeatureCost} from './acquisition-ui.mjs';
import {COSTABLE_FEATURE_TYPES} from './power-investment.mjs';
import {environmentAction} from './environment-ui.mjs';
import {canControlTransformation} from './transformation-core.mjs';
import {illusionAction} from './magen-ui.mjs';
import {illusionActionBlock,senseContext} from './magen-core.mjs';
import {transformationMode,configureTransformation,transformationTechnique,transformationDomain,transformationRest,transformationManualTurn} from './transformation-ui.mjs';
import {postSheetDamage} from './sheet-damage.mjs';
import {declareDefenses} from './defense-workflow.mjs';
import {configureConditionDuration,promptEndActorScene} from './effect-duration-dialog.mjs';
import {characteristicEffects} from './characteristic-effects.mjs';
import {promptCondition,endCondition} from './condition-application.mjs';
import {SnsHandlebarsApplicationMixin} from './view-state.mjs';
import {copyDroppedCanonicalChoice} from './canonical-dialog.mjs';
import {configureGrantedJutsu} from './granted-jutsu-dialog.mjs';
import {SnsSpecialResourceEditor} from './special-resource-editor.mjs';
import {configureActiveAptitude,toggleActiveAptitude,payAptitudeUpkeep} from './active-aptitude-dialog.mjs';
import {copyDroppedPower} from './item-drop.mjs';
import {weaponChecks,weaponCheckComponents} from './weapon-checks.mjs';
import {SnsCatalog} from './catalog.mjs';
import {mountTraitPicker} from './trait-picker.mjs';
import {useJutsu} from './jutsu-use.mjs';
import {syncInitiativeToCombat} from './combat.mjs';
import {shareTechniqueToChat} from './standalone-technique.mjs';
import {shareItemToChat} from './item-chat.mjs';
import {toggleItemActivation,runItemQuickAction,adjustItemCharge} from './item-automation.mjs';
import {SnsStatEditor} from './stat-editor.mjs';
import {SnsPowerDialog} from './power-dialog.mjs';
import {SnsJutsuManager} from './jutsu-manager.mjs';
import {SnsPowerProgression} from './power-progression.mjs';
import {SnsJutsuBuilder} from './jutsu-builder.mjs';
import { ATTRIBUTES, COMBAT, testSpec, escapeHtml } from "./kernel.mjs";
import { sheetView } from "./view.mjs";
import { SnsCheckDialog } from './check-dialog.mjs';
import { checkComponents,resolveCheck } from './roll-components.mjs';
import { SnsEvolutionDialog } from './evolution-dialog.mjs';
import { checkFlavor,attackTraitLabels } from './chat-card.mjs';
import {ITEM_PROFILES,typeForCategory,itemCategory} from './sheet-profiles.mjs';
import {SnsDamageDialog} from './damage-dialog.mjs';
import {damageSnapshot,weaponDamageProfile} from './damage-source.mjs';
import {SnsActorDefenseEditor} from './actor-defense-editor.mjs';
import {OPTIONAL_SHEET_ACTIONS} from './sheet-optional-actions.mjs';
import {toggleActorRollOption} from './module/actor/synthetics.mjs';
import {bindInlineExpansions,bindJutsuFilters,parseDeltaInput} from './module/actor/sheet-enhancements.mjs';
import {isPhysicalInventoryItem,moveItemToContainer,toggleContainerCollapsed,transferInventoryItem,purchaseLootItem,adjustActorRyo,setActorRyo,sellInventoryItem,sellAllTreasureItems,effectiveItemPrice} from './module/item/inventory-service.mjs';
const ROOT = "systems/sns-v14-dev";
const { ActorSheetV2 } = foundry.applications.sheets;
const { HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;
const partials = ["partials/budget-context", "partials/transformations", "partials/advanced-transformations", "partials/sidebar", "partials/header", "partials/active-aptitudes", "partials/basic-reactions", "partials/applied-states", "partials/received-effects", ...["character", "actions", "inventory", "jutsus", "crafting", "skills", "features", "effects", "bio"].map(t => "tabs/" + t)].map(p => ROOT + "/templates/" + p + ".hbs");
export class ShinobiSheet extends SnsHandlebarsApplicationMixin(ActorSheetV2) {
 _getHeaderControls(){const controls=super._getHeaderControls();if(this.isEditable&&game.user.isGM)controls.push({action:'damageHistory',icon:'fa-solid fa-clock-rotate-left',label:'Ferramentas de dano'});return controls;}
 get isEditable(){return super.isEditable&&canControlTransformation(this.actor);}
  static async restActor(event,target){if(!this.isEditable||this.restPending)return;this.restPending=true;if(target)target.disabled=true;try{await this.submit();await requestRest(this.actor);}catch(e){ui.notifications.warn(e.message);}finally{this.restPending=false;if(target?.isConnected)target.disabled=false;}}
  static async blockReaction(event){if(!this.isEditable)return;try{await this.submit();await useSheetBlock(this.actor,{event});}catch(e){ui.notifications.warn(e.message);}}
  static async sheetDamage(event,target){if(this.isEditable){await this.submit();await postSheetDamage(this.actor,this.actor.items.get(target.dataset.itemId),target.dataset.roll,Number(target.dataset.grade));}}
  static async damageHistory(){if(this.isEditable&&game.user.isGM)try{await new SnsDamageDialog({actor:this.actor}).render({force:true});}catch(error){ui.notifications.warn(error.message);}}
  static async conditionDuration(event,target){if(this.isEditable)try{await configureConditionDuration(this.actor,target.dataset.itemId);}catch(e){ui.notifications.warn(e.message);}}
  static async endActorScene(){if(this.isEditable)await promptEndActorScene(this.actor);}
  static async applyCondition(){if(this.isEditable)await promptCondition(this.actor);}
  static async sustainSupport(event,target){if(this.isEditable)await (await import('./support-service.mjs')).requestSupportControl(this.actor.items.get(target.dataset.itemId),'sustain');}
  static async createTemporaryEffect(){if(!this.isEditable||!game.user.isGM)return;const [item]=await this.actor.createEmbeddedDocuments('Item',[{name:'Novo efeito',type:'effect',system:{appliedCondition:{managed:true,active:true,origin:'Mestre',appliedAt:new Date().toISOString()}}}]);if(item)await item.sheet.render({force:true});}
  static async endCondition(event,target){if(this.isEditable)await endCondition(this.actor,target.dataset.itemId);}
  activeTab = "character";
  actionTab = "encounter";
  jutsuTab = "powers";
  stowedWeaponsOpen = false;
  static DEFAULT_OPTIONS = {
    classes: ["sns-sheet-app"], position: { width: 780, height: 820 },window:{resizable:true},
    form: { submitOnChange: true, closeOnSubmit: false },
    actions: {blockReaction:ShinobiSheet.blockReaction,configureLegado,legadoControl,craftEntry:ShinobiSheet.craftEntry,craftCatalogEntry:ShinobiSheet.craftCatalogEntry,consumeItem:ShinobiSheet.consumeItem,creationGuide:ShinobiSheet.creationGuide,acquisition:ShinobiSheet.acquisition,restActor:ShinobiSheet.restActor,environmentAction,illusionAction,transformationMode,configureTransformation,transformationTechnique,transformationDomain,transformationRest,transformationManualTurn,
      sheetDamage:ShinobiSheet.sheetDamage,conditionDuration:ShinobiSheet.conditionDuration,endActorScene:ShinobiSheet.endActorScene,damageHistory:ShinobiSheet.damageHistory,createTemporaryEffect:ShinobiSheet.createTemporaryEffect,applyCondition:ShinobiSheet.applyCondition,sustainSupport:ShinobiSheet.sustainSupport,endCondition:ShinobiSheet.endCondition,
      payAptitudeUpkeep:ShinobiSheet.payAptitudeUpkeep,
      configureActiveAptitude:ShinobiSheet.configureActiveAptitude,toggleActiveAptitude:ShinobiSheet.toggleActiveAptitude,
      toggleItemActivation:ShinobiSheet.toggleItemActivation,runItemQuickAction:ShinobiSheet.runItemQuickAction,adjustItemCharge:ShinobiSheet.adjustItemCharge,
      editSpecialResource:ShinobiSheet.editSpecialResource,
      createGrantedJutsu:ShinobiSheet.createGrantedJutsu,chooseTab: ShinobiSheet.chooseTab,openActiveAptitudes:ShinobiSheet.openActiveAptitudes,editIdentityText:ShinobiSheet.editIdentityText,configurePower:ShinobiSheet.configurePower,manageJutsus:ShinobiSheet.manageJutsus,learnEffects:ShinobiSheet.learnEffects,buildJutsu:ShinobiSheet.buildJutsu,useJutsu:ShinobiSheet.useJutsu,shareJutsu:ShinobiSheet.shareJutsu,shareItem:ShinobiSheet.shareItem,
      editAttributes: ShinobiSheet.editAttributes,
      rollTest: ShinobiSheet.rollTest,
      grant: ShinobiSheet.grant,
      editCombat: ShinobiSheet.editCombat,
      editAuxiliary: ShinobiSheet.editAuxiliary,
      editDefenses: ShinobiSheet.editDefenses,
      resetMovement: ShinobiSheet.resetMovement,
      toggleRollOption: ShinobiSheet.toggleRollOption,
      showEvolution:ShinobiSheet.showEvolution,
      chooseContext: ShinobiSheet.chooseContext,editSkill:ShinobiSheet.editSkill,
      createEntry:ShinobiSheet.createEntry,editEntry:ShinobiSheet.editEntry,
      browseEntries:ShinobiSheet.browseEntries,changeQuantity:ShinobiSheet.changeQuantity,
      toggleContainer:ShinobiSheet.toggleContainer,ejectFromContainer:ShinobiSheet.ejectFromContainer,
      editMoney:ShinobiSheet.editMoney,addRyo:ShinobiSheet.addRyo,removeRyo:ShinobiSheet.removeRyo,
      sellItem:ShinobiSheet.sellItem,sellAllTreasure:ShinobiSheet.sellAllTreasure,
      removeEntry:ShinobiSheet.removeEntry,toggleEquipped:ShinobiSheet.toggleEquipped,
      ...OPTIONAL_SHEET_ACTIONS
    }
  };
  static async creationGuide(){if(!this.isEditable)return;await this.submit();const {SnsCreationWizard}=await import('./creation-wizard.mjs');const mode=this.actor.system.phase==='evolution'?'evolution':'creation';if(this.creationWizard&&(this.creationWizard.mode!==mode||this.creationWizard.justConcluded)){await this.creationWizard.close();this.creationWizard=null;}this.creationWizard??=new SnsCreationWizard(this.actor,{mode});await this.creationWizard.render({force:true});}
  static async craftEntry(event,target){if(!this.actor.testUserPermission(game.user,'OBSERVER'))return;if(this.isEditable)await this.submit();await new SnsCrafting(this.actor,target.dataset.itemId).render({force:true});}
  static async craftCatalogEntry(event,target){
    if(!this.isEditable)return;
    await this.submit();
    const catalogId=target.dataset.catalogId,kind=target.dataset.catalogKind;
    if(!catalogId)return;
    let existing=this.actor.items.find(i=>i.type==='formula'&&(i.system?.contentId===catalogId||i.flags?.['sns-v14-dev']?.craftAutoTarget?.contentId===catalogId||i.flags?.['sns-v14-dev']?.craftAutoTarget?.recipeId===catalogId||i.flags?.['sns-v14-dev']?.craftAutoTarget?.poisonId===catalogId));
    if(!existing&&kind==='poison')existing=this.actor.items.find(i=>i.system?.contentId===catalogId&&!i.flags?.['sns-v14-dev']?.craftProduct);
    if(!existing){
      const lib=await loadCanonicalLibrary().catch(()=>null);
      const ryoriPack=game.packs?.get('sns-v14-dev.ryori');
      const ryoriDocs=ryoriPack?await ryoriPack.getDocuments().catch(()=>[]):[];
      const groups=buildCatalogCraftGroups(lib,ryoriDocs);
      const entry=[...groups.ryori,...groups.poisons,...groups.system].find(e=>e.id===catalogId);
      if(!entry)return ui.notifications.warn('Receita ou item não encontrado no catálogo.');
      const data=kind==='system'
        ?{name:'Fórmula: '+entry.name,type:'formula',img:entry.img,system:{category:'formula',contentId:'',description:entry.description,source:{id:'Sistema SNS'},details:{effect:entry.effect,price:entry.price}},flags:{'sns-v14-dev':{craftAutoTarget:{itemType:entry.itemType,contentId:entry.id,price:entry.price}}}}
        :{name:entry.name,type:'formula',img:entry.img,system:{category:'formula',contentId:entry.id,description:entry.description,source:{id:kind==='ryori'?'Ryōri no Sho 1.2':'Guia Avançado'},details:{effect:entry.effect}},flags:{'sns-v14-dev':{}}};
      [existing]=await this.actor.createEmbeddedDocuments('Item',[data]);
    }
    if(existing)await new SnsCrafting(this.actor,existing.id).render({force:true});
  }
  static async consumeItem(event,target){
    if(!this.isEditable)return;
    try{
      await this.submit();
      const res=await consumeInventoryItem(this.actor,target.dataset.itemId);
      if(res?.ryori)ui.notifications.info('Refeição consumida: Efeito de Refeição + Bem Alimentado aplicados.');
      else if(res?.consumed)ui.notifications.info('Consumível utilizado.');
    }catch(err){ui.notifications.warn(err.message);}
  }
  static async acquisition(event,target){if(this.isEditable){await this.submit();await configureAcquisition(this.actor,target.dataset.itemId);await this.render({force:true});}}
  static PARTS = { sheet: {scrollable:["", ".panels"], template: ROOT + "/templates/sheet.hbs", templates: partials } };
  async close(options={}){if(!options.force&&this.isEditable&&this.element?.isConnected)await this.submit();return super.close(options);}
  async _prepareContext(options) {
    const context={ ...await super._prepareContext(options), ...sheetView(this.actor, { activeTab: this.activeTab,actionTab:this.actionTab,jutsuTab:this.jutsuTab, isGM: game.user.isGM, editable: this.isEditable,stowedWeaponsOpen:this.stowedWeaponsOpen }) };
    if(this.activeTab==='crafting'){
      const lib=await loadCanonicalLibrary().catch(()=>null);
      const ryoriPack=game.packs?.get('sns-v14-dev.ryori');
      const ryoriIndex=ryoriPack?await ryoriPack.getIndex({fields:['img','system.contentId','system.description','flags']}).catch(()=>[]):[];
      context.craftCatalog=buildCatalogCraftGroups(lib,ryoriIndex);
      context.craftCatalogTab=this.craftCatalogTab||'ryori';
      context.craftSearch=this.craftSearch||'';
    }
    const enrichBio = !this.options.classes?.includes?.('sns-v2-app') || this.activeTab === 'bio';
    context.biography=await Promise.all(context.biography.map(async row=>{
      const editorValue=foundry.utils.cleanHTML(biographyMarkup(row.value));
      return {...row,editorValue,html:enrichBio?await foundry.applications.ux.TextEditor.enrichHTML(editorValue,{secrets:false,relativeTo:this.actor}):''};
    }));
    this.biographyBaseline=Object.fromEntries(context.biography.map(row=>[row.key,row.editorValue]));
    return context;
  }
  static async editSpecialResource(event,target){if(!this.isEditable)return;await this.submit();new SnsSpecialResourceEditor(this.actor,target.dataset.resourceId??'').render({force:true});}
  static async configureActiveAptitude(event,target){if(!this.isEditable)return;await this.submit();await configureActiveAptitude(this.actor,target.dataset.activationId??'');}
  static async toggleActiveAptitude(event,target){if(!this.isEditable)return;await this.submit();await toggleActiveAptitude(this.actor,target.dataset.activationId);}
  static async toggleItemActivation(event,target){if(!this.isEditable)return;await this.submit();const deactivate=target.dataset.deactivate==='1';if(deactivate){const item=this.actor.items.get(target.dataset.itemId);const {itemAutomationFor,deactivateItemMode}=await import('./item-automation.mjs');const key=itemAutomationFor(item)?.toggle?.key;if(key)await deactivateItemMode(this.actor,key);return;}const stageId=target.closest('.active-aptitude-row')?.querySelector('[data-activation-stage]')?.value??'';await toggleItemActivation(this.actor,target.dataset.itemId,stageId);}
  static async runItemQuickAction(event,target){if(!this.isEditable)return;await this.submit();await runItemQuickAction(this.actor,target.dataset.itemId);}
  static async adjustItemCharge(event,target){if(!this.isEditable)return;await this.submit();const delta=target.dataset.chargeDelta==='recharge'?'recharge':Number(target.dataset.chargeDelta??-1);await adjustItemCharge(this.actor,target.dataset.itemId,delta);}
  static async payAptitudeUpkeep(event,target){if(!this.isEditable)return;await this.submit();await payAptitudeUpkeep(this.actor,target.dataset.activationId);}
  static async editDefenses(event,target){if(!this.isEditable)return;await this.submit();await new SnsActorDefenseEditor(this.actor,target.dataset.category||'immunities').render({force:true});}
  static async resetMovement(){
    if(!this.isEditable)return;
    await this.submit();
    const maxMove=this.actor.system.derived?.movement??null;
    await this.actor.update({'system.movement.available':maxMove});
  }
  static async toggleRollOption(event,target){
    if(!this.isEditable||!target.dataset.option)return;
    await this.submit();
    await toggleActorRollOption(this.actor,target.dataset.option);
  }
  async _onRender(context,options) {
    await super._onRender(context,options);
    mountTraitPicker(this.element,this.actor);
    bindInlineExpansions(this.element);
    const stowed=this.element.querySelector('[data-stowed-weapons]');
    stowed?.addEventListener('toggle',()=>{
      if(stowed.isConnected)this.stowedWeaponsOpen=stowed.open;
    });
    bindJutsuFilters(this.element);
    this.element.querySelectorAll('.bio-pane prose-mirror').forEach(editor=>{
      const label=editor.getAttribute('aria-label'),button=editor.querySelector('button.toggle');
      if(button){button.setAttribute('aria-label','Editar '+label);button.dataset.tooltip='Editar '+label;}
    });
    const header=this.window.header;
    if(this.isEditable&&!header.querySelector('.sns-token-control')){
      const tokenButton=document.createElement('button');
      tokenButton.type='button';tokenButton.className='header-control sns-token-control';
      tokenButton.dataset.action='configurePrototypeToken';tokenButton.setAttribute('aria-label','Prototype Token');
      tokenButton.innerHTML='<i class="fa-solid fa-circle-user" aria-hidden="true"></i> Prototype Token';
      header.insertBefore(tokenButton,this.window.controls);
    }
    if(!this.isEditable)header.querySelector('.sns-token-control')?.remove();
    // Foundry locks form buttons for observers; navigation and reading remain available.
    if(!this.isEditable) {
      this.element.querySelectorAll('[data-action="chooseTab"],[data-action="chooseContext"],[data-action="openActiveAptitudes"],[data-action="browseEntries"],[data-action="editEntry"],[data-action="showEvolution"],[data-action="manageJutsus"],[data-action="craftEntry"]').forEach(el=>el.disabled=false);
      if(this.actor.isOwner||game.user.isGM)this.element.querySelectorAll('[data-action="shareItem"],[data-action="shareJutsu"]').forEach(el=>el.disabled=false);
      const readSearch=this.element.querySelector('.inventory-search input');
      if(readSearch)readSearch.disabled=false;
      const readSkillSearch=this.element.querySelector('[data-skill-search]');
      if(readSkillSearch)readSkillSearch.disabled=false;
      const readJutsuSearch=this.element.querySelector('[data-jutsu-search]');
      if(readJutsuSearch)readJutsuSearch.disabled=false;
    }
    const search=this.element.querySelector(".inventory-search input");
    search?.addEventListener("input",()=>{
      const needle=search.value.trim().toLocaleLowerCase();
      this.element.querySelectorAll(".inventory-row").forEach(row=>row.hidden=!(row.dataset.entryName+' '+(row.dataset.tags??'')).toLocaleLowerCase().includes(needle));
    });
    const skillSearch=this.element.querySelector('[data-skill-search]');
    const foldSkill=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR').trim();
    const applySkillFilter=()=>{
      this.skillSearch=skillSearch?.value??'';
      const needle=foldSkill(this.skillSearch);
      this.element.querySelectorAll('.pf-skill[data-skill-row]').forEach(row=>{
        row.hidden=!!needle&&!foldSkill(row.dataset.skillName).includes(needle);
      });
    };
    if(skillSearch){
      if(this.skillSearch)skillSearch.value=this.skillSearch;
      skillSearch.addEventListener('input',applySkillFilter);
      if(this.skillSearch)applySkillFilter();
    }
    for(const btn of this.element.querySelectorAll('[data-craft-tab]')){
      btn.addEventListener('click',()=>{
        this.craftCatalogTab=btn.dataset.craftTab;
        for(const b of this.element.querySelectorAll('[data-craft-tab]'))b.classList.toggle('is-active',b.dataset.craftTab===this.craftCatalogTab);
        for(const panel of this.element.querySelectorAll('[data-craft-panel]'))panel.hidden=panel.dataset.craftPanel!==this.craftCatalogTab;
      });
    }
    const craftSearch=this.element.querySelector('[data-craft-search]');
    const applyCraftFilter=()=>{
      const needle=(craftSearch?.value??'').trim().toLocaleLowerCase('pt-BR');
      this.craftSearch=craftSearch?.value??'';
      this.element.querySelectorAll('.craft-catalog-row').forEach(row=>{row.hidden=!!needle&&!(row.dataset.searchText??'').toLocaleLowerCase('pt-BR').includes(needle);});
    };
    craftSearch?.addEventListener('input',applyCraftFilter);
    if(craftSearch&&this.craftSearch){craftSearch.value=this.craftSearch;applyCraftFilter();}
    this.element.querySelectorAll(".score-number,.chakra-emblem input,.chakra-maximum output").forEach(el=>{
      const n=(el.value ?? el.textContent).trim().length;
      if(n>=3)el.style.fontSize=(n>=4?15:18)+"px";
    });
    for(const row of this.element.querySelectorAll('.inventory-row[data-item-id]')){
      row.addEventListener('dragstart',event=>{
        event.stopPropagation();
        const item=this.actor.items.get(row.dataset.itemId);
        if(item&&event.dataTransfer)event.dataTransfer.setData('text/plain',JSON.stringify({type:'Item',uuid:item.uuid}));
      });
    }
    for(const btn of this.element.querySelectorAll('[data-action="useJutsu"][data-item-id]')){
      btn.setAttribute('draggable','true');
      btn.addEventListener('dragstart',event=>{
        const item=this.actor.items.get(btn.dataset.itemId);
        if(item&&event.dataTransfer)event.dataTransfer.setData('text/plain',JSON.stringify({type:'SnsMacro',macroKind:'jutsu',actorId:this.actor.id,itemId:item.id,label:item.name,img:item.img}));
      });
    }
    for(const btn of this.element.querySelectorAll('[data-action="rollTest"][data-roll]')){
      btn.setAttribute('draggable','true');
      btn.addEventListener('dragstart',event=>{
        if(!event.dataTransfer)return;
        if(btn.dataset.itemId){
          const item=this.actor.items.get(btn.dataset.itemId);
          event.dataTransfer.setData('text/plain',JSON.stringify({type:'SnsMacro',macroKind:'strike',actorId:this.actor.id,slug:btn.dataset.itemId,itemId:btn.dataset.itemId,variant:btn.dataset.roll,label:item?.name?`${item.name} (${btn.dataset.roll.toUpperCase()})`:btn.textContent.trim(),img:item?.img??'icons/svg/sword.svg'}));
        }else{
          event.dataTransfer.setData('text/plain',JSON.stringify({type:'SnsMacro',macroKind:'check',actorId:this.actor.id,checkKey:btn.dataset.roll,label:`${this.actor.name} · ${btn.textContent.trim()}`}));
        }
      });
    }
    for(const box of this.element.querySelectorAll('[data-container-drop]')){
      box.addEventListener('dragover',event=>{event.preventDefault();box.classList.add('is-drop-target');});
      box.addEventListener('dragleave',()=>box.classList.remove('is-drop-target'));
      box.addEventListener('drop',async event=>{
        event.preventDefault();event.stopPropagation();box.classList.remove('is-drop-target');
        try{
          const raw=foundry.applications.ux?.TextEditor?.implementation?.getDragEventData?.(event)??JSON.parse(event.dataTransfer?.getData('text/plain')||'{}');
          const dropped=raw?.uuid?await fromUuid(raw.uuid):null;
          if(!dropped||dropped.actor?.uuid!==this.actor.uuid||dropped.id===box.dataset.containerDrop)return;
          await moveItemToContainer(this.actor,dropped.id,box.dataset.containerDrop||'');
        }catch(err){ui.notifications.warn(err.message);}
      });
    }
    for(const list of this.element.querySelectorAll('[data-container-eject]')){
      list.addEventListener('dragover',event=>event.preventDefault());
      list.addEventListener('drop',async event=>{
        try{
          const raw=foundry.applications.ux?.TextEditor?.implementation?.getDragEventData?.(event)??JSON.parse(event.dataTransfer?.getData('text/plain')||'{}');
          const dropped=raw?.uuid?await fromUuid(raw.uuid):null;
          if(!dropped||dropped.actor?.uuid!==this.actor.uuid||!dropped.system?.containerId)return;
          event.preventDefault();event.stopPropagation();
          await moveItemToContainer(this.actor,dropped.id,'');
        }catch(err){ui.notifications.warn(err.message);}
      });
    }
  }
  static async toggleContainer(event,target){if(this.isEditable)await toggleContainerCollapsed(this.actor,target.dataset.itemId);}
  static async ejectFromContainer(event,target){if(this.isEditable)try{await moveItemToContainer(this.actor,target.dataset.itemId,'');}catch(e){ui.notifications.warn(e.message);}}
 async _onDropItem(event,item){
  const choice=await copyDroppedCanonicalChoice(this.actor,item);
  if(choice.handled)return choice.item;
  if(item.type==='power'&&item.actor!==this.actor)return copyDroppedPower(this.actor,item);
  if(game.user.isGM&&item.actor!==this.actor&&COSTABLE_FEATURE_TYPES.has(item.type)){
   const hasCost=Number(item.system?.details?.powerCost)>0;
   const hasOtherOrigin=['clan','hijutsu','background'].includes(item.type)&&this.actor.items.some(i=>['clan','hijutsu','background'].includes(i.type));
   if(hasCost||hasOtherOrigin){
    const acq=await promptGmFeatureCost(this.actor,item);
    if(!acq)return null;
    const raw=item.toObject();delete raw._id;raw.folder=null;
    raw.flags??={};raw.flags['sns-v14-dev']??={};raw.flags['sns-v14-dev'].acquisition=acq;
    const [created]=await this.actor.createEmbeddedDocuments('Item',[raw]);
    return created??null;
   }
  }
  if(item.actor&&item.actor.uuid!==this.actor.uuid&&isPhysicalInventoryItem(item)){
   try{
    if(item.actor.type==='loot'&&(item.actor.system?.lootSheetType??'loot')==='merchant'){
     const res=await purchaseLootItem(item.actor,this.actor,item.id,{quantity:1});
     return res.targetItem;
    }
    const qty=Number(item.system?.quantity??1);
    const moveQty=qty>1?await DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:`Transferir ${item.name}`},content:`<label>Quantidade (máx. ${qty})<input name="qty" type="number" min="1" max="${qty}" step="1" value="${qty}"></label>`,ok:{label:'Transferir',callback:(_,b)=>Number(b.form.elements.qty.value)}}):1;
    if(!moveQty)return null;
    const res=await transferInventoryItem(item.actor,this.actor,item.id,{quantity:moveQty});
    return res.targetItem;
   }catch(err){ui.notifications.warn(err.message);return null;}
  }
  return super._onDropItem(event,item);
 }
  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData);
    const deltaFields = [
      ["system.resources.vitality.value", this.actor.system.resources?.vitality?.value, { min: null, nullable: true }],
      ["system.resources.vitality.temp", this.actor.system.resources?.vitality?.temp, { min: 0, nullable: false }],
      ["system.resources.chakra.value", this.actor.system.resources?.chakra?.value, { min: 0, nullable: true }]
    ];
    for (const [path, cur, opts] of deltaFields) {
      const field = form.elements.namedItem(path);
      if (field) foundry.utils.setProperty(data, path, parseDeltaInput(field.value, cur, opts));
    }
    for (const path of ["system.movement.available", "system.finances.ryo"]) {
      const field = form.elements.namedItem(path);
      if (field?.value === "") foundry.utils.setProperty(data, path, null);
    }
    return biographyFormChanges(data,this.biographyBaseline,foundry.utils.cleanHTML);
  }
  static async chooseTab(event, target) {
    const valid = ["character", "actions", "inventory", "jutsus", "crafting", "skills", "features", "effects", "bio"];
    if (!valid.includes(target.dataset.tabid)) return;
    this.tabScroll??={};
    const panel=this.element?.querySelector('.panels');
    if(panel)this.tabScroll[this.activeTab]=panel.scrollTop;
    if (this.isEditable) await this.submit();
    this.activeTab = target.dataset.tabid;
    await this.render({ force: true });
    const nextPanel=this.element?.querySelector('.panels');
    if(nextPanel)nextPanel.scrollTop=this.tabScroll[this.activeTab]??0;
  }
  static async openActiveAptitudes(){
    this.activeTab='jutsus';
    this.jutsuTab='aptitudes';
    if(this.isEditable)await this.submit();
    await this.render({force:true});
  }
  static async chooseContext(event,target){
    const group=target.dataset.group,key=target.dataset.context;
    if(group==="actions"&&["encounter","exploration","downtime"].includes(key))this.actionTab=key;
    else if(group==="jutsus"&&["powers","techniques","aptitudes"].includes(key))this.jutsuTab=key;
    if(this.isEditable)await this.submit();
    await this.render({force:true});
  }
  static async editSkill(event,target){if(!this.isEditable)return;await this.submit();if(this.actor.system.derived.skills[target.dataset.skill])await new SnsStatEditor(this.actor,target.dataset.skill).render({force:true});}
  static async editIdentityText(event,target){
    if(!this.isEditable||!['languages','senses'].includes(target.dataset.field))return;
    const field=target.dataset.field,label=field==='languages'?'Idiomas':'Sentidos';
    const value=await DialogV2.prompt({classes:['sns-editor-dialog'],window:{title:label},content:'<label>'+label+'<input name="value" value="'+escapeHtml(this.actor.system.identity[field])+'"></label>',ok:{label:'Salvar',callback:(e,b)=>b.form.elements.value.value.trim()}});
    if(value!==null&&value!==undefined&&this.isEditable)await this.actor.update({['system.identity.'+field]:value});
  }
  static async createGrantedJutsu(event,target){if(!this.isEditable)return;await this.submit();await configureGrantedJutsu(this.actor,this.actor.items.get(target.dataset.itemId));}
  static async configurePower(event,target){if(!this.isEditable)return;const item=target.dataset.itemId?this.actor.items.get(target.dataset.itemId):null;if(item&&itemCategory(item)!=='powers')return;await new SnsPowerDialog(this.actor,item).render({force:true});}
  static async manageJutsus(event,target){const item=this.actor.items.get(target.dataset.itemId);if(item&&itemCategory(item)==='powers')await new SnsJutsuManager(this.actor,item).render({force:true});}
  static async useJutsu(event,target){if(this.actor.type==='npc'&&(this.actor.isOwner||game.user.isGM)){if(this.isEditable)await this.submit();return useJutsu(this.actor,this.actor.items.get(target.dataset.itemId));}if(!this.isEditable)return;await this.submit();await useJutsu(this.actor,this.actor.items.get(target.dataset.itemId));}
  static async shareJutsu(event,target){const item=this.actor.items.get(target.dataset.itemId);if(item&&(this.actor.isOwner||game.user.isGM))await shareTechniqueToChat(this.actor,item);}
  static async shareItem(event,target){const item=this.actor.items.get(target.dataset.itemId);if(item&&(this.actor.isOwner||game.user.isGM))await shareItemToChat(this.actor,item);}
  static async learnEffects(event,target){const item=this.actor.items.get(target.dataset.itemId);if(item&&itemCategory(item)==='powers')await new SnsPowerProgression(item).render({force:true});}
  static async buildJutsu(event,target){if(!this.isEditable)return;const item=this.actor.items.get(target.dataset.itemId),power=this.actor.items.get(target.dataset.powerId??item?.system.details.powerId);await new SnsJutsuBuilder(this.actor,power,item?.type==='jutsu'?item:null).render({force:true});}
  static async createEntry(event,target){
    if(!this.isEditable)return;
    const category=target.dataset.category,preferredType=ITEM_PROFILES[target.dataset.itemType]?target.dataset.itemType:typeForCategory(category);
    const result=await DialogV2.prompt({classes:["sns-editor-dialog"],window:{title:"Adicionar registro à ficha"},
      content:'<label>Tipo<select name="type">'+Object.entries(ITEM_PROFILES).map(([type,p])=>'<option value="'+type+'" '+(type===preferredType?'selected':'')+'>'+escapeHtml(p.label)+'</option>').join('')+'</select></label><label>Nome<input name="name" required></label>',
      ok:{label:"Criar e editar",callback:(event,button)=>({name:button.form.elements.name.value.trim(),type:button.form.elements.type.value})}});
    if(result?.name&&this.isEditable){const destination=result.type==='action'&&['standard','reaction','free','exploration','downtime'].includes(category)?category:ITEM_PROFILES[result.type].category;const [item]=await this.actor.createEmbeddedDocuments("Item",[{name:result.name,type:result.type,system:{category:destination,details:destination==='techniques'&&itemCategory(this.actor.items.get(target.dataset.powerId)??{})==='powers'?{powerId:target.dataset.powerId}:{}}}]);await item.sheet.render({force:true});}
  }
  static async removeEntry(event,target){
    if(!this.isEditable)return;const item=this.actor.items.get(target.dataset.itemId);if(!item)return;
    const yes=await DialogV2.confirm({window:{title:'Remover registro'},content:'<p>Remover '+escapeHtml(item.name)+' desta ficha?</p>'});
    if(yes&&this.isEditable)await item.delete();
  }
  static async toggleEquipped(event,target){
    if(!this.isEditable)return;
    const item=this.actor.items.get(target.dataset.itemId);
    if(!item)return;
    const inActions=target.hasAttribute('data-action-equip');
    if(!inActions)return item.update({'system.equipped':!item.system.equipped});
    if(item.type!=='weapon'||target.disabled)return;
    const equip=target.dataset.actionEquip==='sacar';
    if(item.system.equipped===equip||equip&&item.system.quantity<=0)return;
    this.stowedWeaponsOpen=Boolean(this.element.querySelector('[data-stowed-weapons]')?.open);
    target.disabled=true;
    try{
      await item.update({'system.equipped':equip});
      if(item.system.equipped!==equip||this.activeTab!=='actions'||this.actionTab!=='encounter')return;
      await this.render({force:true});
      const next=this.element.querySelector(`[data-action-equip][data-item-id="${CSS.escape(item.id)}"]`);
      const focus=equip||this.stowedWeaponsOpen?next:null;
      (focus??this.element.querySelector('[data-stowed-weapons] > summary')??next)?.focus({preventScroll:true});
    }catch(e){ui.notifications.warn(e.message);}
    finally{
      if(target.isConnected){
        target.disabled=false;
        target.focus({preventScroll:true});
      }
    }
  }
  static async editEntry(event,target){
    const item=this.actor.items.get(target.dataset.itemId);
    if(!item)return;
    await item.sheet.render({force:true});
  }
  static async changeQuantity(event,target){
    if(!this.isEditable)return;
    const item=this.actor.items.get(target.dataset.itemId);
    if(item)await item.update({"system.quantity":Math.max(0,item.system.quantity+Number(target.dataset.delta))});
  }
  static async browseEntries(event,target){await new SnsCatalog({actor:this.actor,category:target.dataset.category??'',powerId:target.dataset.powerId??''}).render({force:true});}
  static async _promptAdjustRyo(mode='add'){
    if(!this.isEditable)return;
    const isAdd=mode==='add';
    const current=Number(this.actor.system.finances?.ryo??0)||0;
    const title=isAdd?'Adicionar Ryo':'Remover Ryo';
    const label=isAdd?'Quantidade a adicionar (Ryo)':'Quantidade a remover (Ryo)';
    const amount=await DialogV2.prompt({
      classes:['sns-editor-dialog','sns-ryo-dialog'],
      window:{title},
      render:(_ev,dialog)=>{
        const root=dialog.element;
        const input=root.querySelector('input[name="amount"]');
        const out=root.querySelector('[data-ryo-after]');
        const sync=()=>{
          const val=Math.max(0,Math.trunc(Number(input?.value)||0));
          const after=isAdd?current+val:current-val;
          if(out)out.textContent=`${after} Ryo`;
        };
        input?.addEventListener('input',sync);
        sync();
      },
      content:`<p>Saldo atual: <strong>${current} Ryo</strong></p><label>${label}<input type="number" name="amount" min="1" step="1" value="1" autofocus></label><div class="ryo-preview"><span>Novo saldo estimado</span><strong data-ryo-after>${isAdd?current+1:current-1} Ryo</strong></div>`,
      ok:{label:title,callback:(_e,b)=>Math.trunc(Number(b.form.elements.amount.value))}
    });
    if(!amount||!this.isEditable)return;
    try{
      const res=await adjustActorRyo(this.actor,isAdd?amount:-amount);
      ui.notifications.info(`${isAdd?'Adicionado':'Removido'} ${amount} Ryo (saldo: ${res.after} Ryo).`);
    }catch(err){ui.notifications.warn(err.message);}
  }
  static async addRyo(){return ShinobiSheet._promptAdjustRyo.call(this,'add');}
  static async removeRyo(){return ShinobiSheet._promptAdjustRyo.call(this,'remove');}
  static async sellItem(event,target){
    if(!this.isEditable)return;
    const item=this.actor.items.get(target.dataset.itemId);
    if(!item)return;
    const maxQty=Math.max(1,Math.trunc(Number(item.system?.quantity??1)||1));
    const unitPrice=effectiveItemPrice(item,100);
    if(unitPrice<=0)return ui.notifications.warn(`${item.name} não possui preço informado para venda.`);
    const result=await DialogV2.prompt({
      classes:['sns-editor-dialog','sns-ryo-dialog'],
      window:{title:`Vender · ${item.name}`},
      render:(_ev,dialog)=>{
        const root=dialog.element;
        const qInput=root.querySelector('input[name="quantity"]');
        const rSel=root.querySelector('select[name="ratio"]');
        const out=root.querySelector('[data-sell-payout]');
        const sync=()=>{
          const q=Math.min(maxQty,Math.max(1,Math.trunc(Number(qInput?.value)||1)));
          const r=Number(rSel?.value??0.5);
          if(out)out.textContent=`+${Math.floor(unitPrice*q*r)} Ryo`;
        };
        qInput?.addEventListener('input',sync);
        rSel?.addEventListener('change',sync);
        sync();
      },
      content:`<p>Valor unitário: <strong>${unitPrice} Ryo</strong> (disponível: ${maxQty})</p><label>Quantidade a vender<input type="number" name="quantity" min="1" max="${maxQty}" step="1" value="1"></label><label>Taxa de venda<select name="ratio"><option value="0.5" selected>50% · Padrão de venda</option><option value="1">100% · Valor integral</option><option value="0.25">25% · Baixo interesse</option></select></label><div class="ryo-preview"><span>Total a receber</span><strong data-sell-payout>+${Math.floor(unitPrice*0.5)} Ryo</strong></div>`,
      ok:{label:'Confirmar venda',callback:(_e,b)=>({quantity:Number(b.form.elements.quantity.value),ratio:Number(b.form.elements.ratio.value)})}
    });
    if(!result||!this.isEditable)return;
    try{
      const res=await sellInventoryItem(this.actor,item.id,result);
      ui.notifications.info(`Vendido ${res.quantity}× ${res.itemName} por +${res.payout} Ryo (saldo: ${res.newRyo} Ryo).`);
    }catch(err){ui.notifications.warn(err.message);}
  }
  static async sellAllTreasure(){
    if(!this.isEditable)return;
    const yes=await DialogV2.confirm({classes:['sns-editor-dialog'],window:{title:'Vender objetos especiais'},content:'<p>Converter todos os objetos especiais com preço conhecido em Ryo (100% do valor)?</p>'});
    if(!yes||!this.isEditable)return;
    try{
      const res=await sellAllTreasureItems(this.actor,{ratio:1});
      if(!res.count)return ui.notifications.info('Nenhum objeto especial com preço informado para vender.');
      ui.notifications.info(`Vendidos ${res.count} objeto(s) por +${res.totalPayout} Ryo (saldo: ${res.newRyo} Ryo).`);
    }catch(err){ui.notifications.warn(err.message);}
  }
  static async editMoney(){
    if(!this.isEditable)return;
    const result=await DialogV2.prompt({classes:["sns-editor-dialog","sns-ryo-dialog"],window:{title:"Definir saldo de Ryo"},content:'<label>Saldo de Ryo<input type="number" min="0" step="1" name="value" value="'+(this.actor.system.finances.ryo ?? "")+'"></label><p>Deixe em branco para limpar o saldo conhecido.</p>',
      ok:{label:"Salvar",callback:(event,button)=>({value:button.form.elements.value.value===""?null:Number(button.form.elements.value.value)})}});
    if(result&&this.isEditable)try{await setActorRyo(this.actor,result.value);}catch(err){ui.notifications.warn(err.message);}
  }
  static async showEvolution(){if(this.isEditable)return ShinobiSheet.creationGuide.call(this);await new SnsEvolutionDialog(this).render({force:true});}
  static async editAttributes(){if(!this.isEditable)return;await this.submit();await new SnsStatEditor(this.actor).render({force:true});}
  static async editCombat() {
    if (!this.isEditable) return;
    await this.submit();
    const canEditBases=game.user.isGM || this.actor.system.phase!=="evolution";
    const content = COMBAT.map(([k,label])=>{
      const m=this.actor.system.modifiers[k];
      return '<fieldset><legend>'+escapeHtml(label)+'</legend><div class="sns-edit-grid"><label>Base<input name="base_'+k+'" type="number" min="0" step="1" value="'+this.actor.system.bases[k]+'" '+(canEditBases?'':'disabled')+'></label><label>Bônus de precisão<input name="bonus_'+k+'" type="number" step="1" value="'+m.value+'"></label><label>Origem<input name="origin_'+k+'" value="'+escapeHtml(m.origin)+'"></label></div></fieldset>';
    }).join('')+'<p>Bases de criação: total 12, transferência de até 2 pontos. Depois de fixadas, alteração depende do mestre. Bônus contextuais de ataque continuam no diálogo da rolagem.</p>';
    const result = await DialogV2.prompt({classes:["sns-editor-dialog"],
      window: { title: "Habilidades de combate · bases e ajustes" },position:{width:600},content,
      ok: { label: "Salvar", callback: (event, button) => {
        const data={},f=button.form.elements;
        for(const [k] of COMBAT){
          const base=Number(f['base_'+k].value),bonus=Number(f['bonus_'+k].value),origin=f['origin_'+k].value.trim();
          if(!Number.isInteger(base)||base<0||!Number.isInteger(bonus)||bonus&&!origin)throw new Error('Informe valores inteiros e a origem de cada bônus.');
          if(canEditBases)data['system.bases.'+k]=base;
          data['system.modifiers.'+k+'.value']=bonus;data['system.modifiers.'+k+'.origin']=origin;
        }
        return data;
      } }
    });
    if (result && this.isEditable) await this.actor.update(result);
  }
  static async editAuxiliary(){
    if(!this.isEditable)return;
    await this.submit();
    const keys=[['movement','Deslocamento'],['initiative','Iniciativa']];
    const content=keys.map(([k,label])=>{const m=this.actor.system.modifiers[k];return '<fieldset><legend>'+label+'</legend><label>Bônus<input name="bonus_'+k+'" type="number" step="1" value="'+m.value+'"></label><label>Origem<input name="origin_'+k+'" value="'+escapeHtml(m.origin)+'"></label></fieldset>';}).join('');
    const result=await DialogV2.prompt({classes:["sns-editor-dialog"],window:{title:'Deslocamento e iniciativa · ajustes'},content,
      ok:{label:'Salvar',callback:(event,button)=>{const data={},f=button.form.elements;for(const [k] of keys){const n=Number(f['bonus_'+k].value),origin=f['origin_'+k].value.trim();if(!Number.isInteger(n)||n&&!origin)throw new Error('Informe bônus inteiro e sua origem.');data['system.modifiers.'+k+'.value']=n;data['system.modifiers.'+k+'.origin']=origin;}return data;}}});
    if(result&&this.isEditable)await this.actor.update(result);
  }
  static async grant() {
    if (!game.user.isGM || !this.isEditable) return;
    const result = await DialogV2.prompt({classes:["sns-editor-dialog"],
      window: { title: "Conceder pontos · mestre" },
      content: '<label>Categoria<select name="category"><option value="attributes">Atributos</option><option value="skills">Perícias</option><option value="powers">Poderes</option><option value="social">Sociais</option></select></label><label>Quantidade<input name="amount" type="number" min="1" step="1" value="1"></label><label>Motivo<input name="note" required></label>',
      ok: { label: "Registrar concessão", callback: (event, button) => {
        const f = button.form.elements, amount = Number(f.amount.value), note = f.note.value.trim();
        if (!Number.isInteger(amount) || amount < 1 || !note) throw new Error("Informe quantidade positiva e motivo.");
        return { id: foundry.utils.randomID(), category: f.category.value, amount, note };
      } }
    });
    if (result && game.user.isGM) await this.actor.update({ "system.budgets.grants": [...this.actor.system.budgets.grants, result] });
  }
  static async rollTest(event, target) {
    if (!this.actor.isOwner) return;
    try {
      if(this.isEditable)await this.submit();
      const key = target.dataset.roll, isAttack = ['cc', 'cd'].includes(key);
      const entry=target.dataset.itemId?this.actor.items.get(target.dataset.itemId):null;
      if (!isAttack && !entry) {
        await SnsCheck.roll(this.actor, key, { event });
        return;
      }
      const blocked=illusionActionBlock(this.actor,{attack:isAttack,key});if(blocked)return ui.notifications.warn(blocked);
      const initial = testSpec(this.actor.system, key);
      if(entry&&itemCategory(entry)==='weapons'&&!weaponChecks(entry,Object.fromEntries(Object.entries(this.actor.system.derived.combat).map(([key,value])=>[key,value.precision])),this.actor.system.toObject(),this.actor.items).some(c=>c.key===key&&c.available))return ui.notifications.warn('Confira a forma de ataque, a quantidade e se a arma está em uso.');
      const capturedTargets=isAttack?Array.from(game.user.targets??[]):[];
      const name=entry?entry.name+' · '+initial.name:undefined;
      const eventParams=eventToRollParams(event);
      const initialMode=resolveInitialRollMode({event});
      const source=this.actor.system.toObject(),effects=characteristicEffects(this.actor);
      const rows=entry&&itemCategory(entry)==='weapons'?weaponCheckComponents(source,key,entry,this.actor.items):checkComponents(source,key,effects);
      const needDialog=!eventParams.skipDialog||senseContext(this.actor,key).required;
      const result=needDialog ? await SnsCheckDialog.prompt(this.actor,key,name,rows,{allowAcuity:!entry&&key==='cc',messageMode:initialMode}) :
        {spec:resolveCheck(source,key,rows,effects),messageMode:initialMode};
      if (!result || !this.actor.isOwner) return;
      const spec = result.spec, messageMode = rollMessageMode(result.messageMode);
      if(name)spec.name=name;
      const profile=isAttack?applySyntheticsToDamageProfile(this.actor,weaponDamageProfile(this.actor,entry,key)):null;
      const defState=isAttack&&profile?await prepareAttackDefense(this.actor,entry,profile,capturedTargets,{messageMode}):{defenseRequestUuid:'',postRollDefense:false};
      if(defState===null)return;
      const roll = await rollWithLegado(this.actor,spec,{kind:isAttack?'attack':'test',messageMode});
      const damageUse=isAttack&&profile?damageSnapshot(this.actor,entry,profile,capturedTargets,roll,spec):null;
      if(damageUse&&defState.defenseRequestUuid)damageUse.defenseRequestUuid=defState.defenseRequestUuid;
      if(damageUse&&defState.postRollDefense)damageUse.postRollDefense=true;
      const natural = roll.dice[0].results.filter(r => r.active !== false).reduce((a, r) => a + r.result, 0);
      await roll.toMessage({
        speaker: foundry.documents.ChatMessage.getSpeaker({ actor: this.actor }),
        flavor:checkFlavor(spec,{traits:attackTraitLabels(entry)}),flags:{...(key==='initiative'?{core:{initiativeRoll:true}}:{}),'sns-v14-dev':{...(damageUse?{damageUse}:{}),messageMode,check:{actorImg:this.actor.img,key:spec.key,natural}}}
      }, { messageMode });
      if(key==='initiative')await syncInitiativeToCombat(this.actor,roll.total);
    } catch (error) { ui.notifications.error(error.message); }
  }
}
