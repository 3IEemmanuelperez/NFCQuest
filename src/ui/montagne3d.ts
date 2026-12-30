// 6.121 : la montagne en 3D. Un tronçon (une fenêtre de 2,5 km sur 1,3 km, en cases de dix mètres) autour de nous,
// recentré quand on s'approche de ses bords ; et, tout autour, le décor lointain de la même montagne (en grandes
// mailles), jusqu'à vingt kilomètres. Puis ce qui fait le charme d'une montée : le sentier (de terre, de cailloux,
// une trace dans la neige), les rochers, les fleurs des prés et des alpages, les cairns, le poteau du départ, le
// cairn du sommet et sa flamme, la tente du bivouac, et la mer de nuages quand on la domine.
import { EAU, type Nature } from '../domaine/nature';
import { altitudeSentier, capSentier, fbm, hasard2, hauteurMontagne, lisse, sentierV, type GeoMontagne } from '../domaine/montagne';
import { couleurMontagne, type V3 } from './aerien';

/** Un tronçon : sa taille (en cases), ses cases (en mètres). */
export const TRONCON = { n: 257, nh: 129, pas: 10 };
export const LONG_TRONCON = (TRONCON.n - 1) * TRONCON.pas;
export const LARGE_TRONCON = (TRONCON.nh - 1) * TRONCON.pas;

export interface Troncon {
  /** Son origine dans la montagne (en mètres, multiples de vingt). */
  u0: number;
  v0: number;
  nat: Nature;
}

/** Le tronçon autour de ce point (u, v) : la Nature que dessine le moteur (hm : l'altitude plus le niveau de l'eau). */
export function troncon(g: GeoMontagne, uc: number, vc: number, neige: number, automne: boolean): Troncon {
  const { n, nh, pas } = TRONCON;
  const u0 = Math.round((uc - LONG_TRONCON / 2) / 20) * 20;
  const v0 = Math.round((vc - LARGE_TRONCON / 2) / 20) * 20;
  const hm = new Array<number>(n * nh);
  for (let y = 0; y < nh; y++) for (let x = 0; x < n; x++) hm[y * n + x] = hauteurMontagne(g, u0 + x * pas, v0 + y * pas) + EAU;
  const nat: Nature = {
    n,
    nh,
    hm,
    a: { x: 0, y: 0 },
    b: { x: 0, y: 0 },
    px: 0,
    py: 0,
    dir: 0,
    mpc: 1,
    socle: 0,
    mpCase: pas,
    montagne: { neige, ...(automne ? { automne } : {}), ox: u0 / pas, oy: v0 / pas },
  };
  return { u0, v0, nat };
}

/** Le sol (en mètres) sous un point du tronçon (x, z en mètres), exactement sur les triangles que l'on voit. */
export function solMontagne(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'mpCase'>, x: number, z: number): number {
  const c = nat.mpCase ?? 10;
  const n = nat.n;
  const nh = nat.nh ?? n;
  const fx0 = Math.max(0, Math.min(n - 1.0001, x / c));
  const fz0 = Math.max(0, Math.min(nh - 1.0001, z / c));
  const i = Math.floor(fx0);
  const j = Math.floor(fz0);
  const fx = fx0 - i;
  const fz = fz0 - j;
  const H = (a: number, b: number) => nat.hm[b * n + a]! - EAU;
  const a = H(i, j);
  const b = H(i + 1, j);
  const cc = H(i, j + 1);
  const d = H(i + 1, j + 1);
  // Les deux triangles d'une case : la diagonale va de (i + 1, j) à (i, j + 1).
  if (fx + fz <= 1) return a + (b - a) * fx + (cc - a) * fz;
  return d + (cc - d) * (1 - fx) + (b - d) * (1 - fz);
}

// ---------------------------------------------------------------- une petite maille

class Maille {
  s: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3, lueur = 0, n?: V3) {
    let nn = n;
    if (!nn) {
      const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const x: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...x) || 1;
      nn = [x[0] / l, x[1] / l, x[2] / l];
    }
    for (const p of [a, b, c]) this.s.push(...p, ...nn, ...col, lueur);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, lueur = 0, n?: V3) {
    this.tri(a, b, c, col, lueur, n);
    this.tri(a, c, d, col, lueur, n);
  }
  /** Un caillou : un prisme irrégulier à k pans, plus étroit en haut. */
  caillou(x: number, y: number, z: number, r: number, h: number, col: V3, k: number, graine: number) {
    const bas: V3[] = [];
    const haut: V3[] = [];
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + hasard2(graine, i, 3) * 0.6;
      const rr = r * (0.75 + hasard2(graine, i, 5) * 0.5);
      bas.push([x + Math.cos(a) * rr, y - h * 0.25, z + Math.sin(a) * rr]);
      haut.push([x + Math.cos(a) * rr * 0.55, y + h * (0.7 + hasard2(graine, i, 7) * 0.3), z + Math.sin(a) * rr * 0.55]);
    }
    const sommet: V3 = [x + (hasard2(graine, 9, 1) - 0.5) * r * 0.3, y + h, z + (hasard2(graine, 9, 2) - 0.5) * r * 0.3];
    const clair: V3 = [col[0] * 1.12, col[1] * 1.12, col[2] * 1.12];
    for (let i = 0; i < k; i++) {
      const j = (i + 1) % k;
      this.quad(bas[i]!, haut[i]!, haut[j]!, bas[j]!, col);
      this.tri(haut[i]!, sommet, haut[j]!, clair);
    }
  }
  /** Un cylindre (un poteau, un mât). */
  cyl(a: V3, b: V3, r: number, col: V3, seg = 6, lueur = 0) {
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      const p = (c: V3, an: number): V3 => [c[0] + Math.cos(an) * r, c[1], c[2] + Math.sin(an) * r];
      this.quad(p(a, a0), p(b, a0), p(b, a1), p(a, a1), col, lueur);
    }
  }
}

const HAUT: V3 = [0, 1, 0];
const mix = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

export interface OptionsDetails {
  neige: number;
  /** Les fleurs ne sont là qu'au printemps et en été. */
  fleurs: boolean;
  merDeNuages?: number;
  /** La tente (en mètres dans la montagne) et la lanterne (allumée la nuit). */
  camp?: { u: number; v: number; cap: number };
  lanterne: boolean;
}

/** Tout ce qui s'ajoute au relief du tronçon : le décor lointain, le sentier, les rochers, les fleurs… */
export function construireDetails(g: GeoMontagne, tr: Troncon, o: OptionsDetails): Float32Array {
  const m = new Maille();
  const { u0, v0, nat } = tr;
  const sol = (x: number, z: number) => solMontagne(nat, x, z);
  const dansTr = (x: number, z: number) => x >= 0 && z >= 0 && x <= LONG_TRONCON && z <= LARGE_TRONCON;

  // 1. Le décor lointain : la même montagne, en mailles de 320 m, sur 36 km ; sous le tronçon, il s'enfonce.
  const N = 113;
  const P = 320;
  const cu = u0 + LONG_TRONCON / 2;
  const cv = v0 + LARGE_TRONCON / 2;
  const ou = Math.round((cu - ((N - 1) * P) / 2) / P) * P;
  const ov = Math.round((cv - ((N - 1) * P) / 2) / P) * P;
  const hd: number[] = [];
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = ou + i * P;
      const v = ov + j * P;
      let h = hauteurMontagne(g, u, v);
      const x = u - u0;
      const z = v - v0;
      if (x > -P * 0.6 && z > -P * 0.6 && x < LONG_TRONCON + P * 0.6 && z < LARGE_TRONCON + P * 0.6) h -= 140;
      hd.push(h);
    }
  const D = (i: number, j: number) => hd[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]!;
  const pt = (i: number, j: number): V3 => [ou + i * P - u0, D(i, j), ov + j * P - v0];
  const nor = (i: number, j: number): V3 => {
    const gx = D(i + 1, j) - D(i - 1, j);
    const gz = D(i, j + 1) - D(i, j - 1);
    const l = Math.hypot(gx, 2 * P, gz);
    return [-gx / l, (2 * P) / l, -gz / l];
  };
  const coulD = (i: number, j: number): V3 => {
    const gx = D(i + 1, j) - D(i - 1, j);
    const gz = D(i, j + 1) - D(i, j - 1);
    const c = couleurMontagne(D(i, j), Math.hypot(gx, gz) / (2 * P), i * 31 + ou / P, j * 17 + ov / P, o.neige);
    // De loin, les forêts font des versants sombres.
    const a = D(i, j);
    const foret = a > 950 && a < 2050 && Math.hypot(gx, gz) / (2 * P) < 0.9 ? 0.35 : 0;
    return mix(c, [0.12, 0.24, 0.1], foret);
  };
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < N - 1; i++) {
      const sommets: [number, number][] = [
        [i, j],
        [i, j + 1],
        [i + 1, j],
        [i + 1, j],
        [i, j + 1],
        [i + 1, j + 1],
      ];
      for (const [a, b] of sommets) m.s.push(...pt(a, b), ...nor(a, b), ...coulD(a, b), 0);
    }
  // L'ourlet du tronçon : ses bords descendent un peu, pour qu'aucun jour ne se voie avec le décor.
  const { n, nh, pas } = TRONCON;
  const ourlet = (x0: number, z0: number, x1: number, z1: number) => {
    const a = sol(x0, z0);
    const b = sol(x1, z1);
    const c = couleurMontagne(a, 0.5, x0, z0, o.neige);
    m.quad([x0, a, z0], [x1, b, z1], [x1, b - 160, z1], [x0, a - 160, z0], c);
  };
  for (let i = 0; i < n - 1; i++) {
    ourlet(i * pas, 0, (i + 1) * pas, 0);
    ourlet((i + 1) * pas, LARGE_TRONCON, i * pas, LARGE_TRONCON);
  }
  for (let j = 0; j < nh - 1; j++) {
    ourlet(0, (j + 1) * pas, 0, j * pas);
    ourlet(LONG_TRONCON, j * pas, LONG_TRONCON, (j + 1) * pas);
  }

  // 2. Le sentier : une bande de terre (de cailloux plus haut, une trace dans la neige), posée sur le sol.
  const PAS_S = 2.5;
  let prec: { g: V3; d: V3 } | undefined;
  for (let u = Math.max(u0, 0) - 20; u <= u0 + LONG_TRONCON + 20; u += PAS_S) {
    const v = sentierV(g, u);
    const x = u - u0;
    const z = v - v0;
    const c = capSentier(g, u);
    const lx = -Math.sin(c);
    const lz = Math.cos(c);
    const large = 0.45 + 0.22 * fbm(u / 30, 0, g.graine + 9, 2);
    const ga: [number, number] = [x + lx * large, z + lz * large];
    const dr: [number, number] = [x - lx * large, z - lz * large];
    if (!dansTr(ga[0], ga[1]) || !dansTr(dr[0], dr[1])) {
      prec = undefined;
      continue;
    }
    const cur = { g: [ga[0], sol(ga[0], ga[1]) + 0.12, ga[1]] as V3, d: [dr[0], sol(dr[0], dr[1]) + 0.12, dr[1]] as V3 };
    if (prec) {
      const alt = altitudeSentier(g, u);
      const enNeige = lisse(o.neige - 60, o.neige + 120, alt) > 0.5 || alt > 3350;
      const terre: V3 = alt < 1900 ? [0.45, 0.36, 0.26] : alt < 2600 ? [0.47, 0.41, 0.34] : [0.5, 0.48, 0.45];
      const col = enNeige ? ([0.8, 0.82, 0.88] as V3) : mix(terre, [0.38, 0.31, 0.22], hasard2(Math.floor(u), 1, 77) * 0.3);
      m.quad(prec.g, cur.g, cur.d, prec.d, col, 0, HAUT);
    }
    prec = cur;
  }

  // 3. Les rochers : quelques blocs dans la plaine et la forêt (moussus), plus dans les alpages, des pierriers
  // entiers plus haut ; plus serrés près du sentier.
  const R = 9;
  const ox = Math.ceil(u0 / R) * R;
  const oz = Math.ceil(v0 / R) * R;
  for (let gu = ox; gu < u0 + LONG_TRONCON; gu += R)
    for (let gv = oz; gv < v0 + LARGE_TRONCON; gv += R) {
      const k = hasard2(gu / R, gv / R, g.graine + 211);
      const d = Math.abs(gv - sentierV(g, gu));
      if (d < 2.5) continue;
      const x = gu - u0 + (hasard2(gu, gv, 5) - 0.5) * R;
      const z = gv - v0 + (hasard2(gv, gu, 6) - 0.5) * R;
      if (!dansTr(x, z)) continue;
      const alt = sol(x, z);
      const dens = alt < 1000 ? 0.008 : alt < 1900 ? 0.02 : alt < 2500 ? 0.05 : alt < 3200 ? 0.16 : 0.06;
      const pres = d < 60 ? 2.2 : d < 200 ? 1 : 0.35;
      if (k > dens * pres) continue;
      const gros = hasard2(gu, gv, 9);
      const r = alt > 2500 ? 0.4 + gros * gros * 2.2 : 0.5 + gros * gros * 1.6;
      const gris = 0.4 + hasard2(gv, gu, 2) * 0.15;
      let col: V3 = [gris, gris * 0.97, gris * 0.94];
      if (alt < 1900 && hasard2(gu, gv, 4) < 0.5) col = mix(col, [0.28, 0.38, 0.18], 0.45);
      if (alt > o.neige + 80) col = mix(col, [0.9, 0.92, 0.96], 0.35);
      m.caillou(x, alt, z, r, r * (0.6 + hasard2(gu, gv, 8) * 0.6), col, 5 + Math.floor(hasard2(gu, gv, 3) * 3), gu * 13 + gv);
    }

  // 4. Les fleurs, près du sentier, au printemps et en été : la gentiane, l'arnica, le rhododendron, l'edelweiss.
  if (o.fleurs) {
    const F = 2.2;
    const fo = Math.ceil(u0 / F) * F;
    for (let gu = Math.max(fo, 0); gu < u0 + LONG_TRONCON; gu += F) {
      const vs = sentierV(g, gu);
      for (let dv = -30; dv <= 30; dv += F) {
        if (Math.abs(dv) < 1.6) continue;
        const gv = Math.round((vs + dv) / F) * F;
        const k = hasard2(gu / F, gv / F, g.graine + 307);
        const x = gu - u0 + (hasard2(gu, gv, 15) - 0.5) * F;
        const z = gv - v0 + (hasard2(gv, gu, 16) - 0.5) * F;
        if (!dansTr(x, z)) continue;
        const alt = sol(x, z);
        if (alt > Math.min(2900, o.neige - 80)) continue;
        const tache = fbm(gu / 25, gv / 25, g.graine + 400, 2);
        if (k > (tache - 0.42) * 1.2) continue;
        const choix = hasard2(gu, gv, 17);
        const col: V3 =
          alt > 2250
            ? choix < 0.5
              ? [0.95, 0.95, 0.9]
              : [0.2, 0.32, 0.85]
            : alt > 1700
              ? choix < 0.4
                ? [0.86, 0.22, 0.45]
                : choix < 0.75
                  ? [0.95, 0.72, 0.12]
                  : [0.25, 0.35, 0.9]
              : choix < 0.45
                ? [0.97, 0.9, 0.3]
                : choix < 0.8
                  ? [0.96, 0.96, 0.96]
                  : [0.7, 0.35, 0.8];
        const y = alt + 0.04;
        const h = 0.18 + hasard2(gu, gv, 18) * 0.15;
        const a = hasard2(gv, gu, 19) * Math.PI;
        const r = 0.09;
        const c = Math.cos(a) * r;
        const s = Math.sin(a) * r;
        // Une tige, et sa corolle (deux pétales en croix, qu'on voit de partout).
        m.tri([x, y, z], [x + 0.01, y + h, z], [x - 0.01, y + h, z], [0.25, 0.42, 0.15]);
        m.quad([x - c, y + h, z - s], [x - s, y + h + 0.02, z + c], [x + c, y + h, z + s], [x + s, y + h + 0.02, z - c], col, 0, HAUT);
      }
    }
  }

  // 5. Le poteau jaune du départ, les cairns au-dessus des arbres (tous les 350 m), et le cairn du sommet et sa flamme.
  if (dansTr(-u0 + 6, sentierV(g, 6) - v0 + 2.2)) {
    const x = 6 - u0;
    const z = sentierV(g, 6) - v0 + 2.2;
    const y = sol(x, z);
    m.cyl([x, y - 0.3, z], [x, y + 2.4, z], 0.07, [0.45, 0.33, 0.2]);
    const c = capSentier(g, 6);
    for (const [hh, da] of [
      [2.15, 0],
      [1.85, 0.5],
    ] as const) {
      const a = c + da;
      const fx = Math.cos(a);
      const fz = Math.sin(a);
      m.quad([x, y + hh, z], [x + fx * 0.75, y + hh, z + fz * 0.75], [x + fx * 0.75, y + hh - 0.22, z + fz * 0.75], [x, y + hh - 0.22, z], [0.95, 0.78, 0.1]);
    }
  }
  const cairn = (x: number, z: number, k: number, graine: number) => {
    let y = sol(x, z);
    for (let i = 0; i < 5; i++) {
      const r = (0.55 - i * 0.08) * k;
      const h = 0.28 * k;
      const gris = 0.48 + hasard2(graine, i, 1) * 0.12;
      m.caillou(x + (hasard2(graine, i, 2) - 0.5) * 0.08 * k, y, z + (hasard2(graine, i, 3) - 0.5) * 0.08 * k, r, h, [gris, gris, gris * 0.97], 6, graine + i);
      y += h * 0.85;
    }
    return y;
  };
  const debut = Math.ceil(u0 / 350) * 350;
  for (let u = debut; u < u0 + LONG_TRONCON; u += 350) {
    if (altitudeSentier(g, u) < 2150 || u > g.L * 0.98 || u < 0) continue;
    const x = u - u0;
    const z = sentierV(g, u) - v0 + 1.8;
    if (dansTr(x, z)) cairn(x, z, 1, Math.floor(u));
  }
  if (dansTr(g.L - u0, sentierV(g, g.L) - v0)) {
    const x = g.L - u0 + 3;
    const z = sentierV(g, g.L) - v0;
    const y = cairn(x, z, 2.2, 4242);
    m.cyl([x, y - 0.4, z], [x, y + 2.6, z], 0.05, [0.5, 0.42, 0.32]);
    m.quad([x, y + 2.55, z], [x + 0.9, y + 2.4, z + 0.15], [x + 0.9, y + 1.95, z + 0.15], [x, y + 2.05, z], [0.85, 0.12, 0.1]);
  }

  // 6. La tente du bivouac (une tente dôme orange, ses arceaux), et sa lanterne qui luit la nuit.
  if (o.camp) {
    const x = o.camp.u - u0;
    const z = o.camp.v - v0;
    const y = sol(x, z);
    const c = o.camp.cap;
    const toile: V3 = [1, 0.55, 0.16];
    const sombre: V3 = [0.86, 0.42, 0.12];
    const K = 10;
    const pts = (r: number, h: number, i: number): V3 => {
      const a = c + (i / K) * Math.PI * 2;
      return [x + Math.cos(a) * r * 1.25, y + h, z + Math.sin(a) * r];
    };
    const etages = [
      [1.15, 0],
      [1.0, 0.55],
      [0.62, 1.0],
      [0, 1.18],
    ] as const;
    for (let e = 0; e < etages.length - 1; e++)
      for (let i = 0; i < K; i++) {
        // L'entrée (vers nous) : une ouverture sombre.
        const porte = e === 0 && i === 0;
        m.quad(pts(etages[e]![0], etages[e]![1], i), pts(etages[e + 1]![0], etages[e + 1]![1], i), pts(etages[e + 1]![0], etages[e + 1]![1], i + 1), pts(etages[e]![0], etages[e]![1], i + 1), porte ? [0.12, 0.08, 0.06] : i % 2 ? toile : sombre);
      }
    const lx = x + Math.cos(c) * 1.7;
    const lz = z + Math.sin(c) * 1.7;
    const ly = sol(lx, lz);
    m.cyl([lx, ly, lz], [lx, ly + 0.28, lz], 0.07, o.lanterne ? [1, 0.78, 0.35] : [0.55, 0.5, 0.4], 6, o.lanterne ? 1 : 0);
  }

  // 7. La mer de nuages, quand on la domine : une houle blanche, à perte de vue, que percent les sommets.
  if (o.merDeNuages !== undefined) {
    const M = 72;
    const E = 36000;
    const S = E / (M - 1);
    const y0 = o.merDeNuages - 40;
    const Y = (i: number, j: number) => y0 + (fbm((cu + i * S) / 1400, (cv + j * S) / 1400, g.graine + 500, 3) - 0.5) * 120;
    const p = (i: number, j: number): V3 => [cu - E / 2 + i * S - u0, Y(i, j), cv - E / 2 + j * S - v0];
    for (let j = 0; j < M - 1; j++)
      for (let i = 0; i < M - 1; i++) {
        const b = 0.92 + 0.06 * fbm(i / 7, j / 7, 3, 2);
        const col: V3 = [b, b, b + 0.03];
        m.tri(p(i, j), p(i, j + 1), p(i + 1, j), col, 0, HAUT);
        m.tri(p(i + 1, j), p(i, j + 1), p(i + 1, j + 1), col, 0, HAUT);
      }
  }
  return new Float32Array(m.s);
}
