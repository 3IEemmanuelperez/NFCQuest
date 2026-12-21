// 6.8 : les sets de murs. Le joueur dessine ses murs, son sol, son plafond, sa haie, son passage secret
// et un mur « libre » en traits sur une grille de 12 × 12, en deux intensités du phosphore (vif, sombre).
// Le Donjon les plaque ensuite en perspective : de face à chaque distance, sur les côtés gauche et droit
// (ou le côté redessiné à la main), et au sol comme au plafond.
import type { BaseQuete } from '../donnees/base';
import { t } from '../i18n';
import type { Id } from './types';

/** La finesse de la grille de dessin : 12 × 12 cases, soit 13 × 13 points. */
export const GRILLE = 12;

/** Un trait : d'un point de la grille à un autre (0 à 12), vif (1) ou sombre (0). */
export type Trait = [number, number, number, number, 0 | 1];

export type Piece = 'mur' | 'sol' | 'plafond' | 'haie' | 'secret' | 'libre';
export const PIECES: Piece[] = ['mur', 'sol', 'plafond', 'haie', 'secret', 'libre'];
/** Les pièces dressées comme un mur : elles ont une face et, si on veut, des côtés redessinés. */
export const PIECES_DEBOUT: Piece[] = ['mur', 'haie', 'secret', 'libre'];

export type Vue = 'face' | 'gauche' | 'droite';

export interface Dessin {
  /** Le dessin de face (ou vu de dessus pour le sol et le plafond). */
  face: Trait[];
  /** Les côtés redessinés à la main (sinon, la face mise en perspective). Dans le trapèze du côté, à plat. */
  gauche?: Trait[];
  droite?: Trait[];
  /** Garder le cadre du fil de fer autour du dessin (par défaut : oui). */
  sansContour?: boolean;
}

export interface SetMurs {
  id: Id;
  nom: string;
  pieces: Partial<Record<Piece, Dessin>>;
  /** Le nom du mur libre : statue, tapisserie, grille, autel… */
  nomLibre?: string;
  creeLe: string;
  majLe: string;
}

/** Le set d'origine, celui du fil de fer d'avant : il ne se dessine pas, il est toujours là. */
export const SET_CLASSIQUE = '';

export function nouveauSet(nom: string, maintenant = new Date()): SetMurs {
  const quand = maintenant.toISOString();
  return { id: crypto.randomUUID(), nom: nom.trim() || t('sets.sansNom'), pieces: {}, creeLe: quand, majLe: quand };
}

// ---------------------------------------------------------------- les traits

const dansGrille = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= GRILLE;

/** Un trait valable : quatre points de la grille, deux bouts différents. */
export function traitValable(x: unknown): x is Trait {
  if (!Array.isArray(x) || x.length !== 5) return false;
  const [a, b, c, d, i] = x;
  return dansGrille(a) && dansGrille(b) && dansGrille(c) && dansGrille(d) && (i === 0 || i === 1) && (a !== c || b !== d);
}

/** Le même trait, quel que soit le sens où on l'a tracé. */
const memeTrait = (p: Trait, q: Trait) =>
  (p[0] === q[0] && p[1] === q[1] && p[2] === q[2] && p[3] === q[3]) || (p[0] === q[2] && p[1] === q[3] && p[2] === q[0] && p[3] === q[1]);

/** Poser un trait : s'il existe déjà, il prend la nouvelle intensité ; sinon il s'ajoute. */
export function poserTrait(traits: Trait[], n: Trait): Trait[] {
  if (!traitValable(n)) return traits;
  const i = traits.findIndex((p) => memeTrait(p, n));
  if (i < 0) return [...traits, n];
  return traits.map((p, j) => (j === i ? n : p));
}

export function effacerTrait(traits: Trait[], n: Trait): Trait[] {
  return traits.filter((p) => !memeTrait(p, n));
}

/** Le trait le plus proche d'un point de la grille (en cases), s'il est à moins de `seuil`. */
export function traitPres(traits: Trait[], x: number, y: number, seuil = 0.45): number {
  let meilleur = -1;
  let dist = seuil;
  traits.forEach(([x1, y1, x2, y2], i) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    const u = l2 ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2)) : 0;
    const d = Math.hypot(x - (x1 + u * dx), y - (y1 + u * dy));
    if (d < dist) {
      dist = d;
      meilleur = i;
    }
  });
  return meilleur;
}

/** Le dessin vu dans un miroir : le côté droit se déduit du gauche, et l'inverse. */
export const miroir = (traits: Trait[]): Trait[] => traits.map(([a, b, c, d, i]) => [GRILLE - a, b, GRILLE - c, d, i]);

// ---------------------------------------------------------------- la perspective

export type Point = [number, number];

/**
 * L'homographie qui envoie le carré de la grille (0..12) sur un quadrilatère vu en perspective :
 * [haut-gauche, haut-droit, bas-droit, bas-gauche]. Une droite reste une droite : il suffit de projeter
 * les deux bouts de chaque trait, et le mur de côté fuit vers l'horizon comme un vrai mur.
 */
export function homographie(q: [Point, Point, Point, Point]): (u: number, v: number) => Point {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = det ? (sx * dy2 - dx2 * sy) / det : 0;
  const h = det ? (dx1 * sy - sx * dy1) / det : 0;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + h * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + h * y3;
  return (u, v) => {
    const s = u / GRILLE;
    const t = v / GRILLE;
    const w = g * s + h * t + 1;
    return [(a * s + b * t + x0) / w, (d * s + e * t + y0) / w];
  };
}

/**
 * Un côté redessiné à la main se dessine dans le trapèze du côté, à plat : u suit la largeur à l'écran,
 * v va du bord haut au bord bas du trapèze à cet endroit. On le replace ainsi à chaque distance.
 */
export function trapeze(xa: number, xb: number, hautA: number, hautB: number, basA: number, basB: number): (u: number, v: number) => Point {
  return (u, v) => {
    const s = u / GRILLE;
    const x = xa + (xb - xa) * s;
    const haut = hautA + (hautB - hautA) * s;
    const bas = basA + (basB - basA) * s;
    return [x, haut + ((bas - haut) * v) / GRILLE];
  };
}

/** Projeter un dessin : chaque trait devient un segment à l'écran, avec son intensité. */
export function projeter(traits: Trait[], f: (u: number, v: number) => Point): [number, number, number, number, 0 | 1][] {
  return traits.map(([a, b, c, d, i]) => {
    const p = f(a, b);
    const q = f(c, d);
    return [p[0], p[1], q[0], q[1], i];
  });
}

/** L'intensité d'un trait sombre, par rapport au vif. */
export const SOMBRE = 0.42;

// ---------------------------------------------------------------- le stockage et le partage

export async function listerSets(db: BaseQuete): Promise<SetMurs[]> {
  const tous = await db.setsMurs.toArray();
  return tous.sort((a, b) => a.nom.localeCompare(b.nom));
}

export async function enregistrerSet(db: BaseQuete, s: SetMurs, maintenant = new Date()): Promise<SetMurs> {
  const x = { ...s, majLe: maintenant.toISOString() };
  await db.setsMurs.put(x);
  return x;
}

export async function supprimerSet(db: BaseQuete, id: Id): Promise<void> {
  await db.setsMurs.delete(id);
  // Les donjons qui l'utilisaient reviennent au set par défaut.
  await db.donjons.where('id').notEqual('').modify((d) => {
    if (d.setId === id) delete d.setId;
  });
}

export const FORMAT_SET = 'questaria-set-murs';

export interface FichierSet {
  format: typeof FORMAT_SET;
  version: 1;
  set: Omit<SetMurs, 'id' | 'creeLe' | 'majLe'>;
}

export function exporterSet(s: SetMurs): FichierSet {
  return { format: FORMAT_SET, version: 1, set: { nom: s.nom, pieces: s.pieces, ...(s.nomLibre ? { nomLibre: s.nomLibre } : {}) } };
}

/** Relire un set reçu : on ne garde que des traits valables, et il prend un nouvel identifiant. */
export function lireFichierSet(brut: unknown, maintenant = new Date()): SetMurs {
  const f = brut as Partial<FichierSet> | undefined;
  if (!f || f.format !== FORMAT_SET || !f.set || typeof f.set !== 'object') throw new Error(t('sets.erreur.format'));
  const s = nouveauSet(typeof f.set.nom === 'string' ? f.set.nom.slice(0, 60) : '', maintenant);
  const pieces = (f.set.pieces ?? {}) as Record<string, Partial<Dessin>>;
  for (const p of PIECES) {
    const d = pieces[p];
    if (!d || !Array.isArray(d.face)) continue;
    const propre = (x: unknown) => (Array.isArray(x) ? x.filter(traitValable).slice(0, 400) : undefined);
    const dessin: Dessin = { face: propre(d.face) ?? [] };
    const g = propre(d.gauche);
    const dr = propre(d.droite);
    if (g?.length) dessin.gauche = g;
    if (dr?.length) dessin.droite = dr;
    if (d.sansContour === true) dessin.sansContour = true;
    s.pieces[p] = dessin;
  }
  if (typeof f.set.nomLibre === 'string' && f.set.nomLibre.trim()) s.nomLibre = f.set.nomLibre.trim().slice(0, 40);
  return s;
}

/** Dans un CSV de donjon, le set voyage sur une ligne de commentaire (le lecteur de CSV ignore les « # »). */
export const PREFIXE_CSV = '# questaria-set ';

export function setVersLigneCsv(s: SetMurs): string {
  return PREFIXE_CSV + JSON.stringify(exporterSet(s));
}

export function setDepuisCsv(texte: string, maintenant = new Date()): SetMurs | undefined {
  const l = texte
    .replace(/\r/g, '')
    .split('\n')
    .find((x) => x.startsWith(PREFIXE_CSV));
  if (!l) return undefined;
  try {
    return lireFichierSet(JSON.parse(l.slice(PREFIXE_CSV.length)), maintenant);
  } catch {
    return undefined;
  }
}
