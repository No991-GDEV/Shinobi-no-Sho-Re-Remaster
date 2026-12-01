// Mechanical Rule Elements and foraging profiles for Ryōri no Sho v1.2
export const RYORI_CATEGORY_EFFECTS=Object.freeze({
 'Pratos Regionais':{
  label:'Vigor da Região',
  rules:[{key:'FlatModifier',selector:'skill:atletismo',value:1,label:'Culinária Regional'}],
  aromaPenalty:0,
  spoilHours:24
 },
 'Rações & Campo':{
  label:'Sustento de Missão',
  rules:[{key:'FlatModifier',selector:'skill:concentracao',value:1,label:'Ração de Campo'}],
  aromaPenalty:0,
  spoilHours:168
 },
 'Pratos Medicinais':{
  label:'Recuperação Nutritiva',
  rules:[{key:'FlatModifier',selector:'attribute:vig',value:1,label:'Culinária Medicinal'}],
  aromaPenalty:-1,
  spoilHours:12
 },
 'Doces & Chás':{
  label:'Foco e Serenidade',
  rules:[{key:'FlatModifier',selector:'skill:prontidao',value:1,label:'Chá & Doçaria'}],
  aromaPenalty:0,
  spoilHours:48
 },
 'Lendárias':{
  label:'Banquete Lendário',
  rules:[
   {key:'FlatModifier',selector:'attribute:for',value:1,label:'Banquete Lendário'},
   {key:'FlatModifier',selector:'attribute:esp',value:1,label:'Banquete Lendário'},
   {key:'FlatModifier',selector:'skill:concentracao',value:2,label:'Banquete Lendário'}
  ],
  aromaPenalty:-2,
  spoilHours:6
 }
});

export const FORAGING_TERRAINS=Object.freeze([
 {id:'floresta',name:'Floresta / Planície',dc:11,skill:'ciencias_naturais',yieldBase:2},
 {id:'montanha',name:'Montanha / Caverna',dc:13,skill:'rastrear',yieldBase:2},
 {id:'deserto',name:'Deserto / Árido',dc:15,skill:'ciencias_naturais',yieldBase:1},
 {id:'costa',name:'Costa / Rios / Lagos',dc:10,skill:'ciencias_naturais',yieldBase:3}
]);

export function ryoriEffectRulesFor(category,quality='good'){
 const profile=RYORI_CATEGORY_EFFECTS[category]??RYORI_CATEGORY_EFFECTS['Pratos Regionais'];
 if(quality==='edible')return {rules:[],aromaPenalty:0,spoilHours:profile.spoilHours};
 const mult=quality==='great'?2:1;
 const rules=profile.rules.map(r=>({...r,value:(r.value||1)*mult}));
 return {rules,aromaPenalty:profile.aromaPenalty,spoilHours:profile.spoilHours};
}
