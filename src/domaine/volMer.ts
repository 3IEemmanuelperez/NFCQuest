// 6.89 : les appareils volants en mer. On s'envole d'une île, à l'escale : le zeppelin (ou la montgolfière,
// l'avion, un vaisseau) survole la mer. Sous lui, une fenêtre de mer de cinq kilomètres, taillée dans le donjon
// Mer (ses vraies îles, à leur place, avec leur forme), qui se recentre à mesure qu'on vole. Se poser sur une
// île, c'est une escale, comme en bateau ; sur l'île du navire, on rejoint le bord.
import { ecart, etageDe, etagesDe, formeIle, relevement, replier, type Ile, type Navigation } from './navigation';
import { EAU, METRES_PAR_CASE, placerAvion, placerZeppelin, type Nature } from './nature';

/** Le côté de la fenêtre, en cases (20 m) : un peu plus de cinq kilomètres. */
export const COTE_VOL = 257;
/** À tant de cases du bord, la fenêtre se recentre sous l'appareil. */
export const MARGE_RECENTRAGE = 48;

export interface VolMer {
  /** L'étage de la mer, et le centre de la fenêtre (en mètres, dans le carré de l'étage). */
  etage: number;
  cx: number;
  cy: number;
  /** L'île où le navire est à l'ancre (on y rejoint le bord). */
  ileNavire: string;
}

const formes = new Map<number, (a: number) => number>();
const forme = (ile: Ile) => {
  let f = formes.get(ile.graine);
  if (!f) formes.set(ile.graine, (f = formeIle(ile)));
  return f;
};

/** Un petit bruit pour que les pentes ne soient pas lisses (toujours le même pour une île). */
function bosse(x: number, y: number, g: number): number {
  const s = Math.sin(x * 0.0021 + g) * Math.cos(y * 0.0017 - g * 0.7) + Math.sin(x * 0.0063 - y * 0.0041 + g * 1.3) * 0.45;
  return s;
}

/** La hauteur (en mètres au-dessus de la mer, négative au large) en un point de la mer. */
export function altitudeMer(iles: Ile[], x: number, y: number): number {
  let best = -40;
  for (const ile of iles) {
    const dx = ecart(ile.x, x);
    const dy = ecart(ile.y, y);
    const d = Math.hypot(dx, dy);
    if (d > ile.r * 1.6) continue;
    const R = ile.r * forme(ile)(relevement(ile.x, ile.y, x, y));
    if (d < R) {
      const k = 1 - d / R;
      const h = 2 + ile.h * Math.pow(k, 1.5) * (1 + 0.12 * bosse(x, y, ile.graine % 97));
      best = Math.max(best, h);
    } else best = Math.max(best, -3 - (d - R) / 25);
  }
  return best;
}

/** La fenêtre de mer centrée sur (cx, cy) : une Nature, avec ses îles, sa mer autour. */
export function natureDeMer(nav: Navigation, etage: number, cx: number, cy: number, ileNavire: string): Nature {
  const n = COTE_VOL;
  const iles = etageDe(nav.graine, etage, etagesDe(nav)).iles;
  const mPoint = (x: number, y: number): [number, number] => [replier(cx + (x + 0.5 - n / 2) * METRES_PAR_CASE), replier(cy + (y + 0.5 - n / 2) * METRES_PAR_CASE)];
  const alts = new Float32Array(n * n);
  let max = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [sx, sy] = mPoint(x, y);
      const a = altitudeMer(iles, sx, sy);
      alts[y * n + x] = a;
      if (a > max) max = a;
    }
  // Les crans : 2,6 m chacun, ou davantage si une île monte haut (le sommet reste sous les rochers infranchissables).
  const mpc = Math.max(2.6, max / 150);
  const hm = Array.from(alts, (a) => (a >= 0 ? Math.min(250, EAU + 1 + Math.round(a / mpc)) : Math.max(4, EAU - 1 + Math.round(a / 6))));
  const c = { x: (n - 1) / 2, y: (n - 1) / 2 };
  const nat: Nature = { n, hm, a: c, b: { x: c.x + 1, y: c.y }, px: c.x + 0.5, py: c.y + 0.5, dir: 0, mpc, merVol: { etage, cx, cy, ileNavire } };
  return nat;
}

/** Les coordonnées de mer (en mètres) d'un point de la fenêtre (en cases). */
export function versMer(nat: Pick<Nature, 'n' | 'merVol'>, x: number, y: number): { x: number; y: number } {
  const v = nat.merVol!;
  return { x: replier(v.cx + (x - nat.n / 2) * METRES_PAR_CASE), y: replier(v.cy + (y - nat.n / 2) * METRES_PAR_CASE) };
}

/** Les îles de l'étage. */
export const ilesDuVol = (nav: Navigation, v: VolMer) => etageDe(nav.graine, v.etage, etagesDe(nav)).iles;

/** L'île sous ce point (sur sa terre), s'il y en a une. */
export function ileSous(nav: Navigation, nat: Pick<Nature, 'n' | 'merVol'>, x: number, y: number): Ile | undefined {
  const p = versMer(nat, x, y);
  return ilesDuVol(nav, nat.merVol!).find((ile) => {
    const d = Math.hypot(ecart(ile.x, p.x), ecart(ile.y, p.y));
    return d < ile.r * forme(ile)(relevement(ile.x, ile.y, p.x, p.y)) + 60;
  });
}

/** L'île la plus proche, sa distance (m, au rivage) et son relèvement (0 = nord). */
export function ilePlusProche(nav: Navigation, nat: Pick<Nature, 'n' | 'merVol'>, x: number, y: number): { ile: Ile; distance: number; relevement: number } | undefined {
  const p = versMer(nat, x, y);
  let best: { ile: Ile; distance: number; relevement: number } | undefined;
  for (const ile of ilesDuVol(nav, nat.merVol!)) {
    const d = Math.max(0, Math.hypot(ecart(p.x, ile.x), ecart(p.y, ile.y)) - ile.r);
    if (!best || d < best.distance) best = { ile, distance: d, relevement: relevement(p.x, p.y, ile.x, ile.y) };
  }
  return best;
}

/** Faut-il recentrer la fenêtre (l'appareil approche de son bord) ? */
export const doitRecentrer = (nat: Pick<Nature, 'n'>, x: number, y: number) => Math.min(x, y, nat.n - x, nat.n - y) < MARGE_RECENTRAGE;

/** Une fenêtre centrée sur l'île du navire, le zeppelin et l'avion à terre, prêts à partir de l'escale. */
export function envolDepuisIle(nav: Navigation, ile: Ile): Nature {
  const nat = natureDeMer(nav, nav.etage, ile.x, ile.y, ile.id);
  const zep = placerZeppelin(nat);
  const avec = { ...nat, zep, px: zep.x, py: zep.y };
  const p = placerAvion(avec);
  // (L'avion décolle déjà en vol : sans piste tout près, on le gare à côté du zeppelin, au terrain d'envol.)
  const av = Math.hypot(p.x - zep.x, p.y - zep.y) > 12 ? { ...zep, x: zep.x + 2 } : p;
  return { ...avec, av };
}
