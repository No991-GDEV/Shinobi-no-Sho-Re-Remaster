// Declarative registry of optional rules, transformation engines and subsystems.
// All world toggles default to safe values (Basic 4.1b rules OFF for house/optional
// variants; official system engines ON and toggleable by the GM).
const NS='sns-v14-dev';

export const ACCELERATED_RECOVERY_PROFILES=Object.freeze([
 {id:'2nc',label:'Leve · 2× NC (Vitalidade e Chakra)'},
 {id:'2attr',label:'Moderada · 2× Vigor (Vit) e 2× Espírito (CH)'},
 {id:'full',label:'Intensa · 10 + 2× Vigor (Vit) e 5 + 2× Espírito (CH)'}
]);

export const OPTIONAL_RULE_GROUPS=Object.freeze([
 {id:'gas',title:'Regras Opcionais — Guia Avançado (2026)',subtitle:'Padrão do Livro Básico deixa todas desativadas até o mestre habilitar.'},
 {id:'encyclopedia',title:'Regras Opcionais — Básico & Enciclopédia (2.4.0)',subtitle:'Alternativas narrativas, heróicas e de progressão dupla.'},
 {id:'transformations',title:'Motores de Transformação & Reservas',subtitle:'Automação dos estágios avançados; desative se preferir controle manual na mesa.'},
 {id:'subsystems',title:'Subsistemas Táticos, Produção & Bestiário',subtitle:'Automação auxiliar de venenos, culinária, economia, invocações e chefes.'},
 {id:'killer',title:'Homebrews Killer (Economia & Taijutsu Avançado)',subtitle:'Regras alternativas completas dos suplementos Killer SNS.'}
]);

export const OPTIONAL_RULES=Object.freeze([
 // --- Bloco A: Guia Avançado do Shinobi 2026 ---
 {
  key:'ruleThreePpPerNc',
  group:'gas',
  label:'3 Pontos de Poder por NC',
  hint:'NC 4 começa com 6 PP, +3 PP por NC e +9 PP no NC 20 (total 60 PP em vez de 40 PP).',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleBanCombatSkillAptitudes',
  group:'gas',
  label:'Banir aptidões passivas de Habilidade de Combate',
  hint:'Remove Especialista, Maestria, Reflexos e Intuição da aquisição, suspende o bônus passivo de Reflexos enquanto ativa e dispensa pré-requisitos que dependam delas.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleAutoExtraDamage',
  group:'gas',
  label:'Dano Extra automático (CC/CD ≥ 18)',
  hint:'Soma automaticamente o bônus de Dano Extra em ataques de arma ao atingir CC ou CD ≥ 18 (+1 e +1 a cada 2 níveis acima de 18).',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleSocialYinYang',
  group:'gas',
  label:'Regras Sociais Revisadas — Yin e Yang',
  hint:'Substitui Carisma/Manipulação por Yin e Yang (2× mínimo de atributo, editáveis no editor de atributos) e libera as 11 ações sociais roláveis na aba Personagem.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleCriticalSpecialization',
  group:'gas',
  label:'Especialização de Crítico',
  hint:'Em críticos (grau 4) aplicados no chat, detalha os efeitos por tipo: Corte (Sangrando ⌈DB/4⌉), Esmagamento (Ataque Debilitado −1 / 5 turnos) e Perfuração (Defesa Debilitada −1 / 5 turnos).',
  default:false,
  requiresReload:false,
  conflictsWith:['ruleKillerAdvancedTaijutsu']
 },
 {
  key:'ruleGroupStealth',
  group:'gas',
  label:'Furtividade em Grupo',
  hint:'Habilita o botão Furtividade em Grupo na aba Exploração da Equipe, somando as margens contra a Dif do mestre (Σ(resultado − Dif) ≥ 0).',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleAcceleratedRecovery',
  group:'gas',
  label:'Recuperação Acelerada por Cena',
  hint:'Libera o botão de recuperação por troca de cena na barra lateral da ficha e na Equipe.',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleGridBoardMode',
  group:'gas',
  label:'Jogando com Tabuleiro (Grid 2m & Flanco)',
  hint:'Adota escala de 2m por quadrado no cálculo auxiliar (CC e Passo Seguro = 2m, diagonais 1-2-1-2 e verificação de flanco via API).',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleNonJinchuurikiBijuuPowers',
  group:'gas',
  label:'Hijutsus: Poderes das Bijuus para não-Jinchuuriki',
  hint:'Libera Aoi Katon, Sanbi Suiton, Yonbi Youton, Gobi Futton e Rokubi Suiton com acesso parcial a Tensai.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },

 // --- Bloco B: Livro Básico & Enciclopédia 2.4.0 ---
 {
  key:'ruleMultipleHijutsus',
  group:'encyclopedia',
  label:'Permitir 2 ou mais Hijutsus (Básico)',
  hint:'Remove a trava padrão de 1 clã/hijutsu por personagem. Atenção ao equilíbrio da campanha.',
  default:false,
  requiresReload:true,
  conflictsWith:['ruleTwoLimitedHijutsus']
 },
 {
  key:'ruleTwoLimitedHijutsus',
  group:'encyclopedia',
  label:'Dois Hijutsus Limitados (Enciclopédia)',
  hint:'Permite combinar 2 clãs/hijutsus restringindo o aprendizado à metade arredondada para baixo do total de aptidões.',
  default:false,
  requiresReload:true,
  conflictsWith:['ruleMultipleHijutsus']
 },
 {
  key:'ruleHeroicAction',
  group:'encyclopedia',
  label:'Ação Heróica (1×/sessão global)',
  hint:'Libera o botão Heróica na barra lateral (1×/sessão global, com envio ao mestre para jogadores) para crítico automático ao proteger ou apoiar um aliado, sem causar dano.',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleHeroicFlaw',
  group:'encyclopedia',
  label:'Desvantagem Heróica (+2 PP na criação)',
  hint:'Permite ao mestre registrar 1 Desvantagem Heróica na aba Personagem para conceder +2 Pontos de Poder iniciais.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleDismemberment',
  group:'encyclopedia',
  label:'Desmembramento & Arrancar Olho',
  hint:'Em críticos letais (natural 15–16) aplicados no chat, libera rolagem 1d8 de Desmembramento (1 = Amputado) e indica Arrancar Olho em natural 16.',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleExpandedChakraRestriction',
  group:'encyclopedia',
  label:'Restrição de Chakra Expandido',
  hint:'Bloqueia o uso de Bunshin Básico em personagens com Chakra Expandido, Jinchuuriki ou Jinchuuriki Falso.',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },

 // --- Bloco C: Motores de Transformação & Reservas ---
 {
  key:'featureAllBijuuTransformations',
  group:'transformations',
  label:'Motor de Transformação das 9 Bijuus (Ichibi a Kyuubi)',
  hint:'Habilita perfis de modos, caudas, tamanhos e técnicas exclusivas para todas as nove Bijuus além de Kokuō.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureHachimonEngine',
  group:'transformations',
  label:'Motor de Hachimon Tonkou (Oito Portões Celestiais)',
  hint:'Exibe controles dos 8 Portões na aba Ações quando a ficha possui Hachimon Tonkou (ou via menu do mestre), com bônus progressivos e desgaste de Vitalidade.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureSenjutsuSenninkaEngine',
  group:'transformations',
  label:'Motor de Senjutsu / Modo Sábio & Senninka',
  hint:'Exibe controles de Modo Sábio (+30 Vit / +20 CH / +2 FOR & PER) e Senninka na aba Ações quando a ficha possui o poder (ou via menu do mestre).',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureJuuinkaEngine',
  group:'transformations',
  label:'Motor de Juuinka (Selo Amaldiçoado Nv 1 e Nv 2)',
  hint:'Exibe controles do Selo Amaldiçoado (Nv 1 e Nv 2) na aba Ações quando a ficha possui Juuinka (ou via menu do mestre).',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureByakugouReserve',
  group:'transformations',
  label:'Reserva Acumulável Byakugou no In',
  hint:'Exibe reserva do Selo das Cem Forças na aba Ações quando a ficha possui Byakugou (ou via menu do mestre), regenerando Vitalidade por turno quando liberado.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureRinneganPaths',
  group:'transformations',
  label:'Painel dos Seis Caminhos (Rinnegan) & Doujutsus',
  hint:'Exibe os botões dos Seis Caminhos na aba Ações quando a ficha possui Rinnegan (ou via menu do mestre), avançando a recarga do Caminho Deva por turno.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },

 // --- Bloco D: Subsistemas Táticos, Produção & Bestiário ---
 {
  key:'featureAdvancedPoisons',
  group:'subsystems',
  label:'Venenos Completos (Revestimento, Antídotos & Misturas)',
  hint:'Libera revestimento de armas/projéteis com cargas e botão de Antídoto no Inventário, além das receitas vigentes.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureRyoriMechanicalBuffs',
  group:'subsystems',
  label:'Culinária Ryōri com Buffs Mecânicos, Validade & Aroma',
  hint:'Aplica Rule Elements reais nos pratos consumidos do Ryōri no Sho.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureShopAndEconomy',
  group:'subsystems',
  label:'Economia de Loja (Compra com Ryo, Transferência & Missões)',
  hint:'Habilita compra direta com Ryo (ícone de moeda) no Catálogo de equipamentos, pagamento de recompensas de missão na Equipe e transferência entre fichas.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureAdvancedSummonLinks',
  group:'subsystems',
  label:'Vínculos Avançados (Tokens de Clones, Kuchiyose & Marionetes)',
  hint:'Habilita serviços de convocação de tokens vinculados, divisão de chakra de clones e modelos especiais de marionetes via API.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureElementalClashAndTools',
  group:'subsystems',
  label:'Confronto Elemental, Testes Coletivos, Escudos & Armas de Fogo',
  hint:'Libera o botão Ferramentas Táticas na aba Ações (Confronto/Combo Elemental, Escudo, Recarga) e Teste Coletivo na aba Exploração da Equipe.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureBestiaryBossMechanics',
  group:'subsystems',
  label:'Bestiário: Recarga de Chefe & Dados de Vitalidade',
  hint:'Rola automaticamente recarga de habilidades (5–6 / 7–8) no turno de NPCs chefes e adiciona o botão Rolar Vitalidade no cabeçalho da ficha.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },

 // --- Bloco E: Homebrews Killer ---
 {
  key:'ruleKillerEconomy',
  group:'killer',
  label:'Killer: Economia Shinobi',
  hint:'Adota a escala Killer na tabela de recompensas por Rank (E–S) e pagamentos do Livro Bingo na Equipe.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleKillerAdvancedTaijutsu',
  group:'killer',
  label:'Killer: Taijutsu Avançado',
  hint:'Ataques corpo a corpo/desarmados ignoram ½ da dureza; substitui as aptidões listadas na aquisição, exibe efeitos de grau 3–4 no dano e libera Acoplar Papel Bomba no Inventário.',
  default:false,
  requiresReload:true,
  conflictsWith:['ruleCriticalSpecialization']
 }
]);

const RULE_MAP=new Map(OPTIONAL_RULES.map(r=>[r.key,r]));

export function ruleDefinition(key){
 return RULE_MAP.get(key)??null;
}

export function ruleEnabled(key,read=null){
 const def=RULE_MAP.get(key);
 if(!def)return false;
 try{
  if(typeof read==='function'){
   const v=read(key);
   return typeof v==='boolean'?v:def.default;
  }
  const fn=globalThis.game?.settings?.get;
  if(typeof fn!=='function')return def.default;
  const v=fn.call(globalThis.game.settings,NS,key);
  return typeof v==='boolean'?v:def.default;
 }catch{
  return def.default;
 }
}

export function ruleValue(key,fallback=null,read=null){
 try{
  if(typeof read==='function'){
   const v=read(key);
   return v===undefined?fallback:v;
  }
  const fn=globalThis.game?.settings?.get;
  if(typeof fn!=='function')return fallback;
  const v=fn.call(globalThis.game.settings,NS,key);
  return v===undefined?fallback:v;
 }catch{
  return fallback;
 }
}

export function detectRuleConflicts(values={}){
 const active=new Set(Object.entries(values).filter(([,v])=>v===true).map(([k])=>k));
 const conflicts=[];
 const seen=new Set();
 for(const rule of OPTIONAL_RULES){
  if(!active.has(rule.key))continue;
  for(const otherKey of rule.conflictsWith??[]){
   if(!active.has(otherKey))continue;
   const pairId=[rule.key,otherKey].sort().join('|');
   if(seen.has(pairId))continue;
   seen.add(pairId);
   const other=RULE_MAP.get(otherKey);
   conflicts.push({
    a:rule.key,
    b:otherKey,
    labelA:rule.label,
    labelB:other?.label??otherKey,
    message:`Conflito potencial: "${rule.label}" e "${other?.label??otherKey}" alteram a mesma regra.`
   });
  }
 }
 return conflicts;
}
