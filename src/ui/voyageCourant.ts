// 6.126.2 : le vrai voyage où l'on est (le dernier où l'on est entré, tant qu'on ne l'a pas terminé). Le bandeau de
// l'accueil le suit : l'espace, la planète où l'on s'est posé, la route ; sans lui, le terrain de la quête.
import type { Donjon } from '../domaine/donjon';

const CLE = 'questaria.voyageCourant';

export function marquerVoyageCourant(id: string): void {
  try {
    localStorage.setItem(CLE, id);
  } catch {
    /* rien */
  }
}

/** On termine ce voyage : le bandeau revient à la quête (s'il s'agissait bien du voyage courant). */
export function oublierVoyageCourant(id: string): void {
  try {
    if (localStorage.getItem(CLE) === id) localStorage.removeItem(CLE);
  } catch {
    /* rien */
  }
}

export function voyageCourantId(): string | undefined {
  try {
    return localStorage.getItem(CLE) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Le temps de voyage déjà compté (en secondes), tel que le voyage l'a noté. */
export function ecouleDuVoyage(id: string): number {
  try {
    const x = JSON.parse(localStorage.getItem(`questaria.voyage.${id}`) ?? 'null') as { ecoule?: number } | null;
    return x?.ecoule ?? 0;
  } catch {
    return 0;
  }
}

/** Où l'on est dans ce voyage. */
export type OuVoyage = 'espace' | 'planeteBord' | 'planetePied' | 'route' | 'mer' | 'air' | 'pied';
export function ouDansLeVoyage(d: Donjon): OuVoyage {
  const nat = d.nature;
  if (d.mer) return 'mer';
  if (nat?.planete) return nat.aBord || nat.aBordAvion ? 'planeteBord' : 'planetePied';
  if (nat?.espace && nat.espace.actif !== false) return 'espace';
  if (nat?.auVolant) return 'route';
  if (nat?.aBord || nat?.aBordAvion) return 'air';
  return 'pied';
}
