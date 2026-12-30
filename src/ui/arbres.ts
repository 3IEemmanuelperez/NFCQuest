// 6.110 : les arbres de près. Les forêts se posent une fois pour toutes (un arbre par place, son essence, sa taille, sa
// teinte) ; au loin, chacun reste un cône léger ; de près, les plus proches prennent la forme d'un des trois arbres du
// pack « Low-poly foliage » (EugeneKiver, CC0), tournés et teintés chacun à leur façon.

import { ARBRES_PACK } from './arbresPack';

/** Les essences : le sapin, l'érable doré, le feuillu (dans l'ordre du pack) ; 6.116 : le sapin enneigé des hauteurs. */
export type Essence = 0 | 1 | 2 | 3;

export interface Arbre {
  x: number;
  /** Le pied, au sol. */
  y: number;
  z: number;
  haut: number;
  /** L'angle sur lui-même (radians). */
  angle: number;
  essence: Essence;
  /** Une teinte de 0.85 à 1.15 : deux arbres pareils ne se ressemblent jamais tout à fait. */
  teinte: number;
}

/** Les flottants par sommet, comme toute maille de la scène aérienne : position, normale, couleur, lueur. */
export const PAR_SOMMET = 10;

const decode64 = (s: string): Uint8Array => {
  const bin = atob(s);
  const o = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i);
  return o;
};

let modeles: Float32Array[] | null = null;

/** Les trois arbres, à la hauteur 1, le pied à l'origine : 3 sommets par triangle, une normale et une couleur chacun. */
export function modelesArbres(): Float32Array[] {
  if (modeles) return modeles;
  modeles = ARBRES_PACK.map((a) => {
    const pb = decode64(a.p);
    const p = new Int16Array(pb.buffer, pb.byteOffset, pb.byteLength / 2);
    const c = decode64(a.c);
    const o = new Float32Array(a.n * 3 * PAR_SOMMET);
    for (let t = 0; t < a.n; t++) {
      const v = (k: number, j: number) => p[t * 9 + k * 3 + j]! / 8000;
      const ux = v(1, 0) - v(0, 0), uy = v(1, 1) - v(0, 1), uz = v(1, 2) - v(0, 2);
      const wx = v(2, 0) - v(0, 0), wy = v(2, 1) - v(0, 1), wz = v(2, 2) - v(0, 2);
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (let k = 0; k < 3; k++) {
        const b = (t * 3 + k) * PAR_SOMMET;
        o[b] = v(k, 0); o[b + 1] = v(k, 1); o[b + 2] = v(k, 2);
        o[b + 3] = nx; o[b + 4] = ny; o[b + 5] = nz;
        // Un peu plus clairs que dans Blender : la lumière de la scène est plus douce.
        o[b + 6] = (c[t * 3]! / 255) * 1.3; o[b + 7] = (c[t * 3 + 1]! / 255) * 1.3; o[b + 8] = (c[t * 3 + 2]! / 255) * 1.3;
        o[b + 9] = 0;
      }
    }
    return o;
  });
  return modeles;
}

/** Les indices des arbres les plus proches de (cx, cz), dans le rayon, au plus `max`. */
export function arbresProches(arbres: Arbre[], cx: number, cz: number, rayon: number, max: number): number[] {
  const r2 = rayon * rayon;
  const d: [number, number][] = [];
  for (let i = 0; i < arbres.length; i++) {
    const a = arbres[i]!;
    const q = (a.x - cx) ** 2 + (a.z - cz) ** 2;
    if (q < r2) d.push([q, i]);
  }
  d.sort((a, b) => a[0] - b[0]);
  return d.slice(0, max).map((e) => e[1]);
}

/** Les sommets de ces arbres-là, posés, tournés, à leur taille et teintés. */
export function sommetsArbres(arbres: Arbre[], indices: number[]): Float32Array {
  const m = modelesArbres();
  let n = 0;
  for (const i of indices) n += m[arbres[i]!.essence]!.length;
  const o = new Float32Array(n);
  let b = 0;
  for (const i of indices) {
    const a = arbres[i]!;
    const src = m[a.essence]!;
    const co = Math.cos(a.angle), si = Math.sin(a.angle);
    // Un brin plus larges que hauts, pour couvrir la place du cône qu'ils remplacent.
    const h = a.haut, l = a.haut * 1.1;
    for (let k = 0; k < src.length; k += PAR_SOMMET) {
      const x = src[k]!, y = src[k + 1]!, z = src[k + 2]!;
      o[b] = a.x + (x * co - z * si) * l;
      o[b + 1] = a.y + y * h;
      o[b + 2] = a.z + (x * si + z * co) * l;
      const nx = src[k + 3]!, nz = src[k + 5]!;
      o[b + 3] = nx * co - nz * si;
      o[b + 4] = src[k + 4]!;
      o[b + 5] = nx * si + nz * co;
      o[b + 6] = Math.min(1, src[k + 6]! * a.teinte);
      o[b + 7] = Math.min(1, src[k + 7]! * a.teinte);
      o[b + 8] = Math.min(1, src[k + 8]! * a.teinte);
      o[b + 9] = 0;
      b += PAR_SOMMET;
    }
  }
  return o;
}

/**
 * 6.111 : la cime des arbres, pour voler au ras : la plus haute cime (en mètres, au-dessus de la mer) autour d'un
 * point, ou -Infinity s'il n'y a pas d'arbre. Une grille de 40 m, où chaque arbre marque les cases que couvre sa
 * couronne.
 */
export function canopeeDe(arbres: Arbre[]): (x: number, z: number) => number {
  const C = 40;
  const g = new Map<number, number>();
  const k = (i: number, j: number) => i * 100003 + j;
  for (const a of arbres) {
    const r = a.haut * 0.55 + 6;
    const top = a.y + a.haut;
    for (let i = Math.floor((a.x - r) / C); i <= Math.floor((a.x + r) / C); i++)
      for (let j = Math.floor((a.z - r) / C); j <= Math.floor((a.z + r) / C); j++) {
        const q = k(i, j);
        if ((g.get(q) ?? -Infinity) < top) g.set(q, top);
      }
  }
  return (x, z) => g.get(k(Math.floor(x / C), Math.floor(z / C))) ?? -Infinity;
}
