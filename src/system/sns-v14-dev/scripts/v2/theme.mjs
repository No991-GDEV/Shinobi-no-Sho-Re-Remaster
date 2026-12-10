export const SNS_NS = 'sns-v14-dev';

export const V2_MODES = Object.freeze({
 light: Object.freeze({ id: 'light', label: 'Claro · Pergaminho', shortLabel: 'Claro', icon: 'fa-sun' }),
 dark: Object.freeze({ id: 'dark', label: 'Escuro · Tinta Noturna', shortLabel: 'Escuro', icon: 'fa-moon' })
});

export const V2_COUNTRIES = Object.freeze({
 auto: Object.freeze({ id: 'auto', label: 'Automático (pela vila)', shortLabel: 'Auto', countryLabel: 'Auto' }),
 leaf: Object.freeze({ id: 'leaf', label: 'País do Fogo · Folha', shortLabel: 'Folha', countryLabel: 'Folha' }),
 sand: Object.freeze({ id: 'sand', label: 'País do Vento · Areia', shortLabel: 'Areia', countryLabel: 'Areia' }),
 mist: Object.freeze({ id: 'mist', label: 'País da Água · Névoa', shortLabel: 'Névoa', countryLabel: 'Névoa' }),
 cloud: Object.freeze({ id: 'cloud', label: 'País do Relâmpago · Nuvem', shortLabel: 'Nuvem', countryLabel: 'Nuvem' }),
 stone: Object.freeze({ id: 'stone', label: 'País da Terra · Pedra', shortLabel: 'Pedra', countryLabel: 'Pedra' }),
 neutral: Object.freeze({ id: 'neutral', label: 'Pergaminho Neutro', shortLabel: 'Neutro', countryLabel: 'Neutro' })
});

const SVG_ENGRAVINGS = Object.freeze({
 oto: 'M20 7.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17zm0 3.2a5.3 5.3 0 1 1-4.8 3.1l2.8 1.4a2.3 2.3 0 1 0 2-1.3V10.7z M11.5 16h3.2',
 ame: 'M12 6.5v19 M17.5 6.5v19 M23 6.5v19 M28.5 6.5v19',
 taki: 'M20 6c-3.5 3.5-5.5 6.6-5.5 10 0 3.4 2.4 6 5.5 6s5.5-2.6 5.5-6c0-3.4-2-6.5-5.5-10zm-3.2 14.5c.8 1.5 2 2.5 3.2 2.5s2.4-1 3.2-2.5',
 kusa: 'M12 24L17 8 M20 24V7 M28 24L23 8 M10 21.5h20',
 uzu: 'M20 16a1.5 1.5 0 1 0-1.5-1.5 3.8 3.8 0 0 0 3.8 3.8 6.2 6.2 0 0 0 6.2-6.2 8.8 8.8 0 0 0-8.8-8.8 11 11 0 0 0-11 11',
 tetsu: 'M20 6.5L29 12v8l-9 5.5-9-5.5v-8L20 6.5zm-5 9.5h10 M20 11v10'
});

const VILLAGE_CATALOG = Object.freeze({
 konoha: Object.freeze({
  key: 'konoha',
  country: 'leaf',
  label: 'Vila da Folha',
  plateKind: 'konoha-photo',
  spriteClass: '',
  svgPath: ''
 }),
 suna: Object.freeze({
  key: 'suna',
  country: 'sand',
  label: 'Vila da Areia',
  plateKind: 'sprite',
  spriteClass: 'suna',
  svgPath: ''
 }),
 kiri: Object.freeze({
  key: 'kiri',
  country: 'mist',
  label: 'Vila da Névoa',
  plateKind: 'sprite',
  spriteClass: 'kiri',
  svgPath: ''
 }),
 kumo: Object.freeze({
  key: 'kumo',
  country: 'cloud',
  label: 'Vila da Nuvem',
  plateKind: 'sprite',
  spriteClass: 'kumo',
  svgPath: ''
 }),
 iwa: Object.freeze({
  key: 'iwa',
  country: 'stone',
  label: 'Vila da Pedra',
  plateKind: 'sprite',
  spriteClass: 'iwa',
  svgPath: ''
 }),
 oto: Object.freeze({
  key: 'oto',
  country: 'neutral',
  label: 'Vila do Som',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.oto
 }),
 ame: Object.freeze({
  key: 'ame',
  country: 'mist',
  label: 'Vila da Chuva',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.ame
 }),
 taki: Object.freeze({
  key: 'taki',
  country: 'mist',
  label: 'Vila da Cachoeira',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.taki
 }),
 kusa: Object.freeze({
  key: 'kusa',
  country: 'leaf',
  label: 'Vila da Grama',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.kusa
 }),
 uzu: Object.freeze({
  key: 'uzu',
  country: 'leaf',
  label: 'Vila do Redemoinho',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.uzu
 }),
 tetsu: Object.freeze({
  key: 'tetsu',
  country: 'stone',
  label: 'País do Ferro',
  plateKind: 'svg',
  spriteClass: '',
  svgPath: SVG_ENGRAVINGS.tetsu
 }),
 none: Object.freeze({
  key: 'none',
  country: 'neutral',
  label: '',
  plateKind: 'plain',
  spriteClass: '',
  svgPath: ''
 })
});

const VILLAGE_MATCHERS = Object.freeze([
 ['konoha', /\b(konoha|konohagakure|folha|pais do fogo)\b/],
 ['suna', /\b(suna|sunagakure|areia|pais do vento)\b/],
 ['kiri', /\b(kiri|kirigakure|nevoa|pais da agua)\b/],
 ['kumo', /\b(kumo|kumogakure|nuvem|pais do raio|relampago|pais do relampago|raikage)\b/],
 ['iwa', /\b(iwa|iwagakure|pedra|rocha|pais da terra)\b/],
 ['oto', /\b(oto|otogakure|som)\b/],
 ['ame', /\b(ame|amegakure|chuva)\b/],
 ['taki', /\b(taki|takigakure|cachoeira)\b/],
 ['kusa', /\b(kusa|kusagakure|grama)\b/],
 ['uzu', /\b(uzu|uzushio|uzushiogakure|redemoinho)\b/],
 ['tetsu', /\b(tetsu|pais do ferro|samurai)\b/]
]);

const UNKNOWN_VALUES = new Set(['', '-', '—', 'none', 'nenhum', 'nenhuma', 'desconhecida', 'desconhecido', 'sem vila', 'nao informada', 'nao informado', 'n/a']);

function normalizeText(value) {
 return String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();
}

export function rawOriginVillage(actorOrText) {
 if (actorOrText === null || actorOrText === undefined) return '';
 if (typeof actorOrText === 'string') return actorOrText;
 const sys = actorOrText.system ?? actorOrText;
 if (sys.identity && typeof sys.identity === 'object') {
  return String(sys.identity.origin ?? '');
 }
 return String(sys.details?.village ?? '');
}

export function resolveVillageProfile(actorOrText) {
 const raw = rawOriginVillage(actorOrText);
 const norm = normalizeText(raw);
 if (!norm || UNKNOWN_VALUES.has(norm)) {
  return { ...VILLAGE_CATALOG.none, raw: raw.trim(), isPlain: true };
 }
 for (const [key, pattern] of VILLAGE_MATCHERS) {
  if (pattern.test(norm)) {
   return { ...VILLAGE_CATALOG[key], raw: raw.trim(), isPlain: false };
  }
 }
 return { ...VILLAGE_CATALOG.none, raw: raw.trim(), isPlain: true };
}

export function getClientV2Prefs() {
 const read = (key, fallback) => {
  try {
   const v = globalThis.game?.settings?.get?.(SNS_NS, key);
   return v === undefined || v === null ? fallback : v;
  } catch {
   return fallback;
  }
 };
 const readOpt = key => {
  try {
   return globalThis.game?.settings?.get?.(SNS_NS, key);
  } catch {
   return undefined;
  }
 };
 const mode = V2_MODES[read('v2ThemeMode', 'light')] ? read('v2ThemeMode', 'light') : 'light';
 const country = V2_COUNTRIES[read('v2ThemeCountry', 'auto')] ? read('v2ThemeCountry', 'auto') : 'auto';
 const worldDefault = read('v2GlobalChromeDefault', false) === true;
 const hasExplicit = read('v2GlobalChromeExplicit', false) === true;
 const localGlobal = readOpt('v2GlobalChrome');
 const globalChrome = hasExplicit
  ? localGlobal === true
  : (typeof localGlobal === 'boolean' ? (localGlobal || worldDefault) : worldDefault);
 return { mode, country, globalChrome, worldGlobalChromeDefault: worldDefault };
}

export async function setClientV2Prefs({ mode, country, globalChrome } = {}) {
 const settings = globalThis.game?.settings;
 if (!settings?.set) return getClientV2Prefs();
 if (mode && V2_MODES[mode]) await settings.set(SNS_NS, 'v2ThemeMode', mode);
 if (country && V2_COUNTRIES[country]) await settings.set(SNS_NS, 'v2ThemeCountry', country);
 if (typeof globalChrome === 'boolean') {
  await settings.set(SNS_NS, 'v2GlobalChrome', globalChrome);
  await settings.set(SNS_NS, 'v2GlobalChromeExplicit', true);
 }
 return getClientV2Prefs();
}

export function resolveEffectiveTheme(actor = null, prefs = null) {
 const activePrefs = prefs ?? getClientV2Prefs();
 const village = resolveVillageProfile(actor);
 const selectedCountry = V2_COUNTRIES[activePrefs.country] ? activePrefs.country : 'auto';
 const country = selectedCountry === 'auto' ? (village.country || 'neutral') : selectedCountry;
 const mode = V2_MODES[activePrefs.mode] ? activePrefs.mode : 'light';
 return {
  mode,
  country,
  selectedCountry,
  globalChrome: Boolean(activePrefs.globalChrome),
  village,
  modeInfo: V2_MODES[mode],
  countryInfo: V2_COUNTRIES[country] ?? V2_COUNTRIES.neutral,
  modeOptions: Object.values(V2_MODES).map(m => ({ ...m, active: m.id === mode })),
  countryOptions: Object.values(V2_COUNTRIES).map(c => ({ ...c, active: c.id === selectedCountry }))
 };
}
