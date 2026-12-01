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
  hint:'Remove Especialista, Maestria, Reflexos e Intuição da aquisição e ignora pré-requisitos que dependam delas.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleAutoExtraDamage',
  group:'gas',
  label:'Dano Extra automático (CC/CD ≥ 18)',
  hint:'Concede gratuitamente os benefícios de Dano Extra em ataques compatíveis ao atingir CC ou CD 18.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleSocialYinYang',
  group:'gas',
  label:'Regras Sociais Revisadas — Yin e Yang',
  hint:'Substitui Carisma/Manipulação pelos atributos fluidos Yin e Yang (2× mínimo de atributo) e libera 11 ações sociais roláveis.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleCriticalSpecialization',
  group:'gas',
  label:'Especialização de Crítico',
  hint:'Diferencia críticos por tipo: Corte (Sangrando ceil(DB/4)), Esmagamento (Ataque Debilitado −1 / 5 turnos) e Perfuração (Defesa Debilitada −1 / 5 turnos).',
  default:false,
  requiresReload:false,
  conflictsWith:['ruleKillerAdvancedTaijutsu']
 },
 {
  key:'ruleGroupStealth',
  group:'gas',
  label:'Furtividade em Grupo',
  hint:'Habilita rolagem coletiva na Equipe somando as margens contra a Dif oculta do mestre (Σ(resultado − Dif) ≥ 0).',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleAcceleratedRecovery',
  group:'gas',
  label:'Recuperação Acelerada por Cena',
  hint:'Libera o botão de recuperação passiva por troca de cena na ficha e na Equipe.',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleGridBoardMode',
  group:'gas',
  label:'Jogando com Tabuleiro (Grid 2m & Flanco)',
  hint:'Escala 2m por quadrado (CC e Passo Seguro = 2m), cálculo auxiliar de diagonais 1-2-1-2 e modificador de Flanco.',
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
  hint:'Permite a um jogador por sessão declarar crítico automático exclusivamente para proteger, apoiar ou salvar um aliado (sem causar dano).',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleHeroicFlaw',
  group:'encyclopedia',
  label:'Desvantagem Heróica (+2 PP na criação)',
  hint:'Permite registrar 1 desvantagem permanente aprovada pelo mestre na criação para receber +2 Pontos de Poder iniciais.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleDismemberment',
  group:'encyclopedia',
  label:'Desmembramento & Arrancar Olho',
  hint:'Em crítico natural 15–16 oferece rolagem 1d8 (1 = Amputado); em natural 16 permite tentar Arrancar Olho (Camuflagem Parcial permanente).',
  default:false,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'ruleExpandedChakraRestriction',
  group:'encyclopedia',
  label:'Restrição de Chakra Expandido',
  hint:'Impede Bunshin Básico em personagens com Chakra Expandido / Bijuu e alerta testes de ESP/Concentração em Kinobori e Tadayou.',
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
  hint:'Abertura sequencial do 1º ao 8º Portão com bônus progressivos, desgaste por turno e sequelas ao fechar.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureSenjutsuSenninkaEngine',
  group:'transformations',
  label:'Motor de Senjutsu / Modo Sábio & Senninka',
  hint:'Acúmulo de Energia Natural, ativação +20 CH / +30 Vit (D054) com remoção limpa ao fim da cena e controle de Senninka.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureJuuinkaEngine',
  group:'transformations',
  label:'Motor de Juuinka (Selo Amaldiçoado Nv 1 e Nv 2)',
  hint:'Ativação dos estágios do Selo Amaldiçoado com bônus, mutações e desgaste por turno.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureByakugouReserve',
  group:'transformations',
  label:'Reserva Acumulável Byakugou no In',
  hint:'Permite acumular chakra no Selo das Cem Forças entre descansos e liberá-lo com regeneração por turno.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureRinneganPaths',
  group:'transformations',
  label:'Painel dos Seis Caminhos (Rinnegan) & Doujutsus',
  hint:'Controles rápidos para os Seis Caminhos (recarga Deva, absorção Preta, invocações Animal) e estados de Doujutsu.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },

 // --- Bloco D: Subsistemas Táticos, Produção & Bestiário ---
 {
  key:'featureAdvancedPoisons',
  group:'subsystems',
  label:'Venenos Completos (Revestimento, Antídotos & Misturas)',
  hint:'Reveste armas/10 projéteis com cargas, fabrica/aplica Antídotos (com bônus Ninja Médico) e ativa os 26+ venenos vigentes.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureRyoriMechanicalBuffs',
  group:'subsystems',
  label:'Culinária Ryōri com Buffs Mecânicos, Validade & Aroma',
  hint:'Aplica Rule Elements reais dos pratos consumidos, rastreia conservação, penalidade de Aroma e rolador de Coleta/Caça.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureShopAndEconomy',
  group:'subsystems',
  label:'Economia de Loja (Compra com Ryo, Transferência & Missões)',
  hint:'Habilita compra direta com débito de Ryo no catálogo, transferência entre fichas e pagador de recompensas de missão.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureAdvancedSummonLinks',
  group:'subsystems',
  label:'Vínculos Avançados (Tokens de Clones, Kuchiyose & Marionetes)',
  hint:'Convoca tokens vinculados na cena, divide chakra de clones e gerencia Shirohigi/Akahigi/Hitokugutsu.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureElementalClashAndTools',
  group:'subsystems',
  label:'Confronto Elemental, Testes Coletivos, Escudos & Armas de Fogo',
  hint:'Assistente de Confronto/Combo Elemental no chat, rolador de Testes Coletivos, bloqueio por Escudo e munição de Armas de Fogo.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },
 {
  key:'featureBestiaryBossMechanics',
  group:'subsystems',
  label:'Bestiário: Recarga de Chefe & Dados de Vitalidade',
  hint:'Rola automaticamente recarga de habilidades (5–6 / 7–8) no turno de chefes e permite rolar dados de Vitalidade ao posicionar monstros.',
  default:true,
  requiresReload:false,
  conflictsWith:[]
 },

 // --- Bloco E: Homebrews Killer ---
 {
  key:'ruleKillerEconomy',
  group:'killer',
  label:'Killer: Economia Shinobi',
  hint:'Adota a escala de preços Killer, tabela de recompensas por Rank (E–S) e pagamentos do Livro Bingo.',
  default:false,
  requiresReload:true,
  conflictsWith:[]
 },
 {
  key:'ruleKillerAdvancedTaijutsu',
  group:'killer',
  label:'Killer: Taijutsu Avançado',
  hint:'Ataques corpo a corpo/desarmados ignoram ½ da dureza; armas Cortante/Marcial/Utilitária com efeitos de grau 3–4 e Acoplar Papel Bomba.',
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
   return v===undefined?def.default:Boolean(v);
  }
  const fn=globalThis.game?.settings?.get;
  if(typeof fn!=='function')return def.default;
  const v=fn.call(globalThis.game.settings,NS,key);
  return v===undefined?def.default:Boolean(v);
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
