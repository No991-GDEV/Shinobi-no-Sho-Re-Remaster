// Killer's Shinobi no Sho: Taijutsu Avançado (DOCX)
export const KILLER_REPLACED_APTITUDES=Object.freeze([
 'sns:apt:dano-extra',
 'sns:apt:punho-de-ferro',
 'sns:apt:especialista',
 'sns:apt:atirador',
 'sns:apt:ataque-poderoso',
 'sns:apt:acuidade',
 'sns:apt:usar-arma',
 'sns:apt:golpe-atemi',
 'sns:apt:golpe-carate',
 'sns:apt:chute-duplo',
 'sns:apt:chute-giratorio',
 'sns:apt:chute-inverso',
 'sns:apt:voadora',
 'sns:apt:rasteira',
 'sns:apt:seguir-sombra',
 'sns:apt:desarmar-agressivo',
 'sns:apt:desarmar',
 'sns:apt:engenheiro',
 'sns:apt:arremessador-de-utilitarios',
 'sns:apt:mestre-dos-leques'
]);

export const KILLER_WEAPON_TYPES=Object.freeze({
 cortante:{id:'cortante',label:'Cortante',grade34Effect:'Adiciona automaticamente 1 grau de Sangramento.'},
 marcial:{id:'marcial',label:'Marcial',grade34Effect:'Impacto: força teste de Vigor ou empurra/derruba o alvo.'},
 utilitaria:{id:'utilitaria',label:'Utilitária',grade34Effect:'Uso não depende de teste de acerto (apenas rolagem de efeito).'}
});

export function inferKillerWeaponType(weapon){
 const explicit=weapon?.flags?.['sns-v14-dev']?.killerWeaponType||weapon?.system?.details?.killerType||'';
 if(KILLER_WEAPON_TYPES[explicit])return explicit;
 const txt=(weapon?.name+' '+(weapon?.system?.details?.damageType??'')).toLowerCase();
 if(/bomba|fuma[çc]a|luz|makibishi|tarja|papel/.test(txt))return 'utilitaria';
 if(/nunchaku|bast[ãa]o|martelo|leque|kyodai|marreta|tonfa|corrente/.test(txt))return 'marcial';
 return 'cortante';
}
