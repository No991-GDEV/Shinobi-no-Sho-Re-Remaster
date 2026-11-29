// Owned consultation states from an explicit rule, not new purchasable book items.
export const RUNTIME_STATES={
 'sns:state:ilusao-mental':{name:'Ilusão mental',description:'Compulsão ou Aflição de Magen. As condições aplicadas aparecem separadamente. Notar permite reconhecer uma Compulsão a partir do segundo turno; não a cancela. Kai ou dano suficiente podem encerrar o grupo conforme as regras. Aplique alcance, transmissão e condições da técnica durante o uso.'},
 'sns:state:imunidade-fascinio':{name:'Imunidade a Êxtase / Fascinar',description:'Um turno de imunidade após se libertar de Êxtase ou Fascinar. Não é uma imunidade geral a genjutsu.'},
 'sns:state:audicao-prejudicada':{name:'Audição prejudicada',description:'Debilitado−2 somente em Procurar e Prontidão auditivos. Escolha o contexto auditivo no teste; não penaliza testes visuais. Habilidades de Sensor ligadas à audição também são prejudicadas.'},
 'sns:state:olfato-anulado':{name:'Olfato anulado',description:'Perde a capacidade de sentir cheiros. Sensor ligado a olfato também é afetado. Não altera outros sentidos.'},
 'sns:state:desorientado':{name:'Desorientado',description:'Fracasso automático em Rastrear e perde o senso de direção. Sensores recebem +2 para identificar o genjutsu. Encerrar a ilusão remove este estado.'},
 'sns:state:deslocamento-forcado':{name:'Deslocamento forçado',description:'Falha na resistência ao deslocamento. Mova o token conforme a distância, a direção e os obstáculos da técnica. Encerre o efeito após o movimento.'},
 'sns:state:camuflagem-visual-parcial':{name:'Visão prejudicada · camuflagem parcial',description:'A vítima sofre as penalidades de camuflagem visual parcial conforme a técnica de origem: erro no ataque com 1 ou 2 em 1d8, após o teste de acerto. Críticos dispensam este dado. Defina a localização e o Sensor antes de resolver o erro. Não equivale a Cego. Limpeza e duração seguem a observação.'},
 'sns:state:camuflagem-visual-total':{name:'Visão prejudicada · camuflagem total',description:'A vítima sofre as penalidades de camuflagem visual total conforme a técnica de origem: erro no ataque com 1 a 4 em 1d8, após o teste de acerto. Críticos dispensam este dado. Defina a localização e o Sensor antes de resolver o erro. Não equivale a Cego. Limpeza e duração seguem a observação.'}
};
export const STATE_ICONS={
 'sns:state:ilusao-mental':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/controlled.webp',
 'sns:state:imunidade-fascinio':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/restrained.webp',
 'sns:state:audicao-prejudicada':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/deafened.webp',
 'sns:state:olfato-anulado':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/sickened.webp',
 'sns:state:desorientado':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/confused.webp',
 'sns:state:deslocamento-forcado':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/prone.webp',
 'sns:state:camuflagem-visual-parcial':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/concealed.webp',
 'sns:state:camuflagem-visual-total':'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/blinded.webp'
};
export function runtimeStateCopy(id){const def=RUNTIME_STATES[id];if(!def)throw Error('Estado automático desconhecido.');return {name:def.name,type:'effect',img:STATE_ICONS[id]||'systems/sns-v14-dev/assets/library/pf2e/icons/conditions/dazzled.webp',system:{contentId:id,description:'<p>'+def.description+'</p>',source:{id:'Regra da técnica de origem',edition:'SNS4.1b',pages:''},details:{degree:1}}};}
