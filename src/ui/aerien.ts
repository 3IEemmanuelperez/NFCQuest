// 6.61 : le moteur WebGL du zeppelin, sans bibliothèque. Le ciel (dégradé, soleil, nuages, étoiles), puis le
// relief de la Nature en maillage (ses couleurs d'altitude, ses pentes de roche, ses neiges, l'ombre du
// zeppelin qui glisse dessus), les forêts, la tour du feu, l'eau qui reflète le ciel ; le zeppelin lui-même,
// ses hélices qui tournent ; enfin des nuages doux, en billboards, que l'on traverse lentement.
import { construireQuesterprise } from './questerprise';
import { vaisseauPerso } from './vaisseauxPerso';
import { BAS, EAU, hauteurEn, lignesDe, METRES_PAR_CASE, MOYEN, ROC, VAISSEAUX_PILOTES, type Nature, type StyleDirigeable } from '../domaine/nature';
import { AVANT_PANNEAU, TAILLE_AIRE, type Aire } from '../domaine/route';
import { construireQuestOfShadows, construireQuestOfTheStars } from './corsairesEspace';
import type { Teinte } from '../domaine/espace';
import type { CielReel } from '../domaine/cielReel';
import { armerCielReel } from './cielGL';
import { arbresProches, sommetsArbres, type Arbre, type Essence } from './arbres';

export type V3 = [number, number, number];
type M4 = Float32Array;

/** L'échelle des hauteurs : un cran de la carte (0 à 255) vaut tant de mètres ; l'eau est à zéro. */
export const METRES_PAR_CRAN = 2.6;
export const altitudeSol = (h: number, mpc = METRES_PAR_CRAN, socle = 0) => socle + (Math.max(h, EAU - 6) - EAU) * mpc;
/** Le sol (en mètres) sous un point du monde (x est, z sud, en mètres). */
export function solEn(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'mpc' | 'socle'>, x: number, z: number): number {
  const cx = x / METRES_PAR_CASE - 0.5;
  const cz = z / METRES_PAR_CASE - 0.5;
  const y = altitudeSol(hauteurEn(nat.hm, nat.n, cx, cz, lignesDe(nat)), nat.mpc, nat.socle);
  // 6.82 : un massif (perché, sur son socle) ne plonge pas dans la mer à ses bords : la brume les cache.
  return nat.socle !== undefined ? y : adoucirBord(y, Math.min(cx, cz, nat.n - 1 - cx, lignesDe(nat) - 1 - cz));
}

/** Au bord du monde, le relief descend doucement dans la mer (sur huit cases), au lieu d'une falaise coupée net. */
export const BORD_DOUX = 8;
export function adoucirBord(y: number, bord: number): number {
  const f = Math.max(0, Math.min(1, bord / BORD_DOUX));
  const k = f * f * (3 - 2 * f);
  return y * k + -14 * (1 - k);
}

// ---------------------------------------------------------------- les petites maths

const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cr = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function mult(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i]! * b[j * 4]! + a[4 + i]! * b[j * 4 + 1]! + a[8 + i]! * b[j * 4 + 2]! + a[12 + i]! * b[j * 4 + 3]!;
  return o;
}
function perspective(fov: number, asp: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
/** Un modèle : tourné de `cap` autour de la verticale (0 = la proue vers l'est), incliné, puis placé. */
export function modele(cap: number, tangage: number, roulis: number, pos: V3, k = 1): M4 {
  const cy = Math.cos(cap);
  const sy = Math.sin(cap);
  const cp = Math.cos(tangage);
  const sp = Math.sin(tangage);
  const cz = Math.cos(roulis);
  const sz = Math.sin(roulis);
  // Le maillage a sa proue vers +x ; tangage autour de z, roulis autour de x, cap autour de y (vers le sud quand cap = π/2).
  const R = (a: V3): V3 => {
    let [x, y, z] = a;
    [y, z] = [y * cz - z * sz, y * sz + z * cz];
    [x, y] = [x * cp - y * sp, x * sp + y * cp];
    return [x * cy - z * sy, y, x * sy + z * cy];
  };
  const ex = R([k, 0, 0]);
  const ey = R([0, k, 0]);
  const ez = R([0, 0, k]);
  return new Float32Array([ex[0], ex[1], ex[2], 0, ey[0], ey[1], ey[2], 0, ez[0], ez[1], ez[2], 0, pos[0], pos[1], pos[2], 1]);
}

// ---------------------------------------------------------------- les maillages

/** Un maillage simple : position, normale, couleur (rvb) et lueur, à la suite (10 flottants par sommet). */
class Maille {
  s: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3, lueur = 0) {
    const n = norm(cr([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    for (const p of [a, b, c]) this.s.push(...p, ...n, ...col, lueur);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, lueur = 0) {
    this.tri(a, b, c, col, lueur);
    this.tri(a, c, d, col, lueur);
  }
  boite(min: V3, max: V3, col: V3, lueur = 0) {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], col, lueur);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, lueur);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, lueur);
    this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], col, lueur);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col, lueur);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, lueur);
  }
}

const mix3 = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const bruit = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** La couleur du relief : sous l'eau, la grève, les prés, les forêts, la lande, la roche, la neige. */
/** 6.96 : les couleurs du désert : le sable des creux, celui des crêtes, la roche des inselbergs. */
export const TEINTE_DESERT: Teinte = { bas: [0.74, 0.55, 0.34], haut: [0.93, 0.78, 0.53], roche: [0.68, 0.47, 0.3] };

export function couleurRelief(h: number, pente: number, x: number, y: number, teinte?: Teinte): V3 {
  const v = (bruit(x, y) - 0.5) * 0.08;
  let c: V3;
  // 6.84 : le sol d'un autre astre : ses couleurs à lui (des basses terres aux hautes, sa roche, sa neige).
  if (teinte) {
    c = mix3(teinte.bas, teinte.haut, Math.max(0, Math.min(1, (h - EAU) / (ROC - EAU))));
    if (pente > 0.9) c = mix3(c, teinte.roche, Math.min(1, (pente - 0.9) * 1.5));
    if (teinte.neige && (h > 228 || (h > 212 && pente < 0.6))) c = mix3(c, teinte.neige, Math.min(1, (h - 212) / 16));
    return [c[0] + v, c[1] + v, c[2] + v * 0.6];
  }
  if (h <= EAU) c = mix3([0.55, 0.5, 0.36], [0.2, 0.32, 0.36], Math.min(1, (EAU - h) / 25));
  else if (h < EAU + 6) c = [0.82, 0.75, 0.52];
  else if (h < BAS) c = mix3([0.42, 0.62, 0.26], [0.3, 0.52, 0.2], (h - EAU) / (BAS - EAU));
  else if (h < MOYEN) c = mix3([0.24, 0.42, 0.17], [0.47, 0.44, 0.3], (h - BAS) / (MOYEN - BAS));
  else if (h < ROC) c = mix3([0.5, 0.46, 0.38], [0.56, 0.54, 0.52], (h - MOYEN) / (ROC - MOYEN));
  else c = [0.58, 0.57, 0.58];
  // La roche à nu sur les pentes raides ; la neige éternelle au-dessus de 228, et dans les combes un peu plus bas.
  if (h > EAU + 6 && pente > 0.9) c = mix3(c, [0.45, 0.42, 0.4], Math.min(1, (pente - 0.9) * 1.5));
  if (h > 228 || (h > 212 && pente < 0.6)) c = mix3(c, [0.95, 0.96, 0.99], Math.min(1, (h - 212) / 16));
  return [c[0] + v, c[1] + v, c[2] + v * 0.6];
}

/**
 * 6.121 : la couleur d'une montagne, selon l'altitude vraie (en mètres) : les prés et les champs de la plaine, le sol
 * des forêts, l'or vert des alpages, le gris des pierriers, la roche des à-pics, et la neige (au-dessus de la limite
 * de la saison, et toujours tout en haut ; elle ne tient pas sur les parois).
 */
export function couleurMontagne(alt: number, pente: number, x: number, y: number, neige: number): V3 {
  const v = (bruit(x, y) - 0.5) * 0.06;
  const l = (a: number, b: number, t: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const tache = bruit(Math.floor(x / 9), Math.floor(y / 7));
  let c: V3;
  if (alt < 1000) c = mix3([0.36, 0.56, 0.2], tache > 0.82 ? [0.66, 0.6, 0.3] : [0.42, 0.6, 0.24], 0.5);
  else if (alt < 1900) c = mix3([0.27, 0.42, 0.17], [0.32, 0.43, 0.2], l(1000, 1900, alt));
  else if (alt < 2500) c = mix3([0.42, 0.53, 0.24], [0.53, 0.52, 0.33], l(1900, 2500, alt));
  else c = mix3([0.47, 0.46, 0.43], [0.53, 0.53, 0.54], l(2500, 3300, alt));
  // Les traînées sombres des éboulis.
  if (alt >= 2450) c = mix3(c, [0.36, 0.35, 0.34], Math.max(0, Math.sin(x * 0.21 + Math.sin(y * 0.07) * 4)) * 0.35 * l(2450, 2700, alt));
  // Des gazons ras entre les pierres, jusque vers 3 000 m.
  if (alt >= 2500 && alt < 3100) c = mix3(c, [0.43, 0.49, 0.27], (1 - l(2600, 3100, alt)) * Math.max(0, Math.sin(x * 0.07 + Math.cos(y * 0.05) * 3) * 0.8));
  if (alt >= 1000 && alt < 1100) c = mix3([0.36, 0.56, 0.2], c, l(1000, 1100, alt));
  if (alt >= 1900 && alt < 2000) c = mix3([0.32, 0.43, 0.2], c, l(1900, 2000, alt));
  if (alt >= 2500 && alt < 2600) c = mix3([0.53, 0.52, 0.33], c, l(2500, 2600, alt));
  // La roche des pentes raides (plus sombre sur les parois).
  if (pente > 0.7) c = mix3(c, pente > 1.3 ? [0.33, 0.31, 0.31] : [0.43, 0.41, 0.4], Math.min(1, (pente - 0.7) * 1.6));
  // La neige.
  // Par plaques près de la limite (les combes la gardent, les bosses la perdent), pleine plus haut.
  const plaque = 0.5 + 0.5 * Math.sin(x * 0.13 + Math.sin(y * 0.11) * 2.3) * Math.cos(y * 0.09 - x * 0.05);
  const limite = neige - 120 + plaque * 260;
  const n = Math.max(l(limite - 15, limite + 45, alt), l(3300 + plaque * 250, 3450 + plaque * 250, alt)) * (1 - l(0.75, 1.25, pente));
  if (n > 0) c = mix3(c, [0.94, 0.95, 0.99], n);
  return [c[0] + v, c[1] + v, c[2] + v * 0.6];
}

/** Le relief : une grille (décimée pour rester légère), ses normales, ses couleurs ; un ourlet sous les bords. */
function construireRelief(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'mpc' | 'socle' | 'planete' | 'desert' | 'mpCase' | 'montagne'>): { sommets: Float32Array; indices: Uint16Array } {
  const n = nat.n;
  const nh = lignesDe(nat);
  // 6.121 : un tronçon de montagne garde toutes ses cases (de dix mètres).
  const MC = nat.mpCase ?? METRES_PAR_CASE;
  const pas = nat.mpCase ? 1 : Math.max(1, Math.ceil(Math.max(n, nh) / 150));
  const cols = Math.floor((n - 1) / pas) + 1;
  const rangs = Math.floor((nh - 1) / pas) + 1;
  const H = (x: number, y: number) => nat.hm[Math.min(nh - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]!;
  const s: number[] = [];
  for (let j = 0; j < rangs; j++)
    for (let i = 0; i < cols; i++) {
      const x = i * pas;
      const y = j * pas;
      const h = H(x, y);
      // Au bord du monde, le relief plonge dans la mer (pour qu'on ne voie pas une falaise coupée net).
      const y0 = altitudeSol(h, nat.mpc, nat.socle);
      const yy = nat.socle !== undefined ? y0 : adoucirBord(y0, Math.min(x, y, n - 1 - x, nh - 1 - y));
      const mpc = nat.mpc ?? METRES_PAR_CRAN;
      const gx = (H(x + 1, y) - H(x - 1, y)) * mpc;
      const gz = (H(x, y + 1) - H(x, y - 1)) * mpc;
      const nn = norm([-gx, 2 * MC, -gz]);
      const pente = Math.hypot(gx, gz) / (2 * MC);
      const c = nat.montagne ? couleurMontagne(y0, pente, x + nat.montagne.ox, y + nat.montagne.oy, nat.montagne.neige) : couleurRelief(h, pente, x, y, nat.planete?.teinte ?? (nat.desert ? TEINTE_DESERT : undefined));
      s.push(x * MC, yy, y * MC, ...nn, ...c, 0);
    }
  const idx: number[] = [];
  for (let j = 0; j < rangs - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i;
      idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  return { sommets: new Float32Array(s), indices: new Uint16Array(idx) };
}

/** Un couloir sans arbres (en mètres) : du point a au point b, sur r de large de part et d'autre. */
export interface Clairiere {
  a: [number, number];
  b: [number, number];
  r: number;
}
function distanceAuSegment(x: number, z: number, c: Clairiere): number {
  const dx = c.b[0] - c.a[0];
  const dz = c.b[1] - c.a[1];
  const l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / l));
  return Math.hypot(x - c.a[0] - dx * t, z - c.a[1] - dz * t);
}

/** Les forêts : des sapins (cônes à six pans) semés sur les pentes douces des collines. */
/** 6.110 : où poussent les arbres (une fois pour toutes) : leur place, leur taille, leur essence et leur teinte. */
export function placerArbres(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'mpc' | 'socle' | 'planete' | 'desert' | 'mpCase' | 'montagne'>, clairieres: Clairiere[] = []): Arbre[] {
  if (nat.montagne) return placerArbresMontagne(nat, clairieres);
  // 6.84 : pas de forêts sur une lune, un désert, un monde de glace ou de laves (6.96 : ni dans nos déserts).
  if (nat.desert || (nat.planete && !['tellurique', 'luxuriante', 'oceane'].includes(nat.planete.sorte))) return [];
  const arbres: Arbre[] = [];
  const n = nat.n;
  const nh = lignesDe(nat);
  const H = (x: number, y: number) => nat.hm[Math.min(nh - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]!;
  const max = 2600;
  const pas = Math.max(1, Math.round(Math.sqrt((n * nh) / 9000)));
  for (let y = 2; y < nh - 2 && arbres.length < max; y += pas)
    for (let x = 2; x < n - 2 && arbres.length < max; x += pas) {
      const h = H(x, y);
      // 6.116 : les sapins enneigés montent plus haut, jusque sous les neiges éternelles.
      if (h < BAS - 18 || h > MOYEN + 34) continue;
      const pente = Math.abs(H(x + 1, y) - H(x - 1, y)) + Math.abs(H(x, y + 1) - H(x, y - 1));
      if (pente > (h > MOYEN + 12 ? 10 : 14)) continue;
      // Des bosquets : la densité suit un bruit doux.
      const d = 0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(y * 0.17) * 2) * Math.cos(y * 0.19 - x * 0.07);
      if (bruit(x, y) > d * 0.9) continue;
      const wx = (x + bruit(y, x) - 0.5) * METRES_PAR_CASE;
      const wz = (y + bruit(x + 3, y) - 0.5) * METRES_PAR_CASE;
      if (clairieres.some((c) => distanceAuSegment(wx, wz, c) < c.r)) continue;
      const base = altitudeSol(hauteurEn(nat.hm, n, wx / METRES_PAR_CASE, wz / METRES_PAR_CASE, nh), nat.mpc, nat.socle) - 1;
      // Les sapins sur les hauteurs (6.116 : enneigés tout en haut) ; plus bas, surtout des feuillus, et çà et là un
      // érable doré.
      const e = bruit(x * 5, y * 7);
      const essence: Essence = h > MOYEN + 6 ? 3 : h > MOYEN - 4 || e < 0.38 ? 0 : e < 0.86 ? 2 : 1;
      arbres.push({ x: wx, y: base, z: wz, haut: 9 + bruit(x * 2, y) * 9, angle: bruit(y * 11, x * 13) * Math.PI * 2, essence, teinte: 0.85 + bruit(y * 3, x) * 0.3 });
    }
  return arbres;
}

/**
 * 6.121 : les arbres d'une montagne, selon l'altitude vraie : des haies et des bosquets de feuillus dans la plaine, la
 * forêt mêlée, puis les sapins et les mélèzes (dorés en automne), qui s'éclaircissent jusqu'à la limite des arbres ;
 * enneigés au-dessus de la limite des neiges. Les plus proches du centre du tronçon d'abord (là où l'on marche).
 */
function placerArbresMontagne(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'mpc' | 'socle' | 'mpCase' | 'montagne'>, clairieres: Clairiere[]): Arbre[] {
  const n = nat.n;
  const nh = lignesDe(nat);
  const MC = nat.mpCase ?? METRES_PAR_CASE;
  const H = (x: number, y: number) => nat.hm[Math.min(nh - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]!;
  const { neige, ox, oy } = nat.montagne!;
  const automne = !!nat.montagne!.automne;
  const candidats: Arbre[] = [];
  const pas = 2;
  // Sur la grille de toute la montagne (une case sur deux), pour que les arbres restent à leur place.
  const y1 = 1 + (((1 + oy) % 2) + 2) % 2;
  const x1 = 1 + (((1 + ox) % 2) + 2) % 2;
  for (let y = y1; y < nh - 1; y += pas)
    for (let x = x1; x < n - 1; x += pas) {
      const gx = x + ox;
      const gy = y + oy;
      const alt = altitudeSol(H(x, y), nat.mpc, nat.socle);
      if (alt > 2200) continue;
      const pente = Math.hypot(H(x + 1, y) - H(x - 1, y), H(x, y + 1) - H(x, y - 1)) / (2 * MC);
      if (pente > 0.95) continue;
      // La densité : des bosquets dans la plaine, la forêt pleine plus haut, qui s'éclaircit vers 2 000 m.
      const d0 = 0.5 + 0.5 * Math.sin(gx * 0.11 + Math.sin(gy * 0.09) * 2) * Math.cos(gy * 0.1 - gx * 0.04);
      const dens = alt < 1000 ? d0 * 0.35 : alt < 1950 ? 0.55 + d0 * 0.45 : (0.55 + d0 * 0.45) * (1 - (alt - 1950) / 250);
      if (bruit(gx, gy) > dens) continue;
      const wx = (x + bruit(gy, gx) * 1.6 - 0.8) * MC;
      const wz = (y + bruit(gx + 3, gy) * 1.6 - 0.8) * MC;
      if (clairieres.some((c) => distanceAuSegment(wx, wz, c) < c.r)) continue;
      const base = altitudeSol(hauteurEn(nat.hm, n, wx / MC, wz / MC, nh), nat.mpc, nat.socle) - 0.6;
      const e = bruit(gx * 5, gy * 7);
      const essence: Essence = alt > neige - 40 ? 3 : alt < 1250 ? (e < 0.2 ? 0 : automne && e > 0.8 ? 1 : 2) : alt < 1650 ? (e < 0.55 ? 0 : 2) : automne && e > 0.6 ? 1 : 0;
      const haut = (alt > 1900 ? 7 : 11) + bruit(gx * 2, gy) * 10;
      candidats.push({ x: wx, y: base, z: wz, haut, angle: bruit(gy * 11, gx * 13) * Math.PI * 2, essence, teinte: 0.85 + bruit(gy * 3, gx) * 0.3 });
    }
  const max = 2600;
  if (candidats.length <= max) return candidats;
  // Trop d'arbres : on garde tous les plus proches du centre (là où l'on est), et d'autant moins qu'ils sont loin.
  const cx = (n * MC) / 2;
  const cz = (nh * MC) / 2;
  candidats.sort((a, b) => Math.hypot(a.x - cx, (a.z - cz) * 1.6) - Math.hypot(b.x - cx, (b.z - cz) * 1.6));
  return candidats.slice(0, max);
}

/** Les flottants du cône d'un arbre (6 triangles et un tronc de 12) : chaque arbre a sa tranche, de même taille. */
export const FLOTTANTS_CONE = 18 * 3 * 10;

/** Les forêts vues de loin : un cône par arbre, de la couleur de son essence. */
export function conesDesArbres(arbres: Arbre[]): Float32Array {
  const m = new Maille();
  for (const a of arbres) {
    const { x: wx, y: base, z: wz, haut } = a;
    const r = haut * 0.32;
    const f = (a.teinte - 0.85) / 0.3;
    const vert: V3 =
      a.essence === 1
        ? mix3([0.42, 0.28, 0.05], [0.55, 0.36, 0.06], f)
        : a.essence === 2
          ? mix3([0.1, 0.25, 0.06], [0.16, 0.33, 0.08], f)
          : a.essence === 3
            ? mix3([0.46, 0.52, 0.54], [0.62, 0.67, 0.71], f) // 6.116 : le sapin enneigé, de loin : givré.
            : mix3([0.1, 0.27, 0.12], [0.18, 0.36, 0.14], f);
    const sommet: V3 = [wx, base + haut, wz];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      const a1 = ((k + 1) / 6) * Math.PI * 2;
      m.tri(sommet, [wx + Math.cos(a1) * r, base + haut * 0.18, wz + Math.sin(a1) * r], [wx + Math.cos(a0) * r, base + haut * 0.18, wz + Math.sin(a0) * r], vert);
    }
    m.boite([wx - 0.5, base, wz - 0.5], [wx + 0.5, base + haut * 0.2, wz + 0.5], [0.3, 0.2, 0.12]);
  }
  return new Float32Array(m.s);
}

/** La tour du point B : une flèche de pierre ronde, un créneau, et son feu (lumineux). */
function construireTour(x: number, z: number, sol: number): Float32Array {
  const m = new Maille();
  const pierre: V3 = [0.55, 0.52, 0.47];
  const N = 10;
  const anneau = (y: number, r: number) => Array.from({ length: N }, (_, k): V3 => [x + Math.cos((k / N) * Math.PI * 2) * r, y, z + Math.sin((k / N) * Math.PI * 2) * r]);
  const etages: [number, number][] = [
    [sol - 4, 9],
    [sol + 40, 6.5],
    [sol + 44, 8.5],
    [sol + 48, 8.5],
  ];
  for (let e = 0; e < etages.length - 1; e++) {
    const a = anneau(...etages[e]!);
    const b = anneau(...etages[e + 1]!);
    for (let k = 0; k < N; k++) m.quad(a[k]!, a[(k + 1) % N]!, b[(k + 1) % N]!, b[k]!, e === 1 ? [0.5, 0.47, 0.42] : pierre);
  }
  const haut = anneau(sol + 48, 8.5);
  for (let k = 0; k < N; k++) m.tri([x, sol + 48, z], haut[(k + 1) % N]!, haut[k]!, [0.4, 0.37, 0.33]);
  // Le brasier : une pyramide de flammes, qui brille d'elle-même.
  for (let k = 0; k < 6; k++) {
    const a0 = (k / 6) * Math.PI * 2;
    const a1 = ((k + 1) / 6) * Math.PI * 2;
    m.tri([x, sol + 60, z], [x + Math.cos(a1) * 4, sol + 48.5, z + Math.sin(a1) * 4], [x + Math.cos(a0) * 4, sol + 48.5, z + Math.sin(a0) * 4], [1, 0.55, 0.15], 1);
  }
  return new Float32Array(m.s);
}

/** Le profil de l'enveloppe : un fuseau, plus ventru vers l'avant (la proue vers +x). */
const L2 = 46;
const RAYON = 11.5;
export const rayonEnveloppe = (x: number) => {
  const u = x / L2;
  if (Math.abs(u) >= 1) return 0;
  return RAYON * Math.pow(1 - u * u, 0.55) * (1 + 0.06 * u);
};

/**
 * Le zeppelin des années folles : l'enveloppe argentée (ses panneaux et ses membrures), quatre empennages
 * bleu nuit filetés d'or, la nacelle crème aux fenêtres éclairées, quatre moteurs sur leurs mâts.
 */
export function construireZeppelin(style: 'moderne' | 'steampunk' = 'moderne'): Float32Array {
  const m = new Maille();
  const SEG = 28;
  const TR = 30;
  // 6.71 : la version steampunk : une enveloppe de toile et de cuir rapiécée, cerclée de laiton.
  const vapeur = style === 'steampunk';
  const argent: V3 = vapeur ? [0.7, 0.58, 0.4] : [0.8, 0.79, 0.74];
  const membrure: V3 = vapeur ? [0.8, 0.6, 0.24] : [0.7, 0.7, 0.67];
  const piece = (i: number, k: number) => vapeur && bruit(i * 3.1, k * 1.7) > 0.86;
  const pt = (i: number, k: number): V3 => {
    const x = L2 - (i / TR) * 2 * L2;
    const r = rayonEnveloppe(x);
    const a = (k / SEG) * Math.PI * 2;
    return [x, Math.cos(a) * r, Math.sin(a) * r];
  };
  for (let i = 0; i < TR; i++)
    for (let k = 0; k < SEG; k++) {
      // Les panneaux d'entoilage, un peu plus clairs un sur deux ; une membrure tous les cinq anneaux.
      const col: V3 =
        i % 5 === 0 || (vapeur && k % 7 === 0)
          ? membrure
          : piece(i, k)
            ? [0.48, 0.34, 0.22]
            : k % 2
              ? argent
              : mix3(argent, vapeur ? [0.82, 0.7, 0.5] : [0.9, 0.89, 0.84], 0.5);
      m.quad(pt(i, k), pt(i + 1, k), pt(i + 1, k + 1), pt(i, k + 1), col);
    }
  // Les empennages (en haut, en bas, à bâbord, à tribord) : bleu nuit, le bord d'attaque doré.
  const nuit: V3 = vapeur ? [0.42, 0.11, 0.09] : [0.12, 0.16, 0.32];
  const or: V3 = [0.86, 0.68, 0.24];
  for (const [cy, cz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const r0 = rayonEnveloppe(-30);
    const r1 = rayonEnveloppe(-43);
    const ext = 9;
    const a: V3 = [-28, cy * r0 * 0.95, cz * r0 * 0.95];
    const b: V3 = [-44, cy * r1, cz * r1];
    const c: V3 = [-46, cy * (r1 + ext), cz * (r1 + ext)];
    const d: V3 = [-36, cy * (r0 + ext * 0.85), cz * (r0 + ext * 0.85)];
    m.quad(a, b, c, d, nuit);
    m.quad(d, c, b, a, nuit);
    // Le liseré d'or, et un chevron art déco.
    const e: V3 = [a[0] - 0.6, a[1] + cy * 0.4, a[2] + cz * 0.4];
    m.quad(a, d, [d[0] - 1.2, d[1], d[2]], [e[0] - 0.6, e[1], e[2]], or);
    m.quad(e, [e[0] - 0.6, e[1], e[2]], [d[0] - 1.2, d[1], d[2]], d, or);
    const ch = (f: number): V3 => [-36 - f * 6, cy * (r0 + ext * 0.5 * f + 2), cz * (r0 + ext * 0.5 * f + 2)];
    m.tri(ch(0), ch(1), [ch(0.5)[0] - 2, ch(0.5)[1], ch(0.5)[2]], or);
    m.tri(ch(1), ch(0), [ch(0.5)[0] - 2, ch(0.5)[1], ch(0.5)[2]], or);
  }
  if (vapeur) {
    // 6.71 : la nacelle steampunk : une coque de navire en bois, ses hublots de laiton, son bastingage, deux
    // cheminées de cuivre aux foyers rougeoyants, et les haubans qui la pendent à l'enveloppe.
    const bois: V3 = [0.42, 0.26, 0.13];
    const bois2: V3 = [0.5, 0.32, 0.17];
    const laiton: V3 = [0.84, 0.64, 0.26];
    const cuivre: V3 = [0.72, 0.38, 0.2];
    const yb = -RAYON - 6.2;
    const yh = -RAYON - 1.4;
    for (let k = 0; k < 4; k++) {
      const y0 = yb + ((yh - yb) * k) / 4;
      const y1 = yb + ((yh - yb) * (k + 1)) / 4;
      const larg = 2.2 + k * 0.7;
      m.boite([2, y0, -larg], [30, y1, larg], k % 2 ? bois : bois2);
    }
    // La proue, en pointe ; la poupe, carrée.
    m.quad([30, yb, -2.2], [36, yh, 0], [30, yh, -4.3], [30, yb, -2.2], bois2);
    m.quad([30, yb, 2.2], [30, yh, 4.3], [36, yh, 0], [30, yb, 2.2], bois2);
    m.quad([30, yh, -4.3], [36, yh, 0], [30, yh, 4.3], [30, yh, -4.3], bois);
    // Le bastingage de laiton.
    m.boite([2, yh, -4.4], [30, yh + 0.5, -4.2], laiton);
    m.boite([2, yh, 4.2], [30, yh + 0.5, 4.4], laiton);
    // Les hublots, qui luisent le soir.
    for (let k = 0; k < 10; k++) for (const sz of [1, -1]) m.boite([4 + k * 2.6, yb + 2.3, sz * 3.6 - 0.05], [4.9 + k * 2.6, yb + 3.2, sz * 3.6 + 0.05], laiton, 0.75);
    // Les cheminées et leurs foyers.
    for (const x of [6, 9.5]) {
      m.boite([x - 0.7, yh, -0.7], [x + 0.7, yh + 4.2, 0.7], cuivre);
      m.boite([x - 0.85, yh + 4.2, -0.85], [x + 0.85, yh + 4.6, 0.85], laiton, 0.9);
    }
    // Les haubans.
    for (const x of [5, 16, 27]) for (const sz of [1, -1]) m.boite([x - 0.1, yh, sz * 4 - 0.1], [x + 0.1, -RAYON * 0.7, sz * 4 + 0.1], [0.3, 0.24, 0.16]);
  } else {
    // La nacelle, sous l'avant : crème, une bande de fenêtres (lueur la nuit), le nez arrondi par un biseau.
    const creme: V3 = [0.92, 0.88, 0.76];
    const yb = -RAYON - 3.2;
    m.boite([14, yb, -2.6], [32, -RAYON + 0.6, 2.6], creme);
    m.boite([14.5, yb + 1.1, -2.65], [31.5, yb + 2.3, 2.65], [0.95, 0.78, 0.42], 0.7);
    for (let k = 0; k < 9; k++) m.boite([15 + k * 1.85, yb + 0.95, -2.7], [15.3 + k * 1.85, yb + 2.45, 2.7], creme);
    m.quad([32, yb, -2.6], [34.5, yb + 1.2, -1.8], [34.5, yb + 1.2, 1.8], [32, yb, 2.6], creme);
    m.quad([32, -RAYON + 0.6, -2.6], [32, -RAYON + 0.6, 2.6], [34.5, yb + 1.2, 1.8], [34.5, yb + 1.2, -1.8], [0.5, 0.62, 0.7]);
    m.quad([32, yb, 2.6], [34.5, yb + 1.2, 1.8], [32, -RAYON + 0.6, 2.6], [32, -RAYON + 0.6, 2.6], creme);
    m.quad([32, yb, -2.6], [32, -RAYON + 0.6, -2.6], [34.5, yb + 1.2, -1.8], [34.5, yb + 1.2, -1.8], creme);
  }
  // Une coursive de passagers, plus en arrière, discrète : une ligne de hublots dorés.
  for (let k = 0; k < 14; k++) for (const s of [1, -1]) m.boite([4 - k * 2.2, -RAYON * 0.55, s * RAYON * 0.83], [4.8 - k * 2.2, -RAYON * 0.45, s * RAYON * 0.84], [0.95, 0.8, 0.45], 0.6);
  // Les moteurs : des nacelles fuselées sur leurs mâts.
  for (const [x, s, y] of MOTEURS) {
    m.boite([x - 3.2, y - 1.1, s - 1.1], [x + 2.2, y + 1.1, s + 1.1], vapeur ? [0.8, 0.6, 0.25] : [0.55, 0.55, 0.56]);
    // Un étai horizontal jusqu'à la nacelle du moteur, et un mât qui remonte dans l'enveloppe.
    m.boite([x - 0.4, y + 0.5, Math.min(s * 0.8, s)], [x + 0.4, y + 1.1, Math.max(s * 0.8, s)], [0.35, 0.35, 0.36]);
    m.boite([x - 0.4, y + 0.5, s * 0.8 - 0.25], [x + 0.4, y + 6, s * 0.8 + 0.25], [0.35, 0.35, 0.36]);
  }
  return new Float32Array(m.s);
}

// ---------------------------------------------------------------- 6.74 : l'anneau du Questafière

/** Le style d'un dirigeable (ou du vaisseau qu'on pilote comme lui) : le moderne, le Questafière, l'USS Questerprise. */
export type StyleZep = StyleDirigeable;
/** Où tourne l'anneau-soleil du Questafière, le long de l'enveloppe (entre ses deux paires de moteurs). */
export const ANNEAU_QUESTAFIERE = -13;
const RA_ZEP = 13.4;

/**
 * 6.74 : l'anneau-soleil du Questafière, comme celui de la Questaberge : une couronne de laiton aux lampes
 * dorées, seize rayons, et quatre bras qui la portent autour de l'enveloppe. Centré sur l'axe (x), il tourne.
 */
export function construireAnneauQuestafiere(): Float32Array {
  const m = new Maille();
  const laiton: V3 = [0.84, 0.64, 0.26];
  const cuivre: V3 = [0.72, 0.38, 0.2];
  const fer: V3 = [0.3, 0.29, 0.31];
  const N = 64;
  const pt = (i: number, r: number, x: number): V3 => [x, Math.cos((i / N) * 2 * Math.PI) * r, Math.sin((i / N) * 2 * Math.PI) * r];
  const bord: [number, number][] = [[RA_ZEP - 0.6, -1], [RA_ZEP + 0.4, -1], [RA_ZEP + 0.7, 0], [RA_ZEP + 0.4, 1], [RA_ZEP - 0.6, 1]];
  for (let i = 0; i < N; i++) {
    bord.forEach(([a, x], n) => {
      const [b, y] = bord[(n + 1) % bord.length]!;
      m.quad(pt(i, a, x), pt(i + 1, a, x), pt(i + 1, b, y), pt(i, b, y), n === 4 ? fer : i % 4 === 0 ? cuivre : laiton);
    });
    if (i % 2) {
      const e = (g: number, x: number) => pt(i + 0.5 + g * 0.17, RA_ZEP - 0.62, x);
      m.quad(e(-1, -0.45), e(1, -0.45), e(1, 0.45), e(-1, 0.45), [1, 0.78, 0.45], 0.9);
    }
  }
  // Les seize rayons, en pointe ; ils restent au-dessus du sol quand il est posé.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 2 * Math.PI;
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const t: V3 = [0, -Math.sin(a), Math.cos(a)];
    const long = i % 2 ? 1.1 : 2;
    const p0 = (k: number): V3 => [0, o[1] * (RA_ZEP + 0.5) + t[1] * k, o[2] * (RA_ZEP + 0.5) + t[2] * k];
    const pointe: V3 = [0, o[1] * (RA_ZEP + 0.5 + long), o[2] * (RA_ZEP + 0.5 + long)];
    for (const x of [-0.5, 0.5]) m.tri([x, p0(-0.9)[1], p0(-0.9)[2]], [x, p0(0.9)[1], p0(0.9)[2]], [x * 0.2, pointe[1], pointe[2]], cuivre);
    m.quad([-0.5, p0(-0.9)[1], p0(-0.9)[2]], [0.5, p0(-0.9)[1], p0(-0.9)[2]], [0.1, pointe[1], pointe[2]], [-0.1, pointe[1], pointe[2]], cuivre);
    m.quad([0.5, p0(0.9)[1], p0(0.9)[2]], [-0.5, p0(0.9)[1], p0(0.9)[2]], [-0.1, pointe[1], pointe[2]], [0.1, pointe[1], pointe[2]], cuivre);
  }
  // Les quatre bras, de l'enveloppe à la couronne (le porteur).
  const r0 = rayonEnveloppe(ANNEAU_QUESTAFIERE) - 0.6;
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * 2 * Math.PI;
    const o: V3 = [0, Math.cos(a), Math.sin(a)];
    const t: V3 = [0, -Math.sin(a), Math.cos(a)];
    const p = (r: number, k: number, x: number): V3 => [x, o[1] * r + t[1] * k, o[2] * r + t[2] * k];
    for (const [k0, k1] of [[-0.5, 0.5]] as const) {
      m.quad(p(r0, k0, -0.7), p(RA_ZEP - 0.5, k0, -0.7), p(RA_ZEP - 0.5, k1, -0.7), p(r0, k1, -0.7), fer);
      m.quad(p(r0, k1, 0.7), p(RA_ZEP - 0.5, k1, 0.7), p(RA_ZEP - 0.5, k0, 0.7), p(r0, k0, 0.7), fer);
      m.quad(p(r0, k0, 0.7), p(RA_ZEP - 0.5, k0, 0.7), p(RA_ZEP - 0.5, k0, -0.7), p(r0, k0, -0.7), fer);
      m.quad(p(r0, k1, -0.7), p(RA_ZEP - 0.5, k1, -0.7), p(RA_ZEP - 0.5, k1, 0.7), p(r0, k1, 0.7), fer);
    }
  }
  return new Float32Array(m.s);
}

/**
 * 6.74 : d'un repère à l'autre. Ici (le pays vu d'en haut) : x vers la proue, y en haut, z sur le côté, la lueur
 * dans la 4e couleur. La Nef (les cinématiques) : x sur le côté, z vers la proue, la lueur puis la rotation.
 */
export function aerienVersNef(a: Float32Array, tourne = 0, decalX = 0): Float32Array {
  const n = a.length / 10;
  const o = new Float32Array(n * 11);
  for (let i = 0; i < n; i++) {
    const s = i * 10;
    o.set([a[s + 2]!, a[s + 1]!, a[s]! + decalX, a[s + 5]!, a[s + 4]!, a[s + 3]!, a[s + 6]!, a[s + 7]!, a[s + 8]!, a[s + 9]! > 0 ? 0.9 : 0, tourne], i * 11);
  }
  return o;
}
export function nefVersAerien(f: Float32Array, k = 1): Float32Array {
  const n = f.length / 11;
  const o = new Float32Array(n * 10);
  for (let i = 0; i < n; i++) {
    const s = i * 11;
    o.set([f[s + 2]! * k, f[s + 1]! * k, f[s]! * k, f[s + 5]!, f[s + 4]!, f[s + 3]!, f[s + 6]!, f[s + 7]!, f[s + 8]!, f[s + 9]! > 0 ? Math.min(1, f[s + 9]! * 0.8) : 0], i * 10);
  }
  return o;
}

/** 6.74 : un dirigeable pour les cinématiques (au format de la Nef) ; le Questafière avec son anneau, qui tourne. */
export function zeppelinPourNef(style: 'moderne' | 'steampunk' | 'montgolfiere'): Float32Array {
  if (style === 'montgolfiere') return aerienVersNef(construireMontgolfiere());
  const corps = aerienVersNef(construireZeppelin(style));
  if (style !== 'steampunk') return corps;
  const anneau = aerienVersNef(construireAnneauQuestafiere(), 1);
  // L'anneau se place sur l'axe (z de la Nef) : il tourne autour de lui.
  for (let i = 0; i < anneau.length; i += 11) anneau[i + 2] = anneau[i + 2]! + ANNEAU_QUESTAFIERE;
  const o = new Float32Array(corps.length + anneau.length);
  o.set(corps);
  o.set(anneau, corps.length);
  return o;
}

/**
 * 6.78 : la Questagolfière, la montgolfière. Une enveloppe en goutte d'eau renversée, seize fuseaux rouges et or,
 * une ceinture et une couronne bleu nuit ; la nacelle d'osier, ses suspentes, le brûleur et sa flamme. Origine au
 * cœur de l'enveloppe : posée, la nacelle touche le sol (POSE plus bas).
 */
export function construireMontgolfiere(): Float32Array {
  const m = new Maille();
  const G = 16;
  // Le profil de l'enveloppe : (hauteur, rayon), de la bouche au sommet.
  const profil: [number, number][] = [
    [-9, 2.2], [-7.5, 4.2], [-5.5, 6.6], [-3, 8.6], [0, 9.8], [3, 10.2], [6, 9.6], [8.5, 8], [10.5, 5.6], [11.8, 3], [12.4, 0.01],
  ];
  const rouge: V3 = [0.8, 0.18, 0.14];
  const or: V3 = [0.96, 0.76, 0.28];
  const nuit: V3 = [0.12, 0.16, 0.36];
  const pt = (j: number, k: number): V3 => {
    const [y, r] = profil[j]!;
    // Les fuseaux bombent un peu entre leurs coutures.
    const a = (k / (G * 2)) * Math.PI * 2;
    const bombe = k % 2 ? 1.035 : 1;
    return [Math.cos(a) * r * bombe, y, Math.sin(a) * r * bombe];
  };
  for (let j = 0; j < profil.length - 1; j++)
    for (let k = 0; k < G * 2; k++) {
      const fuseau = Math.floor(k / 2);
      const col: V3 = j === 3 || j >= profil.length - 3 ? nuit : fuseau % 2 ? or : rouge;
      m.quad(pt(j, k), pt(j + 1, k), pt(j + 1, k + 1), pt(j, k + 1), col);
    }
  // Les quatre carrés de Questaria, cousus sur la ceinture, de chaque côté.
  for (const a of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]) {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    for (const [dy, dl] of [[0, 0], [0, 1], [1, 0], [1, 1]] as const) {
      const r = 10.55;
      const y0 = 1.2 + dy * 1.1;
      const l0 = -1.05 + dl * 1.1;
      const P = (l: number, y: number): V3 => [c * r - sn * l, y, sn * r + c * l];
      m.quad(P(l0, y0), P(l0 + 0.9, y0), P(l0 + 0.9, y0 + 0.9), P(l0, y0 + 0.9), [0.85, 0.12, 0.1]);
    }
  }
  // La nacelle d'osier, son bord de cuir.
  const osier: V3 = [0.62, 0.45, 0.24];
  m.boite([-1, -16, -1], [1, -14.7, 1], osier);
  m.boite([-1.08, -14.85, -1.08], [1.08, -14.6, 1.08], [0.35, 0.22, 0.12]);
  // Le cadre du brûleur, et sa flamme qui danse (elle luit).
  m.boite([-0.5, -12.9, -0.5], [0.5, -12.6, 0.5], [0.3, 0.3, 0.32]);
  m.tri([-0.35, -12.6, 0], [0.35, -12.6, 0], [0, -9.8, 0], [1, 0.62, 0.18], 1.6);
  m.tri([0, -12.6, -0.35], [0, -12.6, 0.35], [0, -9.8, 0], [1, 0.62, 0.18], 1.6);
  m.tri([-0.2, -12.6, 0], [0.2, -12.6, 0], [0, -11.2, 0], [0.55, 0.75, 1], 1.8);
  // Les suspentes : de la nacelle à la bouche de l'enveloppe, et du brûleur aux coins.
  const corde: V3 = [0.25, 0.2, 0.15];
  const fil = (a: V3, b: V3) => {
    const e = 0.05;
    m.quad([a[0] - e, a[1], a[2]], [a[0] + e, a[1], a[2]], [b[0] + e, b[1], b[2]], [b[0] - e, b[1], b[2]], corde);
    m.quad([a[0], a[1], a[2] - e], [a[0], a[1], a[2] + e], [b[0], b[1], b[2] + e], [b[0], b[1], b[2] - e], corde);
  };
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    fil([x * 0.95, -14.7, z * 0.95], [x * 1.5, -9, z * 1.5]);
    fil([x * 0.95, -14.7, z * 0.95], [x * 0.45, -12.75, z * 0.45]);
  }
  return new Float32Array(m.s);
}

/** Les quatre moteurs : leur position (x, côté z, hauteur y) ; l'hélice tourne à l'arrière de chacun. */
export const MOTEURS: [number, number, number][] = [
  [-6, 13.5, -8],
  [-6, -13.5, -8],
  [-20, 12, -6],
  [-20, -12, -6],
];

/** Une hélice : deux pales, dans le plan (y, z), à placer derrière un moteur. */
function construireHelice(): Float32Array {
  const m = new Maille();
  const bois: V3 = [0.42, 0.28, 0.15];
  for (const s of [1, -1]) {
    m.quad([0, 0, -0.3], [0, s * 3.2, -0.45], [0, s * 3.2, 0.45], [0, 0, 0.3], bois);
    m.quad([0, 0, 0.3], [0, s * 3.2, 0.45], [0, s * 3.2, -0.45], [0, 0, -0.3], bois);
  }
  return new Float32Array(m.s);
}


// ---------------------------------------------------------------- 6.70 : l'avion

/** Le fuseau de l'avion : rayon et hauteur de l'axe en x (le nez vers +x), en mètres. */
function fuseau(x: number): { r: number; yc: number } {
  if (x > 6.8) return { r: 1.3 * Math.sqrt(Math.max(0, 1 - ((x - 6.8) / 2.9) ** 2)), yc: -0.05 * (x - 6.8) };
  if (x > -2) return { r: 1.3, yc: 0 };
  const u = (-2 - x) / 8.2;
  return { r: 1.3 * (1 - 0.82 * u), yc: u * 0.75 };
}

/** Le bimoteur d'après-guerre, tout de métal poli : nez rond, train classique, deux moteurs en étoile. */
export function construireAvion(): Float32Array {
  const m = new Maille();
  const metal: V3 = [0.8, 0.81, 0.82];
  const metal2: V3 = [0.72, 0.73, 0.75];
  const bleu: V3 = [0.12, 0.2, 0.42];
  const sombre: V3 = [0.16, 0.17, 0.19];
  const SEG = 22;
  const XS = Array.from({ length: 31 }, (_, i) => 9.68 - (i / 30) * 19.9);
  const pt = (x: number, k: number): V3 => {
    const { r, yc } = fuseau(x);
    const a = (k / SEG) * Math.PI * 2;
    return [x, yc + Math.cos(a) * r * 1.08, Math.sin(a) * r];
  };
  for (let i = 0; i < XS.length - 1; i++)
    for (let k = 0; k < SEG; k++) {
      // Une bande bleue à hauteur des hublots, de part et d'autre ; des panneaux de métal un sur deux.
      const ang = ((k + 0.5) / SEG) * Math.PI * 2;
      const y = Math.cos(ang);
      const bande = y > 0.05 && y < 0.36 && XS[i]! < 7.2 && XS[i]! > -8;
      const col = bande ? bleu : i % 2 ? metal : metal2;
      m.quad(pt(XS[i]!, k), pt(XS[i]!, k + 1), pt(XS[i + 1]!, k + 1), pt(XS[i + 1]!, k), col);
    }
  // Le pare-brise, et la rangée de hublots (ils luisent la nuit).
  for (const s of [1, -1]) {
    m.quad([7.4, 0.72, s * 0.58], [8.3, 0.55, s * 0.42], [8.3, 0.85, s * 0.18], [7.4, 1.05, s * 0.32], sombre);
    for (let k = 0; k < 9; k++) {
      const x = 5.2 - k * 1.05;
      const r = fuseau(x).r;
      m.boite([x - 0.28, 0.55, s * r * 0.98 - 0.02], [x + 0.28, 0.98, s * r * 0.98 + 0.02], [0.95, 0.82, 0.5], 0.65);
    }
  }
  // Les ailes basses, avec leur dièdre ; un saumon arrondi.
  const aile = (s: number) => {
    const y0 = -0.75;
    const R0: V3 = [2.1, y0, s * 1.2];
    const R1: V3 = [-2.4, y0, s * 1.2];
    const T0: V3 = [1.0, y0 + 1.05, s * 14.5];
    const T1: V3 = [-0.6, y0 + 1.05, s * 14.5];
    const e0 = 0.38;
    const e1 = 0.12;
    const haut = (p: V3, e: number): V3 => [p[0], p[1] + e / 2, p[2]];
    const bas = (p: V3, e: number): V3 => [p[0], p[1] - e / 2, p[2]];
    m.quad(haut(R0, e0), haut(T0, e1), haut(T1, e1), haut(R1, e0), metal);
    m.quad(bas(R0, e0), bas(R1, e0), bas(T1, e1), bas(T0, e1), metal2);
    m.quad(haut(R0, e0), bas(R0, e0), bas(T0, e1), haut(T0, e1), metal);
    m.quad(haut(R1, e0), haut(T1, e1), bas(T1, e1), bas(R1, e0), metal2);
    m.quad(haut(T0, e1), bas(T0, e1), bas(T1, e1), haut(T1, e1), metal);
    // Les ailerons, un peu plus sombres, au bord de fuite des bouts d'aile.
    m.quad([-0.5, y0 + 0.92 + 0.07, s * 13.2], [-0.62, y0 + 1.06, s * 14.4], [-0.95, y0 + 1.04, s * 14.4], [-1.0, y0 + 0.88, s * 9.8], sombre);
  };
  aile(1);
  aile(-1);
  // Les nacelles des moteurs, sur l'avant des ailes, le capot sombre devant ; les jambes du train dessous.
  for (const [x, z, y] of HELICES_AVION) {
    const n = 12;
    const ring = (xx: number, r: number, yy: number) => Array.from({ length: n }, (_, k): V3 => [xx, yy + Math.cos((k / n) * Math.PI * 2) * r, z + Math.sin((k / n) * Math.PI * 2) * r]);
    const anneaux = [ring(x - 0.15, 0.82, y), ring(x - 0.6, 0.86, y), ring(x - 2.6, 0.8, y - 0.05), ring(x - 4.6, 0.45, y - 0.2), ring(x - 5.8, 0.1, y - 0.3)];
    for (let a = 0; a < anneaux.length - 1; a++)
      for (let k = 0; k < n; k++) m.quad(anneaux[a]![k]!, anneaux[a]![(k + 1) % n]!, anneaux[a + 1]![(k + 1) % n]!, anneaux[a + 1]![k]!, a === 0 ? sombre : metal);
    const avant = anneaux[0]!;
    for (let k = 0; k < n; k++) m.tri([x - 0.1, y, z], avant[(k + 1) % n]!, avant[k]!, sombre);
    // Le train principal, sorti : une jambe et une roue.
    m.boite([x - 2.2, y - 2.3, z - 0.12], [x - 1.9, y - 0.4, z + 0.12], sombre);
    m.boite([x - 2.65, y - 3.0 + 0.45 - 0.45, z - 0.22], [x - 1.45, y - 1.85, z + 0.22], [0.1, 0.1, 0.11]);
  }
  // L'empennage : le plan horizontal, et la dérive, haute et arrondie (l'image de l'aileron s'y peint).
  for (const s of [1, -1]) {
    const y = 0.85;
    m.quad([-7.2, y, s * 0.6], [-8.0, y, s * 4.4], [-9.0, y, s * 4.4], [-9.6, y, s * 0.6], metal);
    m.quad([-7.2, y - 0.05, s * 0.6], [-9.6, y - 0.05, s * 0.6], [-9.0, y - 0.05, s * 4.4], [-8.0, y - 0.05, s * 4.4], metal2);
  }
  const derive: [number, number][] = [[-6.4, 1.05], [-8.6, 4.3], [-9.6, 4.35], [-10.1, 1.0]];
  for (const z of [0.07, -0.07]) {
    const p = derive.map(([x, y]): V3 => [x, y, z]);
    if (z > 0) m.quad(p[0]!, p[1]!, p[2]!, p[3]!, metal);
    else m.quad(p[3]!, p[2]!, p[1]!, p[0]!, metal);
  }
  // La roulette de queue.
  m.boite([-8.7, -1.25, -0.12], [-8.3, -0.55, 0.12], [0.1, 0.1, 0.11]);
  return new Float32Array(m.s);
}

/**
 * 6.70 : l'avion pour le moteur de la Nef (les cinématiques de voyage) : axes échangés (le cap en z, le flanc en x),
 * onze nombres par sommet ; les hublots y luisent.
 */
export function avionPourNef(): Float32Array {
  return aerienVersNef(construireAvion());
}

/** Les moteurs de l'avion : la position de l'hélice (x, côté z, hauteur y). */
export const HELICES_AVION: [number, number, number][] = [
  [4.5, 5.6, -0.45],
  [4.5, -5.6, -0.45],
];
/** 6.70 : la dérive de l'avion, où se peint l'image de l'aileron. */
export const RECT_DERIVE = { x0: -9.5, x1: -7.6, y0: 1.5, y1: 3.7 };
/** 6.70 : posé, le centre de l'avion est à cette hauteur au-dessus du sol (les roues touchent). */
export const POSE_AVION = 2.6;

/** Une hélice d'avion : trois pales de métal sombre. */
function construireHeliceAvion(): Float32Array {
  const m = new Maille();
  const metal: V3 = [0.2, 0.2, 0.22];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const c = Math.cos(a), sn = Math.sin(a);
    const P = (r: number, l: number): V3 => [0, c * r - sn * l, sn * r + c * l];
    m.quad(P(0.2, -0.12), P(1.75, -0.08), P(1.75, 0.1), P(0.2, 0.14), metal);
    m.quad(P(0.2, 0.14), P(1.75, 0.1), P(1.75, -0.08), P(0.2, -0.12), metal);
  }
  return new Float32Array(m.s);
}

// ---------------------------------------------------------------- les shaders

const VS_PLEIN = `
attribute vec2 aPos; varying vec2 vNdc;
void main() { vNdc = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const CIEL = `
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uZenith; uniform vec3 uHorizon; uniform float uNuit; uniform float uCouv; uniform float uT;
uniform float uReel; uniform vec3 uGal;
float gNuage;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { s += a * bruit(p); p *= 2.03; a *= 0.5; } return s; }
vec3 ciel(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(h, 0.55));
  float s = max(dot(d, uSoleil), 0.0);
  // (Avec le vrai ciel, la nuit, la lune se dessine à part, avec sa phase.)
  c += uCoulSoleil * (pow(s, 900.0) * 6.0 + pow(s, 12.0) * 0.22) * (1.0 - uNuit * 0.85) * (1.0 - uReel * uNuit);
  // 6.88 : la Voie lactée, une écharpe laiteuse autour du pôle galactique.
  if (uReel > 0.5 && uNuit > 0.05) {
    float b = dot(d, uGal);
    float n = bruit(d.xz * 9.0 + d.y * 5.0) * 0.6 + bruit(d.xz * 23.0 - d.y * 11.0) * 0.4;
    c += vec3(0.16, 0.16, 0.2) * exp(-b * b * 22.0) * (0.3 + 0.7 * n) * uNuit * uNuit * smoothstep(0.0, 0.25, d.y);
  }
  gNuage = 0.0;
  if (d.y > 0.01) {
    vec2 q = d.xz / d.y * 0.6 + vec2(uT * 0.004, uT * 0.002);
    float n = fbm(q * 1.3);
    float nuage = smoothstep(0.62 - uCouv * 0.38, 0.95, n) * smoothstep(0.0, 0.18, d.y);
    vec3 cn = mix(vec3(1.0), uHorizon, 0.25) * (0.6 + 0.5 * pow(s, 3.0)) * (1.0 - uNuit * 0.8);
    c = mix(c, cn, nuage * 0.85);
    gNuage = nuage * 0.85;
    if (uNuit > 0.3) { vec2 e = floor(d.xz / (d.y + 0.2) * 180.0); float st = step(0.997, h21(e)); c += st * uNuit * (1.0 - nuage) * vec3(0.9) * (1.0 - uReel); }
  }
  return c;
}`;

const FS_CIEL = `
precision highp float;
varying vec2 vNdc;
uniform vec3 uDroite; uniform vec3 uHaut; uniform vec3 uAvant; uniform float uTanX; uniform float uTanY;
${CIEL}
void main() {
  vec3 d = normalize(uAvant + uDroite * vNdc.x * uTanX + uHaut * vNdc.y * uTanY);
  vec3 c = ciel(d);
  // Sous l'horizon (au-delà du monde), la mer lointaine se fond dans la brume.
  if (d.y < 0.0) c = mix(uHorizon, uHorizon * vec3(0.55, 0.7, 0.85), min(1.0, -d.y * 4.0));
  // 6.88 : posé sur les astres déjà dessinés, le ciel ne les cache que sous ses nuages (et sous l'horizon).
  gl_FragColor = vec4(c, uReel > 0.5 ? (d.y < 0.0 ? 1.0 : gNuage) : 1.0);
}`;

const VS_MAILLE = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec4 aCol;
uniform mat4 uModel; uniform mat4 uVP;
varying vec3 vMonde; varying vec3 vNor; varying vec4 vCol;
void main() {
  vec4 m = uModel * vec4(aPos, 1.0);
  vMonde = m.xyz; vNor = mat3(uModel) * aNor; vCol = aCol;
  gl_Position = uVP * m;
}`;

const FS_MAILLE = `
precision highp float;
varying vec3 vMonde; varying vec3 vNor; varying vec4 vCol;
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform float uNuit; uniform float uVis; uniform vec3 uCam; uniform vec4 uOmbre; uniform float uFeu; uniform vec2 uOmbreT;
uniform vec4 uPhare; uniform vec3 uPhareDir; uniform float uLueur;
void main() {
  vec3 n = normalize(gl_FrontFacing ? vNor : -vNor);
  float l = dot(n, uSoleil);
  vec3 amb = mix(uHorizon, uZenith, 0.5 + 0.5 * n.y) * 0.5;
  float omb = 1.0;
  // L'ombre douce du zeppelin, qui glisse sur le relief (une ellipse étirée dans l'axe du dirigeable).
  if (uOmbre.w > 0.0) {
    vec2 r = vMonde.xz - uOmbre.xy;
    float c = cos(uOmbre.z); float s = sin(uOmbre.z);
    vec2 q = vec2(r.x * c + r.y * s, -r.x * s + r.y * c) / uOmbreT;
    omb = 1.0 - uOmbre.w * (1.0 - smoothstep(0.55, 1.0, length(q)));
  }
  vec3 c = vCol.rgb * (amb + uCoulSoleil * max(l * 0.85 + 0.15, 0.0) * omb);
  c += vCol.rgb * vCol.a * (0.6 + uNuit * 1.6) * (0.85 + 0.15 * uFeu) * uLueur;
  // 6.119 : les phares du véhicule : un faisceau devant lui, qui faiblit au loin (une centaine de mètres).
  if (uPhare.w > 0.0) {
    vec3 v = vMonde - uPhare.xyz;
    float dp = length(v);
    vec3 u = v / max(dp, 0.001);
    float cone = smoothstep(0.88, 0.975, dot(u, uPhareDir));
    float portee = 1.0 - smoothstep(12.0, 110.0, dp);
    float face = clamp(dot(n, -u) * 5.0 + 0.08, 0.0, 1.0);
    c += vCol.rgb * vec3(1.0, 0.94, 0.8) * cone * portee * face * uPhare.w * 1.7;
  }
  float d = length(vMonde - uCam);
  c = mix(c, uHorizon, 1.0 - exp(-d / uVis));
  gl_FragColor = vec4(c, 1.0);
}`;

const FS_EAU = `
precision highp float;
varying vec3 vMonde; varying vec3 vNor; varying vec4 vCol;
uniform vec3 uCam; uniform float uVis;
${CIEL}
void main() {
  vec3 v = normalize(vMonde - uCam);
  vec2 p = vMonde.xz * 0.05;
  vec3 n = normalize(vec3((bruit(p + uT * 0.2) - 0.5) * 0.12, 1.0, (bruit(p.yx - uT * 0.17) - 0.5) * 0.12));
  vec3 r = reflect(v, n); r.y = abs(r.y) + 0.02;
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
  vec3 fond = mix(vec3(0.05, 0.22, 0.28), vec3(0.08, 0.3, 0.32), bruit(p * 0.3)) * (1.0 - uNuit * 0.75);
  vec3 c = mix(fond, ciel(normalize(r)), clamp(fres, 0.0, 1.0));
  float d = length(vMonde - uCam);
  c = mix(c, uHorizon, 1.0 - exp(-d / uVis));
  gl_FragColor = vec4(c, 0.86);
}`;

const VS_NUAGE = `
attribute vec3 aCentre; attribute vec2 aCoin; attribute float aTaille;
uniform mat4 uVP; uniform vec3 uDroite; uniform vec3 uHaut; uniform vec2 uDerive;
varying vec2 vUv; varying vec3 vMonde;
void main() {
  vec3 c = aCentre + vec3(uDerive.x, 0.0, uDerive.y);
  vec3 p = c + (uDroite * aCoin.x + uHaut * aCoin.y * 0.6) * aTaille;
  vUv = aCoin; vMonde = p;
  gl_Position = uVP * vec4(p, 1.0);
}`;

const FS_NUAGE = `
precision highp float;
varying vec2 vUv; varying vec3 vMonde;
uniform vec3 uCam; uniform vec3 uCoul; uniform vec3 uHorizon; uniform float uVis; uniform vec3 uSoleil;
void main() {
  float r = length(vUv);
  float a = smoothstep(1.0, 0.15, r);
  a *= 0.55;
  float d = length(vMonde - uCam);
  // Tout près, le nuage s'efface (on le traverse) ; au loin, il se perd dans la brume.
  a *= smoothstep(30.0, 140.0, d);
  vec3 c = mix(uCoul * (0.8 + 0.25 * (1.0 - vUv.y)), uHorizon, 1.0 - exp(-d / uVis));
  gl_FragColor = vec4(c, a);
}`;

// ---------------------------------------------------------------- le moteur

export interface SceneAerienne {
  t: number;
  cam: V3;
  cible: V3;
  soleil: V3;
  coulSoleil: V3;
  zenith: V3;
  horizon: V3;
  nuit: number;
  visibilite: number;
  couverture: number;
  /** Le zeppelin : position, cap (0 = l'est, π/2 = le sud), tangage, roulis, et l'élan des hélices. */
  zep: { pos: V3; cap: number; tangage: number; roulis: number; helices: number };
  /** 6.70 : ce qu'on pilote (le zeppelin, par défaut, ou l'avion). */
  appareil?: 'zep' | 'avion';
  /** 6.71 : le zeppelin moderne, ou sa version steampunk (6.74 : le Questafière) ; 6.74 : ou l'USS Questerprise. */
  zepStyle?: StyleZep;
  /** 6.99 : son propre vaisseau du Garage (son id), à la place de l'USS Questerprise. */
  vaisseauPerso?: string;
  /** 6.108 : son propre avion du Garage (son id), à la place de l'avion d'origine. */
  avionPerso?: string;
  /** 6.70 : l'autre, garé (au sol, ou amarré), s'il est là. */
  gare?: { appareil: 'zep' | 'avion'; pos: V3; cap: number; tangage: number };
  /** L'ombre au sol : sa force (0 à 1). */
  ombre: number;
  feu: number;
  /** 6.81 : l'angle de vue vertical (radians ; 55° par défaut), et l'on est dedans : l'appareil ne se dessine pas. */
  champ?: number;
  interieur?: boolean;
  /** 6.84 : sur un astre sans mer, pas d'eau du tout. */
  sansEau?: boolean;
  /** 6.84 : sur un astre sans air, pas un nuage. */
  sansNuages?: boolean;
  /** 6.88 : le vrai ciel de cet instant (étoiles, planètes, lune, Voie lactée). */
  cielReel?: CielReel;
  /** 6.119 : les phares allumés : d'où ils éclairent, vers où, et leur force (0 à 1). Sinon, les feux du véhicule
   * (ses parties lumineuses) restent éteints. */
  phares?: { pos: V3; dir: V3; force: number };
  /** 6.119 : ce qu'on pilote a des phares (un véhicule terrestre) : ses lumières suivent l'interrupteur. */
  avecPhares?: boolean;
  /** 6.121 : le plan le plus proche qu'on voit (en mètres ; 2 par défaut) : à pied, tout près des yeux. */
  pres?: number;
}

export interface MoteurAerien {
  dessiner(s: SceneAerienne, L: number, H: number): void;
  /** 6.62 : l'image peinte sur un côté de l'aileron du haut (ou plus rien). */
  aileron(cote: 'babord' | 'tribord', image: HTMLImageElement | undefined): void;
  detruire(): void;
}

/** 6.62 : le rectangle de l'aileron du haut où se peint l'image (en coordonnées du zeppelin), inscrit dans l'empennage. */
export const RECT_AILERON = { x0: -42, x1: -33, y0: 7, y1: 12.6 };

const VS_TEX = `
attribute vec3 aPos; attribute vec2 aUv;
uniform mat4 uModel; uniform mat4 uVP;
varying vec2 vUv; varying vec3 vMonde;
void main() { vec4 m = uModel * vec4(aPos, 1.0); vMonde = m.xyz; vUv = aUv; gl_Position = uVP * m; }`;

const FS_TEX = `
precision highp float;
varying vec2 vUv; varying vec3 vMonde;
uniform sampler2D uTex; uniform vec3 uNor;
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uZenith; uniform vec3 uHorizon;
uniform float uNuit; uniform float uVis; uniform vec3 uCam;
void main() {
  vec3 n = normalize(gl_FrontFacing ? uNor : -uNor);
  vec3 c = texture2D(uTex, vUv).rgb;
  // Un filet d'or autour de l'image, comme les liserés de l'empennage.
  vec2 b = min(vUv, 1.0 - vUv);
  if (min(b.x * 1.6, b.y) < 0.035) c = vec3(0.86, 0.68, 0.24);
  float l = dot(n, uSoleil);
  vec3 amb = mix(uHorizon, uZenith, 0.5 + 0.5 * n.y) * 0.55;
  c = c * (amb + uCoulSoleil * max(l * 0.8 + 0.2, 0.0));
  float d = length(vMonde - uCam);
  c = mix(c, uHorizon, 1.0 - exp(-d / uVis));
  gl_FragColor = vec4(c, 1.0);
}`;

interface Prog {
  p: WebGLProgram;
  u: (n: string) => WebGLUniformLocation | null;
  a: (n: string) => number;
}

/** Les nuages bas : des grappes de billboards, autour du pays, entre 380 et 620 m. */
function semerNuages(L: number, P: number, couv: number, etage?: { bas: number; epaisseur: number; etendue: number }): Float32Array {
  const out: number[] = [];
  let s = 7;
  const h = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  // 6.121 : dans la montagne, les nuages flottent à leur étage, tout autour, bien plus loin.
  const E = etage?.etendue ?? 0;
  const nb = Math.round((16 + couv * 34) * (etage ? 3 : 1));
  for (let g = 0; g < nb; g++) {
    const cx = etage ? L / 2 + (h() - 0.5) * E : -L * 0.2 + h() * L * 1.4;
    const cz = etage ? P / 2 + (h() - 0.5) * E : -P * 0.2 + h() * P * 1.4;
    const cy = etage ? etage.bas + 60 + h() * Math.max(60, etage.epaisseur - 120) : 380 + h() * 240;
    const k = 3 + Math.floor(h() * 5);
    for (let i = 0; i < k; i++) {
      const c: V3 = [cx + (h() - 0.5) * 220, cy + (h() - 0.5) * 40, cz + (h() - 0.5) * 140];
      const t = 60 + h() * 90;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ])
        out.push(...c, u!, v!, t);
    }
  }
  return new Float32Array(out);
}

/**
 * 6.118 : la route du voyage : la chaussée (l'autoroute : deux fois deux voies, le terre-plein, les glissières ; le col
 * : deux voies étroites et ses bornes blanches ; le désert : la longue route droite), ses lignes, ses accotements, et
 * un ourlet qui descend sous le sol pour qu'aucun jour ne se voie.
 */
export function construireRoute(nat: Pick<Nature, 'route' | 'mpc' | 'socle' | 'desert' | 'aireRoute'>): Float32Array {
  const r = nat.route;
  if (!r) return new Float32Array(0);
  const m = new Maille();
  const M = METRES_PAR_CASE;
  const N = r.p.length / 3;
  const SOUS = 4;
  // Les points, tous les 5 m (quatre par case), avec leur côté droit.
  const pts: { x: number; z: number; y: number; dx: number; dz: number }[] = [];
  for (let i = 0; i < N - 1; i++)
    for (let k = 0; k < SOUS; k++) {
      const f = k / SOUS;
      const P = (j: number, c: number) => r.p[j * 3 + c]!;
      const x = (P(i, 0) + (P(i + 1, 0) - P(i, 0)) * f) * M;
      const z = (P(i, 1) + (P(i + 1, 1) - P(i, 1)) * f) * M;
      const h = P(i, 2) + (P(i + 1, 2) - P(i, 2)) * f;
      const a = Math.max(0, i - 1);
      const b = Math.min(N - 1, i + 2);
      const cap = Math.atan2(P(b, 1) - P(a, 1), P(b, 0) - P(a, 0));
      pts.push({ x, z, y: altitudeSol(h, nat.mpc, nat.socle) + 0.35, dx: -Math.sin(cap), dz: Math.cos(cap) });
    }
  const asphalte: V3 = nat.desert ? [0.27, 0.26, 0.25] : [0.17, 0.17, 0.18];
  const ligne: V3 = [0.86, 0.86, 0.83];
  const bord: V3 = nat.desert ? [0.72, 0.56, 0.36] : [0.4, 0.38, 0.34];
  const herbe: V3 = [0.3, 0.42, 0.2];
  const acier: V3 = [0.62, 0.63, 0.65];
  const P = (q: (typeof pts)[number], o: number, dy = 0): V3 => [q.x + q.dx * o, q.y + dy, q.z + q.dz * o];
  // Une bande de la route, entre deux distances au milieu (à droite : positives).
  const bande = (i: number, o0: number, o1: number, col: V3, dy = 0) => {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    // (dans l'ordre qui tourne sa face vers le ciel)
    const [u, v] = o0 < o1 ? [o1, o0] : [o0, o1];
    m.quad(P(a, u, dy), P(b, u, dy), P(b, v, dy), P(a, v, dy), col);
  };
  // Un mur fin (une glissière, l'ourlet), tourné vers l'extérieur de la route (rien n'est masqué au dos des faces).
  const mur = (i: number, o: number, y0: number, y1: number, col: V3) => {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    if (o > 0) m.quad(P(a, o, y0), P(a, o, y1), P(b, o, y1), P(b, o, y0), col);
    else m.quad(P(a, o, y0), P(b, o, y0), P(b, o, y1), P(a, o, y1), col);
  };
  const L = (r.sorte === 'autoroute' ? 13 : r.sorte === 'col' ? 4.5 : 5.5) as number;
  for (let i = 0; i < pts.length - 1; i++) {
    const tiret = i % 4 < 2;
    if (r.sorte === 'autoroute') {
      bande(i, -1.5, 1.5, herbe);
      for (const s of [-1, 1]) {
        const o = (v: number) => s * v;
        bande(i, o(1.5), o(11.3), asphalte);
        bande(i, o(11.3), o(13), bord);
        bande(i, o(1.75), o(1.95), ligne, 0.02);
        bande(i, o(8.8), o(9.0), ligne, 0.02);
        if (tiret) bande(i, o(5.3), o(5.45), ligne, 0.02);
        mur(i, o(1.2), 0.45, 0.8, acier);
        mur(i, o(12.6), 0.45, 0.8, acier);
      }
    } else {
      bande(i, -L + 1, L - 1, asphalte);
      bande(i, -L, -L + 1, bord);
      bande(i, L - 1, L, bord);
      bande(i, -L + 1.15, -L + 1.3, ligne, 0.02);
      bande(i, L - 1.3, L - 1.15, ligne, 0.02);
      if (tiret) bande(i, -0.07, 0.07, ligne, 0.02);
      // Au col, les bornes blanches tous les 25 m.
      if (r.sorte === 'col' && i % 5 === 0)
        for (const s of [-1, 1]) {
          const q = P(pts[i]!, s * (L - 0.4));
          m.boite([q[0] - 0.12, q[1], q[2] - 0.12], [q[0] + 0.12, q[1] + 0.9, q[2] + 0.12], [0.92, 0.92, 0.9]);
        }
    }
    mur(i, -L, -4, 0, bord);
    mur(i, L, -4, 0, bord);
  }
  if (nat.aireRoute) construireAire(m, nat.aireRoute, pts, L, !!nat.desert);
  return new Float32Array(m.s);
}

/**
 * 6.126 : l'aire de la route, dans le repère de la route (t le long, o vers le côté de l'aire) : sur l'autoroute, la
 * bretelle, le parking et ses places, les tables de pique-nique, le bloc sanitaire, les réverbères ; au col, le
 * belvédère, son muret de pierre, son banc et sa table d'orientation ; au désert, la halte, son abri et sa citerne.
 * Avant, le panneau bleu « P ».
 */
function construireAire(m: Maille, a: Aire, pts: { x: number; z: number; y: number; dx: number; dz: number }[], L: number, desert: boolean) {
  const i0 = Math.max(1, Math.min(pts.length - 2, Math.round(a.s * 4)));
  const c = pts[i0]!;
  const ip = Math.max(1, i0 - Math.round(AVANT_PANNEAU * 4));
  // Le repère : u le long de la route, v vers l'aire (v = côté droit × cote).
  const ux = c.dz;
  const uz = -c.dx;
  const vx = c.dx * a.cote;
  const vz = c.dz * a.cote;
  const y0 = c.y - 0.02;
  const P = (t: number, o: number, h = 0): V3 => [c.x + ux * t + vx * o, y0 + h, c.z + uz * t + vz * o];
  // Un pavé orienté comme la route (t, o : le centre ; lt, lo : les demi-tailles ; de h0 à h1).
  const pave = (t: number, o: number, lt: number, lo: number, h0: number, h1: number, col: V3, lueur = 0) => {
    const A = P(t - lt, o - lo, h0), B = P(t + lt, o - lo, h0), C = P(t + lt, o + lo, h0), D = P(t - lt, o + lo, h0);
    const E = P(t - lt, o - lo, h1), F = P(t + lt, o - lo, h1), G = P(t + lt, o + lo, h1), H = P(t - lt, o + lo, h1);
    const sens = a.cote > 0;
    const q = (p1: V3, p2: V3, p3: V3, p4: V3) => (sens ? m.quad(p1, p2, p3, p4, col, lueur) : m.quad(p4, p3, p2, p1, col, lueur));
    q(E, H, G, F);
    q(A, B, F, E);
    q(C, D, H, G);
    q(B, C, G, F);
    q(D, A, E, H);
  };
  // Une dalle posée au sol (sa face vers le ciel), d'un trapèze : de t0 à t1, o de oa0..oa1 (en t0) à ob0..ob1 (en t1).
  const dalle = (t0: number, t1: number, oa0: number, oa1: number, ob0: number, ob1: number, col: V3, h = 0) => {
    const p = [P(t0, oa0, h), P(t1, ob0, h), P(t1, ob1, h), P(t0, oa1, h)] as const;
    if (a.cote > 0) m.quad(p[3], p[2], p[1], p[0], col);
    else m.quad(p[0], p[1], p[2], p[3], col);
  };
  const T = TAILLE_AIRE[a.sorte];
  const asphalte: V3 = desert ? [0.27, 0.26, 0.25] : [0.18, 0.18, 0.19];
  const gravier: V3 = desert ? [0.66, 0.54, 0.38] : [0.46, 0.44, 0.4];
  const blanc: V3 = [0.86, 0.86, 0.83];
  const bois: V3 = [0.42, 0.28, 0.15];
  const pierre: V3 = [0.52, 0.5, 0.46];
  const gris: V3 = [0.5, 0.51, 0.53];
  const lampe: V3 = [1.0, 0.86, 0.6];
  const banc = (t: number, o: number, long = 1.8) => {
    pave(t, o, long / 2, 0.2, 0.42, 0.48, bois);
    pave(t, o + 0.22, long / 2, 0.04, 0.5, 0.9, bois);
    for (const k of [-1, 1]) pave(t + k * (long / 2 - 0.15), o, 0.05, 0.18, 0, 0.42, gris);
  };
  const table = (t: number, o: number) => {
    pave(t, o, 1.0, 0.45, 0.72, 0.78, bois);
    for (const k of [-1, 1]) {
      pave(t + k * 0.8, o, 0.05, 0.35, 0, 0.72, bois);
      pave(t, o + k * 0.8, 1.0, 0.16, 0.42, 0.47, bois);
    }
  };
  const reverbere = (t: number, o: number) => {
    pave(t, o, 0.09, 0.09, 0, 7, gris);
    pave(t, o - 0.6, 0.06, 0.7, 6.85, 7, gris);
    pave(t, o - 1.2, 0.22, 0.35, 6.7, 6.85, lampe, 1);
  };
  const o0 = L - 0.2;
  if (a.sorte === 'aire') {
    // La bretelle (qui s'élargit, puis se resserre), le parking, ses lignes et ses places.
    dalle(-T.long - 60, -T.long, o0, o0, o0, o0 + 12, asphalte, 0.01);
    dalle(-T.long, T.long, o0, o0 + 24, o0, o0 + 24, asphalte, 0.01);
    dalle(T.long, T.long + 60, o0, o0 + 12, o0, o0, asphalte, 0.01);
    dalle(-T.long, T.long, o0 + 24, o0 + 25, o0 + 24, o0 + 25, [0.4, 0.38, 0.34], 0.01);
    for (let t = -T.long + 8; t <= T.long - 8; t += 3.2) pave(t, o0 + 19.5, 0.06, 2.5, 0.02, 0.04, blanc);
    pave(0, o0 + 13.5, T.long - 6, 0.08, 0.02, 0.04, blanc);
    // La pelouse de l'aire, ses tables, le bloc sanitaire, les réverbères.
    dalle(-T.long, T.long, o0 + 25, T.large + L, o0 + 25, T.large + L, [0.32, 0.44, 0.21], 0.005);
    for (const t of [-48, -24, 0, 24]) table(t, o0 + 30);
    pave(46, o0 + 31, 4, 2.6, 0, 3, [0.78, 0.72, 0.6]);
    pave(46, o0 + 31, 4.4, 3.0, 3, 3.3, [0.34, 0.22, 0.16]);
    for (const k of [-1, 1]) pave(46 + k * 1.8, o0 + 28.39, 0.55, 0.02, 0, 2.1, [0.18, 0.2, 0.24]);
    for (let t = -T.long + 10; t <= T.long - 10; t += 26) reverbere(t, o0 + 25.5);
  } else if (a.sorte === 'belvedere') {
    // Le belvédère : une esplanade de gravier, un muret de pierre au bord, un banc, la table d'orientation.
    dalle(-T.long - 18, -T.long, o0, o0, o0, o0 + T.large, gravier, 0.01);
    dalle(-T.long, T.long, o0, o0 + T.large, o0, o0 + T.large, gravier, 0.01);
    dalle(T.long, T.long + 18, o0, o0 + T.large, o0, o0, gravier, 0.01);
    for (let t = -T.long; t < T.long; t += 2) pave(t + 1, o0 + T.large - 0.3, 1.0, 0.3, 0, 0.75 + ((t * 7) % 3) * 0.03, pierre);
    banc(-8, o0 + T.large - 2.2);
    banc(8, o0 + T.large - 2.2);
    pave(0, o0 + T.large - 2.6, 0.25, 0.25, 0, 0.95, pierre);
    pave(0, o0 + T.large - 2.6, 0.5, 0.4, 0.95, 1.05, [0.62, 0.5, 0.25]);
  } else {
    // La halte du désert : une plateforme de terre battue, un abri de tôle sur quatre poteaux, une citerne, un banc.
    dalle(-T.long - 15, -T.long, o0, o0, o0, o0 + T.large, gravier, 0.01);
    dalle(-T.long, T.long, o0, o0 + T.large, o0, o0 + T.large, gravier, 0.01);
    dalle(T.long, T.long + 15, o0, o0 + T.large, o0, o0, gravier, 0.01);
    for (const [kt, ko] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pave(4 * kt, o0 + 12 + 2.5 * ko, 0.08, 0.08, 0, 2.8, gris);
    pave(0, o0 + 12, 4.6, 3.1, 2.8, 2.95, [0.62, 0.6, 0.55]);
    banc(0, o0 + 12.5, 3);
    pave(-14, o0 + 13, 1.3, 1.3, 0, 0.6, gris);
    pave(-14, o0 + 13, 1.2, 1.2, 0.6, 3.2, [0.6, 0.62, 0.6]);
  }
  // Le panneau « P », 500 m avant, de notre côté, face à ceux qui arrivent.
  const pp = pts[ip]!;
  const pux = pp.dz, puz = -pp.dx, pvx = pp.dx * a.cote, pvz = pp.dz * a.cote;
  const Q = (t: number, o: number, h: number): V3 => [pp.x + pux * t + pvx * o, pp.y + h, pp.z + puz * t + pvz * o];
  const op = L + 1.5;
  const face = (o1: number, o2: number, h1: number, h2: number, col: V3, dt = 0) => m.quad(Q(-0.06 - dt, o1, h1), Q(-0.06 - dt, o2, h1), Q(-0.06 - dt, o2, h2), Q(-0.06 - dt, o1, h2), col);
  for (const k of [-0.9, 0.9]) m.boite(Q(0, op + k, 0).map((x, j) => x - (j === 1 ? 0 : 0.06)) as V3, Q(0, op + k, 2.2).map((x, j) => x + (j === 1 ? 0 : 0.06)) as V3, gris);
  face(op - 1.2, op + 1.2, 2.2, 4.0, [0.08, 0.25, 0.62]);
  face(op + 1.2, op - 1.2, 2.2, 4.0, [0.08, 0.25, 0.62]);
  // La lettre P, en blanc : le fût, la boucle.
  const lp = (o1: number, o2: number, h1: number, h2: number) => face(o1 * a.cote > o2 * a.cote ? o2 : o1, o1 * a.cote > o2 * a.cote ? o1 : o2, h1, h2, blanc, 0.02);
  lp(op - 0.45, op - 0.25, 2.5, 3.7);
  lp(op - 0.25, op + 0.35, 3.5, 3.7);
  lp(op - 0.25, op + 0.35, 2.95, 3.15);
  lp(op + 0.35, op + 0.55, 2.95, 3.7);
}

/** 6.118 : là où passe la route, pas d'arbre (des « clairières » le long du tracé). */
export function clairieresDeRoute(nat: Pick<Nature, 'route' | 'aireRoute'>): Clairiere[] {
  const r = nat.route;
  if (!r) return [];
  const M = METRES_PAR_CASE;
  const L = r.sorte === 'autoroute' ? 13 : r.sorte === 'col' ? 4.5 : 5.5;
  const out: Clairiere[] = [];
  for (let i = 0; i + 4 < r.p.length / 3; i += 4) out.push({ a: [r.p[i * 3]! * M, r.p[i * 3 + 1]! * M], b: [r.p[(i + 4) * 3]! * M, r.p[(i + 4) * 3 + 1]! * M], r: L + 12 });
  // 6.126 : l'aire, dégagée elle aussi.
  const a = (nat as Pick<Nature, 'aireRoute'>).aireRoute;
  if (a) {
    const T = TAILLE_AIRE[a.sorte];
    const i = Math.round(a.s);
    const j0 = Math.max(0, i - Math.ceil((T.long + 60) / M));
    const j1 = Math.min(r.p.length / 3 - 1, i + Math.ceil((T.long + 60) / M));
    out.push({ a: [r.p[j0 * 3]! * M, r.p[j0 * 3 + 1]! * M], b: [r.p[j1 * 3]! * M, r.p[j1 * 3 + 1]! * M], r: L + T.large + 14 });
  }
  return out;
}

export function armerAerien(
  toile: HTMLCanvasElement,
  nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'b'>,
  couverture: number,
  clairieres: Clairiere[] = [],
  /** 6.121 : ce qu'une montagne ajoute (son décor, son sentier, ses rochers…), et l'étage de ses nuages. */
  plus: { extras?: Float32Array; nuages?: { bas: number; epaisseur: number; etendue: number } } = {},
): MoteurAerien | undefined {
  const gl = toile.getContext('webgl', { antialias: true, alpha: false }) as WebGLRenderingContext | null;
  if (!gl) return undefined;
  const compiler = (vs: string, fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'programme');
    const cu = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n) => (cu.has(n) ? cu.get(n)! : (cu.set(n, gl.getUniformLocation(p, n)), cu.get(n)!)), a: (n) => gl.getAttribLocation(p, n) };
  };
  const ciel = compiler(VS_PLEIN, FS_CIEL);
  const cielReel = armerCielReel(gl);
  const maille = compiler(VS_MAILLE, FS_MAILLE);
  const eau = compiler(VS_MAILLE, FS_EAU);
  const nuage = compiler(VS_NUAGE, FS_NUAGE);
  const tex = compiler(VS_TEX, FS_TEX);
  // Les deux faces de l'aileron du haut (le plan z = 0) : tribord (+z) et bâbord (−z), l'image à l'endroit de chaque côté.
  const face = (z: number, miroir: boolean, R: { x0: number; x1: number; y0: number; y1: number } = RECT_AILERON) => {
    const { x0, x1, y0, y1 } = R;
    const u = (x: number) => (miroir ? (x1 - x) / (x1 - x0) : (x - x0) / (x1 - x0));
    const v = (y: number) => (y1 - y) / (y1 - y0);
    const p = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y0],
      [x1, y1],
      [x0, y1],
    ];
    return new Float32Array(p.flatMap(([x, y]) => [x!, y!, z, u(x!), v(y!)]));
  };
  const faces: Record<'babord' | 'tribord', { b: WebGLBuffer; t?: WebGLTexture }> = {
    tribord: { b: gl.createBuffer()! },
    babord: { b: gl.createBuffer()! },
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, faces.tribord.b);
  gl.bufferData(gl.ARRAY_BUFFER, face(0.14, false), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, faces.babord.b);
  gl.bufferData(gl.ARRAY_BUFFER, face(-0.14, true), gl.STATIC_DRAW);
  // 6.70 : les mêmes images, sur la dérive de l'avion.
  const facesAvion = { tribord: gl.createBuffer()!, babord: gl.createBuffer()! };
  gl.bindBuffer(gl.ARRAY_BUFFER, facesAvion.tribord);
  gl.bufferData(gl.ARRAY_BUFFER, face(0.09, false, RECT_DERIVE), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, facesAvion.babord);
  gl.bufferData(gl.ARRAY_BUFFER, face(-0.09, true, RECT_DERIVE), gl.STATIC_DRAW);
  const tampon = (d: Float32Array) => {
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    return { b, n: d.length };
  };
  const plein = tampon(new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]));
  const relief = construireRelief(nat);
  const tRelief = tampon(relief.sommets);
  const iRelief = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iRelief);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, relief.indices, gl.STATIC_DRAW);
  // 6.110 : les forêts : des cônes au loin ; les arbres les plus proches de l'œil prennent leur vraie forme (et leur
  // cône s'efface, le temps qu'ils sont là).
  const arbres = placerArbres(nat, [...clairieres, ...clairieresDeRoute(nat as Nature)]);
  // 6.118 : la route du voyage.
  const tRoute = tampon(construireRoute(nat as Nature));
  const cones = conesDesArbres(arbres);
  const tForets = tampon(cones);
  const tProches = gl.createBuffer()!;
  let nProches = 0;
  let proches = new Set<number>();
  let majProches: [number, number] | null = null;
  const vide = new Float32Array(FLOTTANTS_CONE);
  const rapprocher = (cx: number, cz: number) => {
    if (majProches && Math.hypot(cx - majProches[0], cz - majProches[1]) < 60) return;
    majProches = [cx, cz];
    const liste = arbresProches(arbres, cx, cz, 900, 150);
    const neufs = new Set(liste);
    gl.bindBuffer(gl.ARRAY_BUFFER, tForets.b);
    for (const i of proches) if (!neufs.has(i)) gl.bufferSubData(gl.ARRAY_BUFFER, i * FLOTTANTS_CONE * 4, cones.subarray(i * FLOTTANTS_CONE, (i + 1) * FLOTTANTS_CONE));
    for (const i of neufs) if (!proches.has(i)) gl.bufferSubData(gl.ARRAY_BUFFER, i * FLOTTANTS_CONE * 4, vide);
    proches = neufs;
    const sommets = sommetsArbres(arbres, liste);
    gl.bindBuffer(gl.ARRAY_BUFFER, tProches);
    gl.bufferData(gl.ARRAY_BUFFER, sommets, gl.DYNAMIC_DRAW);
    nProches = sommets.length / 10;
  };
  const bx = (nat.b.x + 0.5) * METRES_PAR_CASE;
  const bz = (nat.b.y + 0.5) * METRES_PAR_CASE;
  // 6.121 : pas de tour dans la montagne (mais son décor, son sentier, ses rochers…).
  const tTour = tampon((nat as Nature).montagne ? new Float32Array(0) : construireTour(bx, bz, solEn(nat, bx, bz)));
  const tExtras = tampon(plus.extras ?? new Float32Array(0));
  const tZep = tampon(construireZeppelin());
  const tZepVapeur = tampon(construireZeppelin('steampunk'));
  // 6.74 : l'anneau du Questafière, et l'USS Questerprise (un mètre et quart par unité de la Nef).
  const tAnneau = tampon(construireAnneauQuestafiere());
  const tQuesterprise = tampon(nefVersAerien(construireQuesterprise(), 1.25));
  // 6.78 : la Questagolfière, et les deux corsaires de l'espace (construits à la demande).
  const tMontgolfiere = tampon(construireMontgolfiere());
  const corsaires: Partial<Record<'etoiles' | 'ombres', ReturnType<typeof tampon>>> = {};
  // 6.99 : les vaisseaux à soi, à leur taille ; posés comme l'USS Questerprise (leur dessous à la même hauteur).
  let basQuesterprise = 0;
  {
    const q = nefVersAerien(construireQuesterprise(), 1.25);
    for (let i = 1; i < q.length; i += 10) basQuesterprise = Math.min(basQuesterprise, q[i]!);
  }
  const persos = new Map<string, ReturnType<typeof tampon>>();
  // 6.108 : un avion à soi pose ses roues où l'avion d'origine pose les siennes.
  const BAS_AVION = -3.45;
  const persoDe = (id: string, avion = false) => {
    let b = persos.get(id);
    if (!b) {
      const p = vaisseauPerso(id);
      if (!p) return undefined;
      const f = nefVersAerien(p.faces, 1.25);
      let bas = Infinity;
      for (let i = 1; i < f.length; i += 10) bas = Math.min(bas, f[i]!);
      for (let i = 1; i < f.length; i += 10) f[i] = f[i]! - bas + (avion ? BAS_AVION : basQuesterprise);
      b = tampon(f);
      persos.set(id, b);
    }
    return b;
  };
  const corsaire = (c: 'etoiles' | 'ombres') => (corsaires[c] ??= tampon(nefVersAerien(c === 'etoiles' ? construireQuestOfTheStars() : construireQuestOfShadows(), 1.25)));
  const tHelice = tampon(construireHelice());
  const tAvion = tampon(construireAvion());
  const tHeliceAvion = tampon(construireHeliceAvion());
  const Lm = nat.n * METRES_PAR_CASE;
  const Pm = lignesDe(nat) * METRES_PAR_CASE;
  // L'eau : un grand plan, bien au-delà du pays (la mer qui l'entoure).
  const E = 40000;
  const tEau = tampon(new Float32Array([-E, 0, -E, 0, 1, 0, 0, 0, 0, 0, E, 0, E, 0, 1, 0, 0, 0, 0, 0, E, 0, -E, 0, 1, 0, 0, 0, 0, 0, -E, 0, -E, 0, 1, 0, 0, 0, 0, 0, -E, 0, E, 0, 1, 0, 0, 0, 0, 0, E, 0, E, 0, 1, 0, 0, 0, 0, 0]));
  const tNuages = tampon(semerNuages(Lm, Pm, couverture, plus.nuages));

  const lierMaille = (prog: Prog, b: WebGLBuffer) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const st = 40;
    for (const [n, t, o] of [
      ['aPos', 3, 0],
      ['aNor', 3, 12],
      ['aCol', 4, 24],
    ] as const) {
      const a = prog.a(n);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, t, gl.FLOAT, false, st, o);
    }
  };
  const identite = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

  return {
    dessiner(s, L, H) {
      if (toile.width !== L || toile.height !== H) {
        toile.width = L;
        toile.height = H;
      }
      gl.viewport(0, 0, L, H);
      const asp = L / H;
      const fov = s.champ ?? (55 * Math.PI) / 180;
      const tanY = Math.tan(fov / 2);
      const avant = norm([s.cible[0] - s.cam[0], s.cible[1] - s.cam[1], s.cible[2] - s.cam[2]]);
      const droite = norm(cr(avant, [0, 1, 0]));
      const haut = cr(droite, avant);
      const vue = new Float32Array([droite[0], haut[0], -avant[0], 0, droite[1], haut[1], -avant[1], 0, droite[2], haut[2], -avant[2], 0, -dot(droite, s.cam), -dot(haut, s.cam), dot(avant, s.cam), 1]);
      const vp = mult(perspective(fov, asp, s.pres ?? 2, 60000), vue);
      const communs = (prog: Prog) => {
        const U = prog.u;
        gl.uniform3fv(U('uSoleil'), s.soleil);
        gl.uniform3fv(U('uCoulSoleil'), s.coulSoleil);
        gl.uniform3fv(U('uZenith'), s.zenith);
        gl.uniform3fv(U('uHorizon'), s.horizon);
        gl.uniform1f(U('uNuit'), s.nuit);
        gl.uniform1f(U('uCouv'), s.couverture);
        gl.uniform1f(U('uT'), s.t);
        gl.uniform1f(U('uVis'), s.visibilite);
        gl.uniform3fv(U('uCam'), s.cam);
        gl.uniform1f(U('uReel'), s.cielReel ? 1 : 0);
        gl.uniform3fv(U('uGal'), s.cielReel?.galaxie ?? [0, 1, 0]);
      };
      // 0. 6.88 : le vrai ciel, d'abord, à l'infini ; le ciel se pose dessus.
      if (s.cielReel) {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        cielReel.dessiner(vp, s.cielReel, { voile: s.cielReel.nuit * (1 - s.couverture * 0.55), echelle: Math.min(2, devicePixelRatio || 1), champ: fov, H, jour: 1 - s.nuit });
      }
      // 1. Le ciel.
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (s.cielReel) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.useProgram(ciel.p);
      communs(ciel);
      gl.uniform3fv(ciel.u('uDroite'), droite);
      gl.uniform3fv(ciel.u('uHaut'), haut);
      gl.uniform3fv(ciel.u('uAvant'), avant);
      gl.uniform1f(ciel.u('uTanX'), tanY * asp);
      gl.uniform1f(ciel.u('uTanY'), tanY);
      gl.bindBuffer(gl.ARRAY_BUFFER, plein.b);
      const ap = ciel.a('aPos');
      gl.enableVertexAttribArray(ap);
      gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disableVertexAttribArray(ap);
      gl.disable(gl.BLEND);

      // 2. Le relief, les forêts, la tour, le zeppelin.
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(maille.p);
      communs(maille);
      gl.uniformMatrix4fv(maille.u('uVP'), false, vp);
      gl.uniform4fv(maille.u('uOmbre'), [s.zep.pos[0], s.zep.pos[2], s.zep.cap, s.ombre]);
      gl.uniform2fv(maille.u('uOmbreT'), s.appareil === 'avion' ? [11, 15] : s.zepStyle === 'montgolfiere' ? [10, 10] : [48, 14]);
      gl.uniform1f(maille.u('uFeu'), s.feu);
      gl.uniform1f(maille.u('uLueur'), 1);
      gl.uniform4fv(maille.u('uPhare'), s.phares ? [...s.phares.pos, s.phares.force] : [0, 0, 0, 0]);
      gl.uniform3fv(maille.u('uPhareDir'), s.phares?.dir ?? [1, 0, 0]);
      gl.uniformMatrix4fv(maille.u('uModel'), false, identite);
      lierMaille(maille, tRelief.b);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iRelief);
      gl.drawElements(gl.TRIANGLES, relief.indices.length, gl.UNSIGNED_SHORT, 0);
      gl.uniform4fv(maille.u('uOmbre'), [0, 0, 0, 0]);
      if (arbres.length) {
        rapprocher(s.cam[0], s.cam[2]);
        lierMaille(maille, tForets.b);
        gl.drawArrays(gl.TRIANGLES, 0, tForets.n / 10);
        if (nProches) {
          lierMaille(maille, tProches);
          gl.drawArrays(gl.TRIANGLES, 0, nProches);
        }
      }
      if (tTour.n) {
        lierMaille(maille, tTour.b);
        gl.drawArrays(gl.TRIANGLES, 0, tTour.n / 10);
      }
      if (tExtras.n) {
        lierMaille(maille, tExtras.b);
        gl.drawArrays(gl.TRIANGLES, 0, tExtras.n / 10);
      }
      if (tRoute.n) {
        lierMaille(maille, tRoute.b);
        gl.drawArrays(gl.TRIANGLES, 0, tRoute.n / 10);
      }
      // Ce qu'on pilote, puis l'autre, garé.
      const dessinerAppareil = (quoi: 'zep' | 'avion', mz: M4, helices: number) => {
        gl.uniformMatrix4fv(maille.u('uModel'), false, mz);
        const st = s.zepStyle ?? 'moderne';
        const vaisseau = quoi === 'zep' && VAISSEAUX_PILOTES.includes(st);
        const ballon = quoi === 'zep' && st === 'montgolfiere';
        const perso = quoi === 'zep' && s.vaisseauPerso ? persoDe(s.vaisseauPerso) : quoi === 'avion' && s.avionPerso ? persoDe(s.avionPerso, true) : undefined;
        const corps =
          perso ?? (quoi === 'avion' ? tAvion : st === 'etoiles' || st === 'ombres' ? corsaire(st) : st === 'questerprise' ? tQuesterprise : ballon ? tMontgolfiere : st === 'steampunk' ? tZepVapeur : tZep);
        lierMaille(maille, corps.b);
        // 6.119 : un véhicule aux phares éteints : ses feux ne luisent pas.
        if (s.avecPhares && !s.phares && corps === perso) gl.uniform1f(maille.u('uLueur'), 0);
        gl.drawArrays(gl.TRIANGLES, 0, corps.n / 10);
        gl.uniform1f(maille.u('uLueur'), 1);
        // 6.74 : l'anneau-soleil du Questafière, qui tourne autour de l'enveloppe.
        if (quoi === 'zep' && s.zepStyle === 'steampunk') {
          const a = s.t * 0.12 + helices * 0.04;
          const c = Math.cos(a);
          const sn = Math.sin(a);
          gl.uniformMatrix4fv(maille.u('uModel'), false, mult(mz, new Float32Array([1, 0, 0, 0, 0, c, sn, 0, 0, -sn, c, 0, ANNEAU_QUESTAFIERE, 0, 0, 1])));
          lierMaille(maille, tAnneau.b);
          gl.drawArrays(gl.TRIANGLES, 0, tAnneau.n / 10);
          gl.uniformMatrix4fv(maille.u('uModel'), false, mz);
        }
        // Les vaisseaux de l'espace et la montgolfière n'ont ni aileron ni hélices.
        if (vaisseau || ballon || perso) return;
        // 6.62 : les images de l'aileron (6.70 : de la dérive de l'avion), s'il y en a.
        if (faces.tribord.t || faces.babord.t) {
          gl.useProgram(tex.p);
          communs(tex);
          gl.uniformMatrix4fv(tex.u('uVP'), false, vp);
          gl.uniformMatrix4fv(tex.u('uModel'), false, mz);
          gl.activeTexture(gl.TEXTURE0);
          gl.uniform1i(tex.u('uTex'), 0);
          for (const [cote, f] of Object.entries(faces) as ['babord' | 'tribord', { b: WebGLBuffer; t?: WebGLTexture }][]) {
            if (!f.t) continue;
            const nz = cote === 'tribord' ? 1 : -1;
            gl.uniform3fv(tex.u('uNor'), [mz[8]! * nz, mz[9]! * nz, mz[10]! * nz]);
            gl.bindTexture(gl.TEXTURE_2D, f.t);
            gl.bindBuffer(gl.ARRAY_BUFFER, quoi === 'avion' ? facesAvion[cote] : f.b);
            const ap2 = tex.a('aPos');
            const au = tex.a('aUv');
            gl.enableVertexAttribArray(ap2);
            gl.vertexAttribPointer(ap2, 3, gl.FLOAT, false, 20, 0);
            gl.enableVertexAttribArray(au);
            gl.vertexAttribPointer(au, 2, gl.FLOAT, false, 20, 12);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
            gl.disableVertexAttribArray(au);
          }
          gl.useProgram(maille.p);
        }
        // Les hélices : chacune tourne devant (avion) ou derrière (zeppelin) son moteur.
        const helice = quoi === 'avion' ? tHeliceAvion : tHelice;
        lierMaille(maille, helice.b);
        (quoi === 'avion' ? HELICES_AVION : MOTEURS).forEach(([x, z, y], i) => {
          const a = helices + i * 0.7;
          const c = Math.cos(a);
          const sn = Math.sin(a);
          const loc = new Float32Array([1, 0, 0, 0, 0, c, sn, 0, 0, -sn, c, 0, quoi === 'avion' ? x + 0.2 : x - 3.4, y, z, 1]);
          gl.uniformMatrix4fv(maille.u('uModel'), false, mult(mz, loc));
          gl.drawArrays(gl.TRIANGLES, 0, helice.n / 10);
        });
      };
      if (!s.interieur) dessinerAppareil(s.appareil ?? 'zep', modele(s.zep.cap, s.zep.tangage, s.zep.roulis, s.zep.pos), s.zep.helices);
      if (s.gare) dessinerAppareil(s.gare.appareil, modele(s.gare.cap, s.gare.tangage, 0, s.gare.pos), 0);

      // 3. L'eau, par-dessus le fond, un peu transparente.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (!s.sansEau) {
        gl.useProgram(eau.p);
        communs(eau);
        gl.uniformMatrix4fv(eau.u('uVP'), false, vp);
        gl.uniformMatrix4fv(eau.u('uModel'), false, identite);
        lierMaille(eau, tEau.b);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      // 4. Les nuages bas, doux, sans écrire la profondeur.
      gl.depthMask(false);
      gl.useProgram(nuage.p);
      gl.uniformMatrix4fv(nuage.u('uVP'), false, vp);
      gl.uniform3fv(nuage.u('uDroite'), droite);
      gl.uniform3fv(nuage.u('uHaut'), [0, 1, 0]);
      gl.uniform2fv(nuage.u('uDerive'), [s.t * 1.2, s.t * 0.5]);
      gl.uniform3fv(nuage.u('uCam'), s.cam);
      gl.uniform3fv(nuage.u('uHorizon'), s.horizon);
      gl.uniform1f(nuage.u('uVis'), s.visibilite);
      gl.uniform3fv(nuage.u('uCoul'), mix3([1, 1, 1], s.horizon, 0.2).map((v) => v * (1 - s.nuit * 0.75)) as V3);
      gl.bindBuffer(gl.ARRAY_BUFFER, tNuages.b);
      const ac = nuage.a('aCentre');
      const ao = nuage.a('aCoin');
      const at = nuage.a('aTaille');
      gl.enableVertexAttribArray(ac);
      gl.vertexAttribPointer(ac, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(ao);
      gl.vertexAttribPointer(ao, 2, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 1, gl.FLOAT, false, 24, 20);
      // 6.84 : sur un astre sans air, pas un nuage.
      if (!s.sansNuages) gl.drawArrays(gl.TRIANGLES, 0, tNuages.n / 6);
      gl.disableVertexAttribArray(ac);
      gl.disableVertexAttribArray(ao);
      gl.disableVertexAttribArray(at);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    aileron(cote, image) {
      const f = faces[cote];
      if (f.t) gl.deleteTexture(f.t);
      delete f.t;
      if (!image) return;
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      f.t = t;
    },
    detruire() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
