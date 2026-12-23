// 5.33 : le vocabulaire des créatures du joueur dans chaque langue, et les unités.
//
// La saisie d'une créature garde des codes français (« Vision dans le noir », « 18 m », « contondants ») :
// une créature écrite dans une langue se lit dans les autres. La fiche, elle, s'écrit au moment où on
// la lit, dans la langue de l'app, comme le SRD de cette langue l'écrirait (« Darkvision 60 ft. »).
import { dansToutes, langue, t, type Cle, type Langue } from '../i18n';

const net = (x: string) => x.replace(/[\u00a0\u202f]/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Les codes du vocabulaire (en français) et leur clé de traduction. */
const CLES: Record<string, Cle> = {
  'Vision aveugle': 'sensCrea.aveugle',
  'Vision dans le noir': 'sensCrea.noir',
  'Perception des vibrations': 'sensCrea.vibrations',
  'Vision véritable': 'sensCrea.veritable',
  commun: 'langueCrea.commun',
  draconique: 'langueCrea.draconique',
  elfique: 'langueCrea.elfique',
  gigant: 'langueCrea.gigant',
  gnome: 'langueCrea.gnome',
  gobelin: 'langueCrea.gobelin',
  halfelin: 'langueCrea.halfelin',
  nain: 'langueCrea.nain',
  orc: 'langueCrea.orc',
  'langue multiverselle des signes': 'langueCrea.signes',
  abyssal: 'langueCrea.abyssal',
  céleste: 'langueCrea.celeste',
  'commun des profondeurs': 'langueCrea.profondeurs',
  druidique: 'langueCrea.druidique',
  infernal: 'langueCrea.infernal',
  primordial: 'langueCrea.primordial',
  profond: 'langueCrea.profond',
  sylvestre: 'langueCrea.sylvestre',
  'argot des voleurs': 'langueCrea.voleurs',
  'télépathie 18 m': 'langueCrea.telepathie18',
  'télépathie 36 m': 'langueCrea.telepathie36',
  toutes: 'langueCrea.toutes',
  'À terre': 'etat.aTerre',
  Agrippé: 'etat.agrippe',
  Assourdi: 'etat.assourdi',
  Aveuglé: 'etat.aveugle',
  Charmé: 'etat.charme',
  Effrayé: 'etat.effraye',
  Empoisonné: 'etat.empoisonne',
  Entravé: 'etat.entrave',
  Épuisement: 'etat.epuisement',
  Étourdi: 'etat.etourdi',
  Inconscient: 'etat.inconscient',
  Neutralisé: 'etat.neutralise',
  Paralysé: 'etat.paralyse',
  Pétrifié: 'etat.petrifie',
  // Les types de dégâts au pluriel, comme les profils français les écrivent.
  acide: 'degats.acide',
  contondants: 'degats.contondant',
  feu: 'degats.feu',
  force: 'degats.force',
  foudre: 'degats.foudre',
  froid: 'degats.froid',
  nécrotiques: 'degats.necrotique',
  perforants: 'degats.perforant',
  poison: 'degats.poison',
  psychiques: 'degats.psychique',
  radiants: 'degats.radiant',
  tonnerre: 'degats.tonnerre',
  tranchants: 'degats.tranchant',
};

/** Un code du vocabulaire, dans la langue de l'app (en français : le code lui-même) ; un texte libre reste tel quel. */
export function libelleCode(code: string): string {
  if (langue() === 'fr') return code;
  const cle = CLES[code];
  return cle ? t(cle) : code;
}

/** L'inverse : un mot du vocabulaire, écrit dans n'importe quelle langue, redevient son code (« Darkvision » → « Vision dans le noir »). */
export function codeDuLibelle(texte: string): string {
  const x = net(texte);
  for (const [code, cle] of Object.entries(CLES)) if (net(code) === x || dansToutes(cle).some((l) => net(l) === x)) return code;
  return texte;
}

// ---------------------------------------------------------------- les distances

const PIEDS_PAR_METRE = 10 / 3; // la règle du SRD : 1,5 m pour 5 pieds

/**
 * Une distance de la saisie (« 1,50 m », « 24/96 m »), écrite pour la langue de l'app :
 * en anglais, en pieds (« 5 ft. », « 80/320 ft. ») ; en espagnol, à la façon du SRD espagnol (« 1,5 m »).
 * Un texte qui n'est pas une distance en mètres reste tel quel.
 */
export function distanceAffichee(code: string, l: Langue = langue()): string {
  const m = /^(\d+(?:,\d+)?)(?:\/(\d+(?:,\d+)?))? m$/.exec(code.replace(/[\u00a0\u202f]/g, ' ').trim());
  if (!m || l === 'fr') return code;
  const v = (x: string) => Number(x.replace(',', '.'));
  // 6.48 : le japonais lit le SRD anglais : en pieds aussi.
  if (l === 'en' || l === 'ja') {
    const pieds = (x: string) => String(Math.round(v(x) * PIEDS_PAR_METRE));
    return `${pieds(m[1]!)}${m[2] ? `/${pieds(m[2])}` : ''} ft.`;
  }
  const court = (x: string) => String(v(x)).replace('.', ',');
  return `${court(m[1]!)}${m[2] ? `/${court(m[2])}` : ''} m`;
}

/** L'inverse, parmi des codes connus : « 5 ft. » ou « 1,5 m » → « 1,50 m ». Inconnu : le texte tel quel. */
export function distanceCode(texte: string, codes: string[]): string {
  const x = net(texte).replace(/\.$/, '');
  for (const c of codes) for (const l of ['fr', 'en', 'es'] as Langue[]) if (net(distanceAffichee(c, l)).replace(/\.$/, '') === x) return c;
  return texte;
}

// ---------------------------------------------------------------- la grammaire d'un profil

/** Comment le SRD de chaque langue écrit une fiche : pour que les créatures du joueur lui ressemblent. */
export interface Grammaire {
  attaque: Record<'cac' | 'dist' | 'cac-dist', string>;
  deuxPoints: string;
  allonge: (d: string) => string;
  portee: (d: string) => string;
  /** La portée après l'allonge (« Corps à corps ou à distance ») : en espagnol, « 6/18 m a distancia ». */
  porteeApresAllonge: (d: string) => string;
  ou: string;
  touche: string;
  plus: string;
  degats: (moyenne: number, formule: string | undefined, type: string) => string;
  perception: (n: number) => string;
  separateurSens: string;
  aucuneLangue: string;
  fp: (fp: string, xp: number, bm: number) => string;
}

const ADJECTIFS_FR: Record<string, string> = {
  acide: "d'acide", contondant: 'contondants', feu: 'de feu', force: 'de force', foudre: 'de foudre', froid: 'de froid',
  nécrotique: 'nécrotiques', perforant: 'perforants', poison: 'de poison', psychique: 'psychiques', radiant: 'radiants',
  tonnerre: 'de tonnerre', tranchant: 'tranchants',
};
const TYPES_EN: Record<string, string> = {
  acide: 'Acid', contondant: 'Bludgeoning', feu: 'Fire', force: 'Force', foudre: 'Lightning', froid: 'Cold',
  nécrotique: 'Necrotic', perforant: 'Piercing', poison: 'Poison', psychique: 'Psychic', radiant: 'Radiant',
  tonnerre: 'Thunder', tranchant: 'Slashing',
};
const ADJECTIFS_ES: Record<string, string> = {
  acide: 'de ácido', contondant: 'contundente', feu: 'de fuego', force: 'de fuerza', foudre: 'de relámpago', froid: 'de frío',
  nécrotique: 'necrótico', perforant: 'perforante', poison: 'de veneno', psychique: 'psíquico', radiant: 'radiante',
  tonnerre: 'de trueno', tranchant: 'cortante',
};

export const GRAMMAIRES: Record<Langue, Grammaire> = {
  fr: {
    attaque: { cac: 'Corps à corps', dist: 'À distance', 'cac-dist': 'Corps à corps ou à distance' },
    deuxPoints: ' : ',
    allonge: (d) => `allonge ${d}`,
    portee: (d) => `portée ${d}`,
    porteeApresAllonge: (d) => `portée ${d}`,
    ou: ' ou ',
    touche: 'Touché : ',
    plus: ' plus ',
    degats: (n, f, type) => `${n}${f ? ` (${f})` : ''} dégâts ${ADJECTIFS_FR[type] ?? type}`,
    perception: (n) => `Perception passive ${n}`,
    separateurSens: ' ; ',
    aucuneLangue: 'aucune',
    fp: (fp, xp, bm) => `${fp} (${xp.toLocaleString('fr-FR')} PX ; BM +${bm})`,
  },
  en: {
    attaque: { cac: 'Melee Attack Roll', dist: 'Ranged Attack Roll', 'cac-dist': 'Melee or Ranged Attack Roll' },
    deuxPoints: ': ',
    allonge: (d) => `reach ${d}`,
    portee: (d) => `range ${d}`,
    porteeApresAllonge: (d) => `range ${d}`,
    ou: ' or ',
    touche: 'Hit: ',
    plus: ' plus ',
    degats: (n, f, type) => `${n}${f ? ` (${f})` : ''} ${TYPES_EN[type] ?? type} damage`,
    perception: (n) => `Passive Perception ${n}`,
    separateurSens: '; ',
    aucuneLangue: 'None',
    fp: (fp, xp, bm) => `${fp} (XP ${xp.toLocaleString('en-US')}; PB +${bm})`,
  },
  es: {
    attaque: {
      cac: 'Tirada de ataque cuerpo a cuerpo',
      dist: 'Tirada de ataque a distancia',
      'cac-dist': 'Tirada de ataque cuerpo a cuerpo o a distancia',
    },
    deuxPoints: ': ',
    allonge: (d) => `alcance ${d}`,
    portee: (d) => `alcance ${d}`,
    porteeApresAllonge: (d) => `${d} a distancia`,
    ou: ' o ',
    touche: 'Acierto: ',
    plus: ' más ',
    degats: (n, f, type) => `${n}${f ? ` (${f})` : ''} de daño ${ADJECTIFS_ES[type] ?? type}`,
    perception: (n) => `Percepción pasiva ${n}`,
    separateurSens: '; ',
    aucuneLangue: 'ninguno',
    fp: (fp, xp, bm) => `${fp} (${xp.toLocaleString('es-ES')} PX; BC +${bm})`,
  },
  // 6.48 : pas de SRD japonais ; les fiches se lisent en anglais, les créatures du joueur s'écrivent pareil.
  get ja() {
    return GRAMMAIRES.en;
  },
};

export const grammaire = () => GRAMMAIRES[langue()];

/** Un type de dégâts (code français, au singulier) lu dans une phrase de dégâts de n'importe quelle langue. */
export function typeDuMot(mot: string): string {
  const x = net(mot);
  for (const table of [ADJECTIFS_FR, TYPES_EN, ADJECTIFS_ES])
    for (const [code, m] of Object.entries(table)) if (net(m) === x) return code;
  return mot;
}
