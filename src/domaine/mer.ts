// 6.57 : le donjon Mer (en Bêta) : on marche sur le fond de la mer, où l'on veut, jusqu'à ce qu'on remonte.
// Le fond est sculpté comme le relief de la Nature (déplacement du point milieu, « diamant-carré »), adouci en
// dunes de sable, avec quelques récifs ; les algues y poussent par touffes. Rien n'arrête la marche, sauf le bord.
import type { Hasard } from './hasard';
import { genererRelief, hauteurEn } from './nature';

/** Les tailles d'une mer : petite (65 × 65) et moyenne (129 × 129). */
export const TAILLES_MER = [65, 129] as const;
/** Une case vaut 10 mètres sous l'eau (on y avance plus lentement). */
export const METRES_PAR_CASE_MER = 10;
/** La profondeur, de 6 m (le fond le plus haut) à 46 m (le plus creux). */
export const PROFONDEUR_MIN = 6;
export const PROFONDEUR_MAX = 46;
/** Au-dessus de cette hauteur, le fond devient récif (rocher, corail). */
export const RECIF = 190;

export interface Mer {
  n: number;
  hm: number[];
  px: number;
  py: number;
  dir: number;
  /** Les touffes d'algues : x, y (en cases, au centre) et leur graine (hauteur, balancement). */
  algues: [number, number, number][];
  /** 6.59 : la navigation, à la surface (en Bêta) : le galion, sa position sur la mer infinie. */
  nav?: import('./navigation').Navigation;
}

/**
 * Le fond : un relief diamant-carré peu rugueux, aplati en plaines de sable et en dunes (une houle de sinus
 * le ride), où seuls les points hauts deviennent des récifs.
 */
export function genererFond(n: number, h: Hasard): number[] {
  const base = genererRelief(n, h, 0.5);
  const phase = h() * Math.PI * 2;
  const angle = h() * Math.PI;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  return base.map((v, i) => {
    const x = i % n;
    const y = (i - x) / n;
    // Les rides de sable : une houle douce dans une direction, plus marquée sur les plaines.
    const ride = Math.sin((x * ca + y * sa) * 0.9 + phase) * 6 * (1 - v / 255);
    // Une courbe qui étale les plaines et garde les sommets pour les récifs.
    const f = v / 255;
    const plaine = 70 + 110 * (f < 0.75 ? f / 0.75 : 1) * 0.85 + (f >= 0.75 ? (f - 0.75) * 4 * 70 : 0);
    return Math.max(0, Math.min(255, Math.round(plaine + ride)));
  });
}

/** Les algues : par touffes, sur le sable entre deux eaux (ni dans les creux, ni sur les récifs). */
export function semerAlgues(hm: number[], n: number, h: Hasard): [number, number, number][] {
  const l: [number, number, number][] = [];
  const touffes = Math.round((n * n) / 110);
  for (let k = 0; k < touffes; k++) {
    const cx = 2 + h() * (n - 4);
    const cy = 2 + h() * (n - 4);
    const v = hauteurEn(hm, n, cx, cy);
    if (v > RECIF - 10 || v < 90) continue;
    const brins = 3 + Math.floor(h() * 6);
    for (let b = 0; b < brins; b++) l.push([cx + (h() - 0.5) * 2.4, cy + (h() - 0.5) * 2.4, h()]);
  }
  return l;
}

/** Une mer neuve : le fond, les algues, et l'on descend au milieu, regard au hasard. */
export function nouvelleMer(h: Hasard, n: number, hm?: number[]): Mer {
  const fond = hm ?? genererFond(n, h);
  return { n, hm: fond, px: n / 2, py: n / 2, dir: h() * Math.PI * 2, algues: semerAlgues(fond, n, h) };
}

export type GesteMer = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'pas-gauche' | 'pas-droite';

const tourner = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/** Un pas d'une case, un douzième de tour ; seul le bord de la mer arrête. */
export function nager(m: Mer, g: GesteMer): { mer: Mer; bord: boolean } {
  if (g === 'gauche' || g === 'droite') return { mer: { ...m, dir: tourner(m.dir + (g === 'gauche' ? -1 : 1) * (Math.PI / 6)) }, bord: false };
  const a = m.dir + (g === 'reculer' ? Math.PI : g === 'pas-gauche' ? -Math.PI / 2 : g === 'pas-droite' ? Math.PI / 2 : 0);
  const x = m.px + Math.cos(a);
  const y = m.py + Math.sin(a);
  if (x < 1.5 || y < 1.5 || x > m.n - 1.5 || y > m.n - 1.5) return { mer: m, bord: true };
  return { mer: { ...m, px: x, py: y }, bord: false };
}

/** La profondeur sous les pieds, en mètres. */
export const profondeur = (m: Pick<Mer, 'hm' | 'n' | 'px' | 'py'>) =>
  Math.round(PROFONDEUR_MAX - (hauteurEn(m.hm, m.n, m.px - 0.5, m.py - 0.5) / 255) * (PROFONDEUR_MAX - PROFONDEUR_MIN));
