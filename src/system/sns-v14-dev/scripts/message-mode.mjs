const ns='sns-v14-dev';
export const ROLL_MODES=Object.freeze(['public','gm','blind','self']);
export const CARD_MODES=Object.freeze(['public','gm','blind','self','ic']);

export function currentMessageMode(){
 try{return globalThis.game?.settings?.get?.('core','messageMode')??'public';}
 catch{return 'public';}
}

export function rollMessageMode(mode=currentMessageMode()){
 return ROLL_MODES.includes(mode)?mode:'public';
}

export function cardMessageMode(mode=currentMessageMode()){
 return CARD_MODES.includes(mode)?mode:'public';
}

export function eventToRollParams(event,{showDialogDefault}={}){
 const defaultShow=typeof showDialogDefault==='boolean'?showDialogDefault:(globalThis.game?.user?.getFlag?.(ns,'showCheckDialogs')!==false);
 if(!event||!('shiftKey' in event||'ctrlKey' in event||'metaKey' in event)){
  return {skipDialog:!defaultShow,messageMode:null};
 }
 const skipDialog=event.shiftKey?defaultShow:!defaultShow;
 const isSecretClick=Boolean(event.ctrlKey||event.metaKey);
 const messageMode=isSecretClick?(globalThis.game?.user?.isGM?'gm':'blind'):null;
 return {skipDialog,messageMode};
}

export function resolveInitialRollMode({secret=false,messageMode=null,event=null}={}){
 if(messageMode!==null&&messageMode!==undefined&&messageMode!==''){
  return rollMessageMode(messageMode);
 }
 const eventMode=eventToRollParams(event).messageMode;
 if(secret||eventMode){
  return globalThis.game?.user?.isGM?'gm':'blind';
 }
 return rollMessageMode(currentMessageMode());
}

export function isPrivateMessageMode(mode){
 return ['gm','blind','self'].includes(mode);
}

export function messageModeOf(message,fallback='public'){
 if(!message)return cardMessageMode(fallback);
 const flagged=message.getFlag?.(ns,'messageMode')??message.flags?.[ns]?.messageMode;
 const whisper=Array.from(message.whisper??[]);
 const blind=!!message.blind;
 if(CARD_MODES.includes(flagged)){
  if(blind)return 'blind';
  if(!whisper.length)return flagged==='ic'?'ic':'public';
  if(isPrivateMessageMode(flagged))return flagged;
 }
 if(blind)return 'blind';
 if(!whisper.length)return 'public';
 const gmCount=globalThis.game?.users?.filter?.(u=>u.isGM)?.length??1;
 if(whisper.length===1&&whisper[0]===message.author?.id&&(!message.author?.isGM||gmCount>1))return 'self';
 return 'gm';
}

export function inheritMessageMode(parentMessage,fallback=currentMessageMode()){
 const parent=parentMessage?messageModeOf(parentMessage,'public'):'public';
 return isPrivateMessageMode(parent)?rollMessageMode(parent):rollMessageMode(fallback);
}

export function withMessageModeFlag(data,mode){
 const resolved=cardMessageMode(mode);
 return {
  ...data,
  flags:{
   ...(data?.flags??{}),
   [ns]:{
    ...(data?.flags?.[ns]??{}),
    messageMode:resolved
   }
  }
 };
}

export async function createChatCard(data,{messageMode,cls=foundry.documents.ChatMessage}={}){
 const mode=cardMessageMode(messageMode);
 return cls.create(withMessageModeFlag(data,mode),{messageMode:mode});
}
