// 6.134 : le replay d'un duel, comme dans Gran Turismo. On rejoue tous les tours, l'un après l'autre : les deux
// manœuvres, puis les tirs ; et un réalisateur choisit ses plans (poursuite, par-dessus l'épaule du tireur, plan
// fixe au passage, de côté, cockpit, de dessus), en coupant au bon moment. Ici, le temps et les plans ; le dessin
// est dans ui/replayDuel.tsx.
import type { Fin, SorteProfil, Tour } from './duel';

export type DecorReplay = 'espace' | 'ciel';

/** Ce qu'il faut garder d'un duel pour le revoir. */
export interface DonneesReplay {
  version: 1;
  decor: DecorReplay;
  styles: [string, string];
  profils: [SorteProfil, SorteProfil];
  noms: [string, string];
  historique: Tour[];
  fin?: Fin;
  /** Quand le duel s'est joué (ISO). */
  date: string;
}

/** Les durées (ms) : la manœuvre (comme au duel), les tirs, et la fin (l'épave qui tombe, le vainqueur qui passe). */
export const DUREE_MANOEUVRE = 3400;
export const DUREE_TIRS = 1700;
export const DUREE_SANS_TIR = 350;
export const DUREE_FIN = 3000;

const dureeTour = (t: Tour) => DUREE_MANOEUVRE + (t.tirs.length ? DUREE_TIRS : DUREE_SANS_TIR);

/** La durée totale du replay (ms). */
export const dureeReplay = (d: DonneesReplay) => d.historique.reduce((a, t) => a + dureeTour(t), 0) + DUREE_FIN;

export interface Instant {
  /** Le tour (0…n-1). */
  tour: number;
  phase: 'manoeuvre' | 'tirs' | 'fin';
  /** L'avancée de la manœuvre (0 à 1, avant adoucissement). */
  f: number;
  /** Les secondes écoulées depuis la fin de la manœuvre (tirs, fin). */
  s: number;
}

/** Où en est le replay au temps t (ms). */
export function instant(d: DonneesReplay, t: number): Instant {
  let debut = 0;
  for (let k = 0; k < d.historique.length; k++) {
    const tr = d.historique[k]!;
    const fin = debut + dureeTour(tr);
    if (t < fin) {
      const x = t - debut;
      return x < DUREE_MANOEUVRE ? { tour: k, phase: 'manoeuvre', f: Math.max(0, x / DUREE_MANOEUVRE), s: 0 } : { tour: k, phase: 'tirs', f: 1, s: (x - DUREE_MANOEUVRE) / 1000 };
    }
    debut = fin;
  }
  return { tour: Math.max(0, d.historique.length - 1), phase: 'fin', f: 1, s: (t - debut + (d.historique.at(-1)?.tirs.length ? DUREE_TIRS : DUREE_SANS_TIR)) / 1000 };
}

/** Le début (ms) d'un tour. */
export function debutTour(d: DonneesReplay, k: number): number {
  let t = 0;
  for (let i = 0; i < k && i < d.historique.length; i++) t += dureeTour(d.historique[i]!);
  return t;
}

/** Les plans du réalisateur. Le chiffre : l'appareil suivi (0 : le joueur 1, 1 : le joueur 2). */
export type Plan = 'poursuite0' | 'poursuite1' | 'epaule0' | 'epaule1' | 'fixe0' | 'fixe1' | 'cote' | 'cockpit0' | 'cockpit1' | 'dessus';
export type ModeCamera = 'auto' | 'poursuite0' | 'poursuite1' | 'cote' | 'cockpit0' | 'dessus';
export const MODES_CAMERA: ModeCamera[] = ['auto', 'poursuite0', 'poursuite1', 'cote', 'cockpit0', 'dessus'];

/** Le cycle des plans de manœuvre, tour après tour : on varie, sans jamais faire deux fois de suite le même. */
const CYCLE: Plan[] = ['poursuite0', 'cote', 'fixe0', 'poursuite1', 'cockpit0', 'fixe1', 'dessus', 'cote'];

/**
 * Le plan qu'un réalisateur choisirait : pendant la manœuvre, un plan du cycle (de loin, on préfère voir les deux ;
 * de très près, la poursuite) ; au moment des tirs, on coupe par-dessus l'épaule du tireur (celui qui touche) ;
 * à la fin, de côté, pour voir le vainqueur et l'épave.
 */
export function planAuto(d: DonneesReplay, i: Instant, distance: number): Plan {
  const tr = d.historique[i.tour];
  if (i.phase === 'fin') return 'cote';
  if (i.phase === 'tirs' && tr?.tirs.length) {
    const touche = tr.tirs.find((x) => x.degats > 0) ?? tr.tirs[0]!;
    return touche.de === 0 ? 'epaule0' : 'epaule1';
  }
  const p = CYCLE[i.tour % CYCLE.length]!;
  // Trop loin pour un plan serré ou un cockpit (l'autre ne serait qu'un point) : on les prend de côté.
  if (distance > 380 && (p === 'fixe0' || p === 'fixe1' || p === 'cockpit0')) return 'cote';
  return p;
}

/** Le plan effectivement montré : celui du réalisateur, ou celui qu'on a choisi. */
export function planDe(mode: ModeCamera, d: DonneesReplay, i: Instant, distance: number): Plan {
  return mode === 'auto' ? planAuto(d, i, distance) : mode;
}

/** L'appareil que suit un plan (celui sur lequel le zoom ×3 se resserre). */
export function sujetDe(p: Plan, d: DonneesReplay, i: Instant): 0 | 1 {
  if (p === 'cote' || p === 'dessus') {
    // Le sujet : celui qui tire ce tour-ci, sinon le joueur 1 ; à la fin, l'épave s'il y en a une.
    if (i.phase === 'fin' && (d.fin === 'victoire0' || d.fin === 'victoire1')) return d.fin === 'victoire0' ? 1 : 0;
    return (d.historique[i.tour]?.tirs[0]?.de ?? 0) as 0 | 1;
  }
  if (p === 'cockpit0' || p === 'cockpit1') return p === 'cockpit0' ? 1 : 0;
  return p.endsWith('1') ? 1 : 0;
}

/** Le nom du fichier vidéo exporté. */
export const nomFichierReplay = (d: DonneesReplay, ext: string) => `questaria-duel-${d.date.slice(0, 16).replace(/[:T]/g, '-')}.${ext}`;
