// PNJ : carnet des personnages rencontrés et générateur cohérent avec le lieu (badge Rencontre).
import donneesFr from '../../data/pnj.json';
import donneesEn from '../../data/en/pnj.json';
import donneesEs from '../../data/es/pnj.json';
import { choisir, choisirFrais, choisirPondere, type Hasard } from './hasard';
import type { TypeLieu } from './lieux';
import type { Id } from './types';
import type { Terrain } from './voyage';
import { selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type Peuple = keyof typeof donnees.peuples;
export type Attitude = keyof typeof donnees.attitudes;
export type { Genre } from './genre';
import type { Genre } from './genre';

export const PEUPLES = Object.keys(donnees.peuples) as Peuple[];
export const ATTITUDES = Object.keys(donnees.attitudes) as Attitude[];
export const regleInfluencer = () => donnees.influencer;
export const nomAttitude = (a: Attitude) => donnees.attitudes[a].nom;
export const regleAttitude = (a: Attitude) => donnees.attitudes[a].regle;
export const nomPeuple = (p: Peuple, g?: Genre) =>
  g === 'f' ? donnees.peuples[p].nomF : donnees.peuples[p].nom;

export interface RencontrePnj {
  queteId: Id;
  jour: number;
  lieuId?: Id;
  le: string;
}

export interface Pnj {
  /** Depuis la 2.0 : l'élément d'Aventure dont il est né. */
  prepare?: string;
  id: Id;
  nom: string;
  genre?: Genre;
  peuple?: Peuple;
  role?: string;
  trait?: string;
  envie?: string;
  attitude?: Attitude;
  lieuId?: Id; // lieu où il ou elle vit, s'il est connu
  notes?: string;
  rencontres: RencontrePnj[];
  creeLe: string;
}

/** Un PNJ proposé par l'app, pas encore dans le carnet. */
export type PnjPropose = Required<Pick<Pnj, 'nom' | 'genre' | 'peuple' | 'role' | 'trait' | 'envie' | 'attitude'>>;

/** Où a lieu la rencontre : dans un lieu d'un certain type, ou en chemin sur un terrain. */
export interface ContexteRencontre {
  typeLieu?: TypeLieu;
  terrain?: Terrain;
}

/** « forgeronne|forgeron » → selon le genre. */
export function accorder(role: string, g: Genre): string {
  const [f, m] = role.split('|');
  return (g === 'f' ? f : (m ?? f))!;
}

function roles(ctx: ContexteRencontre): string[] {
  const r = donnees.roles as Record<string, string[]>;
  if (ctx.typeLieu) return r[ctx.typeLieu]!;
  if (ctx.terrain === 'route' || ctx.terrain === 'chemin') return r.route!;
  if (ctx.terrain === 'eau') return r.eau!;
  return r.nature!;
}

export function genererPnj(ctx: ContexteRencontre, h: Hasard): PnjPropose {
  const peuple = choisirPondere(
    Object.fromEntries(PEUPLES.map((p) => [p, donnees.peuples[p].poids])) as Record<Peuple, number>,
    h,
  );
  const genre: Genre = h() < 0.5 ? 'f' : 'm';
  const d = donnees.peuples[peuple];
  const prenom = choisir(genre === 'f' ? d.prenomsF : d.prenomsM, h);
  return {
    nom: `${prenom} ${choisir(d.noms, h)}`,
    genre,
    peuple,
    role: accorder(choisir(roles(ctx), h), genre),
    trait: choisirFrais(donnees.traits, 'trait', h),
    envie: choisirFrais(donnees.envies, 'envie', h),
    attitude: choisirPondere(
      Object.fromEntries(ATTITUDES.map((a) => [a, donnees.attitudes[a].poids])) as Record<Attitude, number>,
      h,
    ),
  };
}

/** 3 propositions : trois PNJ cohérents avec le lieu, aux noms différents. */
export function proposerPnjs(ctx: ContexteRencontre, h: Hasard, n = 3): PnjPropose[] {
  const liste: PnjPropose[] = [];
  for (let essai = 0; essai < 30 && liste.length < n; essai++) {
    const p = genererPnj(ctx, h);
    if (!liste.some((x) => x.nom === p.nom)) liste.push(p);
  }
  return liste;
}

/**
 * Surprise : un PNJ et son attitude. Parfois (une fois sur cinq), un visage connu revient,
 * de préférence quelqu'un du lieu où l'on se trouve.
 */
export function surprisePnj(
  ctx: ContexteRencontre,
  connus: Pnj[],
  lieuId: Id | undefined,
  h: Hasard,
): { connu: Pnj } | { nouveau: PnjPropose } {
  if (connus.length > 0 && h() < donnees.chanceRetour) {
    const dIci = lieuId ? connus.filter((p) => p.lieuId === lieuId) : [];
    return { connu: choisir(dIci.length > 0 ? dIci : connus, h) };
  }
  return { nouveau: genererPnj(ctx, h) };
}

/** « aubergiste, halfeline » */
export function descriptionPnj(p: Pick<Pnj, 'role' | 'peuple' | 'genre'>): string {
  return [p.role, p.peuple ? nomPeuple(p.peuple, p.genre) : undefined].filter(Boolean).join(', ');
}
