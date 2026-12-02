// Les univers et les créatures que le joueur ajoute lui-même au Bestiaire.
// Elles restent sur son téléphone (et dans ses sauvegardes) : jamais dans le dépôt public.
import type { BaseQuete } from '../donnees/base';
import { CARACS, chargerBestiaire, type Bestiaire, type Carac, type Creature } from './bestiaire';
import { xpDuFp, type Fp } from './combat';
import type { TypeLieu } from './lieux';
import type { Terrain } from './voyage';

// ---------------------------------------------------------------- univers

export interface Univers {
  id: string;
  nom: string;
  couleur: string;
  creeLe: string;
}

export const SRD: Univers = { id: 'srd', nom: 'SRD 5.2.1', couleur: '#5f8f8a', creeLe: '2025-12-08' };

/** La palette des pastilles : assez de couleurs pour se repérer d'un coup d'œil. */
export const COULEURS = ['#c0563f', '#d9a441', '#7a9e4a', '#4f8fc0', '#8a6bbf', '#c06b9e', '#b8863b', '#5fb0a8', '#9b9b9b', '#e07b39'];

// ---------------------------------------------------------------- la saisie d'une créature

export interface LigneDegatsCreature {
  nombre: number;
  faces: number;
  type: string;
  plusMod: boolean; // la première ligne ajoute le modificateur ; les dégâts en plus, rarement
}

export interface AttaqueSaisie {
  id: string;
  nom: string;
  sorte: 'cac' | 'dist' | 'cac-dist' | 'autre';
  carac: Carac;
  allonge: string; // « 1,50 m »
  portee: string; // « 24/96 m »
  degats: LigneDegatsCreature[];
  /** Le reste du texte (empoignade, jet de sauvegarde…) ; pour « autre », tout le texte. */
  texte: string;
  toucherForce?: number;
}

export interface Ou {
  terrains: Terrain[];
  lieux: TypeLieu[];
  nuit: boolean;
}

export interface SaisieCreature {
  universId: string;
  nom: string;
  taille: string;
  type: string;
  alignement: string;
  ca: number;
  caDetail: string; // « armure naturelle »
  pv: { nombre: number; faces: number };
  vitesse: string;
  carac: Record<Carac, number>;
  jsMaitrise: Carac[];
  fp: Fp;
  competences: string;
  resistances: string;
  vulnerabilites: string;
  immunites: string;
  sens: string;
  langues: string;
  traits: { nom: string; texte: string }[];
  actions: AttaqueSaisie[];
  actionsBonus: { nom: string; texte: string }[];
  reactions: { nom: string; texte: string }[];
  legendaires: { nom: string; texte: string }[];
  ou: Ou;
}

/** Une créature du joueur : la fiche (même forme que le SRD) et ce qui a servi à la saisir. */
export interface CreaturePerso extends Creature {
  universId: string;
  saisie: SaisieCreature;
  ou: Ou;
}

export const ALIGNEMENTS = [
  'Loyal Bon', 'Neutre Bon', 'Chaotique Bon', 'Loyal Neutre', 'Neutre', 'Chaotique Neutre',
  'Loyal Mauvais', 'Neutre Mauvais', 'Chaotique Mauvais', 'non alignée',
];
export const TYPES_CREATURES = [
  'Aberration', 'Artificiel', 'Bête', 'Céleste', 'Dragon', 'Élémentaire', 'Fée', 'Fiélon',
  'Géant', 'Humanoïde', 'Monstruosité', 'Mort-vivant', 'Plante', 'Vase',
];
export const TAILLES_SAISIE = ['TP', 'P', 'M', 'G', 'TG', 'Gig'];
/** Dé de vie selon la taille (règle des monstres). */
export const DE_PAR_TAILLE: Record<string, number> = { TP: 4, P: 6, M: 8, G: 10, TG: 12, Gig: 20 };

const ADJECTIFS: Record<string, string> = {
  acide: "d'acide", contondant: 'contondants', feu: 'de feu', force: 'de force', foudre: 'de foudre', froid: 'de froid',
  nécrotique: 'nécrotiques', perforant: 'perforants', poison: 'de poison', psychique: 'psychiques', radiant: 'radiants',
  tonnerre: 'de tonnerre', tranchant: 'tranchants',
};

export const mod = (v: number) => Math.floor((v - 10) / 2);
const signe = (x: number) => (x >= 0 ? `+${x}` : `−${-x}`);

/** Bonus de maîtrise d'après le FP (SRD 5.2.1). */
export function bmDuFp(fp: Fp): number {
  const [a, b] = fp.split('/');
  const v = b ? Number(a) / Number(b) : Number(a);
  if (v < 5) return 2;
  return Math.min(9, 3 + Math.floor((v - 5) / 4));
}

/** « 8d10 + 24 » et sa moyenne. */
export function pvDeSaisie(s: SaisieCreature): { moyenne: number; formule: string } {
  const bonus = s.pv.nombre * mod(s.carac.con);
  const moyenne = Math.max(1, Math.floor(s.pv.nombre * ((s.pv.faces + 1) / 2) + bonus));
  return { moyenne, formule: `${s.pv.nombre}d${s.pv.faces}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}` };
}

export function toucherDe(a: AttaqueSaisie, s: SaisieCreature): number {
  return a.toucherForce ?? mod(s.carac[a.carac]) + bmDuFp(s.fp);
}

/** Le texte d'une attaque, à la façon du SRD : « Corps à corps : +6, allonge 1,50 m. Touché : 13 (2d8 + 4) dégâts contondants. » */
export function texteAttaque(a: AttaqueSaisie, s: SaisieCreature): string {
  if (a.sorte === 'autre') return a.texte.trim();
  const m = mod(s.carac[a.carac]);
  const tete = { cac: 'Corps à corps', dist: 'À distance', 'cac-dist': 'Corps à corps ou à distance' }[a.sorte];
  const ou = [
    a.sorte !== 'dist' ? `allonge ${a.allonge || '1,50 m'}` : '',
    a.sorte !== 'cac' ? `portée ${a.portee || '24/96 m'}` : '',
  ].filter(Boolean).join(' ou ');
  const lignes = a.degats.map((l) => {
    const bonus = l.plusMod ? m : 0;
    const moyenne = Math.max(1, Math.floor((l.nombre * (l.faces + 1)) / 2 + bonus));
    const formule = `${l.nombre}d${l.faces}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`;
    return `${moyenne} (${formule}) dégâts ${ADJECTIFS[l.type] ?? l.type}`;
  });
  const touche = lignes.length ? ` Touché : ${lignes.join(' plus ')}.` : '';
  const suite = a.texte.trim() ? ` ${a.texte.trim()}` : '';
  return `${tete} : ${signe(toucherDe(a, s))}, ${ou}.${touche}${suite}`;
}

/** De la saisie à la fiche : exactement la forme des créatures du SRD, pour les mêmes écrans et les mêmes dés. */
export function fabriquerCreature(id: string, s: SaisieCreature): CreaturePerso {
  const carac = Object.fromEntries(
    CARACS.map((k) => {
      const m = mod(s.carac[k]);
      return [k, { valeur: s.carac[k], mod: m, js: m + (s.jsMaitrise.includes(k) ? bmDuFp(s.fp) : 0) }];
    }),
  ) as Creature['carac'];
  const xp = xpDuFp(s.fp);
  const bm = bmDuFp(s.fp);
  const entrees = (l: { nom: string; texte: string }[]) => l.filter((e) => e.nom.trim() || e.texte.trim());
  const sections = [
    { titre: 'Traits', entrees: entrees(s.traits) },
    { titre: 'Actions', entrees: s.actions.map((a) => ({ nom: a.nom || 'Attaque', texte: texteAttaque(a, s) })) },
    { titre: 'Actions Bonus', entrees: entrees(s.actionsBonus) },
    { titre: 'Réactions', entrees: entrees(s.reactions) },
    { titre: 'Actions Légendaires', entrees: entrees(s.legendaires) },
  ].filter((x) => x.entrees.length);
  const texte = (t: string) => (t.trim() ? { v: t.trim() } : undefined);
  const opt = (cle: keyof Creature, t: string) => (texte(t) ? { [cle]: texte(t)!.v } : {});
  return {
    id,
    nom: s.nom.trim() || 'Créature sans nom',
    partie: s.type === 'Bête' ? 'animal' : 'monstre',
    type: s.type,
    taille: s.taille,
    alignement: s.alignement,
    ca: s.caDetail.trim() ? `${s.ca} (${s.caDetail.trim()})` : String(s.ca),
    initiative: { mod: carac.dex.mod, score: 10 + carac.dex.mod },
    pv: pvDeSaisie(s),
    vitesse: s.vitesse || '9 m',
    carac,
    ...opt('competences', s.competences),
    ...opt('resistances', s.resistances),
    ...opt('vulnerabilites', s.vulnerabilites),
    ...opt('immunites', s.immunites),
    ...opt('sens', s.sens),
    ...opt('langues', s.langues),
    fp: s.fp,
    xp,
    bm,
    fpTexte: `${s.fp} (${xp.toLocaleString('fr-FR')} PX ; BM +${bm})`,
    sections,
    page: 0,
    universId: s.universId,
    saisie: s,
    ou: s.ou,
  } as CreaturePerso;
}

export function nouvelleSaisie(universId: string): SaisieCreature {
  return {
    universId,
    nom: '',
    taille: 'M',
    type: 'Monstruosité',
    alignement: 'non alignée',
    ca: 12,
    caDetail: '',
    pv: { nombre: 2, faces: 8 },
    vitesse: '9 m',
    carac: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 },
    jsMaitrise: [],
    fp: '1',
    competences: '',
    resistances: '',
    vulnerabilites: '',
    immunites: '',
    sens: '',
    langues: '',
    traits: [],
    actions: [],
    actionsBonus: [],
    reactions: [],
    legendaires: [],
    ou: { terrains: [], lieux: [], nuit: false },
  };
}

// ---------------------------------------------------------------- en base

export async function listerUnivers(db: BaseQuete): Promise<Univers[]> {
  const perso = (await db.univers.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  return [SRD, ...perso];
}

export async function enregistrerUnivers(db: BaseQuete, u: Univers): Promise<void> {
  if (u.id !== SRD.id) await db.univers.put(u);
}

/** Effacer un univers efface ses créatures avec lui. */
export async function effacerUnivers(db: BaseQuete, id: string): Promise<void> {
  if (id === SRD.id) return;
  await db.transaction('rw', [db.univers, db.creatures], async () => {
    await db.creatures.where('universId').equals(id).delete();
    await db.univers.delete(id);
  });
}

export async function enregistrerCreature(db: BaseQuete, id: string, s: SaisieCreature): Promise<CreaturePerso> {
  const c = fabriquerCreature(id, s);
  await db.creatures.put(c);
  return c;
}

export async function effacerCreature(db: BaseQuete, id: string): Promise<void> {
  await db.creatures.delete(id);
}

/** Tout le Bestiaire : le SRD, puis les créatures du joueur (refabriquées, pour suivre les règles à jour). */
export async function chargerBestiaireComplet(db: BaseQuete): Promise<Bestiaire & { univers: Univers[] }> {
  const srd = await chargerBestiaire();
  const perso = (await db.creatures.toArray()).map((c) => fabriquerCreature(c.id, { ...nouvelleSaisie(c.universId), ...c.saisie }));
  const creatures = [...srd.creatures, ...perso];
  return {
    attribution: srd.attribution,
    creatures,
    parId: new Map(creatures.map((c) => [c.id, c])),
    univers: await listerUnivers(db),
  };
}

export const universDe = (c: Creature) => (c as Partial<CreaturePerso>).universId ?? SRD.id;
export const estPerso = (c: Creature): c is CreaturePerso => Boolean((c as Partial<CreaturePerso>).saisie);

// ---------------------------------------------------------------- partage d'un univers

export const FORMAT_UNIVERS = 'nfcquest-univers';

export interface FichierUnivers {
  format: typeof FORMAT_UNIVERS;
  version: 1;
  univers: Univers;
  creatures: { id: string; saisie: SaisieCreature }[];
}

export async function exporterUnivers(db: BaseQuete, id: string): Promise<FichierUnivers> {
  const univers = await db.univers.get(id);
  if (!univers) throw new Error('Univers introuvable');
  const creatures = (await db.creatures.where('universId').equals(id).toArray()).map((c) => ({ id: c.id, saisie: c.saisie }));
  return { format: FORMAT_UNIVERS, version: 1, univers, creatures };
}

export class UniversInvalide extends Error {}

export function lireFichierUnivers(texte: string): FichierUnivers {
  let d: unknown;
  try {
    d = JSON.parse(texte);
  } catch {
    throw new UniversInvalide("Ce fichier n'est pas un univers NFCQuest.");
  }
  const f = d as Partial<FichierUnivers>;
  if (f.format !== FORMAT_UNIVERS || !f.univers?.id || !f.univers.nom || !Array.isArray(f.creatures)) {
    throw new UniversInvalide("Ce fichier n'est pas un univers NFCQuest.");
  }
  if (f.univers.id === SRD.id) throw new UniversInvalide('Le SRD est déjà dans l’app.');
  return f as FichierUnivers;
}

/** Importer : l'univers et ses créatures sont ajoutés, ou remplacent la version déjà présente. */
export async function importerUnivers(db: BaseQuete, f: FichierUnivers): Promise<number> {
  await db.transaction('rw', [db.univers, db.creatures], async () => {
    await db.creatures.where('universId').equals(f.univers.id).delete();
    await db.univers.put(f.univers);
    await db.creatures.bulkPut(
      f.creatures.map((c) => fabriquerCreature(c.id, { ...nouvelleSaisie(f.univers.id), ...c.saisie, universId: f.univers.id })),
    );
  });
  return f.creatures.length;
}
