// Combat : journal des combats joués (adversaires, issue, XP, PV) et progression du héros.
import donnees from '../../data/progression.json';
import type { Id } from './types';
import type { BilanCombat, Chronique } from './chronique';
import { locale, t, type Cle } from '../i18n';

export type Fp = keyof typeof donnees.xpParFp;
export type Issue = keyof typeof donnees.issues;

export const FPS = Object.keys(donnees.xpParFp) as Fp[];
export const ISSUES = Object.keys(donnees.issues) as Issue[];
/** La note sur le FP 0, dans la langue de l'app (6.0). */
export const noteFp0 = () => t('combat.noteFp0');
export const nomIssue = (i: Issue) => t(`issueCombat.${i}` as Cle);
export const issueDonneXp = (i: Issue) => donnees.issues[i].xp;
export const xpDuFp = (fp: Fp): number => donnees.xpParFp[fp];

/** « ¼ », « ½ », « ⅛ » : plus lisible sur un petit écran. */
export function libelleFp(fp: Fp): string {
  return ({ '1/8': '⅛', '1/4': '¼', '1/2': '½' } as Record<string, string>)[fp] ?? fp;
}

export interface GroupeAdversaires {
  nom: string;
  fp: Fp;
  nombre: number;
  creatureId?: string; // venu du Bestiaire
  antagonisteId?: string; // un antagoniste du Bestiaire (1.4.2)
}

export interface Combat {
  id: Id;
  entreeId: Id;
  queteId: Id;
  jour: number;
  lieuId?: Id;
  adversaires: GroupeAdversaires[];
  issue: Issue;
  xp: number; // XP retenus (calculés, ou ajustés par le joueur)
  pvPerdus?: number;
  ressources?: string; // sorts, potions, munitions…
  /** Depuis la 2.3 : la durée du combat, comptée dans la mêlée. */
  rounds?: number;
  /** Les héros de la Compagnie qui ont combattu : ils se partagent les XP. */
  herosIds?: string[];
  /** 6.28 : le bilan tiré de la chronique de la mêlée (coups, soins, d20, rounds) : les Statistiques. */
  bilan?: BilanCombat;
  /** 6.63 : la chronique de la mêlée, pas à pas (pour « vivanter » le combat, après) ; et son combat vivant. */
  chronique?: Chronique;
  vivantId?: string;
  le: string;
}

/** XP bonus accordés par le joueur lui-même (exploit, audace, quête héroïque). */
export interface XpBonus {
  id: Id;
  montant: number;
  /** Les héros qui se partagent ce bonus (toute la Compagnie, par défaut). */
  herosIds?: string[];
  raison?: string;
  queteId?: Id;
  jour?: number;
  le: string;
}

/** XP calculés : somme des XP par FP × nombre, si l'issue en donne. */
export function xpCalcules(adversaires: GroupeAdversaires[], issue: Issue): number {
  if (!issueDonneXp(issue)) return 0;
  return adversaires.reduce((s, g) => s + xpDuFp(g.fp) * Math.max(0, g.nombre), 0);
}

export interface Progression {
  xp: number;
  niveau: number;
  /** XP du palier suivant (absent au niveau 20). */
  prochainPalier?: number;
  manque?: number;
}

/** XP nécessaires pour atteindre ce niveau (0 au niveau 1). */
export function palierDuNiveau(niveau: number): number {
  return donnees.paliers[Math.min(Math.max(niveau, 1), donnees.paliers.length) - 1]!;
}

export function progression(xp: number): Progression {
  const p = donnees.paliers;
  let niveau = 1;
  while (niveau < p.length && xp >= p[niveau]!) niveau++;
  const prochain = p[niveau];
  return prochain === undefined ? { xp, niveau } : { xp, niveau, prochainPalier: prochain, manque: prochain - xp };
}

/** « 3 gobelins (FP ¼), un worg (FP ½) » */
export function libelleAdversaires(groupes: GroupeAdversaires[]): string {
  return groupes
    .filter((g) => g.nombre > 0 && g.nom.trim())
    // Un nom venu du Bestiaire est au singulier : « 2 × Loup » plutôt que « 2 Loup ».
    .map((g) => `${g.nombre > 1 ? `${g.nombre}${g.creatureId ? ' ×' : ''} ` : ''}${g.nom.trim()} (FP ${libelleFp(g.fp)})`)
    .join(', ');
}

export function formatXp(n: number): string {
  return n.toLocaleString(locale());
}
