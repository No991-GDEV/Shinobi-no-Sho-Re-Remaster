// SNS Básico213–220,271–272; Hijutsus Vol.1 pp.22–52,54–56,79–82; Básico pp.202–207,239.
// Values are data, not PF2e rules.

function standardBijuuModes({hardnessBonus=0,canFly=false,extraTraits={}}={}){
 return [
  {id:'normal',name:'Normal',minLevel:1,rank:0,action:'Livre'},
  {id:'presence',name:'Presença Bijuu',minLevel:2,rank:1,action:'Livre',strength:1,hardness:0,lethal:true,grants:['beast'],...extraTraits},
  {id:'cloak',name:'Manto Bijuu',minLevel:2,rank:2,action:'Parcial',tails:true,hardness:1+hardnessBonus,lethal:true,accelerated:true,blockProjectiles:true,wear:true,grants:['beast','wave','arm'],...extraTraits},
  {id:'mode',name:'Modo Bijuu',minLevel:5,rank:3,action:'Parcial',tails:true,hardness:2+hardnessBonus,agility:2,lethal:true,accelerated:true,blockProjectiles:true,wear:true,restrictTechniques:true,grants:['beast','wave','arm','shot','bomb'],...extraTraits},
  {id:'form',name:'Forma Bijuu',minLevel:6,rank:4,action:'Parcial',control:true,tails:true,hardness:3+hardnessBonus,lethal:true,blockProjectiles:true,restrictTechniques:true,size:true,fly:canFly,grants:['beast','wave','shot','bomb'],...extraTraits}
 ];
}

function linearTails(countMax,startStrength=1){
 return Array.from({length:countMax},(_,i)=>({
  count:i+1,
  level:i+2,
  strength:Math.min(countMax,startStrength+Math.floor(i*0.8))
 }));
}

function standardBijuuTechniques(signature){
 return [
  {id:'beast',name:'Potência da Besta',minLevel:2,action:'Ataque corporal',test:'cc',cost:0,damage:'beast',duration:'Contínua',range:'Alcance corporal',sourcePages:'Básico217'},
  {id:'wave',name:'Onda de Chakra',minLevel:3,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'Meia-esfera · 2 m por nível',sourcePages:'Básico217–218'},
  {id:'arm',name:'Braço de Chakra',minLevel:4,action:'Parcial',test:'cc',cost:'level',damage:'unarmed',duration:'Sustentada',range:'10 m + 4 m por nível',sourcePages:'Básico218–219'},
  {id:'shot',name:'Disparo de Chakra',minLevel:5,action:'Padrão / Completa',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Básico219'},
  {id:'bomb',name:'Bijuudama',minLevel:7,action:'Completa',test:'cd',cost:'bomb',damage:'triple',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Básico220'},
  {id:'partial',name:'Transformação Parcial',minLevel:6,action:'Livre',test:'cc',cost:'half',damage:'unarmed',duration:'Sustentada',range:'5 m',sourcePages:'Básico216–217'},
  ...signature
 ];
}

const STANDARD_SIZES=[
 {level:6,name:'Enorme',body:3,movement:6,stealth:-1,intimidate:1,reach:3,token:4},
 {level:8,name:'Imenso',body:5,movement:9,stealth:-2,intimidate:2,reach:4,token:8},
 {level:10,name:'Colossal',body:7,movement:12,stealth:-2,intimidate:2,reach:5,token:16}
];

export const TRANSFORMATION_PROFILES=Object.freeze({
 falseBijuu:{
  id:'falseBijuu',name:'Jinchuuriki Falso',sourceId:'sns:power:hb-f05-jinchuuriki-falso',originId:'sns:hijutsu:hb-f05-jinchuuriki-falso',source:'Enciclopédia · Jinchuuriki Falso',maxLevel:10,controlLevel:10,falseBijuu:true,
  modes:[
   {id:'normal',name:'Normal',minLevel:1,rank:0,action:'Livre'},
   {id:'presence',name:'Presença do Selo',minLevel:2,rank:1,action:'Livre',strength:1,wear:true,grants:[]},
   {id:'cloak',name:'Manto Corrompido',minLevel:3,minUsedLevel:2,rank:2,action:'Parcial',tails:true,hardness:1,accelerated:true,blockProjectiles:true,wear:true,grants:[]},
   {id:'mode',name:'Modo Besta Instável',minLevel:5,rank:3,action:'Parcial',tails:true,hardness:2,agility:2,accelerated:true,blockProjectiles:true,wear:true,restrictTechniques:true,grants:[]}
  ],
  tails:Array.from({length:9},(_,i)=>({count:i+1,level:i+2,strength:Math.floor((i+2)/2)})),sizes:[],buffs:[],techniques:[]
 },
 shukaku:{
  id:'shukaku',bijuuKey:'shukaku',name:'Shukaku · Uma Cauda',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:ichibi-sabaku',accessRule:'ichibi-sabaku',
  source:'Hijutsus Vol.1 pp.29–33 · Sabaku',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes(),
  tails:[{count:1,level:2,strength:2}],
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Fuuton: Renkūdan (Bala de Ar Perfurante)',minLevel:4,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Hijutsus Vol.1 p.32'}
  ]),
  inherentTechniqueId:'signature'
 },
 matatabi:{
  id:'matatabi',bijuuKey:'matatabi',name:'Matatabi · Duas Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:nibi-aoi-katon',accessRule:'nibi-aoi-katon',
  source:'Hijutsus Vol.1 pp.34–35 · Aoi Katon',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes(),
  tails:[{count:1,level:2,strength:1},{count:2,level:3,strength:3}],
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Aoi Katon: Nezumikedama (Bola de Fogo Azul)',minLevel:3,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Hijutsus Vol.1 p.35'}
  ]),
  inherentTechniqueId:'signature'
 },
 isobu:{
  id:'isobu',bijuuKey:'isobu',name:'Isobu · Três Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:sanbi-sanbi-suiton',accessRule:'sanbi-sanbi-suiton',
  source:'Hijutsus Vol.1 pp.36–37 · Sanbi Suiton',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes({hardnessBonus:1}),
  tails:[{count:1,level:2,strength:1},{count:2,level:3,strength:2},{count:3,level:4,strength:3}],
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Sangoshō (Soco de Coral)',minLevel:4,action:'Padrão',test:'cc',cost:'level',damage:'unarmed',duration:'Contínua',range:'Toque',sourcePages:'Hijutsus Vol.1 p.37'}
  ]),
  inherentTechniqueId:'signature'
 },
 son_goku:{
  id:'son_goku',bijuuKey:'son_goku',name:'Son Gokū · Quatro Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:yonbi-yonbi-youton',accessRule:'yonbi-yonbi-youton',
  source:'Hijutsus Vol.1 pp.38–39 · Yonbi Youton',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes(),
  tails:linearTails(4,1),
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Youton: Shakuryūgan no Jutsu',minLevel:5,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Hijutsus Vol.1 p.39'}
  ]),
  inherentTechniqueId:'signature'
 },
 gobi:{
  id:'gobi',bijuuKey:'gobi',name:'Kokuō · Cinco Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:gobi-gobi-futton',accessRule:'gobi-gobi-futton',
  source:'Básico213–220,271–272 · Hijutsus40–43',maxLevel:10,controlLevel:6,
  modes:[
   {id:'normal',name:'Normal',minLevel:1,rank:0,action:'Livre'},
   {id:'presence',name:'Presença Bijuu',minLevel:2,rank:1,action:'Livre',strength:1,hardness:0,lethal:true,grants:['beast']},
   {id:'cloak',name:'Manto Bijuu',minLevel:2,rank:2,action:'Parcial',tails:true,hardness:1,lethal:true,accelerated:true,blockProjectiles:true,wear:true,grants:['beast','wave','arm']},
   {id:'mode',name:'Modo Bijuu',minLevel:5,rank:3,action:'Parcial',tails:true,hardness:2,agility:2,lethal:true,accelerated:true,blockProjectiles:true,wear:true,restrictTechniques:true,grants:['beast','wave','arm','shot','bomb']},
   {id:'form',name:'Forma Bijuu',minLevel:6,rank:4,action:'Parcial',control:true,tails:true,hardness:3,lethal:true,blockProjectiles:true,restrictTechniques:true,size:true,grants:['beast','wave','shot','bomb','horn']}
  ],
  tails:[{count:1,level:2,strength:1},{count:2,level:3,strength:3},{count:3,level:4,strength:3},{count:4,level:5,strength:3},{count:5,level:6,strength:4}],
  sizes:STANDARD_SIZES,
  buffs:[
   {id:'acceleration',name:'Aceleração-Vapor',minLevel:5,action:'Parcial',duration:'Sustentada',cost:3,accelerated:true,armorPenaltyExempt:true,agilityTests:[{level:8,value:3}],incompatibleModes:['cloak','mode','form'],requiresArmor:true},
   {id:'force',name:'Força-Vapor',minLevel:5,action:'Parcial / Livre com Aceleração-Vapor',duration:'Sustentada',steps:[{level:5,value:4,cost:4},{level:7,value:5,cost:5},{level:9,value:6,cost:6},{level:10,value:8,cost:7}],incompatibleModes:['cloak','mode','form'],requiresArmor:true}
  ],
  techniques:[
   {id:'beast',name:'Potência da Besta',minLevel:2,action:'Ataque corporal',test:'cc',cost:0,damage:'beast',duration:'Contínua',range:'Alcance corporal',sourcePages:'Básico217'},
   {id:'wave',name:'Onda de Chakra',minLevel:3,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'Meia-esfera · 2 m por nível',sourcePages:'Básico217–218'},
   {id:'arm',name:'Braço de Chakra',minLevel:4,action:'Parcial',test:'cc',cost:'level',damage:'unarmed',duration:'Sustentada',range:'10 m + 4 m por nível',sourcePages:'Básico218–219'},
   {id:'shot',name:'Disparo de Chakra',minLevel:5,action:'Padrão / Completa',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Básico219'},
   {id:'bomb',name:'Bijuudama',minLevel:7,action:'Completa',test:'cd',cost:'bomb',damage:'triple',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Básico220'},
   {id:'horn',name:'Tsunoori',minLevel:8,action:'Atropelar',test:'cc',cost:4,damage:'horn',duration:'Instantânea',range:'Alcance corporal',sourcePages:'Hijutsus41',contentId:'sns:jutsu:tsunoori'},
   {id:'boil',name:'Ebulição',minLevel:2,action:'Padrão',test:'none',cost:'level',damage:'boil',duration:'Instantânea',range:'Meia-esfera / círculo · 2 m',sourcePages:'Hijutsus42'},
   {id:'partial',name:'Transformação Parcial',minLevel:6,action:'Livre',test:'cc',cost:'half',damage:'unarmed',duration:'Sustentada',range:'5 m',sourcePages:'Básico216–217'}
  ],
  inherentTechniqueId:'boil',
  armorId:'sns:jutsu:armadura-a-vapor'
 },
 saiken:{
  id:'saiken',bijuuKey:'saiken',name:'Saiken · Seis Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:rokubi-rokubi-suiton',accessRule:'rokubi-rokubi-suiton',
  source:'Hijutsus Vol.1 pp.43–45 · Rokubi Suiton',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes(),
  tails:linearTails(6,1),
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Sankai (Ácido Corrosivo / Bolhas)',minLevel:4,action:'Padrão',test:'cd',cost:'level',damage:'double',duration:'Instantânea',range:'15 m + 6 m por nível',sourcePages:'Hijutsus Vol.1 p.45'}
  ]),
  inherentTechniqueId:'signature'
 },
 chomei:{
  id:'chomei',bijuuKey:'chomei',name:'Chōmei · Sete Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:nanabi',accessRule:'nanabi',
  source:'Hijutsus Vol.1 pp.46–47 · Nanabi',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes({canFly:true}),
  tails:linearTails(7,1),
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Mushikui / Pó Escama Cegante',minLevel:3,action:'Padrão',test:'none',cost:'level',damage:'none',duration:'Contínua',range:'Meia-esfera · 2 m por nível',sourcePages:'Hijutsus Vol.1 p.47'}
  ]),
  inherentTechniqueId:'signature'
 },
 gyuki:{
  id:'gyuki',bijuuKey:'gyuki',name:'Gyūki · Oito Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:hachibi',accessRule:'hachibi',
  source:'Hijutsus Vol.1 pp.48–49 · Hachibi',maxLevel:10,controlLevel:6,
  modes:standardBijuuModes(),
  tails:linearTails(8,1),
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Sumi Bunshin / Nuvem de Tinta',minLevel:4,action:'Padrão',test:'none',cost:'level',damage:'none',duration:'Cena',range:'Meia-esfera · 2 m por nível',sourcePages:'Hijutsus Vol.1 p.49'}
  ]),
  inherentTechniqueId:'signature'
 },
 kyuubi:{
  id:'kyuubi',bijuuKey:'kyuubi',name:'Kurama · Nove Caudas',sourceId:'sns:power:jinchuuriki',originId:'sns:feature:kyuubi',accessRule:'kyuubi',
  source:'Básico pp.220–222 · Hijutsus Vol.1 pp.50–52',maxLevel:10,controlLevel:6,
  modes:[
   ...standardBijuuModes({hardnessBonus:0}),
   {id:'kcm',name:'Modo Chakra da Kurama',minLevel:8,rank:5,control:true,action:'Parcial',hardness:3,strength:6,agility:6,lethal:true,accelerated:true,blockProjectiles:true,grants:['beast','wave','arm','shot','bomb']}
  ],
  tails:linearTails(9,1),
  sizes:STANDARD_SIZES,
  buffs:[],
  techniques:standardBijuuTechniques([
   {id:'signature',name:'Sensor de Intenções Negativas & Rugido Sônico',minLevel:5,action:'Padrão',test:'none',cost:'level',damage:'double',duration:'Cena',range:'15 m + 6 m por nível',sourcePages:'Hijutsus Vol.1 pp.51–52'}
  ]),
  inherentTechniqueId:'signature'
 }
});

export const ADVANCED_TRANSFORMATION_PROFILES=Object.freeze({
 hachimon:{
  id:'hachimon',
  name:'Hachimon Tonkou (Oito Portões Celestiais)',
  source:'Básico 4.1b pp.202–207',
  sourceIds:['sns:power:hachimon-tonkou','sns:hijutsu:hachimon-tonkou'],
  stages:[
   {level:1,id:'kaimon',name:'1º Portão · Kaimon (Abertura)',for:1,agi:1,movement:2,wearVitality:2,accelerated:false,aftermath:'fadigado'},
   {level:2,id:'kyumon',name:'2º Portão · Kyūmon (Descanso)',for:2,agi:2,movement:4,wearVitality:3,accelerated:false,aftermath:'fadigado'},
   {level:3,id:'seimon',name:'3º Portão · Seimon (Vida)',for:3,agi:3,movement:6,wearVitality:4,accelerated:true,aftermath:'fadigado'},
   {level:4,id:'shomon',name:'4º Portão · Shōmon (Ferimento)',for:4,agi:4,movement:8,wearVitality:6,accelerated:true,aftermath:'exausto'},
   {level:5,id:'tomon',name:'5º Portão · Tomon (Limite)',for:5,agi:5,movement:10,wearVitality:8,accelerated:true,aftermath:'exausto'},
   {level:6,id:'keimon',name:'6º Portão · Keimon (Visão)',for:6,agi:6,movement:12,wearVitality:10,accelerated:true,aftermath:'exausto'},
   {level:7,id:'kyomon',name:'7º Portão · Kyōmon (Maravilha)',for:8,agi:7,movement:15,wearVitality:14,accelerated:true,aftermath:'incapacitado'},
   {level:8,id:'shimon',name:'8º Portão · Shimon (Morte)',for:12,agi:10,movement:20,wearVitality:20,accelerated:true,aftermath:'morte'}
  ]
 },
 senjutsu:{
  id:'senjutsu',
  name:'Senjutsu · Modo Sábio',
  source:'Básico p.239 · GAS pp.16–21 · D054',
  sourceIds:['sns:hijutsu:senjutsu'],
  chakraBonus:20,
  vitalityBonus:30,
  forBonus:2,
  perBonus:2,
  movementBonus:3,
  hardnessBonus:1,
  gatherTurnsRequired:1
 },
 senninka:{
  id:'senninka',
  name:'Senninka (Transformação Eremita)',
  source:'Hijutsus Vol.1 pp.79–82',
  sourceIds:['sns:power:senninka','sns:hijutsu:senninka'],
  stages:[
   {id:'partial',name:'Transformação Parcial',minLevel:1,for:2,vig:1,hardness:1,furyDc:12},
   {id:'full',name:'Transformação Completa',minLevel:3,for:4,vig:3,hardness:2,furyDc:16}
  ]
 },
 juuinka:{
  id:'juuinka',
  name:'Juuinka (Selo Amaldiçoado)',
  source:'Hijutsus Vol.1 pp.54–56',
  sourceIds:['sns:hijutsu:juuinka'],
  stages:[
   {id:'nv1',name:'Selo Amaldiçoado · Nível 1',for:2,agi:1,esp:2,wearVitality:2,wearChakra:0,hardness:0},
   {id:'nv2',name:'Selo Amaldiçoado · Nível 2',for:4,agi:2,esp:4,wearVitality:4,wearChakra:0,hardness:1}
  ]
 }
});
