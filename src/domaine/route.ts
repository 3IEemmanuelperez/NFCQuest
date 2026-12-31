// 6.118 : les routes du vrai voyage, en voiture ou en camion : une route qui traverse chaque pays et reprend dans le
// suivant, à l'infini. Sa sorte vient du terrain : l'autoroute en campagne, la route de col en montagne, la longue
// ligne droite au désert. Le tracé suit le relief (il cherche les pentes douces) ; le sol est aplani sous la route
// (en remblai ou en déblai), toujours au-dessus de l'eau.
import { EAU, ROC, hauteurEn, lignesDe, type Nature } from './nature';
import type { Hasard } from './hasard';

export type SorteRoute = 'autoroute' | 'col' | 'droite';

/** Une route : sa sorte, et son tracé, un point par case : x et y (en cases), h (la hauteur du sol, en crans). */
export interface Route {
  sorte: SorteRoute;
  p: number[];
}

/** La demi-largeur de la chaussée, accotements compris (en mètres). */
export const DEMI_LARGEUR: Record<SorteRoute, number> = { autoroute: 13, col: 4.5, droite: 5.5 };
/** Où l'on roule : le milieu de sa voie, à droite du milieu de la route (en mètres) ; sur l'autoroute, la voie lente. */
export const VOIE: Record<SorteRoute, number> = { autoroute: 7, col: 1.9, droite: 2.2 };
/** La pente la plus forte (en pour un) et la douceur des virages. */
const PENTE: Record<SorteRoute, number> = { autoroute: 0.04, col: 0.09, droite: 0.03 };
const LISSAGE: Record<SorteRoute, number> = { autoroute: 11, col: 4, droite: 20 };
/** Les lacets : l'amplitude (radians) et la longueur d'onde (cases) des virages, et l'envie de suivre les courbes de niveau. */
const VIRAGES: Record<SorteRoute, { a: number; l: number; relief: number }> = {
  autoroute: { a: 0.3, l: 70, relief: 0.6 },
  col: { a: 0.9, l: 16, relief: 2.2 },
  droite: { a: 0.04, l: 160, relief: 0.1 },
};
const METRES_PAR_CASE = 20;

export function sorteDeRoute(terrain: string): SorteRoute {
  return terrain === 'montagnes' ? 'col' : terrain === 'desert' ? 'droite' : 'autoroute';
}

const nPoints = (r: Route) => r.p.length / 3;
export const longueurRoute = (r: Route) => Math.max(0, nPoints(r) - 1);

/** Le côté par lequel la route quitte ce pays, d'après sa direction. */
function coteDe(cap: number): 'e' | 'o' | 's' | 'n' {
  const dx = Math.cos(cap);
  const dy = Math.sin(cap);
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'e' : 'o') : dy > 0 ? 's' : 'n';
}

/**
 * Le tracé, de `depart` (en cases) vers le côté où mène `cap` : des virages à sa façon, en cherchant les pentes
 * douces, loin des bords qu'on longe ; il s'arrête à 12 cases du bord d'en face.
 */
export function tracerRoute(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'desert' | 'mpc'>, depart: { x: number; y: number }, cap: number, sorte: SorteRoute, h: Hasard): Route {
  const n = nat.n;
  const nh = lignesDe(nat);
  const cote = coteDe(cap);
  const axe = cote === 'e' ? 0 : cote === 'o' ? Math.PI : cote === 's' ? Math.PI / 2 : -Math.PI / 2;
  const v = VIRAGES[sorte];
  const phase = h() * Math.PI * 2;
  const H = (x: number, y: number) => hauteurEn(nat.hm, n, x - 0.5, y - 0.5, nh);
  const fin = (x: number, y: number) => (cote === 'e' ? x > n - 12 : cote === 'o' ? x < 12 : cote === 's' ? y > nh - 12 : y < 12);
  const pts: [number, number][] = [[depart.x, depart.y]];
  let x = depart.x;
  let y = depart.y;
  let c = cap;
  for (let s = 0; s < 4 * (n + nh) && !fin(x, y); s++) {
    // La direction voulue : l'axe du voyage, ondulée ; ramenée vers le milieu près des bords qu'on longe.
    let voulu = axe + v.a * Math.sin(s / v.l * Math.PI * 2 + phase);
    const lat = cote === 'e' || cote === 'o' ? y / nh : x / n;
    const rappel = lat < 0.2 ? (0.2 - lat) * 5 : lat > 0.8 ? (0.8 - lat) * 5 : 0;
    if (rappel) voulu += (cote === 'e' || cote === 's' ? 1 : -1) * (cote === 'e' || cote === 'o' ? rappel : -rappel) * 0.9;
    // Parmi quelques directions voisines, celle qui monte ou descend le moins (le col suit les courbes de niveau).
    const h0 = H(x, y);
    let meilleur = voulu;
    let cout = Infinity;
    for (let k = -3; k <= 3; k++) {
      const a = voulu + k * 0.22;
      const dh = Math.abs(H(x + Math.cos(a) * 3, y + Math.sin(a) * 3) - h0);
      const ecart = Math.abs(k) * 0.22;
      const cc = dh * v.relief + ecart * 8 + (Math.cos(a - axe) < 0.2 ? 100 : 0);
      if (cc < cout) [cout, meilleur] = [cc, a];
    }
    // Il tourne sans à-coup.
    const d = Math.atan2(Math.sin(meilleur - c), Math.cos(meilleur - c));
    c += Math.max(-0.12, Math.min(0.12, d));
    x = Math.max(4, Math.min(n - 4, x + Math.cos(c)));
    y = Math.max(4, Math.min(nh - 4, y + Math.sin(c)));
    pts.push([x, y]);
  }
  // Les hauteurs : celles du sol, hors de l'eau et sous la roche, lissées, puis la pente bornée.
  const bas = nat.desert ? -Infinity : EAU + 5;
  let hs = pts.map(([px, py]) => Math.max(bas, Math.min(ROC - 4, H(px, py))));
  for (let passe = 0; passe < 3; passe++) {
    const w = LISSAGE[sorte];
    hs = hs.map((_, i) => {
      let t = 0;
      let k = 0;
      for (let j = Math.max(0, i - w); j <= Math.min(hs.length - 1, i + w); j++) [t, k] = [t + hs[j]!, k + 1];
      return t / k;
    });
  }
  const pas = (PENTE[sorte] * METRES_PAR_CASE) / (nat.mpc ?? 2.6);
  for (let i = 1; i < hs.length; i++) hs[i] = Math.max(hs[i - 1]! - pas, Math.min(hs[i - 1]! + pas, hs[i]!));
  for (let i = hs.length - 2; i >= 0; i--) hs[i] = Math.max(hs[i + 1]! - pas, Math.min(hs[i + 1]! + pas, hs[i]!));
  const p: number[] = [];
  pts.forEach(([px, py], i) => p.push(px, py, Math.max(bas, hs[i]!)));
  return { sorte, p };
}

/**
 * Le sol sous la route : aplani à sa hauteur sur la chaussée et ses accotements, puis raccordé doucement au relief
 * (un remblai, un déblai). Rend la Nature avec sa route.
 */
export function poserRoute<N extends Pick<Nature, 'hm' | 'n' | 'nh'>>(nat: N, r: Route): N & { route: Route } {
  const n = nat.n;
  const nh = lignesDe(nat);
  const hm = nat.hm.slice();
  // (assez large pour que le relief, dessiné une case sur deux, reste plat sous toute la chaussée)
  const R1 = DEMI_LARGEUR[r.sorte] / METRES_PAR_CASE + 2.6;
  const R2 = R1 + 5;
  const dist = new Float32Array(n * nh).fill(Infinity);
  const haut = new Float32Array(n * nh);
  const N = nPoints(r);
  for (let i = 0; i < N; i++) {
    const x = r.p[i * 3]!;
    const y = r.p[i * 3 + 1]!;
    const hr = r.p[i * 3 + 2]!;
    for (let cy = Math.max(0, Math.floor(y - R2 - 1)); cy <= Math.min(nh - 1, Math.ceil(y + R2 + 1)); cy++)
      for (let cx = Math.max(0, Math.floor(x - R2 - 1)); cx <= Math.min(n - 1, Math.ceil(x + R2 + 1)); cx++) {
        const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y);
        const k = cy * n + cx;
        if (d < dist[k]!) [dist[k], haut[k]] = [d, hr];
      }
  }
  for (let k = 0; k < n * nh; k++) {
    const d = dist[k]!;
    if (d >= R2) continue;
    const f = d <= R1 ? 1 : 1 - (d - R1) / (R2 - R1);
    hm[k] = hm[k]! + (haut[k]! - hm[k]!) * (f * f * (3 - 2 * f));
  }
  return { ...nat, hm, route: r };
}

/** Où l'on est à `s` cases du début de la route : la position (en cases), le cap, la hauteur (en crans). */
export function surLaRoute(r: Route, s: number): { x: number; y: number; cap: number; h: number } {
  const N = nPoints(r);
  const t = Math.max(0, Math.min(N - 1.001, s));
  const i = Math.floor(t);
  const f = t - i;
  const j = Math.min(N - 1, i + 1);
  const P = (k: number, c: number) => r.p[k * 3 + c]!;
  const x = P(i, 0) + (P(j, 0) - P(i, 0)) * f;
  const y = P(i, 1) + (P(j, 1) - P(i, 1)) * f;
  // Le cap, lissé sur quelques points (pour que le véhicule ne tressaute pas d'un point au suivant).
  const a = Math.max(0, i - 1);
  const b = Math.min(N - 1, i + 2);
  return { x, y, cap: Math.atan2(P(b, 1) - P(a, 1), P(b, 0) - P(a, 0)), h: P(i, 2) + (P(j, 2) - P(i, 2)) * f };
}

/** Le point de la route le plus proche (son abscisse s, en cases) et sa distance (en cases). */
export function plusProcheSurRoute(r: Route, x: number, y: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity };
  const N = nPoints(r);
  for (let i = 0; i < N; i++) {
    const d = Math.hypot(r.p[i * 3]! - x, r.p[i * 3 + 1]! - y);
    if (d < best.d) best = { s: i, d };
  }
  return best;
}

/** Le début d'une route, dans un pays neuf : à l'ouest, vers l'est, à mi-hauteur (on y place le véhicule au départ). */
export function departDeRoute(nat: Pick<Nature, 'n' | 'nh'>): { x: number; y: number; cap: number } {
  return { x: 14, y: lignesDe(nat) / 2, cap: 0 };
}

/** 6.126 : une aire le long de la route : l'aire de repos de l'autoroute, le belvédère du col, la halte du désert. */
export type SorteAire = 'aire' | 'belvedere' | 'halte';
export interface Aire {
  /** Où elle est (en cases, le long de la route). */
  s: number;
  /** De quel côté : 1 à droite (dans le sens de la marche), -1 à gauche. */
  cote: 1 | -1;
  sorte: SorteAire;
}
/** La demi-longueur d'une aire (en mètres, le long de la route) et jusqu'où elle s'étend depuis le bord (en mètres). */
export const TAILLE_AIRE: Record<SorteAire, { long: number; large: number }> = {
  aire: { long: 75, large: 36 },
  belvedere: { long: 32, large: 17 },
  halte: { long: 30, large: 20 },
};
/** Le panneau qui annonce l'aire, 500 m avant. */
export const AVANT_PANNEAU = 500 / METRES_PAR_CASE;

/**
 * 6.126 : l'aire de cette route (une par pays) : sur l'autoroute, vers le milieu, à droite ; au col, le belvédère au
 * point le plus haut du milieu du parcours, du côté qui descend (celui de la vue) ; au désert, la halte sur une
 * hauteur. Rien sur une route trop courte.
 */
export function aireDeRoute(r: Route, nat?: Pick<Nature, 'hm' | 'n' | 'nh'>): Aire | undefined {
  const L = longueurRoute(r);
  if (L < 60) return undefined;
  const sorte: SorteAire = r.sorte === 'autoroute' ? 'aire' : r.sorte === 'col' ? 'belvedere' : 'halte';
  let s = Math.round(L * 0.55);
  if (sorte !== 'aire') {
    let best = -Infinity;
    for (let i = Math.round(L * 0.3); i <= Math.round(L * 0.75); i++) {
      const h = r.p[i * 3 + 2]!;
      if (h > best) [best, s] = [h, i];
    }
  }
  s = Math.max(AVANT_PANNEAU + 4, Math.min(L - 12, s));
  let cote: 1 | -1 = 1;
  if (sorte === 'belvedere' && nat) {
    const q = surLaRoute(r, s);
    const nh = lignesDe(nat);
    const H = (o: number) => hauteurEn(nat.hm, nat.n, q.x - Math.sin(q.cap) * o - 0.5, q.y + Math.cos(q.cap) * o - 0.5, nh);
    cote = H(6) + H(9) <= H(-6) + H(-9) ? 1 : -1;
  }
  return { s, cote, sorte };
}

/** 6.126 : la place où l'on se gare sur l'aire : la position (en mètres), le cap. */
export function placeSurAire(r: Route, a: Aire): { x: number; z: number; cap: number } {
  const q = surLaRoute(r, a.s);
  const o = a.cote * (DEMI_LARGEUR[r.sorte] + (a.sorte === 'aire' ? 17 : 8));
  return { x: q.x * METRES_PAR_CASE - Math.sin(q.cap) * o, z: q.y * METRES_PAR_CASE + Math.cos(q.cap) * o, cap: q.cap };
}

/** 6.126 : l'aire est-elle à portée (de 600 m devant jusqu'à 60 m derrière) ? */
export const aireAPortee = (a: Aire, s: number) => s >= a.s - 30 && s <= a.s + 3;
