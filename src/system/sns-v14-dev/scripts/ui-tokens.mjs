const fold = value =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim();

const ACTION_GLYPHS = Object.freeze({
  standard: { code: 'standard', symbol: '◆', label: 'Padrão', cssClass: 'is-standard' },
  move: { code: 'move', symbol: '▸', label: 'Movimento', cssClass: 'is-move' },
  full: { code: 'full', symbol: '◆◆', label: 'Completa', cssClass: 'is-full' },
  reaction: { code: 'reaction', symbol: '↺', label: 'Reação', cssClass: 'is-reaction' },
  free: { code: 'free', symbol: '◇', label: 'Livre', cssClass: 'is-free' },
  other: { code: 'other', symbol: '•', label: 'Outro', cssClass: 'is-other' }
});

/**
 * Maps an SNS action string into a normalized PF2e-style action glyph descriptor.
 */
export function actionGlyph(actionText = '') {
  const raw =
    actionText && typeof actionText === 'object'
      ? String(actionText.action ?? actionText.details?.action ?? actionText.label ?? '').trim()
      : String(actionText ?? '').trim();
  const norm = fold(raw);

  if (/\b(completa|full)\b/.test(norm)) return { ...ACTION_GLYPHS.full };
  if (/\b(reacao|reaction)\b/.test(norm)) return { ...ACTION_GLYPHS.reaction };
  if (/\b(movimento|move)\b/.test(norm)) return { ...ACTION_GLYPHS.move };
  if (/\b(livre|free)\b/.test(norm)) return { ...ACTION_GLYPHS.free };
  if (/\b(padrao|standard)\b/.test(norm)) return { ...ACTION_GLYPHS.standard };

  return {
    ...ACTION_GLYPHS.other,
    label: raw || ACTION_GLYPHS.other.label
  };
}

function collectTextTokens(source, out = [], seen = new Set()) {
  if (source === null || source === undefined) return out;
  if (typeof source === 'string' || typeof source === 'number' || typeof source === 'boolean') {
    const str = String(source).trim();
    if (str) out.push(str);
    return out;
  }
  if (Array.isArray(source)) {
    for (const entry of source) collectTextTokens(entry, out, seen);
    return out;
  }
  if (typeof source === 'object') {
    if (seen.has(source)) return out;
    seen.add(source);
    const directKeys = [
      'id',
      'key',
      'label',
      'name',
      'displayName',
      'contentId',
      'ruleId',
      'rule',
      'nature',
      'powerOrigin',
      'originLabel',
      'bookGrantLabel',
      'definitionId',
      'type',
      'category'
    ];
    for (const k of directKeys) {
      if (source[k] !== undefined && source[k] !== null && typeof source[k] !== 'object') {
        const str = String(source[k]).trim();
        if (str) out.push(str);
      }
    }
    if (Array.isArray(source.traits)) collectTextTokens(source.traits, out, seen);
    if (Array.isArray(source.tags)) collectTextTokens(source.tags, out, seen);
    if (source.details && typeof source.details === 'object') collectTextTokens(source.details, out, seen);
    if (source.power && typeof source.power === 'object') collectTextTokens(source.power, out, seen);
    if (source.system && typeof source.system === 'object') collectTextTokens(source.system, out, seen);
  }
  return out;
}

const ELEMENT_TONES = Object.freeze({
  katon: { key: 'katon', label: 'Katon', cssClass: 'tone-katon' },
  suiton: { key: 'suiton', label: 'Suiton', cssClass: 'tone-suiton' },
  raiton: { key: 'raiton', label: 'Raiton', cssClass: 'tone-raiton' },
  doton: { key: 'doton', label: 'Doton', cssClass: 'tone-doton' },
  fuuton: { key: 'fuuton', label: 'Fuuton', cssClass: 'tone-fuuton' },
  genjutsu: { key: 'genjutsu', label: 'Genjutsu', cssClass: 'tone-genjutsu' },
  taijutsu: { key: 'taijutsu', label: 'Taijutsu', cssClass: 'tone-taijutsu' },
  doujutsu: { key: 'doujutsu', label: 'Doujutsu', cssClass: 'tone-doujutsu' },
  bijuu: { key: 'bijuu', label: 'Bijuu', cssClass: 'tone-bijuu' },
  hijutsu: { key: 'hijutsu', label: 'Hijutsu', cssClass: 'tone-hijutsu' },
  neutral: { key: 'neutral', label: 'Neutro', cssClass: 'tone-neutral' }
});

const TONE_RULES = [
  ['doujutsu', /(?:^|[:_\-\s/])(doujutsu|dojutsu|sharingan|byakugan|rinnegan|mangekyou|susanoo|ketsuryuugan|tenseigan)(?:$|[:_\-\s/])/],
  ['bijuu', /(?:^|[:_\-\s/])(bijuu|jinchuuriki|jinchuriki|kyuubi|kurama|chakra cloak|manto de chakra)(?:$|[:_\-\s/])/],
  ['katon', /(?:^|[:_\-\s/])(katon|fogo|amaterasu|kagutsuchi)(?:$|[:_\-\s/])/],
  ['suiton', /(?:^|[:_\-\s/])(suiton|agua)(?:$|[:_\-\s/])/],
  ['raiton', /(?:^|[:_\-\s/])(raiton|relampago|trovao|eletrico|eletricidade)(?:$|[:_\-\s/])/],
  ['doton', /(?:^|[:_\-\s/])(doton|terra|rocha)(?:$|[:_\-\s/])/],
  ['fuuton', /(?:^|[:_\-\s/])(fuuton|futon|vento|eolico)(?:$|[:_\-\s/])/],
  ['genjutsu', /(?:^|[:_\-\s/])(genjutsu|magen|ilusao|ilusorio)(?:$|[:_\-\s/])/],
  ['taijutsu', /(?:^|[:_\-\s/])(taijutsu|nintaijutsu|hachimon|goken|juken)(?:$|[:_\-\s/])/],
  ['hijutsu', /(?:^|[:_\-\s/])(hijutsu|kekkei|mokuton|hyouton|hyoton|yoton|jinton|bakuton|futton|shakuton|shouton|shoton|satetsu|sakin|kikai|kugutsu|marionete|aburame|nara|akimichi|yamanaka|inuzuka|kaguya|kami-ninpou|kumo-ninpou|hebi-ninpou|cla)(?:$|[:_\-\s/])/]
];

/**
 * Resolves the elemental or school visual tone from a string, array, or item/power object.
 */
export function elementTone(source = '') {
  const joined = fold(collectTextTokens(source).join(' '));
  if (!joined) return { ...ELEMENT_TONES.neutral };

  for (const [key, pattern] of TONE_RULES) {
    if (pattern.test(joined)) {
      return { ...ELEMENT_TONES[key] };
    }
  }
  return { ...ELEMENT_TONES.neutral };
}

const SPECIAL_POWER_THEMES = Object.freeze({
  doujutsu: { key: 'doujutsu', label: 'Doujutsu', icon: 'fa-solid fa-eye', cssClass: 'theme-doujutsu' },
  bijuu: { key: 'bijuu', label: 'Bijuu / Jinchuuriki', icon: 'fa-solid fa-fire', cssClass: 'theme-bijuu' },
  sennin: { key: 'sennin', label: 'Modo Sennin', icon: 'fa-solid fa-leaf', cssClass: 'theme-sennin' },
  hachimon: { key: 'hachimon', label: 'Hachimon', icon: 'fa-solid fa-bolt', cssClass: 'theme-hachimon' },
  kugutsu: { key: 'kugutsu', label: 'Kugutsu', icon: 'fa-solid fa-gears', cssClass: 'theme-kugutsu' },
  hijutsu: { key: 'hijutsu', label: 'Hijutsu', icon: 'fa-solid fa-scroll', cssClass: 'theme-hijutsu' },
  standard: { key: 'standard', label: 'Padrão', icon: 'fa-solid fa-hand-sparkles', cssClass: 'theme-standard' }
});

const SPECIAL_THEME_RULES = [
  ['doujutsu', /(?:^|[:_\-\s/])(sharingan|byakugan|rinnegan|doujutsu|dojutsu|mangekyou|tenseigan|susanoo|legado-sharingan)(?:$|[:_\-\s/])/],
  ['bijuu', /(?:^|[:_\-\s/])(jinchuuriki|jinchuriki|bijuu|chakra cloak|manto de chakra|kurama|kyuubi)(?:$|[:_\-\s/])/],
  ['sennin', /(?:^|[:_\-\s/])(sennin|eremita|senjutsu|sabio)(?:$|[:_\-\s/])/],
  ['hachimon', /(?:^|[:_\-\s/])(hachimon|portoes|portao|oito portoes)(?:$|[:_\-\s/])/],
  ['kugutsu', /(?:^|[:_\-\s/])(kugutsu|marionete|marionetes)(?:$|[:_\-\s/])/],
  ['hijutsu', /(?:^|[:_\-\s/])(hijutsu|kekkei)(?:$|[:_\-\s/])/]
];

/**
 * Resolves a dramatic theme banner descriptor for special Shinobi powers and transformations.
 */
export function specialPowerTheme(input = {}) {
  const joined = fold(collectTextTokens(input).join(' '));
  if (!joined) return { ...SPECIAL_POWER_THEMES.standard };

  for (const [key, pattern] of SPECIAL_THEME_RULES) {
    if (pattern.test(joined)) {
      return { ...SPECIAL_POWER_THEMES[key] };
    }
  }
  return { ...SPECIAL_POWER_THEMES.standard };
}
