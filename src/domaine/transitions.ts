// 6.46 : les transitions du banc de montage. Chaque plan peut avoir une transition d'entrée (au début) et
// une de sortie (à la fin) ; par défaut, aucune. Des effets simples, qui se jouent pareil à l'écran
// (en CSS) et dans le film exporté (sur la toile) : on décrit ici le temps, et la géométrie à l'avancement.

export type Transition = 'noir' | 'blanc' | 'volet' | 'iris' | 'zoom' | 'store';
export const TRANSITIONS: Transition[] = ['noir', 'blanc', 'volet', 'iris', 'zoom', 'store'];

/** Une transition dure une seconde, jamais plus du tiers du plan (pour que l'entrée et la sortie ne se croisent pas). */
export const DUREE_TRANSITION = 1;
export const dureeTransition = (d: number) => Math.max(0.1, Math.min(DUREE_TRANSITION, d / 3));

/** Le store : combien de lames. */
export const LAMES = 8;

const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => {
  const u = borne(x);
  return u * u * (3 - 2 * u);
};

/** Une transition à l'œuvre : laquelle, et combien le plan est visible (0 : caché, 1 : entier). */
export interface TransitionActive {
  sorte: Transition;
  v: number;
}

/**
 * La transition à l'œuvre au temps `tl` d'un plan de durée `d` : l'entrée au début, la sortie à la fin.
 * Rien entre les deux. Après la fin, la sortie reste fermée (v = 0).
 */
export function transitionAuTemps(p: { entree?: Transition; sortie?: Transition }, tl: number, d: number): TransitionActive | undefined {
  const dt = dureeTransition(d);
  if (p.entree && tl < dt) return { sorte: p.entree, v: doux(tl / dt) };
  if (p.sortie && tl > d - dt) return { sorte: p.sortie, v: doux((d - tl) / dt) };
  return undefined;
}

/** Le rayon de l'iris (en part de la largeur d'un carré) : à 1, il passe les coins. */
export const rayonIris = (v: number) => v * Math.SQRT1_2 * 1.02;

/** Le zoom : l'échelle et l'opacité. */
export const zoomA = (v: number) => ({ s: 0.4 + 0.6 * v, a: v });
