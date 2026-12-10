import {installCastUndo} from './cast-undo-service.mjs';
installCastUndo();
import {EffectItemSheet} from './effect-item-sheet.mjs';
import {ShinobiSheetV2} from './v2/shinobi-sheet-v2.mjs';
import {SupportingActorSheetV2} from './v2/supporting-sheet-v2.mjs';
import {ReferenceItemSheetV2} from './v2/item-sheet-v2.mjs';
import {EffectItemSheetV2} from './v2/effect-item-sheet-v2.mjs';
import {installV2ChromeHooks} from './v2/chrome.mjs';
import {resolveVillageProfile,resolveEffectiveTheme} from './v2/theme.mjs';
import {installEffectItemHooks} from './effect-item-service.mjs';
installEffectItemHooks();
import {installLegadoWorkflow} from './legado-workflow.mjs';
installLegadoWorkflow();
import {installLegadoHooks} from './legado-service.mjs';
installLegadoHooks();
import {installSystemSettingsHooks} from './system-settings.mjs';
installSystemSettingsHooks();
import {installMigrationHooks,runWorldMigrations} from './module/migration/runner.mjs';
installMigrationHooks();
import {installMessageIndex} from './message-index.mjs';
installMessageIndex();
import {installOwnedDamageHooks} from './damage-chat.mjs';
installOwnedDamageHooks();
import {installBookGrantHooks} from './book-grant-service.mjs';
installBookGrantHooks();
import {installPowerRecipeHooks} from './power-recipes.mjs';
installPowerRecipeHooks();
import {installProcessorAuthority} from './processor-authority.mjs';
installProcessorAuthority();
import {installNpcGeneratorHooks} from './npc-generator-ui.mjs';
import {acceptNpcSave} from './npc-jutsu-service.mjs';
import {installCraftHooks} from './crafting-service.mjs';
import {installPartyHooks} from './party-service.mjs';
import {SnsActorDirectory} from './party-directory.mjs';
import {resolveActiveParty} from './party-core.mjs';
import {installKuchiyoseHooks} from './kuchiyose-service.mjs';
import {refreshCraftMessages} from './crafting-ui.mjs';
import {installRestHooks} from './rest-service.mjs';
import {installEnvironmentHooks} from './environment-service.mjs';
import {refreshEnvironmentMessage} from './environment-ui.mjs';
import {installSupportHooks} from './support-service.mjs';
import {refreshSupportMessages} from './support-ui.mjs';
import {installJutsuAutomationHooks} from './jutsu-automation.mjs';
import {installPhantasmHooks} from './phantasm-service.mjs';
import {refreshPhantasmMessages} from './phantasm-ui.mjs';
import {installMagenHooks} from './magen-service.mjs';
import {refreshMagenMessages} from './magen-ui.mjs';
import {refreshEffectMessages} from './combat-chat-ui.mjs';
import {installDefenseHooks} from './defense-workflow.mjs';
import {installTransformationHooks} from './transformation-service.mjs';
import {animateVitality} from './vitality-animation.mjs';
import {configureConditionStatuses,installConditionStatusHooks} from './token-conditions.mjs';
import {SnsCombat,SnsCombatant} from './combat.mjs';
import {SnsCatalog} from './catalog.mjs';
import { ShinobiData, ReferenceItemData, SupportingActorData } from "./models.mjs";
import { ITEM_PROFILES, ACTOR_PROFILES } from './sheet-profiles.mjs';
import { SupportingActorSheet } from './supporting-sheet.mjs';
import { SnsItem } from './item.mjs';
import { ShinobiActor } from "./actor.mjs";
import { ShinobiSheet } from "./sheet.mjs";
import { calculate, testSpec } from "./kernel.mjs";
import { ReferenceItemSheet } from "./item-sheet.mjs";
import {guardJutsuMessageUpdate} from './jutsu-application.mjs';
import {guardDamageMessage,refreshDamageMessages} from './damage-chat.mjs';
import {installAttackSequenceHooks} from './attack-sequences.mjs';
import {installTextEnrichers} from './module/system/text-editor/enrichers.mjs';
import {installPostRollDefenseHooks} from './module/system/action/defense-flow.mjs';
import {SnsChatMessage} from './module/chat-message/document.mjs';
import {renderSnsChatCard} from './module/chat-message/card-router.mjs';
import {installEffectsPanel,snsEffectsPanel} from './module/hud/effects-panel.mjs';
import {installCanvasDropHooks} from './module/compendium-browser/canvas-drop.mjs';
import {SnsCompendiumBrowser} from './module/compendium-browser/index.mjs';
import {installCombatTrackerUI} from './module/encounter/combat-tracker-ui.mjs';
import {installHotbarDropHooks,snsMacroApi} from './module/system/macros.mjs';
import {SnsCheck} from './module/system/check/check.mjs';
import {SnsStrike,buildActorStrikes} from './module/system/action/strike.mjs';
import {SnsConditionManager} from './module/system/condition-manager.mjs';
import {SnsPredicate} from './module/rules/predicate.mjs';
import {validateRuleElements} from './module/rules/index.mjs';
import {CURRENT_SCHEMA_VERSION} from './module/migration/runner.mjs';
import {archiveLegacyCompendia} from './legacy-compendia.mjs';
import {OPTIONAL_RULES,ruleEnabled} from '../data/optional-rules.mjs';
import {rollSocialYinYangAction,socialYinYangState} from './social-yinyang.mjs';
import {rollGroupStealth} from './group-stealth.mjs';
import {declareHeroicAction,resetHeroicActionSession,heroicActionState,installHeroicActionHooks} from './heroic-action.mjs';
import {applySceneRecovery} from './rest-service.mjs';
import {setHachimonGate,toggleSageMode,setSenninkaStage,setJuuinkaStage} from './advanced-transformations.mjs';
import {storeByakugouChakra,releaseByakugouSeal,tickByakugouRegen} from './byakugou-service.mjs';
import {useRinneganPath,tickRinneganCooldown} from './rinnegan-paths.mjs';
import {coatWeaponWithPoison,consumeWeaponPoisonCharge,administerAntidote} from './poison-coating.mjs';
import {purchaseCatalogItem,transferItemBetweenActors,payMissionReward,missionRewardTable} from './economy-service.mjs';
import {coupleExplosiveTagToKunai,killerStrikeEffects} from './killer-taijutsu.mjs';
import {spawnLinkedToken,splitCloneChakra} from './summon-token-service.mjs';
import {resolveElementalClash,resolveElementalCombo,rollCollectiveCheck,shieldBlockCheck,reloadFirearm} from './tactical-assist.mjs';
import {rollBossRecharges,rollCreatureVitalityFormula} from './boss-recharge.mjs';
installEffectsPanel();
installV2ChromeHooks();
installCanvasDropHooks();
installCombatTrackerUI();
installHotbarDropHooks();
Hooks.once("init", () => {
  // Development servers cache the manifest. Load this stylesheet on clients even before their next server restart.
  if(!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>new URL(link.href,document.baseURI).pathname.endsWith('/styles/combat-ux.css'))){const style=document.createElement('link');style.rel='stylesheet';style.href='systems/sns-v14-dev/styles/combat-ux.css?v=d125';document.head.append(style);}
  if(!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>new URL(link.href,document.baseURI).pathname.endsWith('/styles/pf2e-sheet-polish.css'))){const style=document.createElement('link');style.rel='stylesheet';style.href='systems/sns-v14-dev/styles/pf2e-sheet-polish.css?v=3';document.head.append(style);}
  if(!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>new URL(link.href,document.baseURI).pathname.endsWith('/styles/pf2e-design-system.css'))){const style=document.createElement('link');style.rel='stylesheet';style.href='systems/sns-v14-dev/styles/pf2e-design-system.css?v=1';document.head.append(style);}
  for(const v2Css of ['v2-tokens.css','v2-ornaments.css','v2-scroll.css','v2-shinobi.css','v2-items.css','v2-support.css','v2-chrome.css','v2-fade.css','v2-foundry-theme.css']){
   if(!Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(link=>new URL(link.href,document.baseURI).pathname.endsWith('/styles/'+v2Css))){const style=document.createElement('link');style.rel='stylesheet';style.href='systems/sns-v14-dev/styles/'+v2Css+'?v=2';document.head.append(style);}
  }
  CONFIG.Actor.documentClass = ShinobiActor;
  CONFIG.ChatMessage.documentClass = SnsChatMessage;
  CONFIG.Combat.documentClass = SnsCombat;
  CONFIG.Combatant.documentClass = SnsCombatant;
  CONFIG.Combat.initiative = { formula: "1d8", decimals: 0 };
  configureConditionStatuses();
  installTextEnrichers();
  CONFIG.Item.documentClass = SnsItem;
  CONFIG.Actor.dataModels.shinobi = ShinobiData;
  for(const type of Object.keys(ITEM_PROFILES))CONFIG.Item.dataModels[type]=ReferenceItemData;
  for(const type of Object.keys(ACTOR_PROFILES))CONFIG.Actor.dataModels[type]=SupportingActorData;
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Actor,'sns-v14-dev',SupportingActorSheet,{types:Object.keys(ACTOR_PROFILES),makeDefault:true,label:'SNS · Atores de apoio'});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Actor, "sns-v14-dev", ShinobiSheet, {
    types: ["shinobi"], makeDefault: true, label: "SNS · Ficha"
  });
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Item,"sns-v14-dev",ReferenceItemSheet,{
    types:Object.keys(ITEM_PROFILES),makeDefault:true,label:"SNS · Itens e habilidades"
  });
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Item,'sns-v14-dev',EffectItemSheet,{types:['effect','condition'],makeDefault:true,label:'SNS · Efeito'});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Actor,'sns-v14-dev',SupportingActorSheetV2,{types:Object.keys(ACTOR_PROFILES),makeDefault:false,label:'SNS · Ficha V2'});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Actor,'sns-v14-dev',ShinobiSheetV2,{types:['shinobi'],makeDefault:false,label:'SNS · Ficha V2'});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Item,'sns-v14-dev',ReferenceItemSheetV2,{types:Object.keys(ITEM_PROFILES),makeDefault:false,label:'SNS · Ficha V2'});
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Item,'sns-v14-dev',EffectItemSheetV2,{types:['effect','condition'],makeDefault:false,label:'SNS · Ficha V2 · Efeito'});
  if(foundry?.applications?.sidebar?.tabs?.ActorDirectory)CONFIG.ui.actors=SnsActorDirectory;
  Handlebars.registerHelper("snsIsTab", (a, b) => a === b);
  game.sns = {
    calculate,
    testSpec,
    ShinobiSheet,
    v2:{ShinobiSheetV2,SupportingActorSheetV2,ReferenceItemSheetV2,EffectItemSheetV2,resolveVillageProfile,resolveEffectiveTheme},
    Check: SnsCheck,
    Strike: SnsStrike,
    buildActorStrikes,
    ConditionManager: SnsConditionManager,
    compendiumBrowser: SnsCompendiumBrowser,
    effectPanel: snsEffectsPanel,
    runWorldMigrations,
    macros: snsMacroApi,
    migrations: {
      currentVersion: CURRENT_SCHEMA_VERSION,
      run: runWorldMigrations
    },
    rules: {
      Predicate: SnsPredicate,
      validate: validateRuleElements
    },
    openCatalog:()=>new SnsCatalog().render({force:true}),
    optionalRules:{list:OPTIONAL_RULES,isEnabled:ruleEnabled},
    social:{state:socialYinYangState,rollAction:rollSocialYinYangAction},
    groupStealth:{roll:rollGroupStealth},
    heroicAction:{state:heroicActionState,declare:declareHeroicAction,reset:resetHeroicActionSession},
    recovery:{scene:applySceneRecovery},
    transformations:{setHachimonGate,toggleSageMode,setSenninkaStage,setJuuinkaStage},
    byakugou:{store:storeByakugouChakra,release:releaseByakugouSeal,tick:tickByakugouRegen},
    rinnegan:{usePath:useRinneganPath,tick:tickRinneganCooldown},
    poisons:{coatWeapon:coatWeaponWithPoison,consumeCharge:consumeWeaponPoisonCharge,antidote:administerAntidote},
    economy:{purchase:purchaseCatalogItem,transfer:transferItemBetweenActors,payMission:payMissionReward,rewards:missionRewardTable},
    killerTaijutsu:{coupleTag:coupleExplosiveTagToKunai,strikeEffects:killerStrikeEffects},
    summons:{spawnLinkedToken,splitCloneChakra},
    tactical:{elementalClash:resolveElementalClash,elementalCombo:resolveElementalCombo,collectiveCheck:rollCollectiveCheck,shieldBlock:shieldBlockCheck,reloadFirearm},
    boss:{rollRecharges:rollBossRecharges,rollVitality:rollCreatureVitalityFormula},
    get activeParty(){
      const id=(()=>{try{return game.settings?.get?.('sns-v14-dev','primaryParty')??'';}catch{return '';}})();
      return resolveActiveParty(game.actors??[],id);
    }
  };
});
Hooks.once("ready", () => {
  console.info("SNS MF1 · ready", { version: game.system.version, foundry: game.version });
});
Hooks.on('snsProcessorReady',()=>archiveLegacyCompendia().catch(error=>console.error('SNS · arquivo de compêndios legados',error)));
Hooks.on('renderChatMessageHTML',renderSnsChatCard);
Hooks.on('createItem',refreshEffectMessages);Hooks.on('updateItem',refreshEffectMessages);Hooks.on('deleteItem',refreshEffectMessages);
Hooks.on('createItem',refreshMagenMessages);Hooks.on('updateItem',refreshMagenMessages);
installAttackSequenceHooks();
Hooks.on('preUpdateChatMessage',guardDamageMessage);
Hooks.on('updateActor',refreshDamageMessages);
Hooks.on('updateActor',animateVitality);
installConditionStatusHooks();
installDefenseHooks();
installPostRollDefenseHooks();
installJutsuAutomationHooks();
installMagenHooks();
installPhantasmHooks();
Hooks.on('updateItem',refreshPhantasmMessages);
installTransformationHooks();
Hooks.on('preUpdateChatMessage',guardJutsuMessageUpdate);

for(const hook of ['renderCompendiumDirectory','renderItemDirectory'])Hooks.on(hook,(app)=>{const root=app.element;if(!root||root.querySelector('.sns-open-catalog'))return;const box=document.createElement('div');box.className='sns-catalog-banner';const button=document.createElement('button');button.type='button';button.className='sns-open-catalog';button.innerHTML='<i class="fa-solid fa-magnifying-glass"></i> Navegador SNS';button.addEventListener('click',()=>new SnsCatalog().render({force:true}));box.append(button);if(hook==='renderCompendiumDirectory'){const chips=document.createElement('div');chips.className='sns-catalog-quicktabs';for(const [cat,label]of [['weapons','Armas'],['techniques','Jutsus'],['aptitudes','Aptidões']]){const c=document.createElement('button');c.type='button';c.textContent=label;c.addEventListener('click',()=>new SnsCatalog({category:cat}).render({force:true}));chips.append(c);}box.append(chips);}(root.querySelector('.directory-footer')??root).append(box);});

installSupportHooks();
Hooks.on('updateItem',refreshSupportMessages);

installEnvironmentHooks();
Hooks.on('updateItem',refreshEnvironmentMessage);

installRestHooks();
installHeroicActionHooks();
installCraftHooks();
installPartyHooks();
installNpcGeneratorHooks();
installKuchiyoseHooks();
Hooks.on('updateActor',refreshCraftMessages);

Hooks.on('createChatMessage',message=>acceptNpcSave(message).catch(error=>ui.notifications.warn(error.message)));

Hooks.on('renderActorDirectory',(app,element)=>{const root=element instanceof HTMLElement?element:element?.[0]??app.element;if(!root)return;root.querySelector('.sns-first-sheet')?.remove();if(Array.from(game.actors).some(a=>a.type==='shinobi'))return;const note=document.createElement('p');note.className='sns-first-sheet';note.textContent=game.user.isGM?'Primeira ficha: crie um Shinobi e dê ao jogador a permissão Dono em Configurar propriedade.':game.user.can?.('ACTOR_CREATE')?'Use Criar ator e escolha Shinobi. Depois abra Criação do personagem na ficha.':'O mestre cria sua ficha e concede a permissão Dono. Ela aparecerá aqui; abra Criação do personagem para começar.';(root.querySelector('.directory-header')??root).append(note);});
Hooks.on('createActor',actor=>{if(actor.type==='shinobi')document.querySelectorAll('.sns-first-sheet').forEach(note=>note.remove());});
