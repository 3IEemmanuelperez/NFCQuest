// La Compagnie : les fiches de personnage (D&D 2024, SRD 5.2.1).
// Les nombres sont calculés depuis les caractéristiques, la classe et le niveau ;
// chacun peut être corrigé à la main (corrections[clé]), et la correction l'emporte.
import { CARACS, type Carac } from './bestiaire';
import { palierDuNiveau, progression, type Fp, type Progression } from './combat';
import equipementEn from '../../data/en/equipement.json';
import equipementEs from '../../data/es/equipement.json';
import { dansToutes, langueSrd, t, table, type Cle } from '../i18n';
import type { Genre } from './genre';

export type { Carac };

// ---------------------------------------------------------------- règles de base

export const modificateur = (valeur: number) => Math.floor((valeur - 10) / 2);
export const bonusMaitrise = (niveau: number) => 2 + Math.floor((Math.max(1, Math.min(20, niveau)) - 1) / 4);

export const COMPETENCES: { nom: string; carac: Carac }[] = [
  { nom: 'Acrobaties', carac: 'dex' },
  { nom: 'Arcanes', carac: 'int' },
  { nom: 'Athlétisme', carac: 'for' },
  { nom: 'Discrétion', carac: 'dex' },
  { nom: 'Dressage', carac: 'sag' },
  { nom: 'Escamotage', carac: 'dex' },
  { nom: 'Histoire', carac: 'int' },
  { nom: 'Intimidation', carac: 'cha' },
  { nom: 'Intuition', carac: 'sag' },
  { nom: 'Investigation', carac: 'int' },
  { nom: 'Médecine', carac: 'sag' },
  { nom: 'Nature', carac: 'int' },
  { nom: 'Perception', carac: 'sag' },
  { nom: 'Persuasion', carac: 'cha' },
  { nom: 'Religion', carac: 'int' },
  { nom: 'Représentation', carac: 'cha' },
  { nom: 'Survie', carac: 'sag' },
  { nom: 'Tromperie', carac: 'cha' },
];

const CLES_COMPETENCES: Record<string, Cle> = {
  'Acrobaties': 'competence.acrobaties',
  'Arcanes': 'competence.arcanes',
  'Athlétisme': 'competence.athletisme',
  'Discrétion': 'competence.discretion',
  'Dressage': 'competence.dressage',
  'Escamotage': 'competence.escamotage',
  'Histoire': 'competence.histoire',
  'Intimidation': 'competence.intimidation',
  'Intuition': 'competence.intuition',
  'Investigation': 'competence.investigation',
  'Médecine': 'competence.medecine',
  'Nature': 'competence.nature',
  'Perception': 'competence.perception',
  'Persuasion': 'competence.persuasion',
  'Religion': 'competence.religion',
  'Représentation': 'competence.representation',
  'Survie': 'competence.survie',
  'Tromperie': 'competence.tromperie',
};

/** Le nom d'une compétence dans la langue de l'app (la fiche la garde sous son nom français). */
export const nomCompetence = (nom: string): string => (CLES_COMPETENCES[nom] ? t(CLES_COMPETENCES[nom]!) : nom);

/** 5.33 : l'inverse, depuis n'importe quelle langue (« Stealth » → « Discrétion ») ; inconnue : telle quelle. */
export function codeCompetence(nom: string): string {
  const x = nom.trim().toLowerCase();
  for (const [code, cle] of Object.entries(CLES_COMPETENCES)) if (code.toLowerCase() === x || dansToutes(cle).some((n) => n.toLowerCase() === x)) return code;
  return nom;
}

export type Lanceur = 'complet' | 'demi' | 'pacte' | 'aucun';

export interface InfoClasse {
  nom: string;
  de: number; // dé de vie
  js: Carac[];
  lanceur: Lanceur;
  caracSorts?: Carac;
  sousClasseSrd: string; // la seule que donne le SRD 5.2.1
}

export const CLASSES: Record<string, InfoClasse> = {
  barbare: { nom: 'Barbare', de: 12, js: ['for', 'con'], lanceur: 'aucun', sousClasseSrd: 'Voie du Berserker' },
  barde: { nom: 'Barde', de: 8, js: ['dex', 'cha'], lanceur: 'complet', caracSorts: 'cha', sousClasseSrd: 'Collège du Savoir' },
  clerc: { nom: 'Clerc', de: 8, js: ['sag', 'cha'], lanceur: 'complet', caracSorts: 'sag', sousClasseSrd: 'Domaine de la Vie' },
  druide: { nom: 'Druide', de: 8, js: ['int', 'sag'], lanceur: 'complet', caracSorts: 'sag', sousClasseSrd: 'Cercle de la Terre' },
  ensorceleur: { nom: 'Ensorceleur', de: 6, js: ['con', 'cha'], lanceur: 'complet', caracSorts: 'cha', sousClasseSrd: 'Sorcellerie draconique' },
  guerrier: { nom: 'Guerrier', de: 10, js: ['for', 'con'], lanceur: 'aucun', sousClasseSrd: 'Champion' },
  magicien: { nom: 'Magicien', de: 6, js: ['int', 'sag'], lanceur: 'complet', caracSorts: 'int', sousClasseSrd: 'Évocateur' },
  moine: { nom: 'Moine', de: 8, js: ['for', 'dex'], lanceur: 'aucun', sousClasseSrd: 'Credo de la Paume' },
  occultiste: { nom: 'Occultiste', de: 8, js: ['sag', 'cha'], lanceur: 'pacte', caracSorts: 'cha', sousClasseSrd: 'Protecteur Fiélon' },
  paladin: { nom: 'Paladin', de: 10, js: ['sag', 'cha'], lanceur: 'demi', caracSorts: 'cha', sousClasseSrd: 'Serment de Dévotion' },
  rodeur: { nom: 'Rôdeur', de: 10, js: ['for', 'dex'], lanceur: 'demi', caracSorts: 'sag', sousClasseSrd: 'Chasseur' },
  roublard: { nom: 'Roublard', de: 8, js: ['dex', 'int'], lanceur: 'aucun', sousClasseSrd: 'Voleur' },
};
export const ORDRE_CLASSES = Object.keys(CLASSES);

// 5.31 : le nom de la classe et celui de sa sous-classe du SRD se lisent dans la langue de l'app.
// La fiche garde la classe sous son code (« clerc ») ; la sous-classe, telle qu'elle a été choisie.
for (const [k, info] of Object.entries(CLASSES)) {
  Object.defineProperty(info, 'nom', { get: () => t(`classe.nom.${k}` as Cle), enumerable: true });
  Object.defineProperty(info, 'sousClasseSrd', { get: () => t(`sousClasse.${k}` as Cle), enumerable: true });
}

const sansAccents = (x: string) => x.replace(/\u00a0/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** La sous-classe du SRD de cette classe, écrite dans n'importe quelle langue et à tout genre (« Thief » = « Voleur » = « Voleuse »). */
export function estSousClasseSrd(classe: string, sousClasse: string | undefined): boolean {
  if (!sousClasse || !CLASSES[classe]) return false;
  const x = sansAccents(sousClasse);
  return [...dansToutes(`sousClasse.${classe}` as Cle), ...dansToutes(`sousClasseF.${classe}` as Cle)].some((n) => sansAccents(n) === x);
}

/** 6.1 : le nom d'une classe du SRD accordé au genre du héros (Magicienne, Maga) ; non précisé, son nom officiel. */
export const nomClasseSrd = (classe: string, g?: Genre): string =>
  !CLASSES[classe] ? '' : g === 'f' ? t(`classeF.${classe}` as Cle) : CLASSES[classe]!.nom;

/** 6.1 : la sous-classe du SRD de cette classe, accordée au genre (Championne, Voleuse). */
export const sousClasseSrdDe = (classe: string, g?: Genre): string =>
  !CLASSES[classe] ? '' : g === 'f' ? t(`sousClasseF.${classe}` as Cle) : CLASSES[classe]!.sousClasseSrd;

/** Le nom de la sous-classe à afficher : celle du SRD dans la langue de l'app (et au genre du héros), une autre telle qu'écrite. */
export const nomSousClasse = (classe: string, sousClasse: string | undefined, g?: Genre): string =>
  sousClasse && estSousClasseSrd(classe, sousClasse) ? sousClasseSrdDe(classe, g) : (sousClasse ?? '');

/** Les espèces du SRD 5.2.1 ; on peut en saisir une autre. */
export const ESPECES_SRD = ['Drakéide', 'Elfe', 'Gnome', 'Goliath', 'Halfelin', 'Humain', 'Nain', 'Orc', 'Tieffelin'];
const CLES_ESPECES: Record<string, Cle> = {
  Drakéide: 'espece.drakeide',
  Elfe: 'espece.elfe',
  Gnome: 'espece.gnome',
  Goliath: 'espece.goliath',
  Halfelin: 'espece.halfelin',
  Humain: 'espece.humain',
  Nain: 'espece.nain',
  Orc: 'espece.orc',
  Tieffelin: 'espece.tieffelin',
};
/** 6.1 : la forme féminine d'une espèce (« espece.nain » → « especeF.nain »). */
const feminin = (c: Cle) => c.replace(/^espece\./, 'especeF.') as Cle;
/** Les espèces du SRD dans la langue de l'app (5.31), accordées au genre du héros (6.1). */
export const especesSrd = (g?: Genre) => ESPECES_SRD.map((e) => t(g === 'f' ? feminin(CLES_ESPECES[e]!) : CLES_ESPECES[e]!));
/**
 * Une espèce du SRD écrite dans n'importe quelle langue et à tout genre s'affiche dans celle de l'app, au genre du héros ;
 * une autre, telle qu'écrite.
 */
export function nomEspece(espece: string, g?: Genre): string {
  const x = sansAccents(espece);
  const cle = Object.values(CLES_ESPECES).find((c) => [...dansToutes(c), ...dansToutes(feminin(c))].some((n) => sansAccents(n) === x));
  return cle ? t(g === 'f' ? feminin(cle) : cle) : espece;
}

/** Emplacements de sorts d'un lanceur complet, par niveau de personnage (niveaux de sort 1 à 9). */
const TABLE_COMPLET: number[][] = [
  [2], [3], [4, 2], [4, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 1], [4, 3, 3, 2], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

/** Emplacements par niveau de sort (index 0 = niveau 1). Pacte : tous du même niveau. */
export function emplacementsDeClasse(classe: string, niveau: number): number[] {
  const info = CLASSES[classe];
  const n = Math.max(1, Math.min(20, niveau));
  if (!info) return [];
  switch (info.lanceur) {
    case 'complet':
      return [...TABLE_COMPLET[n - 1]!];
    case 'demi': // D&D 2024 : la table complète au niveau arrondi au supérieur de la moitié
      return [...TABLE_COMPLET[Math.ceil(n / 2) - 1]!];
    case 'pacte': {
      const nombre = n >= 17 ? 4 : n >= 11 ? 3 : n >= 2 ? 2 : 1;
      const niv = Math.min(5, Math.ceil(n / 2));
      return Array.from({ length: niv }, (_, i) => (i === niv - 1 ? nombre : 0));
    }
    default:
      return [];
  }
}

export const TYPES_DEGATS = [
  'acide', 'contondant', 'feu', 'force', 'foudre', 'froid', 'nécrotique',
  'perforant', 'poison', 'psychique', 'radiant', 'tonnerre', 'tranchant',
];

// ---------------------------------------------------------------- la fiche

export interface LigneDegats {
  nombre: number; // nombre de dés (0 = dégâts fixes, ex. la sarbacane)
  faces: number; // 4, 6, 8, 10, 12, 20
  bonus: number; // bonus fixe de la ligne : « 1d8 + 3 », « 1d6 + 2 »
  type: string;
  plusMod: boolean; // ajouter aussi le modificateur de la caractéristique de l'arme
}

export const FACES = [4, 6, 8, 10, 12, 20];
export const libelleDes = (l: Pick<LigneDegats, 'nombre' | 'faces'>) => (l.nombre ? `${l.nombre}d${l.faces}` : '');

export interface Arme {
  id: string;
  nom: string;
  carac: Carac;
  maitrise: boolean;
  /** Arme magique : ses dégâts passent les résistances et immunités aux dégâts non magiques. */
  estMagique?: boolean;
  magique: number; // bonus +1, +2, +3 (0 : magique sans bonus, ou arme ordinaire)
  degats: LigneDegats[];
  notes?: string;
}

export interface Capacite {
  id: string;
  nom: string;
  max: number;
  restant: number;
  recup: 'long' | 'court';
}

// ---------------------------------------------------------------- équipement

export type CategorieArmure = 'legere' | 'intermediaire' | 'lourde';
export const NOMS_CATEGORIES = table<CategorieArmure>({
  legere: 'categorieArmure.legere',
  intermediaire: 'categorieArmure.intermediaire',
  lourde: 'categorieArmure.lourde',
});

export interface ArmureSrd {
  nom: string;
  categorie: CategorieArmure;
  base: number;
  force: number; // 0 = aucune exigence
  discretion: boolean; // désavantage en Discrétion
}

/** Une chose que l'on possède : une armure, un bouclier, un objet (magique ou non). */
export interface Possession {
  id: string;
  nom: string;
  sorte: 'armure' | 'bouclier' | 'objet';
  equipe: boolean; // porté sur soi (une armure, un bouclier, une cape…)
  quantite: number;
  armure?: ArmureSrd;
  bonusCa: number; // armure +1, bouclier +1, cape de protection…
  bonusJs: number; // cape ou anneau de protection
  magique: boolean;
  harmonisation: boolean;
  notes?: string;
}

export interface Heros {
  id: string;
  nom: string;
  /** 6.39 : les noms de ses caractéristiques et compétences, s'il les a renommés (seuls les noms changent). */
  intitules?: import('./intitules').Intitules;
  /** 6.1 : féminin, masculin ; absent = non précisé. Il accorde la classe et l'espèce. */
  genre?: Genre;
  espece: string;
  classe: string; // clé de CLASSES, ou 'autre'
  sousClasse?: string;
  niveau: number;
  actif: boolean; // dans la Compagnie (sinon : au repos, hors de l'aventure)
  creeLe: string;
  carac: Record<Carac, number>;
  jsMaitrise: Carac[];
  competences: Record<string, 1 | 2>; // 1 = maîtrise, 2 = expertise
  /** CA saisie à la main avant la 0.17 ; elle devient une correction si elle diffère du calcul. */
  ca?: number;
  possessions: Possession[];
  vitesse: string;
  pv: { actuels: number; temporaires: number };
  inspiration: boolean;
  armes: Arme[];
  sorts: boolean; // la fiche montre le bloc Magie
  caracSorts: Carac;
  emplacementsUtilises: number[];
  capacites: Capacite[];
  equipement?: string;
  notes?: string;
  /** Les corrections à la main : clé → valeur imposée (voir CLES ci-dessous). */
  corrections: Record<string, number>;
  /** XP acquis avant d'entrer dans l'app (par défaut : le palier de son niveau). */
  xpDepart: number;
  desDeVieUtilises: number;
  /** Les sorts : mineurs et préparés ; le livre du Magicien ; le sort maintenu par concentration. */
  grimoire: { mineurs: string[]; prepares: string[]; livre: string[]; concentration?: string };
  /** Les usages dépensés des ressources de classe (Rage, Conduit divin…), par clé. */
  ressourcesUtilisees: Record<string, number>;
  /** À 0 PV : les jets de sauvegarde contre la mort. */
  agonie?: { succes: number; echecs: number; etat: 'en-peril' | 'stabilise' | 'mort' };
  /**
   * Un antagoniste (Auril…) : une fiche de héros rangée dans un univers du Bestiaire, avec le FP
   * des aventures publiées. Il n'est jamais de la Compagnie : ni repos, ni XP, ni quête.
   */
  antagoniste?: { universId: string; fp: Fp };
}

export const estAntagoniste = (h: Pick<Heros, 'antagoniste'>): boolean => Boolean(h.antagoniste);

/**
 * Clés des corrections : 'pvMax', 'initiative', 'perceptionPassive', 'ddSorts', 'attaqueSorts',
 * 'js.<carac>', 'comp.<Compétence>', 'arme.<id>.toucher', 'arme.<id>.<n>' (bonus de la ligne de dégâts n),
 * 'emp.<n>' (emplacements du niveau de sort n+1).
 */
export interface Valeurs {
  maitrise: number;
  mod: Record<Carac, number>;
  js: Record<Carac, number>;
  comp: Record<string, number>;
  pvMax: number;
  initiative: number;
  perceptionPassive: number;
  ddSorts: number;
  attaqueSorts: number;
  emplacements: number[];
  armes: Record<string, { toucher: number; magique: boolean; lignes: { formule: string; type: string }[] }>;
  ca: number;
  /** Le détail de la CA : « Cotte de mailles 16 + Bouclier 2 + Cape de protection 1 ». */
  caDetail: string[];
  alertes: string[]; // Force insuffisante, désavantage en Discrétion, trop d'harmonisations…
  deDeVie: number;
  desDeVieRestants: number;
}

/** PV max D&D 2024 : dé max + Con au niveau 1, puis la moyenne arrondie au supérieur + Con par niveau. */
export function pvMaxCalcules(classe: string, niveau: number, con: number): number {
  const de = CLASSES[classe]?.de ?? 8;
  const m = modificateur(con);
  return Math.max(1, de + m + (Math.max(1, niveau) - 1) * (de / 2 + 1 + m));
}

const formule = (des: string, bonus: number) =>
  !des ? String(Math.max(0, bonus)) : bonus ? `${des} ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : des;

export function calculer(h: Heros): Valeurs {
  const c = h.corrections;
  const val = (cle: string, calcule: number) => c[cle] ?? calcule;
  const maitrise = bonusMaitrise(h.niveau);
  const mod = Object.fromEntries(CARACS.map((k) => [k, modificateur(h.carac[k])])) as Record<Carac, number>;
  const portees = h.possessions.filter((p) => p.equipe);
  const bonusJs = portees.reduce((t, p) => t + p.bonusJs, 0);
  const js = Object.fromEntries(
    CARACS.map((k) => [k, val(`js.${k}`, mod[k] + (h.jsMaitrise.includes(k) ? maitrise : 0) + bonusJs)]),
  ) as Record<Carac, number>;
  const { ca, detail: caDetail, alertes } = classeArmure(h, mod, portees);
  const comp = Object.fromEntries(
    COMPETENCES.map(({ nom, carac }) => [nom, val(`comp.${nom}`, mod[carac] + (h.competences[nom] ?? 0) * maitrise)]),
  );
  const armes: Valeurs['armes'] = {};
  for (const a of h.armes) {
    const m = mod[a.carac];
    armes[a.id] = {
      magique: estMagique(a),
      toucher: val(`arme.${a.id}.toucher`, m + (a.maitrise ? maitrise : 0) + a.magique),
      // Le bonus magique s'ajoute une fois, à la première ligne (les dégâts de l'arme elle-même).
      lignes: a.degats.map((l, i) => ({
        formule: formule(libelleDes(l), val(`arme.${a.id}.${i}`, l.bonus + (l.plusMod ? m : 0) + (i === 0 ? a.magique : 0))),
        type: l.type,
      })),
    };
  }
  const emplacements = emplacementsDeClasse(h.classe, h.niveau);
  const nEmp = Math.max(emplacements.length, ...Object.keys(c).filter((k) => k.startsWith('emp.')).map((k) => Number(k.slice(4)) + 1));
  return {
    maitrise,
    mod,
    js,
    comp,
    pvMax: val('pvMax', pvMaxCalcules(h.classe, h.niveau, h.carac.con)),
    initiative: val('initiative', mod.dex),
    perceptionPassive: val('perceptionPassive', 10 + (comp['Perception'] ?? mod.sag)),
    ddSorts: val('ddSorts', 8 + maitrise + mod[h.caracSorts]),
    attaqueSorts: val('attaqueSorts', maitrise + mod[h.caracSorts]),
    emplacements: Array.from({ length: nEmp }, (_, i) => val(`emp.${i}`, emplacements[i] ?? 0)),
    armes,
    ca: val('ca', ca),
    caDetail: c['ca'] !== undefined ? [t('calcul.corrigee')] : caDetail,
    alertes,
    deDeVie: CLASSES[h.classe]?.de ?? 8,
    desDeVieRestants: Math.max(0, h.niveau - h.desDeVieUtilises),
  };
}

/**
 * La CA (SRD 5.2.1) : l'armure portée (légère : base + Dex ; intermédiaire : Dex max 2 ; lourde : base),
 * sinon 10 + Dex (Barbare : + Con ; Moine sans bouclier : + Sag), puis le bouclier et les objets portés.
 */
function classeArmure(h: Heros, mod: Record<Carac, number>, portees: Possession[]) {
  const detail: string[] = [];
  const alertes: string[] = [];
  const armure = portees.find((p) => p.sorte === 'armure' && p.armure);
  const bouclier = portees.find((p) => p.sorte === 'bouclier');
  let ca: number;
  if (armure?.armure) {
    const a = armure.armure;
    const dex = a.categorie === 'lourde' ? 0 : a.categorie === 'intermediaire' ? Math.min(2, mod.dex) : mod.dex;
    ca = a.base + dex;
    detail.push(`${armure.nom} ${a.base}${dex ? ` ${dex > 0 ? '+' : '−'} ${t('calcul.dex')} ${Math.abs(dex)}` : ''}`);
    if (a.force && h.carac.for < a.force) alertes.push(t('calcul.forceRequise', { f: a.force, armure: armure.nom }));
    if (a.discretion) alertes.push(t('calcul.discretion', { armure: armure.nom }));
  } else if (h.classe === 'barbare') {
    ca = 10 + mod.dex + mod.con;
    detail.push(t('calcul.defenseCon'));
  } else if (h.classe === 'moine' && !bouclier) {
    ca = 10 + mod.dex + mod.sag;
    detail.push(t('calcul.defenseSag'));
  } else {
    ca = 10 + mod.dex;
    detail.push(`${t('calcul.sansArmure')}${mod.dex ? ` ${mod.dex > 0 ? '+' : '−'} ${t('calcul.dex')} ${Math.abs(mod.dex)}` : ''}`);
  }
  if (bouclier) {
    ca += 2;
    detail.push(`${bouclier.nom} 2`);
  }
  for (const p of portees) {
    if (p.bonusCa) {
      ca += p.bonusCa;
      detail.push(`${p.nom} ${p.bonusCa > 0 ? '+' : '−'}${Math.abs(p.bonusCa)}`);
    }
  }
  if (portees.filter((p) => p.sorte === 'armure').length > 1) alertes.push(t('calcul.uneArmure'));
  if (portees.filter((p) => p.sorte === 'bouclier').length > 1) alertes.push(t('calcul.unBouclier'));
  const harmonises = h.possessions.filter((p) => p.harmonisation).length;
  if (harmonises > 3) alertes.push(t('calcul.harmonises', { n: harmonises }));
  return { ca, detail, alertes };
}

/** Une armure du SRD devient une possession, portée d'office. */
export function possessionArmure(a: ArmureSrd, id: string): Possession {
  return { id, nom: nomArmureSrd(a.nom), sorte: 'armure', equipe: true, quantite: 1, armure: { ...a }, bonusCa: 0, bonusJs: 0, magique: false, harmonisation: false };
}

export function possessionBouclier(id: string): Possession {
  return { id, nom: t('equip.nomBouclier'), sorte: 'bouclier', equipe: true, quantite: 1, bonusCa: 0, bonusJs: 0, magique: false, harmonisation: false };
}

export function possessionObjet(id: string): Possession {
  return { id, nom: '', sorte: 'objet', equipe: false, quantite: 1, bonusCa: 0, bonusJs: 0, magique: false, harmonisation: false };
}

/** Ce que vaut une clé sans correction (pour l'afficher à côté du champ de correction). */
export function sansCorrection(h: Heros, cle: string): number | undefined {
  const { [cle]: _, ...reste } = h.corrections;
  const v = calculer({ ...h, corrections: reste });
  if (cle === 'pvMax') return v.pvMax;
  if (cle === 'ca') return v.ca;
  if (cle === 'initiative') return v.initiative;
  if (cle === 'perceptionPassive') return v.perceptionPassive;
  if (cle === 'ddSorts') return v.ddSorts;
  if (cle === 'attaqueSorts') return v.attaqueSorts;
  if (cle.startsWith('js.')) return v.js[cle.slice(3) as Carac];
  if (cle.startsWith('comp.')) return v.comp[cle.slice(5)];
  if (cle.startsWith('emp.')) return v.emplacements[Number(cle.slice(4))];
  return undefined;
}

/** Un héros neuf : valeurs de départ raisonnables, prêtes à être remplacées. */
export function nouveauHeros(id: string, maintenant: Date): Heros {
  return {
    id,
    nom: '',
    espece: '',
    classe: 'guerrier',
    niveau: 1,
    actif: true,
    creeLe: maintenant.toISOString(),
    carac: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 },
    jsMaitrise: [...CLASSES['guerrier']!.js],
    competences: {},
    possessions: [],
    vitesse: t('crea.vitesseDefaut'),
    pv: { actuels: 0, temporaires: 0 },
    inspiration: false,
    armes: [],
    sorts: false,
    caracSorts: 'int',
    emplacementsUtilises: [],
    capacites: [],
    corrections: {},
    xpDepart: 0,
    desDeVieUtilises: 0,
    grimoire: { mineurs: [], prepares: [], livre: [] },
    ressourcesUtilisees: {},
  };
}

export const estMagique = (a: Arme) => Boolean(a.estMagique) || a.magique > 0;

/** Changer de classe met à jour ce qui en découle (JS, magie), sans toucher au reste. */
export function appliquerClasse(h: Heros, classe: string): Heros {
  const info = CLASSES[classe];
  if (!info) return { ...h, classe };
  return {
    ...h,
    classe,
    jsMaitrise: [...info.js],
    sorts: info.lanceur !== 'aucun',
    ...(info.caracSorts ? { caracSorts: info.caracSorts } : {}),
  };
}

/** La classe du héros, et sa sous-classe, accordées à son genre (6.1). */
export function nomClasse(h: Heros): string {
  const base = CLASSES[h.classe] ? nomClasseSrd(h.classe, h.genre) : t('heros.aventurier');
  return h.sousClasse ? `${base} (${nomSousClasse(h.classe, h.sousClasse, h.genre)})` : base;
}

// ---------------------------------------------------------------- points de vie

/**
 * Mort : trois échecs contre la mort, et toujours à 0 PV. Une fiche remontée au-dessus de 0 PV par
 * un autre chemin (niveau gagné, fiche corrigée, sauvegarde ancienne) n'est plus morte : elle se soigne,
 * prend des coups et se repose comme les autres (5.21.1).
 */
export const estMort = (h: Pick<Heros, 'agonie' | 'pv'>): boolean => h.agonie?.etat === 'mort' && h.pv.actuels <= 0;

/**
 * Des dégâts : les PV temporaires d'abord, jamais sous 0. À 0 PV, le héros est en péril ;
 * si le reste des dégâts atteint ses PV max, il meurt sur le coup (règle des dégâts massifs).
 * Déjà à 0 PV, chaque coup est un échec contre la mort (deux pour un critique).
 */
export function subirDegats(h: Heros, n: number, pvMax = Infinity, critique = false): Heros {
  if (n <= 0 || estMort(h)) return h;
  const tmp = Math.min(h.pv.temporaires, n);
  const reste = n - tmp;
  const pv = { temporaires: h.pv.temporaires - tmp, actuels: Math.max(0, h.pv.actuels - reste) };
  if (pv.actuels > 0 || reste === 0) return { ...h, pv };
  if (h.pv.actuels > 0) {
    // Il tombe : dégâts massifs, ou en péril.
    // Tomber inconscient met fin à la concentration.
    const mort = reste - h.pv.actuels >= pvMax;
    const { concentration: _c, ...grimoire } = h.grimoire ?? { mineurs: [], prepares: [], livre: [] };
    return { ...h, pv, grimoire, agonie: { succes: 0, echecs: mort ? 3 : 0, etat: mort ? 'mort' : 'en-peril' } };
  }
  if (reste >= pvMax) return { ...h, pv, agonie: { succes: 0, echecs: 3, etat: 'mort' } };
  const echecs = Math.min(3, (h.agonie?.echecs ?? 0) + (critique ? 2 : 1));
  return { ...h, pv, agonie: { succes: h.agonie?.succes ?? 0, echecs, etat: echecs >= 3 ? 'mort' : 'en-peril' } };
}

/** Des soins : jusqu'au max ; dès 1 PV, l'agonie est oubliée. Les morts ne se soignent pas. */
export function soigner(h: Heros, n: number, pvMax: number): Heros {
  if (n <= 0 || estMort(h)) return h;
  const { agonie: _, ...reste } = h;
  return { ...reste, pv: { ...h.pv, actuels: Math.min(pvMax, h.pv.actuels + n) } };
}

export interface ResultatMort {
  h: Heros;
  texte: string;
}

/** Un jet de sauvegarde contre la mort (d20 naturel) : 10+ réussite, 1 = deux échecs, 20 = 1 PV. */
export function jetContreLaMort(h: Heros, d20: number): ResultatMort {
  if (h.pv.actuels > 0 || estMort(h) || h.agonie?.etat === 'stabilise') return { h, texte: '' };
  if (d20 === 20) {
    const { agonie: _, ...reste } = h;
    return { h: { ...reste, pv: { ...h.pv, actuels: 1 } }, texte: t('mort.releve', { nom: h.nom }) };
  }
  const a = h.agonie ?? { succes: 0, echecs: 0, etat: 'en-peril' as const };
  const succes = a.succes + (d20 >= 10 ? 1 : 0);
  const echecs = Math.min(3, a.echecs + (d20 === 1 ? 2 : d20 < 10 ? 1 : 0));
  const etat = echecs >= 3 ? 'mort' : succes >= 3 ? 'stabilise' : 'en-peril';
  const texte =
    etat === 'mort'
      ? t('mort.succombe', { nom: h.nom })
      : etat === 'stabilise'
        ? t('mort.stabilise', { nom: h.nom })
        : t(d20 >= 10 ? 'mort.reussite' : d20 === 1 ? 'mort.deuxEchecs' : 'mort.echec');
  return { h: { ...h, agonie: { succes, echecs, etat } }, texte };
}

// ---------------------------------------------------------------- repos (SRD 5.2.1)

/** Repos long : tous les PV, tous les dés de vie, les emplacements et toutes les capacités. */
export function reposLong(h: Heros): Heros {
  if (estMort(h)) return h;
  const { agonie: _, ...reste } = h;
  return {
    ...reste,
    pv: { ...h.pv, actuels: calculer(h).pvMax },
    desDeVieUtilises: 0,
    emplacementsUtilises: [],
    capacites: h.capacites.map((c) => ({ ...c, restant: c.max })),
    // Dormir met fin aux sorts de concentration.
    grimoire: { mineurs: h.grimoire.mineurs, prepares: h.grimoire.prepares, livre: h.grimoire.livre },
  };
}

/** Repos court : les capacités « repos court », et la magie de pacte de l'occultiste. */
export function reposCourt(h: Heros): Heros {
  if (estMort(h) || h.pv.actuels < 1) return h;
  return {
    ...h,
    capacites: h.capacites.map((c) => (c.recup === 'court' ? { ...c, restant: c.max } : c)),
    ...(CLASSES[h.classe]?.lanceur === 'pacte' ? { emplacementsUtilises: [] } : {}),
  };
}

/** Un dé de vie dépensé pendant un repos court : le dé + Con, au moins 1 PV. */
export function depenserDeVie(h: Heros, de: number): { h: Heros; soin: number } {
  const v = calculer(h);
  if (v.desDeVieRestants < 1 || h.pv.actuels < 1) return { h, soin: 0 };
  const soin = Math.max(1, de + v.mod.con);
  return { h: { ...soigner(h, soin, v.pvMax), desDeVieUtilises: h.desDeVieUtilises + 1 }, soin };
}

// ---------------------------------------------------------------- expérience

/** Progression d'un héros, avec la montée de niveau à proposer quand le palier est franchi. */
export function progressionDuHeros(h: Heros, xp: number): Progression & { peutMonter: boolean } {
  const p = progression(xp);
  return { ...p, peutMonter: h.niveau < 20 && xp >= palierDuNiveau(h.niveau + 1) };
}

// ---------------------------------------------------------------- dégâts d'une arme

/** « 1d8 + 3 contondant + 1d6 foudre » */
export function libelleDegats(lignes: { formule: string; type: string }[]): string {
  return lignes.map((l) => `${l.formule} ${l.type}`.trim()).join(' + ');
}

/** Les 4d6 du tirage des caractéristiques : on garde les trois meilleurs. */
export function tirer4d6(h: () => number): { des: number[]; ecarte: number; total: number } {
  const des = Array.from({ length: 4 }, () => 1 + Math.floor(h() * 6));
  const ecarte = des.indexOf(Math.min(...des));
  return { des, ecarte, total: des.reduce((s, d) => s + d, 0) - des[ecarte]! };
}

// ---------------------------------------------------------------- les armes du SRD

export interface ArmeSrd {
  nom: string;
  des: string; // « 1d8 », « 2d6 », ou « 1 » (dégâts fixes)
  type: string;
  proprietes: string;
  botte: string;
  categorie: 'courante' | 'guerre';
  portee: 'cac' | 'dist';
}

// 5.31 : les noms, propriétés et bottes des armes et armures du SRD dans la langue de l'app.
// Les tables françaises restent la référence du moteur (Finesse, Lancer, catégories, CA).
type TraductionArme = { nom: string; type: string; proprietes: string; botte: string };
type Equipement = { armes: Record<string, TraductionArme>; armures: Record<string, { nom: string }>; bouclier: { nom: string } };
const equipement = (): Equipement | undefined =>
  langueSrd() === 'en' ? (equipementEn as Equipement) : langueSrd() === 'es' ? (equipementEs as Equipement) : undefined;

/** Le nom d'une arme du SRD, rangée sous son nom français. */
export const nomArmeSrd = (nomFr: string) => equipement()?.armes[nomFr]?.nom ?? nomFr;
/** Le nom d'une armure du SRD, rangée sous son nom français. */
export const nomArmureSrd = (nomFr: string) => equipement()?.armures[nomFr]?.nom ?? nomFr;

/** Une arme du SRD devient une arme de la fiche : dés, type, caractéristique, propriétés. */
export function armeDepuisSrd(a: ArmeSrd, h: Heros, id: string): Arme {
  const m = /^(\d+)d(\d+)$/.exec(a.des);
  const finesse = a.proprietes.includes('Finesse');
  const carac: Carac =
    a.portee === 'dist' && !a.proprietes.includes('Lancer') ? 'dex' : finesse && h.carac.dex > h.carac.for ? 'dex' : 'for';
  return {
    id,
    nom: nomArmeSrd(a.nom),
    carac,
    maitrise: true,
    magique: 0,
    degats: [
      {
        nombre: m ? Number(m[1]) : 0,
        faces: m ? Number(m[2]) : 4,
        bonus: m ? 0 : Number(a.des) || 0,
        type: a.type,
        plusMod: true,
      },
    ],
    notes: [
      a.proprietes !== '—' ? (equipement()?.armes[a.nom]?.proprietes ?? a.proprietes) : '',
      a.botte ? t('arme.botte', { botte: equipement()?.armes[a.nom]?.botte ?? a.botte }) : '',
    ]
      .filter(Boolean)
      .join(' · '),
  };
}

/** Complète une fiche venue d'une version plus ancienne (champs ajoutés depuis). */
export function normaliserHeros(h: Partial<Heros> & { id: string }): Heros {
  const neuf = nouveauHeros(h.id, new Date(h.creeLe ?? Date.now()));
  const fiche = {
    ...neuf,
    // 0.14 et avant : pas d'XP de départ ; on part du palier de son niveau.
    xpDepart: palierDuNiveau(h.niveau ?? 1),
    ...h,
    carac: { ...neuf.carac, ...h.carac },
    pv: { ...neuf.pv, ...h.pv },
    grimoire: { ...neuf.grimoire, ...h.grimoire },
  } as Heros;
  // L'agonie ne vaut qu'à 0 PV : au-dessus, une trace restée là (un « mort » remonté à 26 PV) bloquait
  // soins, dégâts et repos (5.21.1). On l'oublie.
  if (fiche.pv.actuels > 0 && fiche.agonie) delete fiche.agonie;
  // 6.1 : un genre inconnu (fichier abîmé, version future) vaut non précisé.
  if (fiche.genre !== undefined && fiche.genre !== 'f' && fiche.genre !== 'm') delete fiche.genre;
  // 0.13 : les dégâts étaient « des: '1d8' » et leur bonus une correction cachée ; ils ont maintenant leurs champs.
  const corrections = { ...fiche.corrections };
  const armes = fiche.armes.map((a) => ({
    ...a,
    degats: a.degats.map((l, i) => {
      const ancien = l as LigneDegats & { des?: string };
      if (ancien.des === undefined) return l;
      const m = /(\d*)d(\d+)/.exec(ancien.des);
      const cle = `arme.${a.id}.${i}`;
      const force = corrections[cle];
      delete corrections[cle];
      return {
        nombre: m ? Number(m[1]) || 1 : 1,
        faces: m ? Number(m[2]) : 8,
        bonus: force ?? 0,
        type: ancien.type,
        plusMod: force === undefined ? ancien.plusMod : false,
      };
    }),
  }));
  // 0.16 et avant : la CA était saisie à la main. Elle reste telle quelle, en correction, si le calcul diffère.
  if (fiche.ca !== undefined) {
    const { ca, ...sans } = fiche;
    const calcule = calculer({ ...sans, armes: [], corrections: {} } as Heros).ca;
    if (ca !== calcule && corrections['ca'] === undefined) corrections['ca'] = ca;
    return { ...sans, armes, corrections } as Heros;
  }
  return { ...fiche, armes, corrections };
}
