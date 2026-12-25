// 6.59 : le galion des flibustiers, en trois dimensions (pour WebGL, sans bibliothèque), et les îles.
// Un sommet : position (3), normale (3), couleur et lueur (4), et quatre réglages pour le vertex shader :
// le seuil de la voile (à partir de quelle allure elle est hissée), le haut de la voile (où elle se carre
// quand on la cargue), son gonflement sous le vent, et son flottement (les pavillons claquent).
// Repère du navire : x vers tribord, y vers le haut, z vers la proue ; en mètres. Ouvert sur 34 m de long.
import { formeIle, proprietaireIle, type Ile, type Pavillon } from '../domaine/navigation';

export type V3 = [number, number, number];
export const FLOTTANTS = 14;

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
type C4 = [number, number, number, number];
type Extra = [number, number, number, number];
const SANS: Extra = [0, 0, 0, 0];

class Maillage {
  s: number[] = [];
  l: number[] = [];
  tri(a: V3, b: V3, c: V3, col: C4 | V3, ea: Extra = SANS, eb: Extra = ea, ec: Extra = ea) {
    const n = unite(croix(moins(b, a), moins(c, a)));
    const cc: C4 = col.length === 3 ? [col[0], col[1], col[2], 0] : col;
    this.s.push(...a, ...n, ...cc, ...ea, ...b, ...n, ...cc, ...eb, ...c, ...n, ...cc, ...ec);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: C4 | V3, ea: Extra = SANS, eb: Extra = ea, ec: Extra = ea, ed: Extra = ea) {
    this.tri(a, b, c, col, ea, eb, ec);
    this.tri(a, c, d, col, ea, ec, ed);
  }
  ligne(a: V3, b: V3, col: V3) {
    this.l.push(...a, ...col, ...b, ...col);
  }
  /** Une boîte, de min à max. */
  boite(min: V3, max: V3, col: C4 | V3) {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], col);
    this.quad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], col);
    this.quad([x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], col);
    this.quad([x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0], col);
    this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], col);
  }
  /** Un fût (mât, vergue, beaupré) à huit pans, de a à b. */
  fut(a: V3, b: V3, r0: number, r1: number, col: V3) {
    const ax = unite(moins(b, a));
    const ref: V3 = Math.abs(ax[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = unite(croix(ax, ref));
    const v = croix(ax, u);
    const pt = (c: V3, r: number, k: number): V3 => {
      const t = (k / 8) * Math.PI * 2;
      return [c[0] + (u[0] * Math.cos(t) + v[0] * Math.sin(t)) * r, c[1] + (u[1] * Math.cos(t) + v[1] * Math.sin(t)) * r, c[2] + (u[2] * Math.cos(t) + v[2] * Math.sin(t)) * r];
    };
    for (let k = 0; k < 8; k++) this.quad(pt(a, r0, k), pt(a, r0, k + 1), pt(b, r1, k + 1), pt(b, r1, k), col);
  }
}

// ---------------------------------------------------------------- les formes de la coque

const POUPE = -16;
const PROUE = 15;
/** La demi-largeur : un tableau arrière large, le ventre rond, une proue fine. */
export const largeur = (z: number) => {
  const t = (z - POUPE) / (PROUE - POUPE);
  const w = t < 0.6 ? 0.8 + 0.2 * Math.sin((t / 0.6) * (Math.PI / 2)) : Math.pow(Math.cos(((t - 0.6) / 0.4) * (Math.PI / 2)), 0.7);
  return Math.max(0.22, 4.7 * w);
};
/** La hauteur du pont : la tonture monte vers la poupe et vers la proue. */
export const pont = (z: number) => 2.3 + Math.max(0, -6 - z) * 0.2 + Math.max(0, z - 8) * 0.17;
const quille = (z: number) => -3 + Math.max(0, z - 10) * 0.42 + Math.max(0, -14 - z) * 0.3;
/** Le château arrière : son pont, au-dessus du pont principal. */
const CHATEAU = pont(POUPE) + 2.4;

/** Le demi-profil d'une coupe, du plat-bord à la quille (côté tribord). */
function profil(z: number): [number, number][] {
  const w = largeur(z);
  const yd = pont(z);
  const yk = quille(z);
  return [
    [w * 0.9, yd + 0.9],
    [w * 0.93, yd],
    [w * 1.0, yd - 1.1],
    [w * 1.02, 0.6],
    [w * 0.98, -0.6],
    [w * 0.82, yk * 0.62],
    [w * 0.46, yk + 0.45],
    [0, yk],
  ];
}

const GOUDRON: V3 = [0.13, 0.1, 0.09];
const BOIS: V3 = [0.44, 0.28, 0.15];
const BOIS_SOMBRE: V3 = [0.28, 0.17, 0.09];
const OCRE: V3 = [0.78, 0.6, 0.2];
const PONT: V3 = [0.66, 0.54, 0.37];
const TOILE: V3 = [0.94, 0.91, 0.83];
const FER: V3 = [0.18, 0.18, 0.2];
const OR: C4 = [1, 0.78, 0.36, 1];
const CORDE: V3 = [0.16, 0.12, 0.08];

/**
 * 6.77 : les teintes d'un navire. Le galion des flibustiers (bois chaud, voiles de lin) ; le Quest of the Seas, le navire
 * pirate noir (coque de goudron aux bordages gris délavés, voiles noires ourlées de pâle, fanaux rouges).
 */
interface Teintes {
  goudron: V3;
  bois: V3;
  boisSombre: V3;
  ocre: V3;
  pont: V3;
  pont2: V3;
  toile: V3;
  toile2: V3;
  or: C4;
  fanal: C4;
  /** Un ourlet pâle autour des voiles, et un bas de voile déchiqueté. */
  ourlet?: V3;
}
const TEINTES_GALION: Teintes = {
  goudron: GOUDRON,
  bois: BOIS,
  boisSombre: BOIS_SOMBRE,
  ocre: OCRE,
  pont: PONT,
  pont2: [0.55, 0.43, 0.28],
  toile: TOILE,
  toile2: [0.86, 0.82, 0.72],
  or: OR,
  fanal: [1, 0.82, 0.45, 1],
};
const TEINTES_CORSAIRE: Teintes = {
  goudron: [0.05, 0.05, 0.06],
  bois: [0.1, 0.1, 0.11],
  boisSombre: [0.07, 0.07, 0.08],
  ocre: [0.42, 0.42, 0.44],
  pont: [0.36, 0.35, 0.34],
  pont2: [0.26, 0.25, 0.25],
  toile: [0.07, 0.07, 0.08],
  toile2: [0.11, 0.11, 0.12],
  or: [0.95, 0.35, 0.18, 1],
  fanal: [1, 0.3, 0.12, 1],
  ourlet: [0.82, 0.8, 0.76],
};
let T: Teintes = TEINTES_GALION;

const teinteCoque = (y: number): V3 => {
  if (T.ourlet) {
    // Le Quest of the Seas : noir de goudron, et ses bordages gris délavés, rang après rang, comme peints à la brosse sèche.
    if (y < 0) return T.goudron;
    if (y > 0.75 && y < 1.15) return T.ocre;
    const rang = Math.floor((y + 3) * 2.2);
    return mix(T.bois, [0.3, 0.3, 0.31], rang % 3 === 0 ? 0.55 : rang % 3 === 1 ? 0.18 : 0);
  }
  return y < 0 ? T.goudron : y < 0.7 ? T.bois : y < 1.2 ? T.ocre : y < 2.6 ? T.bois : T.boisSombre;
};

/** Les mâts : misaine, grand mât, artimon (z, hauteur au-dessus du pont). */
export const MATS: [number, number][] = [
  [8.5, 24],
  [-0.5, 29],
  [-10, 20],
];
/** L'écubier, d'où descend la chaîne de l'ancre (tribord avant). */
export const ECUBIER: V3 = [1.6, pont(12.5) - 0.3, 12.5];

/** Une voile carrée : une grille, son seuil d'allure, son haut, son gonflement vers l'avant. */
function voileCarree(m: Maillage, z: number, haut: number, bas: number, demi: number, seuil: number) {
  const N = 6;
  const M = 5;
  // Le Quest of the Seas : le bas de ses voiles est déchiqueté (de vieilles batailles).
  const dechire = (u: number) => (T.ourlet ? (Math.abs(Math.sin(u * 23.7 + z * 1.3)) * 0.55 + (Math.sin(u * 61 + haut) > 0.6 ? 0.45 : 0)) * (haut - bas) * 0.08 : 0);
  /** Un point de la voile en (u, v) (de 0 à 1), avancé de `devant` mètres (l'ourlet, des deux côtés). */
  const puv = (u: number, v: number, devant = 0): [V3, Extra] => {
    const g = Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.85 * v));
    // Le bas de la voile s'élargit un peu (la ralingue).
    const x = (u * 2 - 1) * demi * (1 + v * 0.12);
    const y = haut - (haut - bas) * v + (v >= 1 ? dechire(u) : 0);
    return [[x, y, z + 0.3 + devant], [seuil, haut, g * 1.8, 0]];
  };
  const pt = (i: number, j: number): [V3, Extra] => puv(i / N, j / M);
  if (T.ourlet) {
    // L'ourlet pâle : une bande fine tout autour, cousue des deux côtés de la toile.
    const bu = 0.035;
    const bv = 0.05;
    const bande = (u0: number, v0: number, u1: number, v1: number, iu: number, iv: number) => {
      for (const dv of [0.12, -0.12]) {
        const [a, ea] = puv(u0, v0, dv);
        const [b, eb] = puv(u1, v1, dv);
        const [c, ec] = puv(u1 + iu, v1 + iv, dv);
        const [d, ed] = puv(u0 + iu, v0 + iv, dv);
        m.quad(a, b, c, d, T.ourlet!, ea, eb, ec, ed);
      }
    };
    for (let i = 0; i < N; i++) {
      bande(i / N, 0, (i + 1) / N, 0, 0, bv);
      bande(i / N, 1, (i + 1) / N, 1, 0, -bv);
    }
    for (let j = 0; j < M; j++) {
      bande(0, j / M, 0, (j + 1) / M, bu, 0);
      bande(1, j / M, 1, (j + 1) / M, -bu, 0);
    }
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < M; j++) {
      const [a, ea] = pt(i, j);
      const [b, eb] = pt(i + 1, j);
      const [c, ec] = pt(i + 1, j + 1);
      const [d, ed] = pt(i, j + 1);
      // Les laizes de toile (verticales), un peu plus sombres sur les bords où la voile se creuse moins.
      const creux = Math.sin((Math.PI * (i + 0.5)) / N) * Math.sin(Math.PI * (0.15 + (0.85 * (j + 0.5)) / M));
      const teinte = mix(T.toile, T.toile2, (i % 2) * (T.ourlet ? 1 : 0.14));
      m.quad(a, b, c, d, teinte.map((x) => x * (0.9 + 0.1 * creux)) as V3, ea, eb, ec, ed);
    }
  // La vergue.
  m.fut([-demi - 0.6, haut + 0.15, z + 0.2], [demi + 0.6, haut + 0.15, z + 0.2], 0.17, 0.17, T.boisSombre);
}

/** Une voile aurique ou un foc : triangle ou trapèze dans le plan du navire, gonflé vers tribord. */
function voileLongitudinale(m: Maillage, coins: V3[], seuil: number) {
  const N = 5;
  const [a, b, c, d] = coins.length === 4 ? coins : [coins[0]!, coins[1]!, coins[2]!, coins[2]!];
  const P = (u: number, v: number): [V3, Extra] => {
    const top: V3 = [a![0] + (b![0] - a![0]) * u, a![1] + (b![1] - a![1]) * u, a![2] + (b![2] - a![2]) * u];
    const bot: V3 = [d![0] + (c![0] - d![0]) * u, d![1] + (c![1] - d![1]) * u, d![2] + (c![2] - d![2]) * u];
    const p: V3 = [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v, top[2] + (bot[2] - top[2]) * v];
    const g = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 1.3;
    return [[p[0] + g, p[1], p[2]], [seuil, Math.max(a![1], b![1]), 0, 0]];
  };
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const [p1, e1] = P(i / N, j / N);
      const [p2, e2] = P((i + 1) / N, j / N);
      const [p3, e3] = P((i + 1) / N, (j + 1) / N);
      const [p4, e4] = P(i / N, (j + 1) / N);
      m.quad(p1, p2, p3, p4, T.toile, e1, e2, e3, e4);
    }
  if (T.ourlet) {
    // L'ourlet pâle : une bande fine tout autour, des deux côtés de la toile.
    const bord = (u: number, v: number, dx: number): [V3, Extra] => {
      const [pp, ee] = P(u, v);
      return [[pp[0] + dx, pp[1], pp[2]], ee];
    };
    const bande = (u0: number, v0: number, u1: number, v1: number, iu: number, iv: number) => {
      for (const dx of [0.12, -0.12]) {
        const [p1, e1] = bord(u0, v0, dx);
        const [p2, e2] = bord(u1, v1, dx);
        const [p3, e3] = bord(u1 + iu, v1 + iv, dx);
        const [p4, e4] = bord(u0 + iu, v0 + iv, dx);
        m.quad(p1, p2, p3, p4, T.ourlet!, e1, e2, e3, e4);
      }
    };
    for (let i = 0; i < N; i++) {
      bande(i / N, 0, (i + 1) / N, 0, 0, 0.04);
      bande(i / N, 1, (i + 1) / N, 1, 0, -0.04);
      bande(0, i / N, 0, (i + 1) / N, 0.03, 0);
      bande(1, i / N, 1, (i + 1) / N, -0.03, 0);
    }
    // Les quatre carrés rouges de Questaria, cousus près du point d'écoute (des deux côtés de la toile).
    const [pc, ec] = P(0.22, 0.78);
    const k = 0.32;
    for (const [dy, dz] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ] as const)
      for (const sx of [0.04, -0.09]) {
        const y0 = pc[1] + dy * k * 1.08;
        const z0 = pc[2] - 0.25 + dz * k * 1.08;
        const q: V3[] = [
          [pc[0] + sx, y0, z0],
          [pc[0] + sx, y0, z0 + k],
          [pc[0] + sx, y0 + k, z0 + k],
          [pc[0] + sx, y0 + k, z0],
        ];
        m.quad(q[0]!, q[1]!, q[2]!, q[3]!, [0.78, 0.1, 0.1], ec, ec, ec, ec);
      }
  }
}

const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Le galion, sans ses pavillons (ils dépendent de la nation). */
export function construireGalion(corsaire = false): { tri: Float32Array; lignes: Float32Array } {
  T = corsaire ? TEINTES_CORSAIRE : TEINTES_GALION;
  try {
    return construireNavire(corsaire);
  } finally {
    T = TEINTES_GALION;
  }
}

function construireNavire(corsaire: boolean): { tri: Float32Array; lignes: Float32Array } {
  const m = new Maillage();
  const Z: number[] = [];
  for (let k = 0; k <= 30; k++) Z.push(POUPE + ((PROUE - POUPE) * k) / 30);
  // La coque, coupe après coupe, des deux bords.
  for (let k = 0; k < Z.length - 1; k++) {
    const p = profil(Z[k]!);
    const q = profil(Z[k + 1]!);
    for (let j = 0; j < p.length - 1; j++)
      for (const s of [1, -1]) {
        const a: V3 = [p[j]![0] * s, p[j]![1], Z[k]!];
        const b: V3 = [q[j]![0] * s, q[j]![1], Z[k + 1]!];
        const c: V3 = [q[j + 1]![0] * s, q[j + 1]![1], Z[k + 1]!];
        const d: V3 = [p[j + 1]![0] * s, p[j + 1]![1], Z[k]!];
        const col = teinteCoque((p[j]![1] + p[j + 1]![1]) / 2);
        if (s > 0) m.quad(a, b, c, d, col);
        else m.quad(a, d, c, b, col);
      }
    // Le pont, et ses bordages.
    const wa = largeur(Z[k]!) * 0.93;
    const wb = largeur(Z[k + 1]!) * 0.93;
    m.quad([-wa, pont(Z[k]!), Z[k]!], [wa, pont(Z[k]!), Z[k]!], [wb, pont(Z[k + 1]!), Z[k + 1]!], [-wb, pont(Z[k + 1]!), Z[k + 1]!], mix(T.pont, T.pont2, k % 2 ? 0.3 : 0));
  }
  // Le tableau arrière : fermé, et sa galerie de fenêtres dorées.
  const pp = profil(POUPE);
  for (let j = 0; j < pp.length - 1; j++) m.quad([pp[j]![0], pp[j]![1], POUPE], [-pp[j]![0], pp[j]![1], POUPE], [-pp[j + 1]![0], pp[j + 1]![1], POUPE], [pp[j + 1]![0], pp[j + 1]![1], POUPE], T.boisSombre);
  // La proue : la coque se referme sur l'étrave.
  const pr = profil(PROUE);
  const etrave: V3 = [0, pont(PROUE) + 0.4, PROUE + 0.8];
  for (let j = 0; j < pr.length - 1; j++)
    for (const s of [1, -1]) m.tri([pr[j]![0] * s, pr[j]![1], PROUE], [pr[j + 1]![0] * s, pr[j + 1]![1], PROUE], etrave, teinteCoque(pr[j]![1]));
  // Les sabords : deux rangées de carrés noirs sur chaque bord, avec leurs mantelets ocre.
  for (let z = -8; z <= 8.5; z += 2.4)
    for (const s of [1, -1]) {
      const w = largeur(z) * 1.025;
      m.quad([w * s, 1.35, z - 0.35], [w * s, 1.35, z + 0.35], [w * s, 0.8, z + 0.35], [w * s, 0.8, z - 0.35], [0.05, 0.04, 0.04]);
      m.quad([w * s * 1.01, 1.5, z - 0.38], [w * s * 1.01, 1.5, z + 0.38], [w * s * 1.01, 1.35, z + 0.38], [w * s * 1.01, 1.35, z - 0.38], T.ocre);
    }
  // Le château arrière : ses murailles, son pont, sa porte, ses fenêtres, ses fanaux.
  for (let k = 0; k < Z.length - 1; k++) {
    const z0 = Z[k]!;
    const z1 = Z[k + 1]!;
    if (z1 > -9) break;
    for (const s of [1, -1]) {
      const a: V3 = [largeur(z0) * 0.9 * s, pont(z0), z0];
      const b: V3 = [largeur(z1) * 0.9 * s, pont(z1), z1];
      const c: V3 = [largeur(z1) * 0.9 * s, CHATEAU, z1];
      const d: V3 = [largeur(z0) * 0.9 * s, CHATEAU, z0];
      if (s > 0) m.quad(a, b, c, d, T.bois);
      else m.quad(a, d, c, b, T.bois);
      // Les fenêtres du château, sur les flancs.
      if (k % 2 === 0) m.quad([largeur(z0) * 0.91 * s, CHATEAU - 0.6, z0 + 0.2], [largeur(z0) * 0.91 * s, CHATEAU - 0.6, z0 + 0.7], [largeur(z0) * 0.91 * s, CHATEAU - 1.3, z0 + 0.7], [largeur(z0) * 0.91 * s, CHATEAU - 1.3, z0 + 0.2], T.or);
    }
    m.quad([-largeur(z0) * 0.9, CHATEAU, z0], [largeur(z0) * 0.9, CHATEAU, z0], [largeur(z1) * 0.9, CHATEAU, z1], [-largeur(z1) * 0.9, CHATEAU, z1], T.pont);
  }
  const zc = -9.2;
  m.quad([-largeur(zc) * 0.9, pont(zc), zc], [largeur(zc) * 0.9, pont(zc), zc], [largeur(zc) * 0.9, CHATEAU, zc], [-largeur(zc) * 0.9, CHATEAU, zc], T.bois);
  m.quad([-0.6, pont(zc), zc + 0.05], [0.6, pont(zc), zc + 0.05], [0.6, pont(zc) + 1.9, zc + 0.05], [-0.6, pont(zc) + 1.9, zc + 0.05], (T.ourlet ? [0.03, 0.03, 0.03] : [0.12, 0.07, 0.04]));
  const wp = largeur(POUPE) * 0.9;
  m.quad([wp, pont(POUPE), POUPE - 0.02], [-wp, pont(POUPE), POUPE - 0.02], [-wp, CHATEAU + 0.8, POUPE - 0.02], [wp, CHATEAU + 0.8, POUPE - 0.02], T.boisSombre);
  for (let k = -2; k <= 2; k++) m.quad([k * 0.75 + 0.28, CHATEAU - 0.4, POUPE - 0.06], [k * 0.75 - 0.28, CHATEAU - 0.4, POUPE - 0.06], [k * 0.75 - 0.28, CHATEAU - 1.4, POUPE - 0.06], [k * 0.75 + 0.28, CHATEAU - 1.4, POUPE - 0.06], T.or);
  m.quad([wp * 0.9, CHATEAU + 0.8, POUPE - 0.08], [-wp * 0.9, CHATEAU + 0.8, POUPE - 0.08], [-wp * 0.9, CHATEAU + 0.55, POUPE - 0.08], [wp * 0.9, CHATEAU + 0.55, POUPE - 0.08], (T.ourlet ? [0.5, 0.5, 0.52, 0] : [0.85, 0.66, 0.24, 0]));
  for (const [x, y, z] of [[0, CHATEAU + 1.6, POUPE - 0.3], [2.6, CHATEAU + 1.1, POUPE + 0.1], [-2.6, CHATEAU + 1.1, POUPE + 0.1]] as V3[]) {
    m.boite([x - 0.22, y - 0.35, z - 0.22], [x + 0.22, y + 0.35, z + 0.22], T.fanal);
    m.fut([x, y - 0.35, z], [x, y - 1.2, z + 0.3], 0.05, 0.05, FER);
  }
  // Le gaillard d'avant.
  for (let k = 0; k < Z.length - 1; k++) {
    const z0 = Z[k]!;
    const z1 = Z[k + 1]!;
    if (z0 < 9.5 || z1 > 13.8) continue;
    for (const s of [1, -1]) {
      const a: V3 = [largeur(z0) * 0.9 * s, pont(z0), z0];
      const b: V3 = [largeur(z1) * 0.9 * s, pont(z1), z1];
      const c: V3 = [largeur(z1) * 0.9 * s, pont(z1) + 1.5, z1];
      const d: V3 = [largeur(z0) * 0.9 * s, pont(z0) + 1.5, z0];
      if (s > 0) m.quad(a, b, c, d, T.bois);
      else m.quad(a, d, c, b, T.bois);
    }
    m.quad([-largeur(z0) * 0.9, pont(z0) + 1.5, z0], [largeur(z0) * 0.9, pont(z0) + 1.5, z0], [largeur(z1) * 0.9, pont(z1) + 1.5, z1], [-largeur(z1) * 0.9, pont(z1) + 1.5, z1], T.pont);
  }
  // La figure de proue, dorée.
  m.tri([0, pont(PROUE) + 0.3, PROUE + 0.7], [0.25, pont(PROUE) - 0.8, PROUE + 1.6], [-0.25, pont(PROUE) - 0.8, PROUE + 1.6], T.or);
  // Le beaupré et son bout-dehors.
  const pied: V3 = [0, pont(14) + 0.4, 14];
  const bout: V3 = [0, pont(14) + 5.2, 26];
  m.fut(pied, bout, 0.3, 0.16, T.boisSombre);
  // Les mâts, leurs hunes, leurs voiles carrées (basse voile, hunier, perroquet).
  MATS.forEach(([z, h], k) => {
    const y0 = pont(z);
    m.fut([0, y0 - 0.5, z], [0, y0 + h, z], 0.42, 0.18, T.boisSombre);
    m.boite([-1.4, y0 + h * 0.5, z - 1], [1.4, y0 + h * 0.5 + 0.35, z + 1], T.boisSombre);
    m.boite([-0.8, y0 + h * 0.8, z - 0.5], [0.8, y0 + h * 0.8 + 0.2, z + 0.5], T.boisSombre);
    const e = h / 29;
    if (k < 2) {
      voileCarree(m, z, y0 + 11 * e + 1.5, y0 + 3.2 * e + 1, 7.4 * e + 0.6, 1);
      voileCarree(m, z, y0 + 19.5 * e, y0 + 12.5 * e, 6 * e + 0.4, 2);
      voileCarree(m, z, y0 + 26 * e, y0 + 20.5 * e, 4.2 * e, 3);
    } else {
      // L'artimon : une brigantine aurique en arrière du mât, et un petit hunier carré.
      voileLongitudinale(m, [[0, y0 + 12, z - 0.3], [0, y0 + 10, z - 8], [0, y0 + 2.8, z - 8.4], [0, y0 + 2.8, z - 0.3]], 1);
      m.fut([0, y0 + 12.2, z - 0.3], [0, y0 + 10.2, z - 8.2], 0.12, 0.1, T.boisSombre);
      voileCarree(m, z, y0 + 18.5, y0 + 13, 4.2, 2);
    }
    // Les haubans : du ton de la hune aux porte-haubans, de chaque bord.
    for (const s of [1, -1])
      for (let i = -2; i <= 2; i++) m.ligne([s * 1.3, y0 + h * 0.5, z + i * 0.3], [s * largeur(z + i * 0.8) * 1.02, pont(z + i * 0.8) + 0.6, z + i * 0.8], CORDE);
    for (const s of [1, -1]) m.ligne([s * 0.7, y0 + h * 0.8, z], [s * 1.3, y0 + h * 0.5 + 0.3, z], CORDE);
  });
  // Les étais, et les focs entre la misaine et le beaupré.
  const [zm, hm] = MATS[0]!;
  const [zg, hg] = MATS[1]!;
  const [za, ha] = MATS[2]!;
  m.ligne([0, pont(zm) + hm * 0.8, zm], bout, CORDE);
  m.ligne([0, pont(zm) + hm * 0.5, zm], [0, pont(14) + 3, 22], CORDE);
  m.ligne([0, pont(zg) + hg * 0.8, zg], [0, pont(zm) + hm * 0.5, zm], CORDE);
  m.ligne([0, pont(zg) + hg, zg], [0, pont(zm) + hm, zm], CORDE);
  m.ligne([0, pont(za) + ha * 0.8, za], [0, pont(zg) + hg * 0.45, zg], CORDE);
  voileLongitudinale(m, [[0, pont(zm) + hm * 0.78, zm + 0.5], [0, pont(14) + 4.6, 24.6], [0, pont(14) + 1.5, 16]], 2);
  voileLongitudinale(m, [[0, pont(zm) + hm * 0.48, zm + 0.5], [0, pont(14) + 2.8, 21.5], [0, pont(14) + 0.8, 14.5]], 1);
  // Les mâts de pavillon : en tête du grand mât, et la hampe de poupe.
  m.fut([0, pont(zg) + hg, zg], [0, pont(zg) + hg + 1.6, zg], 0.08, 0.06, T.boisSombre);
  m.fut([0, CHATEAU, POUPE + 0.3], [0, CHATEAU + 4.2, POUPE - 1.2], 0.07, 0.05, T.boisSombre);
  if (corsaire) {
    // 6.77 : le Quest of the Seas. Ses canons sortent des sabords, deux rangées par bord.
    for (let z = -8; z <= 8.5; z += 2.4)
      for (const s of [1, -1]) {
        const w = largeur(z) * 1.02;
        m.fut([w * s * 0.96, 1.07, z], [w * s + s * 1.1, 1.12, z], 0.2, 0.15, [0.04, 0.04, 0.05]);
        m.fut([w * s + s * 1.05, 1.12, z], [w * s + s * 1.18, 1.12, z], 0.22, 0.22, [0.03, 0.03, 0.03]);
      }
    // La hune de vigie, ronde, en tête du grand mât.
    const [zv, hv] = MATS[1]!;
    const yv = pont(zv) + hv * 0.8 + 0.2;
    for (let k = 0; k < 10; k++) {
      const a0 = (k / 10) * Math.PI * 2;
      const a1 = ((k + 1) / 10) * Math.PI * 2;
      m.quad([Math.cos(a0) * 1.1, yv, zv + Math.sin(a0) * 1.1], [Math.cos(a1) * 1.1, yv, zv + Math.sin(a1) * 1.1], [Math.cos(a1) * 1.1, yv + 1.1, zv + Math.sin(a1) * 1.1], [Math.cos(a0) * 1.1, yv + 1.1, zv + Math.sin(a0) * 1.1], [0.09, 0.09, 0.1]);
    }
    // À la proue, une tête de mort d'os blanchi, sous le beaupré ; dans ses orbites, deux braises.
    const yf = pont(PROUE) - 0.2;
    const zf = PROUE + 1.15;
    m.boite([-0.42, yf - 0.4, zf - 0.35], [0.42, yf + 0.45, zf + 0.35], [0.8, 0.77, 0.68]);
    m.boite([-0.3, yf - 0.75, zf - 0.25], [0.3, yf - 0.4, zf + 0.3], [0.74, 0.71, 0.62]);
    for (const sx of [-0.17, 0.17]) m.boite([sx - 0.1, yf - 0.05, zf + 0.33], [sx + 0.1, yf + 0.15, zf + 0.38], [1, 0.25, 0.08, 1]);
    // Des fanaux rouges au long des bastingages : la nuit, on le voit venir de loin.
    for (const [x, z] of [
      [3.2, -4],
      [-3.2, -4],
      [3.4, 5],
      [-3.4, 5],
    ] as [number, number][]) {
      const y = pont(z) + 1.4;
      m.boite([x - 0.16, y - 0.25, z - 0.16], [x + 0.16, y + 0.25, z + 0.16], T.fanal);
      m.fut([x, y - 0.25, z], [x * 0.97, pont(z) + 0.9, z], 0.04, 0.04, FER);
    }
  }
  return { tri: new Float32Array(m.s), lignes: new Float32Array(m.l) };
}

// ---------------------------------------------------------------- les pavillons

type Rgb = V3;
const BLANC: Rgb = [0.95, 0.94, 0.9];
const ROUGE: Rgb = [0.78, 0.1, 0.12];
const NOIR: Rgb = [0.06, 0.06, 0.07];

/** La couleur d'un pavillon en (u, v) : u de la hampe au battant, v du haut vers le bas. */
export function couleurPavillon(p: Pavillon, u: number, v: number): Rgb {
  switch (p) {
    case 'angleterre':
      // La croix de Saint-Georges.
      return Math.abs(u - 0.42) < 0.08 || Math.abs(v - 0.5) < 0.12 ? ROUGE : BLANC;
    case 'france': {
      // Le pavillon blanc du roi, semé de fleurs de lys d'or.
      const fu = (u * 5) % 1;
      const fv = (v * 4 + (Math.floor(u * 5) % 2) * 0.5) % 1;
      return Math.hypot(fu - 0.5, (fv - 0.5) * 1.3) < 0.18 ? [0.86, 0.7, 0.22] : BLANC;
    }
    case 'espagne': {
      // La croix de Bourgogne : un sautoir rouge, noueux, sur fond blanc.
      const a = Math.abs((u - 0.5) * 1.5 - (v - 0.5) + Math.sin(u * 40) * 0.015);
      const b = Math.abs((u - 0.5) * 1.5 + (v - 0.5) + Math.sin(u * 40) * 0.015);
      return a < 0.07 || b < 0.07 ? ROUGE : BLANC;
    }
    case 'provinces-unies':
      // Le pavillon du Prince : orange, blanc, bleu.
      return v < 1 / 3 ? [0.95, 0.5, 0.1] : v < 2 / 3 ? BLANC : [0.12, 0.25, 0.6];
    case 'portugal': {
      // Blanc, et l'écu royal : bleu dans une bordure rouge.
      const du = Math.abs(u - 0.42);
      const dv = v - 0.5;
      if (du < 0.16 && dv > -0.24 && dv < 0.2 - du * 0.5) return du < 0.11 && dv > -0.18 && dv < 0.14 - du * 0.5 ? [0.12, 0.22, 0.55] : ROUGE;
      return BLANC;
    }
    case 'pirate': {
      // Le Jolly Roger : la tête de mort et les tibias croisés, blancs sur noir.
      const x = (u - 0.45) * 1.6;
      const y = v - 0.42;
      if (Math.hypot(x, y * 1.1) < 0.16) {
        if (Math.hypot(x + 0.06, y + 0.02) < 0.04 || Math.hypot(x - 0.06, y + 0.02) < 0.04) return NOIR;
        return BLANC;
      }
      if (y > 0.1 && y < 0.18 && Math.abs(x) < 0.08) return BLANC;
      const t1 = Math.abs(x - (y - 0.3) * 1.4);
      const t2 = Math.abs(x + (y - 0.3) * 1.4);
      if (y > 0.2 && y < 0.42 && (t1 < 0.035 || t2 < 0.035)) return BLANC;
      return NOIR;
    }
    case 'flibustier': {
      // Le Joli Rouge des flibustiers : rouge sang, deux sabres croisés.
      const x = (u - 0.45) * 1.6;
      const y = v - 0.5;
      if (Math.abs(x - y * 1.2) < 0.03 || Math.abs(x + y * 1.2) < 0.03) return Math.abs(y) < 0.28 ? BLANC : [0.7, 0.55, 0.2];
      return [0.62, 0.05, 0.06];
    }
  }
}

/** Les deux pavillons (en tête du grand mât, et à la poupe) : des grilles qui claquent au vent, vers l'arrière. */
export function construirePavillons(p: Pavillon): Float32Array {
  const m = new Maillage();
  const drapeau = (attache: V3, long: number, haut: number) => {
    const N = 16;
    const M = 10;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const u0 = i / N;
        const u1 = (i + 1) / N;
        const v0 = j / M;
        const v1 = (j + 1) / M;
        const col = couleurPavillon(p, (u0 + u1) / 2, (v0 + v1) / 2);
        const P = (u: number, v: number): V3 => [attache[0], attache[1] - v * haut, attache[2] - u * long];
        const E = (u: number): Extra => [0, 0, 0, u];
        m.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), col, E(u0), E(u1), E(u1), E(u0));
      }
  };
  const [zg, hg] = MATS[1]!;
  drapeau([0, pont(zg) + hg + 1.5, zg - 0.1], 4.6, 3);
  drapeau([0, CHATEAU + 4.1, POUPE - 1.25], 3.6, 2.4);
  return new Float32Array(m.s);
}

/** L'ancre : sa verge, ses deux bras et leurs pattes, son jas de bois ; l'organeau en haut, à l'origine. */
export function construireAncre(): Float32Array {
  const m = new Maillage();
  m.fut([0, 0, 0], [0, -3, 0], 0.12, 0.12, FER);
  m.fut([0, -3, 0], [1.1, -2.2, 0], 0.11, 0.09, FER);
  m.fut([0, -3, 0], [-1.1, -2.2, 0], 0.11, 0.09, FER);
  m.tri([1.1, -2.2, 0], [1.25, -1.6, 0.2], [0.8, -2.0, 0], FER);
  m.tri([-1.1, -2.2, 0], [-1.25, -1.6, 0.2], [-0.8, -2.0, 0], FER);
  m.boite([-0.12, -0.55, -1.2], [0.12, -0.35, 1.2], BOIS_SOMBRE);
  return new Float32Array(m.s);
}

// ---------------------------------------------------------------- les îles

/** Une île : un cône irrégulier, ses plages de sable, sa jungle, ses rochers, et des palmiers sur le rivage. */
export function construireIle(ile: Ile): Float32Array {
  const m = new Maillage();
  let s = ile.graine || 1;
  const h = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const A = 48;
  const R = 22;
  // La forme, partagée avec la carte ; on consomme les mêmes tirages pour garder la suite (les palmiers).
  for (let k = 0; k < 18; k++) h();
  const forme = formeIle(ile);
  const pt = (i: number, j: number): V3 => {
    const a = (j / A) * Math.PI * 2;
    const f = forme(a);
    const t = i / R; // 0 : le sommet ; 1 : la plage ; au-delà, sous l'eau
    const r = (ile.r * f * Math.min(1.25, t * 1.15)) / 1.035;
    let y: number;
    if (t < 0.82) y = ile.h * Math.pow(1 - t / 0.82, 1.6) * (0.85 + 0.15 * Math.sin(a * 5 + i)) + 6;
    else y = 6 - ((t - 0.82) / 0.4) * 30;
    return [Math.sin(a) * r, y, -Math.cos(a) * r];
  };
  const couleur = (y: number, pente: number): V3 => {
    if (y < 7) return [0.86, 0.78, 0.55];
    if (y > ile.h * 0.72 || pente > 0.9) return [0.46, 0.43, 0.38];
    return mix([0.2, 0.45, 0.17], [0.13, 0.3, 0.12], Math.min(1, y / ile.h));
  };
  for (let i = 0; i < R; i++)
    for (let j = 0; j < A; j++) {
      const a = pt(i, j);
      const b = pt(i, j + 1);
      const c = pt(i + 1, j + 1);
      const d = pt(i + 1, j);
      const y = (a[1] + c[1]) / 2;
      const pente = Math.abs(a[1] - d[1]) / (Math.hypot(a[0] - d[0], a[2] - d[2]) || 1);
      m.quad(a, b, c, d, couleur(y, pente));
    }
  // Les palmiers, penchés vers la mer.
  const nb = Math.round(10 + ile.r / 60);
  for (let k = 0; k < nb; k++) {
    const a = h() * Math.PI * 2;
    const r = ile.r * forme(a) * (0.83 + h() * 0.08);
    const base: V3 = [Math.sin(a) * r, 6, -Math.cos(a) * r];
    const haut = 9 + h() * 6;
    const pench: V3 = [Math.sin(a) * haut * 0.35, haut, -Math.cos(a) * haut * 0.35];
    const tete: V3 = [base[0] + pench[0], base[1] + pench[1], base[2] + pench[2]];
    m.fut(base, tete, 0.35, 0.22, [0.45, 0.35, 0.22]);
    for (let f = 0; f < 7; f++) {
      const b = (f / 7) * Math.PI * 2 + h();
      const bout: V3 = [tete[0] + Math.sin(b) * 5.5, tete[1] - 2.2, tete[2] - Math.cos(b) * 5.5];
      const cote: V3 = [Math.cos(b) * 0.9, 0, Math.sin(b) * 0.9];
      m.tri(tete, [bout[0] + cote[0], bout[1], bout[2] + cote[2]], [bout[0] - cote[0], bout[1], bout[2] - cote[2]], [0.18, 0.5, 0.16]);
    }
  }
  // 6.60 : une île qui a un maître arbore son pavillon sur la plage, au bout d'un mât, près d'un petit fortin.
  const maitre = proprietaireIle(ile);
  if (maitre) {
    const a = h() * Math.PI * 2;
    const r = ile.r * forme(a) * 0.86;
    const [bx, bz] = [Math.sin(a) * r, -Math.cos(a) * r];
    m.boite([bx - 4, 5, bz - 4], [bx + 4, 9, bz + 4], [0.62, 0.56, 0.46]);
    for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]] as const) m.boite([bx + dx - 0.8, 9, bz + dz - 0.8], [bx + dx + 0.8, 10.2, bz + dz + 0.8], [0.58, 0.52, 0.42]);
    const pied: V3 = [bx, 9, bz];
    const tete: V3 = [bx, 24, bz];
    m.fut(pied, tete, 0.22, 0.14, [0.35, 0.25, 0.15]);
    const N = 12;
    const M = 8;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const q = (ii: number, jj: number): V3 => [bx, 24 - (jj / M) * 4.6, bz - (ii / N) * 7];
        const e = (ii: number): Extra => [0, 0, 0, ii / N];
        m.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), couleurPavillon(maitre, (i + 0.5) / N, (j + 0.5) / M), e(i), e(i + 1), e(i + 1), e(i));
      }
  }
  return new Float32Array(m.s);
}

/** 6.60 : la chaloupe : une barque de six mètres, quatre rameurs, leurs avirons (la proue vers +z). */
export function construireChaloupe(): Float32Array {
  const m = new Maillage();
  const Z = [-3, -2.2, -1, 0, 1, 2.2, 3];
  const w = (z: number) => 1.05 * Math.sqrt(Math.max(0.02, 1 - Math.pow(z / 3.05, 2))) * (z < 0 ? 0.92 : 1);
  const bas = (z: number) => -0.35 + Math.pow(z / 3, 2) * 0.35;
  const plat = [0.52, 0.36, 0.2] as V3;
  for (let k = 0; k < Z.length - 1; k++) {
    const [z0, z1] = [Z[k]!, Z[k + 1]!];
    for (const s of [1, -1]) {
      const a: V3 = [w(z0) * s, 0.55, z0];
      const b: V3 = [w(z1) * s, 0.55, z1];
      const c: V3 = [w(z1) * 0.45 * s, bas(z1), z1];
      const d: V3 = [w(z0) * 0.45 * s, bas(z0), z0];
      if (s > 0) m.quad(a, b, c, d, plat);
      else m.quad(a, d, c, b, plat);
      // Le liston, plus sombre.
      m.boite([Math.min(a[0], b[0]) - 0.04, 0.5, z0], [Math.max(a[0], b[0]) + 0.04, 0.62, z1], BOIS_SOMBRE);
    }
    m.quad([-w(z0) * 0.45, bas(z0), z0], [w(z0) * 0.45, bas(z0), z0], [w(z1) * 0.45, bas(z1), z1], [-w(z1) * 0.45, bas(z1), z1], BOIS_SOMBRE);
  }
  m.quad([-w(-3), 0.55, -3], [w(-3), 0.55, -3], [w(-3) * 0.45, bas(-3), -3], [-w(-3) * 0.45, bas(-3), -3], plat);
  // Les bancs, les rameurs (chemise, bonnet, tête), les avirons qui plongent.
  const chemises: V3[] = [[0.7, 0.15, 0.12], [0.85, 0.82, 0.72], [0.18, 0.28, 0.55], [0.7, 0.15, 0.12]];
  [-1.6, -0.5, 0.6, 1.7].forEach((z, i) => {
    m.boite([-w(z) * 0.95, 0.25, z - 0.18], [w(z) * 0.95, 0.33, z + 0.18], BOIS);
    m.boite([-0.28, 0.33, z - 0.2], [0.28, 1.0, z + 0.15], chemises[i]!);
    m.boite([-0.16, 1.0, z - 0.14], [0.16, 1.3, z + 0.14], [0.85, 0.62, 0.45]);
    m.boite([-0.18, 1.28, z - 0.16], [0.18, 1.42, z + 0.16], i % 2 ? [0.6, 0.1, 0.1] : [0.15, 0.12, 0.1]);
    for (const s of [1, -1]) m.fut([0.25 * s, 0.75, z + 0.25], [3.1 * s, -0.6, z - 0.9], 0.05, 0.05, BOIS);
  });
  return new Float32Array(m.s);
}
