import {ruleEnabled} from '../data/optional-rules.mjs';
import {escapeHtml} from './kernel.mjs';
import {createChatCard} from './message-mode.mjs';

const ns='sns-v14-dev';

// Killer-SNS-Economia-Shinobi.docx: Ranks E-S & Livro Bingo
export const KILLER_MISSION_REWARDS=Object.freeze({
 E:{label:'Rank E (Tarefas na Vila)',min:1000,max:1000},
 D:{label:'Rank D (Baixo Risco)',min:5000,max:50000},
 C:{label:'Rank C (Escolta / Fronteira)',min:30000,max:100000},
 B:{label:'Rank B (Combate Shinobi)',min:80000,max:200000},
 A:{label:'Rank A (Segurança Nacional)',min:150000,max:1000000},
 S:{label:'Rank S (Nível Kage / Global)',min:1000000,max:5000000}
});

export const BASIC_MISSION_REWARDS=Object.freeze({
 E:{label:'Rank E',min:10,max:50},
 D:{label:'Rank D',min:50,max:200},
 C:{label:'Rank C',min:200,max:600},
 B:{label:'Rank B',min:600,max:1500},
 A:{label:'Rank A',min:1500,max:4000},
 S:{label:'Rank S',min:4000,max:10000}
});

export function missionRewardTable(killerScale=ruleEnabled('ruleKillerEconomy')){
 return killerScale?KILLER_MISSION_REWARDS:BASIC_MISSION_REWARDS;
}

export async function purchaseCatalogItem(actor,entry,{qty=1,priceOverride=null}={}){
 if(!ruleEnabled('featureShopAndEconomy'))throw Error('A compra com Ryo está desativada nas configurações.');
 if(!actor?.isOwner)throw Error('Você precisa controlar a ficha para comprar itens.');
 const count=Math.max(1,Math.floor(Number(qty)||1));
 const doc=entry?.document??entry;
 const unitPrice=priceOverride!==null?Number(priceOverride):Number(doc?.system?.details?.price??0);
 if(!Number.isFinite(unitPrice)||unitPrice<0)throw Error('Preço inválido para compra.');
 const totalCost=Math.round(unitPrice*count);
 const currentRyo=Number(actor.system?.finances?.ryo??0);
 if(currentRyo<totalCost)throw Error(`Ryo insuficiente (${currentRyo} / ${totalCost} Ryo) para comprar ${doc?.name||'item'}.`);
 const itemData=structuredClone(doc);
 delete itemData._id;
 itemData.system={...(itemData.system??{}),quantity:count};
 const created=await actor.createEmbeddedDocuments('Item',[itemData]);
 await actor.update({'system.finances.ryo':currentRyo-totalCost});
 if(globalThis.ChatMessage?.create){
  await createChatCard({speaker:foundry.documents.ChatMessage.getSpeaker({actor}),content:`<div class="sns-chat-flavor"><strong>Compra realizada</strong><p>${escapeHtml(actor.name)} adquiriu ${count}× <strong>${escapeHtml(itemData.name)}</strong> por ${totalCost} Ryo (saldo: ${currentRyo-totalCost} Ryo).</p></div>`});
 }
 return {created:created?.[0]??itemData,totalCost,balanceAfter:currentRyo-totalCost};
}

export async function transferItemBetweenActors(fromActor,toActor,itemId,{qty=1}={}){
 if(!ruleEnabled('featureShopAndEconomy'))throw Error('A transferência de economia está desativada.');
 if(!fromActor?.isOwner&&!globalThis.game?.user?.isGM)throw Error('Sem permissão na ficha de origem.');
 if(!toActor)throw Error('Informe a ficha de destino.');
 const item=fromActor.items?.get?.(itemId);
 if(!item)throw Error('Item não encontrado na ficha de origem.');
 const currentQty=Number(item.system?.quantity??1);
 const moveQty=Math.max(1,Math.min(currentQty,Math.floor(Number(qty)||1)));
 const copyData=item.toObject?item.toObject():structuredClone(item);
 delete copyData._id;
 copyData.system={...(copyData.system??{}),quantity:moveQty};
 await toActor.createEmbeddedDocuments('Item',[copyData]);
 if(currentQty>moveQty)await item.update({'system.quantity':currentQty-moveQty});
 else await item.delete();
 return {moved:moveQty,itemName:item.name,from:fromActor.name,to:toActor.name};
}

export async function payMissionReward(actors,{rank='D',amount=null,bingoBounty=0,killerScale=ruleEnabled('ruleKillerEconomy')}={}){
 if(!ruleEnabled('featureShopAndEconomy'))throw Error('O pagamento de missões está desativado.');
 if(!globalThis.game?.user?.isGM)throw Error('Somente o mestre paga recompensas de missão.');
 const list=Array.isArray(actors)?actors:[actors];
 if(!list.length)throw Error('Nenhum destinatário informado.');
 const table=missionRewardTable(killerScale);
 const tier=table[String(rank).toUpperCase()]??table.D;
 const totalPool=(amount!==null?Number(amount):tier.min)+Math.max(0,Number(bingoBounty)||0);
 const share=Math.floor(totalPool/list.length);
 for(const a of list){
  const cur=Number(a.system?.finances?.ryo??0);
  await a.update({'system.finances.ryo':cur+share});
 }
 return {rank,killerScale,totalPool,perActor:share,recipients:list.length};
}
