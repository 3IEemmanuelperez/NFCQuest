// Bestiaire : les 330 créatures du SRD 5.2.1 (français), la recherche et le générateur de rencontres.
import habitatsFr from '../../data/habitats.json';
import habitatsEn from '../../data/en/habitats.json';
import habitatsEs from '../../data/es/habitats.json';
import { choisir, choisirFrais, type Hasard } from './hasard';
import type { TypeLieu } from './lieux';
import type { Moment } from './types';
import type { Terrain } from './voyage';
import { t, table, langue, langueSrd, type Langue, locale, selonLangue } from '../i18n';

/** Les habitats dans la langue de l'app (5.28) : les listes de créatures gardent les noms français du SRD. */
const habitats = selonLangue(habitatsFr, habitatsEn, habitatsEs);

export type Carac = 'for' | 'dex' | 'con' | 'int' | 'sag' | 'cha';
export const CARACS: Carac[] = ['for', 'dex', 'con', 'int', 'sag', 'cha'];
export const NOMS_CARACS = table<Carac>({ for: 'carac.for', dex: 'carac.dex', con: 'carac.con', int: 'carac.int', sag: 'carac.sag', cha: 'carac.cha' });
export const NOMS_CARACS_LONGS = table<Carac>({
  for: 'carac.long.for',
  dex: 'carac.long.dex',
  con: 'carac.long.con',
  int: 'carac.long.int',
  sag: 'carac.long.sag',
  cha: 'carac.long.cha',
});

export interface EntreeProfil {
  nom: string;
  texte: string;
}

export interface Creature {
  id: string;
  nom: string;
  groupe?: string;
  partie: 'monstre' | 'animal';
  type: string;
  taille: string;
  alignement: string;
  ca: string;
  initiative: { mod: number; score: number };
  pv: { moyenne: number; formule?: string };
  vitesse: string;
  carac: Record<Carac, { valeur: number; mod: number; js: number }>;
  competences?: string;
  /** 6.39 : les noms des caractéristiques et compétences d'une créature qu'on a créée et renommée. */
  intitules?: import('./intitules').Intitules;
  resistances?: string;
  vulnerabilites?: string;
  immunites?: string;
  sens?: string;
  langues?: string;
  equipement?: string;
  fp: string;
  xp: number;
  xpAntre?: number;
  bm: number;
  fpTexte: string;
  sections: { titre: string; intro?: string; entrees: EntreeProfil[] }[];
  page: number;
  /** 5.30 : le nom français du SRD, quand la fiche est traduite (les habitats nomment les créatures en français). */
  nomFr?: string;
  /** 6.4 : la description d'une créature du joueur ; 6.14 : celles du SRD, écrites pour Questaria (data/descriptions-srd.json). */
  description?: string;
  /** 5.30 : la ligne « Medium Beast, Unaligned » du SRD traduit ; type, taille et alignement restent des codes. */
  typeTexte?: string;
}

export interface Bestiaire {
  attribution: string;
  creatures: Creature[];
  parId: Map<string, Creature>;
}

/** Ce que chaque langue traduit d'une créature du SRD (data/en/bestiaire.json, data/es/bestiaire.json). */
interface Traduction {
  nom: string;
  groupe?: string;
  type: string;
  ca: string;
  vitesse: string;
  competences?: string;
  resistances?: string;
  vulnerabilites?: string;
  immunites?: string;
  sens?: string;
  langues?: string;
  equipement?: string;
  fpTexte: string;
  sections: { titre: string; intro?: string; entrees: EntreeProfil[] }[];
}
type Surcouche = { _attribution: string; creatures: Record<string, Traduction> };

/** Les champs de texte qu'une traduction remplace entièrement (absents d'elle : absents de la fiche). */
const TEXTES = ['groupe', 'competences', 'resistances', 'vulnerabilites', 'immunites', 'sens', 'langues', 'equipement'] as const;

/**
 * Le texte d'une langue posé sur la créature française (5.30). Restent les codes lus par le moteur :
 * type, taille, alignement, caractéristiques, PV, FP, PX, titres des sections. Les sections ont la même
 * forme d'une langue à l'autre (mêmes titres, autant d'entrées) : on les reprend une à une.
 */
export function traduireCreature(c: Creature, x: Traduction | undefined): Creature {
  if (!x) return c;
  const t: Creature = { ...c, nomFr: c.nom, nom: x.nom, typeTexte: x.type, ca: x.ca, vitesse: x.vitesse, fpTexte: x.fpTexte };
  for (const k of TEXTES) {
    if (x[k]) t[k] = x[k];
    else delete t[k];
  }
  t.sections = c.sections.map((s, i) => {
    const y = x.sections[i];
    if (!y || y.titre !== s.titre || y.entrees.length !== s.entrees.length) return s;
    return { titre: s.titre, ...(y.intro ? { intro: y.intro } : {}), entrees: y.entrees };
  });
  return t;
}

const caches: Partial<Record<Langue, Promise<Bestiaire>>> = {};

/** Chargé à la demande (fichier séparé, gardé hors ligne par l'app), dans la langue de l'app (5.30). */
export function chargerBestiaire(): Promise<Bestiaire> {
  const l = langueSrd();
  caches[l] ??= (async () => {
    const m = await import('../../data/bestiaire.json');
    const d = (m.default ?? m) as unknown as { _attribution: string; creatures: Creature[] };
    const sur: Surcouche | undefined =
      l === 'en'
        ? ((await import('../../data/en/bestiaire.json')).default as unknown as Surcouche)
        : l === 'es'
          ? ((await import('../../data/es/bestiaire.json')).default as unknown as Surcouche)
          : undefined;
    // 6.14 : les descriptions des créatures du SRD, textes originaux de Questaria (le SRD n'en a pas).
    const desc = (
      (l === 'en'
        ? await import('../../data/en/descriptions-srd.json')
        : l === 'es'
          ? await import('../../data/es/descriptions-srd.json')
          : await import('../../data/descriptions-srd.json')
      ).default as unknown as { descriptions: Record<string, string> }
    ).descriptions;
    const creatures = (sur ? d.creatures.map((c) => traduireCreature(c, sur.creatures[c.id])) : d.creatures).map((c) =>
      desc[c.id] && !c.description ? { ...c, description: desc[c.id] } : c,
    );
    return { attribution: sur?._attribution ?? d._attribution, creatures, parId: new Map(creatures.map((c) => [c.id, c])) };
  })();
  return caches[l]!;
}

// ---------------------------------------------------------------- catégories (2.10)

/** La catégorie d'un monstre, comme la rareté d'une carte : sa couleur sur la fiche. */
export type Categorie = 'commun' | 'peu-commun' | 'rare' | 'tres-rare' | 'legendaire';
export const CATEGORIES = table<Categorie>({
  commun: 'categorie.commun',
  'peu-commun': 'categorie.peu-commun',
  rare: 'categorie.rare',
  'tres-rare': 'categorie.tres-rare',
  legendaire: 'categorie.legendaire',
});
/** Gris FP 0 à 1, vert 2 à 4, bleu 5 à 10, violet 11 à 16, or FP 17+ ou actions légendaires. */
export function categorieCreature(c: Pick<Creature, 'fp' | 'sections'>): Categorie {
  const fp = valeurFp(c.fp);
  if (fp >= 17 || c.sections.some((s) => /l[ée]gendaire/i.test(s.titre))) return 'legendaire';
  if (fp >= 11) return 'tres-rare';
  if (fp >= 5) return 'rare';
  if (fp >= 2) return 'peu-commun';
  return 'commun';
}

// ---------------------------------------------------------------- recherche

export function cle(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, ' ')
    .trim();
}

export function valeurFp(fp: string): number {
  const [a, b] = fp.split('/');
  return b ? Number(a) / Number(b) : Number(a);
}

/** « Fiélon (Diable) » → « Fiélon » ; « Nuée de Bêtes (TP) » → « Nuée ». */
export function typePrincipal(type: string): string {
  if (type.startsWith('Nuée')) return 'Nuée';
  return type.replace(/\s*\(.*\)$/, '');
}

// ---------------------------------------------------------------- les codes, affichés dans la langue de l'app (5.30)

const NOMS_TYPES = table<string>({
  Aberration: 'typeCrea.aberration',
  Artificiel: 'typeCrea.artificiel',
  'Bête': 'typeCrea.bete',
  'Céleste': 'typeCrea.celeste',
  Dragon: 'typeCrea.dragon',
  'Fiélon': 'typeCrea.fielon',
  'Fée': 'typeCrea.fee',
  'Géant': 'typeCrea.geant',
  'Humanoïde': 'typeCrea.humanoide',
  'Monstruosité': 'typeCrea.monstruosite',
  'Mort-vivant': 'typeCrea.mort-vivant',
  Plante: 'typeCrea.plante',
  Vase: 'typeCrea.vase',
  'Élémentaire': 'typeCrea.elementaire',
  'Nuée': 'typeCrea.nuee',
  Dinosaure: 'typeCrea.dinosaure',
  Ange: 'typeCrea.ange',
  Chromatique: 'typeCrea.chromatique',
  'Métallique': 'typeCrea.metallique',
  Diable: 'typeCrea.diable',
  'Démon': 'typeCrea.demon',
  'Gobelinoïde': 'typeCrea.gobelinoide',
  Clerc: 'typeCrea.clerc',
  Druide: 'typeCrea.druide',
  Magicien: 'typeCrea.magicien',
  Lycanthrope: 'typeCrea.lycanthrope',
  Titan: 'typeCrea.titan',
  'Génie': 'typeCrea.genie',
  'Nuée de Bêtes (TP)': 'typeCrea.nuee-betes',
  'Nuée de Morts-vivants (TP)': 'typeCrea.nuee-morts',
});

/** « Fiélon (Diable) » → « Fiend (Devil) » ; un type inconnu (écrit par le joueur) reste tel quel. */
export function nomTypeCreature(type: string): string {
  const net = type.replace(/\u00a0/g, ' ').trim();
  if (NOMS_TYPES[net]) return NOMS_TYPES[net]!;
  const m = /^(.+?)\s*\((.+)\)$/.exec(net);
  if (m) return `${NOMS_TYPES[m[1]!] ?? m[1]} (${NOMS_TYPES[m[2]!] ?? m[2]})`;
  return net;
}

const NOMS_ALIGNEMENTS = table<string>({
  'Loyal Bon': 'alignement.loyal-bon',
  'Neutre Bon': 'alignement.neutre-bon',
  'Chaotique Bon': 'alignement.chaotique-bon',
  'Loyal Neutre': 'alignement.loyal-neutre',
  Neutre: 'alignement.neutre',
  'Chaotique Neutre': 'alignement.chaotique-neutre',
  'Loyal Mauvais': 'alignement.loyal-mauvais',
  'Neutre Mauvais': 'alignement.neutre-mauvais',
  'Chaotique Mauvais': 'alignement.chaotique-mauvais',
  'non aligné': 'alignement.non-aligne',
});

/** « Chaotique Mauvaise » → « Chaotic Evil » : le SRD accorde l'alignement en genre, le code non. */
export function nomAlignement(a: string): string {
  if (langue() === 'fr') return a;
  return NOMS_ALIGNEMENTS[alignementNet(a)] ?? a;
}

const alignementNet = (a: string) =>
  a
    .replace(/\u00a0/g, ' ')
    .replace(/^(Neutre|Loyal|Chaotique)(?=[A-Z])/, '$1 ')
    .replace(/\bLoyale\b/, 'Loyal')
    .replace(/\bBonne\b/, 'Bon')
    .replace(/\bMauvaise\b/, 'Mauvais')
    .replace(/^non alignée$/, 'non aligné')
    .trim();

/** 5.33 : l'alignement d'une fiche du SRD, tel que l'éditeur le propose (« Neutre Mauvaise » → « Neutre Mauvais »). */
export function codeAlignement(a: string): string {
  const net = alignementNet(a);
  return net === 'non aligné' ? 'non alignée' : net;
}

const TAILLES_COURTES = table<string>({
  TP: 'tailleCourte.TP',
  P: 'tailleCourte.P',
  M: 'tailleCourte.M',
  G: 'tailleCourte.G',
  TG: 'tailleCourte.TG',
  Gig: 'tailleCourte.Gig',
});

/** « M ou P » → « M or S » (les lettres de chaque langue). */
export const tailleCourte = (taille: string) =>
  taille
    .split(/\s+ou\s+/)
    .map((x) => TAILLES_COURTES[x] ?? x)
    .join(t('bestiaire.ouTaille'));

const NOMS_SECTIONS = table<string>({
  Traits: 'sectionCrea.traits',
  Actions: 'sectionCrea.actions',
  'Actions Bonus': 'sectionCrea.actionsBonus',
  'Réactions': 'sectionCrea.reactions',
  'Actions Légendaires': 'sectionCrea.legendaires',
});

/** « Actions Légendaires » (le code des sections) → « Legendary Actions ». */
export const nomSection = (titre: string) => NOMS_SECTIONS[titre] ?? titre;

export const TAILLES = ['TP', 'P', 'M', 'G', 'TG', 'Gig'] as const;
export const NOMS_TAILLES: Record<string, string> = table<(typeof TAILLES)[number]>({
  TP: 'taille.TP',
  P: 'taille.P',
  M: 'taille.M',
  G: 'taille.G',
  TG: 'taille.TG',
  Gig: 'taille.Gig',
});

/** Tailles possibles d'une créature : « M ou P » → [M, P]. */
export function tailles(c: Creature): string[] {
  return c.taille.split(/\s+ou\s+/);
}

export interface Filtres {
  texte?: string;
  fpMin?: number;
  fpMax?: number;
  type?: string;
  taille?: string;
  ids?: Set<string>; // « déjà affrontées »
}

export function chercher(creatures: Creature[], f: Filtres): Creature[] {
  const q = f.texte ? cle(f.texte) : '';
  return creatures
    .filter((c) => {
      if (q && !cle(`${c.nom} ${c.groupe ?? ''} ${nomTypeCreature(c.type)}`).includes(q)) return false;
      const v = valeurFp(c.fp);
      if (f.fpMin !== undefined && v < f.fpMin) return false;
      if (f.fpMax !== undefined && v > f.fpMax) return false;
      if (f.type && typePrincipal(c.type) !== f.type) return false;
      if (f.taille && !tailles(c).includes(f.taille)) return false;
      if (f.ids && !f.ids.has(c.id)) return false;
      return true;
    })
    .sort((a, b) => cle(a.nom).localeCompare(cle(b.nom)));
}

/** Les types présents (des codes), rangés selon leur nom dans la langue de l'app. */
export function typesPresents(creatures: Creature[]): string[] {
  return [...new Set(creatures.map((c) => typePrincipal(c.type)))].sort((a, b) => nomTypeCreature(a).localeCompare(nomTypeCreature(b), locale()));
}

// ---------------------------------------------------------------- générateur de rencontres

/** Budget de PX par personnage (SRD 5.2.1, « Difficulté d'une rencontre de combat »). */
export const BUDGET_PX: Record<number, [number, number, number]> = {
  1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500], 5: [500, 750, 1100],
  6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100], 9: [1300, 2000, 2600], 10: [1600, 2300, 3100],
  11: [1900, 2900, 4100], 12: [2200, 3700, 4700], 13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800],
  16: [3800, 6100, 9800], 17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000],
};
export type Difficulte = 'faible' | 'moderee' | 'elevee';
export const DIFFICULTES: Difficulte[] = ['faible', 'moderee', 'elevee'];
export const NOMS_DIFFICULTES = table<Difficulte>({ faible: 'difficulte.faible', moderee: 'difficulte.moderee', elevee: 'difficulte.elevee' });

export function budget(niveau: number, d: Difficulte): number {
  const b = BUDGET_PX[Math.min(20, Math.max(1, niveau))]!;
  return b[DIFFICULTES.indexOf(d)]!;
}

export interface ContexteBestiaire {
  terrain?: Terrain;
  typeLieu?: TypeLieu;
  moment?: Moment;
  /** Le niveau de chaque héros de la Compagnie (un seul s'il est seul). */
  niveaux: number[];
}

/** Le budget d'une rencontre : la somme des budgets de chaque personnage (règle 2024). */
export function budgetCompagnie(niveaux: number[], d: Difficulte): number {
  return (niveaux.length ? niveaux : [1]).reduce((s, n) => s + budget(n, d), 0);
}

export interface Rencontre {
  creature: Creature;
  nombre: number;
  xp: number; // total
  difficulte: Difficulte;
  signe: string;
}

/** 6.10 : les terrains d'altitude puisent dans les habitats de la montagne et des neiges. */
const HABITATS_PARENTS: Record<string, string[]> = {
  hauteMontagne: ['montagne', 'neige'],
  col: ['montagne', 'neige'],
  escarpe: ['montagne', 'colline'],
  glacier: ['neige'],
};

/** Les créatures qui vivent ici (nuit comprise) ; à défaut, tout le bestiaire. */
export function candidates(b: Bestiaire, ctx: ContexteBestiaire): Creature[] {
  const parTerrain = (x: string) => (HABITATS_PARENTS[x] ?? [x]).flatMap((k) => (habitats.terrains as Record<string, string[]>)[k] ?? []);
  const noms = new Set<string>([
    ...(ctx.typeLieu ? (habitats.lieux as Record<string, string[]>)[ctx.typeLieu] ?? [] : []),
    ...(ctx.terrain && !ctx.typeLieu ? parTerrain(ctx.terrain) : []),
    ...(ctx.moment === 'nuit' ? habitats.nuit : []),
  ]);
  // Les habitats nomment les créatures du SRD en français : une fiche traduite garde son nom français (5.30).
  const parNom = new Map(b.creatures.map((c) => [c.nomFr ?? c.nom, c]));
  const liste = [...noms].flatMap((n) => (parNom.has(n) ? [parNom.get(n)!] : []));
  // Les créatures du joueur disent elles-mêmes où elles vivent (étape « Où la rencontrer »).
  const perso = b.creatures.filter((c) => {
    const ou = (c as Creature & { ou?: { terrains: string[]; lieux: string[]; nuit: boolean } }).ou;
    if (!ou) return false;
    if (ctx.moment === 'nuit' && ou.nuit) return true;
    if (ctx.typeLieu) return ou.lieux.includes(ctx.typeLieu);
    return ctx.terrain ? ou.terrains.some((x) => x === ctx.terrain || HABITATS_PARENTS[ctx.terrain!]?.includes(x)) : false;
  });
  const toutes = [...liste, ...perso];
  return toutes.length ? toutes : b.creatures;
}

/** Le plus grand nombre de cette créature qui tient dans le budget (au moins une si elle y tient seule). */
function nombreDans(c: Creature, budgetPx: number): number {
  const xp = Math.max(c.xp, 10);
  return Math.min(12, Math.floor(budgetPx / xp));
}

export function signeDe(c: Creature, h: Hasard): string {
  const s = habitats.signes as Record<string, string[]>;
  return choisir(s[typePrincipal(c.type)] ?? s._defaut!, h);
}

/**
 * Une rencontre calibrée : une créature d'ici, en nombre, dont le total de PX tient dans le budget
 * de la difficulté voulue sans tomber trop bas (au moins la moitié du budget).
 */
export function tirerRencontre(b: Bestiaire, ctx: ContexteBestiaire, d: Difficulte, h: Hasard): Rencontre | undefined {
  const plafond = budgetCompagnie(ctx.niveaux, d);
  const possibles = candidates(b, ctx).filter((c) => {
    const n = nombreDans(c, plafond);
    return n >= 1 && n * Math.max(c.xp, 10) >= plafond / 2;
  });
  if (!possibles.length) return undefined;
  const creature = choisirFrais(possibles, `bestiaire:${ctx.typeLieu ?? ctx.terrain ?? ''}`, h, (c) => c.id);
  const max = nombreDans(creature, plafond);
  const min = Math.max(1, Math.ceil(plafond / 2 / Math.max(creature.xp, 10)));
  const nombre = min + Math.floor(h() * (max - min + 1));
  return { creature, nombre, xp: nombre * creature.xp, difficulte: d, signe: signeDe(creature, h) };
}

/** 3 propositions : une rencontre faible, une modérée, une élevée. */
export function proposerRencontres(b: Bestiaire, ctx: ContexteBestiaire, h: Hasard): Rencontre[] {
  return DIFFICULTES.flatMap((d) => {
    const r = tirerRencontre(b, ctx, d, h);
    return r ? [r] : [];
  });
}

/** Surprise : une difficulté au hasard (le plus souvent modérée). */
export function surpriseRencontre(b: Bestiaire, ctx: ContexteBestiaire, h: Hasard): Rencontre | undefined {
  const r = h();
  const d: Difficulte = r < 0.3 ? 'faible' : r < 0.8 ? 'moderee' : 'elevee';
  return tirerRencontre(b, ctx, d, h) ?? tirerRencontre(b, ctx, 'faible', h);
}
