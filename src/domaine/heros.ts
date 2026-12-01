// La Compagnie : les fiches de personnage (D&D 2024, SRD 5.2.1).
// Les nombres sont calculés depuis les caractéristiques, la classe et le niveau ;
// chacun peut être corrigé à la main (corrections[clé]), et la correction l'emporte.
import { CARACS, type Carac } from './bestiaire';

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

/** Les espèces du SRD 5.2.1 ; on peut en saisir une autre. */
export const ESPECES_SRD = ['Drakéide', 'Elfe', 'Gnome', 'Goliath', 'Halfelin', 'Humain', 'Nain', 'Orc', 'Tieffelin'];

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
  magique: number; // +1, +2, +3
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

export interface Heros {
  id: string;
  nom: string;
  espece: string;
  classe: string; // clé de CLASSES, ou 'autre'
  sousClasse?: string;
  niveau: number;
  actif: boolean; // dans la Compagnie (sinon : au repos, hors de l'aventure)
  creeLe: string;
  carac: Record<Carac, number>;
  jsMaitrise: Carac[];
  competences: Record<string, 1 | 2>; // 1 = maîtrise, 2 = expertise
  ca: number;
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
}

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
  armes: Record<string, { toucher: number; lignes: { formule: string; type: string }[] }>;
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
  const js = Object.fromEntries(
    CARACS.map((k) => [k, val(`js.${k}`, mod[k] + (h.jsMaitrise.includes(k) ? maitrise : 0))]),
  ) as Record<Carac, number>;
  const comp = Object.fromEntries(
    COMPETENCES.map(({ nom, carac }) => [nom, val(`comp.${nom}`, mod[carac] + (h.competences[nom] ?? 0) * maitrise)]),
  );
  const armes: Valeurs['armes'] = {};
  for (const a of h.armes) {
    const m = mod[a.carac];
    armes[a.id] = {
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
  };
}

/** Ce que vaut une clé sans correction (pour l'afficher à côté du champ de correction). */
export function sansCorrection(h: Heros, cle: string): number | undefined {
  const { [cle]: _, ...reste } = h.corrections;
  const v = calculer({ ...h, corrections: reste });
  if (cle === 'pvMax') return v.pvMax;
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
    ca: 10,
    vitesse: '9 m',
    pv: { actuels: 0, temporaires: 0 },
    inspiration: false,
    armes: [],
    sorts: false,
    caracSorts: 'int',
    emplacementsUtilises: [],
    capacites: [],
    corrections: {},
  };
}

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

export function nomClasse(h: Heros): string {
  const base = CLASSES[h.classe]?.nom ?? 'Aventurier';
  return h.sousClasse ? `${base} (${h.sousClasse})` : base;
}

// ---------------------------------------------------------------- points de vie

/** Des dégâts : les PV temporaires d'abord, jamais sous 0. */
export function subirDegats(h: Heros, n: number): Heros {
  const tmp = Math.min(h.pv.temporaires, n);
  return { ...h, pv: { temporaires: h.pv.temporaires - tmp, actuels: Math.max(0, h.pv.actuels - (n - tmp)) } };
}

export function soigner(h: Heros, n: number, pvMax: number): Heros {
  return { ...h, pv: { ...h.pv, actuels: Math.min(pvMax, h.pv.actuels + n) } };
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

/** Une arme du SRD devient une arme de la fiche : dés, type, caractéristique, propriétés. */
export function armeDepuisSrd(a: ArmeSrd, h: Heros, id: string): Arme {
  const m = /^(\d+)d(\d+)$/.exec(a.des);
  const finesse = a.proprietes.includes('Finesse');
  const carac: Carac =
    a.portee === 'dist' && !a.proprietes.includes('Lancer') ? 'dex' : finesse && h.carac.dex > h.carac.for ? 'dex' : 'for';
  return {
    id,
    nom: a.nom,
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
    notes: [a.proprietes !== '—' ? a.proprietes : '', a.botte ? `botte : ${a.botte}` : ''].filter(Boolean).join(' · '),
  };
}

/** Complète une fiche venue d'une version plus ancienne (champs ajoutés depuis). */
export function normaliserHeros(h: Partial<Heros> & { id: string }): Heros {
  const neuf = nouveauHeros(h.id, new Date(h.creeLe ?? Date.now()));
  const fiche = { ...neuf, ...h, carac: { ...neuf.carac, ...h.carac }, pv: { ...neuf.pv, ...h.pv } } as Heros;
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
  return { ...fiche, armes, corrections };
}
