// 6.81 : le moteur des intérieurs steampunk. Du bois, du laiton, du cuir : cinq intérieurs génériques
// (la gondole d'un dirigeable, la nacelle d'une montgolfière, la cabine d'un avion, le pont et la chambre d'un
// navire, la passerelle d'un vaisseau). Ils se dessinent sur une toile transparente posée sur la vue du dehors :
// par les fenêtres (de simples ouvertures), on voit le vrai paysage, dessiné par le moteur du dehors avec le
// même regard. Repère du véhicule : x vers l'avant, y vers le haut, z vers tribord ; en mètres.
import type { TypeInterieur } from '../domaine/interieurs';
import type { Interieur3D } from '../domaine/modele3d';

export type V3 = [number, number, number];

/** Les matières (le shader les peint chacune à sa façon). */
const BOIS = 0;
const LAITON = 1;
const CUIR = 2;
const TISSU = 3;
const FER = 4;
const OSIER = 5;
const LAMPE = 6;
const CADRAN = 7;
/** 6.93 : le verre (dessiné à part, par-dessus, presque transparent). */
const VERRE = 8;

// Les teintes.
const ACAJOU: V3 = [0.42, 0.2, 0.11];
const CHENE: V3 = [0.55, 0.36, 0.2];
const PONT: V3 = [0.62, 0.47, 0.3];
const NOYER: V3 = [0.3, 0.17, 0.1];
const CUIVRE: V3 = [0.78, 0.58, 0.26];
const CUIR_BRUN: V3 = [0.42, 0.21, 0.12];
const CUIR_ROUGE: V3 = [0.5, 0.12, 0.08];
const VELOURS: V3 = [0.45, 0.07, 0.09];
const TOILE: V3 = [0.88, 0.82, 0.68];
const FONTE: V3 = [0.16, 0.16, 0.17];
const OSIER_C: V3 = [0.72, 0.56, 0.32];
const FLAMME: V3 = [1, 0.72, 0.35];
const IVOIRE: V3 = [0.93, 0.88, 0.75];

const FLOTTANTS = 10;

/** Ce qu'on fabrique : des triangles (position, normale, couleur, matière). */
class Geo {
  v: number[] = [];
  tri(a: V3, b: V3, c: V3, n: V3, col: V3, m: number) {
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], m);
  }
  quad(a: V3, b: V3, c: V3, d: V3, n: V3, col: V3, m: number) {
    this.tri(a, b, c, n, col, m);
    this.tri(a, c, d, n, col, m);
  }
  /** Une boîte orientée : son centre, et ses trois demi-axes. */
  boiteO(c: V3, u: V3, v: V3, w: V3, col: V3, m: number) {
    const P = (a: number, b: number, d: number): V3 => [c[0] + u[0] * a + v[0] * b + w[0] * d, c[1] + u[1] * a + v[1] * b + w[1] * d, c[2] + u[2] * a + v[2] * b + w[2] * d];
    const N = (x: V3, s: number): V3 => {
      const l = Math.hypot(x[0], x[1], x[2]) || 1;
      return [(x[0] / l) * s, (x[1] / l) * s, (x[2] / l) * s];
    };
    this.quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), N(u, 1), col, m);
    this.quad(P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1), N(u, -1), col, m);
    this.quad(P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), N(v, 1), col, m);
    this.quad(P(-1, -1, 1), P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), N(v, -1), col, m);
    this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), N(w, 1), col, m);
    this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), N(w, -1), col, m);
  }
  /** Une boîte droite, d'un coin à l'autre. */
  boite(a: V3, b: V3, col: V3, m: number) {
    this.boiteO([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [Math.abs(b[0] - a[0]) / 2, 0, 0], [0, Math.abs(b[1] - a[1]) / 2, 0], [0, 0, Math.abs(b[2] - a[2]) / 2], col, m);
  }
  /** Un cylindre de p0 à p1 (et ses bouts, s'il le faut). */
  cyl(p0: V3, p1: V3, r: number, col: V3, m: number, seg = 10, bouts = true, r1 = r) {
    const ax: V3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const l = Math.hypot(ax[0], ax[1], ax[2]) || 1;
    const a: V3 = [ax[0] / l, ax[1] / l, ax[2] / l];
    const t: V3 = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cr(a, t));
    const w = cr(a, u);
    const pt = (o: V3, rr: number, k: number): V3 => {
      const g = (k / seg) * Math.PI * 2;
      return [o[0] + (u[0] * Math.cos(g) + w[0] * Math.sin(g)) * rr, o[1] + (u[1] * Math.cos(g) + w[1] * Math.sin(g)) * rr, o[2] + (u[2] * Math.cos(g) + w[2] * Math.sin(g)) * rr];
    };
    for (let k = 0; k < seg; k++) {
      const g = ((k + 0.5) / seg) * Math.PI * 2;
      const n: V3 = [u[0] * Math.cos(g) + w[0] * Math.sin(g), u[1] * Math.cos(g) + w[1] * Math.sin(g), u[2] * Math.cos(g) + w[2] * Math.sin(g)];
      this.quad(pt(p0, r, k), pt(p0, r, k + 1), pt(p1, r1, k + 1), pt(p1, r1, k), n, col, m);
      if (bouts) {
        this.tri(p0, pt(p0, r, k + 1), pt(p0, r, k), [-a[0], -a[1], -a[2]], col, m);
        this.tri(p1, pt(p1, r1, k), pt(p1, r1, k + 1), a, col, m);
      }
    }
  }
  /** Une petite boule (une lampe, un pommeau). */
  boule(c: V3, r: number, col: V3, m: number) {
    const lat = 5;
    const lon = 8;
    const P = (i: number, j: number): V3 => {
      const th = (i / lat) * Math.PI;
      const ph = (j / lon) * Math.PI * 2;
      return [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    };
    for (let i = 0; i < lat; i++)
      for (let j = 0; j < lon; j++) {
        const a = P(i, j);
        const b = P(i + 1, j);
        const c2 = P(i + 1, j + 1);
        const d = P(i, j + 1);
        const S = (p: V3): V3 => [c[0] + p[0] * r, c[1] + p[1] * r, c[2] + p[2] * r];
        const n = norm([a[0] + c2[0], a[1] + c2[1], a[2] + c2[2]]);
        this.quad(S(a), S(b), S(c2), S(d), n, col, m);
      }
  }
  /** Un anneau (une roue de barre, un cerclage, un hublot) : centre, normale, rayon, épaisseur. */
  anneau(c: V3, n: V3, R: number, r: number, col: V3, m: number, seg = 20) {
    const a = norm(n);
    const t: V3 = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cr(a, t));
    const w = cr(a, u);
    const P = (k: number): V3 => {
      const g = (k / seg) * Math.PI * 2;
      return [c[0] + (u[0] * Math.cos(g) + w[0] * Math.sin(g)) * R, c[1] + (u[1] * Math.cos(g) + w[1] * Math.sin(g)) * R, c[2] + (u[2] * Math.cos(g) + w[2] * Math.sin(g)) * R];
    };
    for (let k = 0; k < seg; k++) this.cyl(P(k), P(k + 1), r, col, m, 5, false);
  }
  /** Un cadran : une face d'ivoire cerclée de laiton, regardant vers `n`. */
  cadran(c: V3, n: V3, R: number) {
    const a = norm(n);
    this.cyl([c[0] - a[0] * 0.04, c[1] - a[1] * 0.04, c[2] - a[2] * 0.04], c, R * 1.15, CUIVRE, LAITON, 14);
    this.cyl(c, [c[0] + a[0] * 0.006, c[1] + a[1] * 0.006, c[2] + a[2] * 0.006], R, IVOIRE, CADRAN, 14);
    this.anneau([c[0] + a[0] * 0.01, c[1] + a[1] * 0.01, c[2] + a[2] * 0.01], a, R * 1.05, 0.012, CUIVRE, LAITON, 14);
  }
  /** Une lampe : un globe qui brille, sous un chapeau de laiton. */
  lampe(c: V3, r = 0.12) {
    this.boule(c, r, FLAMME, LAMPE);
    this.cyl([c[0], c[1] + r * 0.6, c[2]], [c[0], c[1] + r * 1.6, c[2]], r * 0.7, CUIVRE, LAITON, 8, true, r * 0.25);
  }
  /**
   * Une cloison percée de fenêtres. Le plan est donné par un point d'origine `o` (en bas, au début), sa direction
   * le long du mur `u` (unitaire, horizontale), sa longueur, sa hauteur ; l'épaisseur va vers `dedans`. Les
   * ouvertures : [début, fin, bas, haut] le long du mur. Chaque fenêtre a son cadre de laiton.
   */
  mur(o: V3, u: V3, long: number, haut: number, trous: [number, number, number, number][], col: V3, m: number, ep = 0.08, cadre = true) {
    const xs = [0, long, ...trous.flatMap((t) => [t[0], t[1]])].sort((a, b) => a - b);
    const ys = [0, haut, ...trous.flatMap((t) => [t[2], t[3]])].sort((a, b) => a - b);
    const nrm: V3 = [-u[2], 0, u[0]];
    const P = (s: number, h: number, e: number): V3 => [o[0] + u[0] * s + nrm[0] * e, o[1] + h, o[2] + u[2] * s + nrm[2] * e];
    for (let i = 0; i < xs.length - 1; i++)
      for (let j = 0; j < ys.length - 1; j++) {
        const x0 = xs[i]!;
        const x1 = xs[i + 1]!;
        const y0 = ys[j]!;
        const y1 = ys[j + 1]!;
        if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) continue;
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        if (trous.some((t) => cx > t[0] && cx < t[1] && cy > t[2] && cy < t[3])) continue;
        const c = P(cx, cy, 0);
        this.boiteO(c, [(u[0] * (x1 - x0)) / 2, 0, (u[2] * (x1 - x0)) / 2], [0, (y1 - y0) / 2, 0], [(nrm[0] * ep) / 2, 0, (nrm[2] * ep) / 2], col, m);
      }
    if (!cadre) return;
    for (const t of trous) {
      const e = 0.04;
      const bar = (s0: number, s1: number, h0: number, h1: number) => {
        const c = P((s0 + s1) / 2, (h0 + h1) / 2, 0);
        this.boiteO(c, [(u[0] * (s1 - s0)) / 2, 0, (u[2] * (s1 - s0)) / 2], [0, (h1 - h0) / 2, 0], [nrm[0] * (ep * 0.5 + 0.02), 0, nrm[2] * (ep * 0.5 + 0.02)], CUIVRE, LAITON);
      };
      bar(t[0] - e, t[1] + e, t[2] - e, t[2]);
      bar(t[0] - e, t[1] + e, t[3], t[3] + e);
      bar(t[0] - e, t[0], t[2], t[3]);
      bar(t[1], t[1] + e, t[2], t[3]);
    }
  }
  /** Des montants de laiton dans une ouverture (les meneaux). */
  meneaux(o: V3, u: V3, s0: number, s1: number, h0: number, h1: number, n: number) {
    for (let k = 1; k < n; k++) {
      const s = s0 + ((s1 - s0) * k) / n;
      this.cyl([o[0] + u[0] * s, o[1] + h0, o[2] + u[2] * s], [o[0] + u[0] * s, o[1] + h1, o[2] + u[2] * s], 0.018, CUIVRE, LAITON, 6, false);
    }
  }
  /** Un plancher de lattes, le long de x (une teinte par latte, légèrement différente). */
  plancher(x0: number, x1: number, z0: number, z1: number, y: number, col: V3, largeur = 0.18) {
    let k = 0;
    for (let z = z0; z < z1 - 1e-4; z += largeur, k++) {
      const v = 0.9 + ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1 * 0.2;
      this.boite([x0, y - 0.05, z], [x1, y, Math.min(z1, z + largeur - 0.006)], [col[0] * v, col[1] * v, col[2] * v], BOIS);
    }
  }
  /** Un fauteuil de cuir capitonné, tourné vers `cap` (0 : l'avant). */
  fauteuil(c: V3, cap: number, col: V3 = CUIR_BRUN, l = 0.62) {
    const f: V3 = [Math.cos(cap), 0, Math.sin(cap)];
    const r: V3 = [-Math.sin(cap), 0, Math.cos(cap)];
    const at = (a: number, h: number, b: number): V3 => [c[0] + f[0] * a + r[0] * b, c[1] + h, c[2] + f[2] * a + r[2] * b];
    const S = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
    this.boiteO(at(0, 0.22, 0), S(f, 0.3), [0, 0.22, 0], S(r, l / 2), col, CUIR);
    this.boiteO(at(-0.27, 0.62, 0), S(f, 0.06), [0, 0.42, 0], S(r, l / 2), col, CUIR);
    this.boiteO(at(0, 0.52, l / 2 + 0.05), S(f, 0.3), [0, 0.1, 0], S(r, 0.06), col, CUIR);
    this.boiteO(at(0, 0.52, -l / 2 - 0.05), S(f, 0.3), [0, 0.1, 0], S(r, 0.06), col, CUIR);
    for (const s of [-1, 1]) this.cyl(at(0.22, 0, s * (l / 2)), at(0.22, 0.05, s * (l / 2)), 0.04, CUIVRE, LAITON, 6);
  }
  /** Une roue de barre (de navire, de dirigeable), son axe vers `n`. */
  roue(c: V3, n: V3, R: number) {
    const a = norm(n);
    const t: V3 = Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm(cr(a, t));
    const w = cr(a, u);
    this.anneau(c, a, R, 0.035, ACAJOU, BOIS, 24);
    this.cyl([c[0] - a[0] * 0.08, c[1] - a[1] * 0.08, c[2] - a[2] * 0.08], [c[0] + a[0] * 0.08, c[1] + a[1] * 0.08, c[2] + a[2] * 0.08], 0.09, CUIVRE, LAITON, 10);
    for (let k = 0; k < 8; k++) {
      const g = (k / 8) * Math.PI * 2;
      const d: V3 = [u[0] * Math.cos(g) + w[0] * Math.sin(g), u[1] * Math.cos(g) + w[1] * Math.sin(g), u[2] * Math.cos(g) + w[2] * Math.sin(g)];
      this.cyl(c, [c[0] + d[0] * R * 1.28, c[1] + d[1] * R * 1.28, c[2] + d[2] * R * 1.28], 0.022, ACAJOU, BOIS, 6);
      this.boule([c[0] + d[0] * R * 1.3, c[1] + d[1] * R * 1.3, c[2] + d[2] * R * 1.3], 0.035, ACAJOU, BOIS);
    }
  }
  /** Un escalier en colimaçon autour d'un mât de laiton, du sol à `h`. */
  colimacon(c: V3, h: number, r = 0.85, depart = 0) {
    this.cyl(c, [c[0], c[1] + h + 1, c[2]], 0.06, CUIVRE, LAITON, 10);
    const n = Math.round(h / 0.21);
    for (let k = 0; k < n; k++) {
      const g = depart + (k / n) * Math.PI * 1.6;
      const y = c[1] + ((k + 1) * h) / n;
      const d: V3 = [Math.cos(g), 0, Math.sin(g)];
      const t: V3 = [-Math.sin(g), 0, Math.cos(g)];
      this.boiteO([c[0] + d[0] * r * 0.55, y - 0.03, c[2] + d[2] * r * 0.55], [d[0] * r * 0.5, 0, d[2] * r * 0.5], [0, 0.03, 0], [t[0] * 0.16, 0, t[2] * 0.16], CHENE, BOIS);
      this.cyl([c[0] + d[0] * r, y, c[2] + d[2] * r], [c[0] + d[0] * r, y + 0.9, c[2] + d[2] * r], 0.015, CUIVRE, LAITON, 5, false);
    }
  }
  /** Une table ronde, un plateau de bois sur un pied de laiton. */
  table(c: V3, r: number, h = 0.75) {
    this.cyl([c[0], c[1] + h - 0.04, c[2]], [c[0], c[1] + h, c[2]], r, ACAJOU, BOIS, 16);
    this.cyl(c, [c[0], c[1] + h - 0.04, c[2]], 0.05, CUIVRE, LAITON, 8);
    this.cyl(c, [c[0], c[1] + 0.04, c[2]], r * 0.5, CUIVRE, LAITON, 10);
  }
  /** Une console d'instruments, face à `cap` (on se tient devant, de l'autre côté). */
  console(c: V3, cap: number, larg: number, n: number) {
    const f: V3 = [Math.cos(cap), 0, Math.sin(cap)];
    const r: V3 = [-Math.sin(cap), 0, Math.cos(cap)];
    this.boiteO([c[0], c[1] + 0.45, c[2]], [f[0] * 0.25, 0, f[2] * 0.25], [0, 0.45, 0], [r[0] * larg * 0.5, 0, r[2] * larg * 0.5], NOYER, BOIS);
    // Le pupitre incliné, et ses cadrans.
    const inc = 0.5;
    const nf: V3 = norm([-f[0] * Math.cos(inc), Math.sin(inc), -f[2] * Math.cos(inc)]);
    this.boiteO([c[0] - f[0] * 0.05, c[1] + 0.98, c[2] - f[2] * 0.05], [f[0] * 0.28 * Math.cos(inc), -0.28 * Math.sin(inc) * 0.5, f[2] * 0.28 * Math.cos(inc)], [nf[0] * 0.03, nf[1] * 0.03, nf[2] * 0.03], [r[0] * larg * 0.5, 0, r[2] * larg * 0.5], ACAJOU, BOIS);
    for (let k = 0; k < n; k++) {
      const s = (k + 0.5) / n - 0.5;
      this.cadran([c[0] - f[0] * 0.08 + r[0] * s * larg + nf[0] * 0.04, c[1] + 1.0 + nf[1] * 0.04, c[2] - f[2] * 0.08 + r[2] * s * larg + nf[2] * 0.04], nf, Math.min(0.11, (larg / n) * 0.35));
    }
    // Des leviers.
    for (let k = 0; k < 3; k++) {
      const p: V3 = [c[0] - f[0] * 0.2 + r[0] * (k - 1) * 0.12, c[1] + 0.92, c[2] - f[2] * 0.2 + r[2] * (k - 1) * 0.12];
      this.cyl(p, [p[0] - f[0] * 0.1, p[1] + 0.25, p[2] - f[2] * 0.1], 0.012, CUIVRE, LAITON, 5, false);
      this.boule([p[0] - f[0] * 0.1, p[1] + 0.27, p[2] - f[2] * 0.1], 0.03, k === 1 ? CUIR_ROUGE : FONTE, k === 1 ? CUIR : FER);
    }
  }
  /** Une poutre de laiton entre deux points (les rambardes, les tuyaux). */
  tube(a: V3, b: V3, r = 0.025, col: V3 = CUIVRE, m = LAITON) {
    this.cyl(a, b, r, col, m, 7, false);
  }
}

function cr(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function norm(a: V3): V3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

const X: V3 = [1, 0, 0];
const Z: V3 = [0, 0, 1];
const MX: V3 = [-1, 0, 0];
const MZ: V3 = [0, 0, -1];

// ---------------------------------------------------------------- La gondole d'un dirigeable

function gondole(g: Geo) {
  const L0 = -7;
  const L1 = 8.6;
  const W = 2.2;
  const H = 2.7;
  // Le plancher, le tapis du salon, le plafond lambrissé.
  g.plancher(L0, L1, -W, W, 0, CHENE);
  g.boite([-2.8, 0, -1.3], [3.6, 0.012, 1.3], VELOURS, TISSU);
  g.boite([L0, H, -W], [L1, H + 0.08, W], ACAJOU, BOIS);
  for (let x = L0 + 0.8; x < L1; x += 1.2) g.boite([x - 0.06, H - 0.12, -W], [x + 0.06, H, W], NOYER, BOIS);
  // Les flancs, percés de grandes fenêtres (le trou de l'escalier n'est pas dans le flanc).
  const fen: [number, number, number, number][] = [];
  for (let s = 0.6; s + 1.1 < L1 - L0 - 0.4; s += 1.6) fen.push([s, s + 1.1, 0.85, 2.15]);
  g.mur([L0, 0, -W], X, L1 - L0, H, fen, ACAJOU, BOIS, 0.1);
  g.mur([L1, 0, W], MX, L1 - L0, H, fen.map((t) => [L1 - L0 - t[1], L1 - L0 - t[0], t[2], t[3]] as [number, number, number, number]), ACAJOU, BOIS, 0.1);
  // La proue : une grande verrière à meneaux.
  g.mur([L1, 0, -W], Z, 2 * W, H, [[0.25, 2 * W - 0.25, 0.75, 2.45]], ACAJOU, BOIS, 0.12);
  g.meneaux([L1, 0, -W], Z, 0.25, 2 * W - 0.25, 0.75, 2.45, 5);
  g.boite([L1 - 0.05, 1.55, -W + 0.25], [L1 + 0.02, 1.58, W - 0.25], CUIVRE, LAITON);
  // La poupe : le fumoir et ses trois fenêtres.
  g.mur([L0, 0, W], MZ, 2 * W, H, [[0.4, 1.4, 0.9, 2.1], [1.7, 2.7, 0.9, 2.1], [3.0, 4.0, 0.9, 2.1]], ACAJOU, BOIS, 0.12);
  // La cloison de la passerelle, sa porte, et la passerelle : la barre, l'habitacle, le pupitre, le télégraphe.
  g.mur([4.0, 0, -W], Z, 2 * W, H, [[1.6, 2.8, 0, 2.15]], NOYER, BOIS, 0.1, false);
  g.boite([3.95, 2.15, -0.6], [4.05, 2.25, 0.6], CUIVRE, LAITON);
  g.boite([6.05, 0, -0.2], [6.35, 0.95, 0.2], ACAJOU, BOIS);
  g.roue([6.2, 1.25, 0], MX, 0.42);
  g.cyl([7.0, 0, 0.9], [7.0, 1.0, 0.9], 0.07, CUIVRE, LAITON, 10);
  g.boule([7.0, 1.12, 0.9], 0.16, CUIVRE, LAITON);
  g.console([8.2, 0, 0], Math.PI, 3.2, 5);
  g.cyl([7.0, 0, -1.2], [7.0, 1.0, -1.2], 0.05, CUIVRE, LAITON, 8);
  g.cadran([7.0, 1.15, -1.2], MX, 0.14);
  // Des tuyaux de laiton au plafond de la passerelle.
  g.tube([4.1, 2.5, -1.9], [8.4, 2.5, -1.9], 0.035);
  g.tube([4.1, 2.42, -1.75], [8.4, 2.42, -1.75], 0.025, [0.72, 0.38, 0.2]);
  // Le salon : les fauteuils de cuir près des fenêtres, la table des cartes, les lampes.
  for (const x of [-1.8, 1.2]) {
    g.fauteuil([x, 0, -1.5], Math.PI / 2 + 0.3);
    g.fauteuil([x + 1.4, 0, -1.5], Math.PI / 2 - 0.3);
    g.fauteuil([x + 0.7, 0, 1.5], -Math.PI / 2);
  }
  g.table([2.1, 0, 0.2], 0.55);
  g.boite([1.8, 0.76, -0.1], [2.4, 0.765, 0.5], IVOIRE, CADRAN);
  for (const x of [-4.8, -1.2, 2.2, 6.0]) g.lampe([x, H - 0.4, 0]);
  // Le fumoir : la banquette de cuir sous les fenêtres, un bar d'acajou.
  g.boite([L0 + 0.1, 0, -1.9], [L0 + 0.75, 0.45, 1.9], CUIR_ROUGE, CUIR);
  g.boite([L0 + 0.1, 0.45, -1.9], [L0 + 0.25, 0.85, 1.9], CUIR_ROUGE, CUIR);
  g.boite([-4.2, 0, 1.6], [-3.0, 1.05, 2.1], ACAJOU, BOIS);
  g.boite([-4.25, 1.05, 1.55], [-2.95, 1.1, 2.15], CUIVRE, LAITON);
  g.table([-5.4, 0, -0.9], 0.4, 0.6);
  // L'escalier en colimaçon, et la trémie qui monte à la galerie.
  g.colimacon([-2.4, 0, -1.2], 3.4, 0.85, 0);
  // La galerie, dans l'enveloppe : un plancher, de grandes baies, et les membrures au-dessus.
  const Y = 3.4;
  g.plancher(-5.5, 5.5, -1.6, 1.6, Y, CHENE);
  g.boite([-5.5, Y - 0.6, -1.6], [5.5, Y - 0.05, 1.6], NOYER, BOIS);
  const baies: [number, number, number, number][] = [];
  for (let s = 0.5; s + 1.3 < 11; s += 1.8) baies.push([s, s + 1.3, 0.6, 1.9]);
  g.mur([-5.5, Y, -1.6], X, 11, 2.3, baies, NOYER, BOIS, 0.1);
  g.mur([5.5, Y, 1.6], MX, 11, 2.3, baies, NOYER, BOIS, 0.1);
  g.mur([5.5, Y, -1.6], Z, 3.2, 2.3, [], NOYER, BOIS, 0.1);
  g.mur([-5.5, Y, 1.6], MZ, 3.2, 2.3, [], NOYER, BOIS, 0.1);
  // La trémie : on remonte par l'escalier jusqu'ici (le plancher est ouvert au-dessus de lui).
  g.boite([-3.3, Y - 0.05, -1.6], [-1.5, Y + 0.95, -1.56], CUIVRE, LAITON);
  // Les membrures et la toile de l'enveloppe.
  for (let x = -5; x <= 5; x += 1.25) {
    const pts: V3[] = [];
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * (k / 10);
      pts.push([x, Y + 2.3 + Math.sin(a) * 1.6, -Math.cos(a) * 1.6]);
    }
    for (let k = 0; k < 10; k++) g.tube(pts[k]!, pts[k + 1]!, 0.04, [0.55, 0.55, 0.58], FER);
  }
  for (let k = 0; k < 10; k++) {
    const a0 = Math.PI * (k / 10);
    const a1 = Math.PI * ((k + 1) / 10);
    const p = (x: number, a: number): V3 => [x, Y + 2.3 + Math.sin(a) * 1.65, -Math.cos(a) * 1.65];
    g.quad(p(-5.5, a0), p(5.5, a0), p(5.5, a1), p(-5.5, a1), norm([0, -Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]), TOILE, TISSU);
  }
  for (const x of [-3, 0, 3]) g.lampe([x, Y + 2.2, 0], 0.1);
  g.fauteuil([0.8, Y, -1.1], Math.PI / 2);
  g.fauteuil([-1.6, Y, 1.1], -Math.PI / 2);
}

// ---------------------------------------------------------------- La nacelle d'une montgolfière

function nacelle(g: Geo) {
  const C = 1.2;
  const H = 1.1;
  g.boite([-C, -0.06, -C], [C, 0, C], OSIER_C, OSIER);
  for (const [o, u] of [
    [[-C, 0, -C], X],
    [[C, 0, -C], Z],
    [[C, 0, C], MX],
    [[-C, 0, C], MZ],
  ] as [V3, V3][]) {
    g.mur(o, u, 2 * C, H, [], OSIER_C, OSIER, 0.12, false);
  }
  // Le rebord de cuir, les montants, le cadre du brûleur.
  for (const s of [-1, 1]) {
    g.boite([-C - 0.08, H, s * C - 0.08], [C + 0.08, H + 0.1, s * C + 0.08], CUIR_BRUN, CUIR);
    g.boite([s * C - 0.08, H, -C - 0.08], [s * C + 0.08, H + 0.1, C + 0.08], CUIR_BRUN, CUIR);
  }
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as [number, number][]) {
    g.cyl([x * (C - 0.05), 0, z * (C - 0.05)], [x * 0.5, 2.6, z * 0.5], 0.04, CHENE, BOIS, 6, false);
    // Les suspentes, jusqu'à l'enveloppe.
    g.tube([x * 0.5, 2.6, z * 0.5], [x * 3.2, 6.4, z * 3.2], 0.015, TOILE, TISSU);
  }
  g.anneau([0, 2.6, 0], [0, 1, 0], 0.55, 0.04, CUIVRE, LAITON, 16);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) g.tube([x * 0.5, 2.6, z * 0.5], [x * 0.12, 2.75, z * 0.12], 0.03);
  // Le brûleur : deux serpentins, une buse, et sa flamme (qui danse dans le shader).
  g.anneau([0, 2.75, 0], [0, 1, 0], 0.3, 0.04, CUIVRE, LAITON, 16);
  g.anneau([0, 2.88, 0], [0, 1, 0], 0.22, 0.035, CUIVRE, LAITON, 16);
  g.cyl([0, 2.6, 0], [0, 3.0, 0], 0.08, FONTE, FER, 10);
  g.cyl([0, 3.0, 0], [0, 3.6, 0], 0.14, FLAMME, LAMPE, 8, true, 0.02);
  // Les bouteilles de gaz, les coffres de cuir, l'altimètre.
  for (const z of [-0.8, 0.8]) g.cyl([-0.85, 0, z], [-0.85, 0.9, z], 0.18, [0.5, 0.36, 0.2], LAITON, 12);
  g.boite([0.55, 0, -1.0], [1.05, 0.45, -0.4], CUIR_BRUN, CUIR);
  g.boite([0.55, 0, 0.5], [1.05, 0.4, 1.0], CUIR_ROUGE, CUIR);
  g.cadran([-1.08, 0.95, 0], X, 0.13);
  g.cadran([-1.08, 0.95, 0.38], X, 0.09);
  // L'enveloppe, tout là-haut : des fuseaux rouges et crème.
  const R = 8.5;
  const Y0 = 6.2;
  const seg = 16;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < 5; i++) {
      const th0 = Math.PI * 0.85 - (i / 5) * Math.PI * 0.75;
      const th1 = Math.PI * 0.85 - ((i + 1) / 5) * Math.PI * 0.75;
      const P = (th: number, jj: number): V3 => {
        const ph = (jj / seg) * Math.PI * 2;
        return [Math.sin(th) * Math.cos(ph) * R, Y0 + R * 0.7 + Math.cos(th) * R, Math.sin(th) * Math.sin(ph) * R];
      };
      const a = P(th0, j);
      const b = P(th0, j + 1);
      const c = P(th1, j + 1);
      const d = P(th1, j);
      const n = norm([-(a[0] + c[0]) / 2, -((a[1] + c[1]) / 2 - Y0 - R * 0.7), -(a[2] + c[2]) / 2]);
      g.quad(a, b, c, d, n, j % 2 ? VELOURS : TOILE, TISSU);
    }
  }
}

// ---------------------------------------------------------------- La cabine d'un avion

function avion(g: Geo) {
  const L0 = -5;
  const L1 = 4.6;
  const W = 1.25;
  const H = 2.05;
  g.plancher(L0, L1, -W, W, 0, CHENE, 0.14);
  g.boite([L0, 0, -0.35], [2.4, 0.012, 0.35], VELOURS, TISSU);
  // Les flancs et leurs hublots (devant chaque rangée de fauteuils), le plafond en voûte.
  const hub: [number, number, number, number][] = [];
  for (const x of [1.25, 0.15, -0.95, -2.05, -3.15]) hub.push([x - L0 - 0.2, x - L0 + 0.2, 1.0, 1.45]);
  g.mur([L0, 0, -W], X, 2.4 - L0, 1.7, hub, ACAJOU, BOIS, 0.08);
  g.mur([2.4, 0, W], MX, 2.4 - L0, 1.7, hub.map((t) => [2.4 - L0 - t[1], 2.4 - L0 - t[0], t[2], t[3]] as [number, number, number, number]), ACAJOU, BOIS, 0.08);
  for (const s of [-1, 1]) {
    const a: V3 = [L0, 1.7, s * W];
    const b: V3 = [L1, 1.7, s * W];
    const c: V3 = [L1, H, s * 0.6];
    const d: V3 = [L0, H, s * 0.6];
    g.quad(a, b, c, d, [0, -0.8, -s * 0.6], ACAJOU, BOIS);
    g.tube([L0, 1.82, s * 0.98], [2.3, 1.82, s * 0.98], 0.02);
    g.tube([L0, 1.82, s * 0.78], [2.3, 1.82, s * 0.78], 0.02);
  }
  g.boite([L0, H, -0.6], [L1, H + 0.05, 0.6], NOYER, BOIS);
  for (let x = L0 + 0.6; x < L1; x += 0.9) g.anneau([x, 1.2, 0], X, 1.28, 0.025, CUIVRE, LAITON, 18);
  // Les fauteuils de cuir, deux de chaque côté ou un, et les lampes.
  for (const x of [1.15, 0.05, -1.05, -2.15, -3.25]) {
    g.fauteuil([x, 0, -0.75], 0, CUIR_BRUN, 0.5);
    g.fauteuil([x, 0, 0.75], 0, CUIR_BRUN, 0.5);
    g.lampe([x + 0.2, H - 0.1, 0], 0.07);
  }
  // L'arrière : une cloison et son hublot rond.
  g.mur([L0, 0, W], MZ, 2 * W, H, [[0.95, 1.55, 1.05, 1.65]], ACAJOU, BOIS, 0.08);
  g.anneau([L0 + 0.06, 1.35, 0], X, 0.32, 0.04, CUIVRE, LAITON);
  g.boite([L0 + 0.1, 0, -1.0], [L0 + 0.6, 0.9, -0.5], NOYER, BOIS);
  // La cloison du poste, sa porte, puis le poste : deux sièges, le tableau de bord, les manches, le pare-brise.
  g.mur([2.4, 0, -W], Z, 2 * W, H, [[0.85, 1.65, 0, 1.85]], NOYER, BOIS, 0.08, false);
  g.fauteuil([3.05, 0.1, -0.45], 0, CUIR_ROUGE, 0.5);
  g.fauteuil([3.05, 0.1, 0.45], 0, CUIR_ROUGE, 0.5);
  g.mur([L1, 0, -W], Z, 2 * W, H, [[0.2, 2 * W - 0.2, 1.15, 1.9]], ACAJOU, BOIS, 0.08);
  g.meneaux([L1, 0, -W], Z, 0.2, 2 * W - 0.2, 1.15, 1.9, 4);
  g.boiteO([4.15, 0.55, 0], [0.3, 0, 0], [0, 0.55, 0], [0, 0, 1.15], NOYER, BOIS);
  for (let k = 0; k < 6; k++) g.cadran([3.88, 0.98 + (k % 2) * 0.16, -0.9 + Math.floor(k / 2) * 0.9 + (k % 2 ? 0.2 : -0.1)], MX, 0.08);
  for (const z of [-0.45, 0.45]) {
    g.cyl([3.55, 0.3, z], [3.55, 0.85, z], 0.03, CUIVRE, LAITON, 6);
    g.anneau([3.55, 0.9, z], MX, 0.13, 0.02, CUIR_BRUN, CUIR, 12);
  }
  g.lampe([3.2, H - 0.1, 0], 0.06);
}

// ---------------------------------------------------------------- Le pont et la chambre d'un navire

function navire(g: Geo) {
  const W = 3.2;
  // Le pont principal, la dunette (plus haute, à l'arrière), le gaillard d'avant.
  g.plancher(-5, 7.5, -W, W, 0, PONT, 0.22);
  const DUN = 2.4;
  g.plancher(-11, -5, -W, W, DUN, PONT, 0.22);
  g.plancher(7.5, 11, -2.6, 2.6, 1.2, PONT, 0.22);
  g.boite([7.5, 0, -2.6], [7.6, 1.2, 2.6], ACAJOU, BOIS);
  // La coque, sous les pavois (on la voit en se penchant), jusqu'à l'eau.
  for (const s of [-1, 1]) {
    g.quad([-11, 0.9, s * W], [11, 0.9, s * W * 0.82], [11, -3, s * W * 0.7], [-11, -3, s * (W - 0.4)], [0, 0, s], NOYER, BOIS);
    // Les pavois et leur lisse.
    g.boite([-5, 0, s * W - 0.06], [7.5, 1.0, s * W + 0.06], ACAJOU, BOIS);
    g.boite([-5, 1.0, s * W - 0.12], [7.5, 1.08, s * W + 0.12], NOYER, BOIS);
    g.boite([-11, DUN, s * W - 0.06], [-5, DUN + 0.9, s * W + 0.06], ACAJOU, BOIS);
    g.boite([-11, DUN + 0.9, s * W - 0.12], [-5, DUN + 0.98, s * W + 0.12], NOYER, BOIS);
    g.boite([7.5, 1.2, s * 2.6 - 0.06], [11, 2.1, s * 2.6 + 0.06], ACAJOU, BOIS);
    // Les canons, aux sabords.
    for (const x of [-3.2, -0.6, 2, 4.6]) {
      g.boite([x - 0.4, 0, s * (W - 0.9)], [x + 0.4, 0.35, s * (W - 0.25)], NOYER, BOIS);
      g.cyl([x, 0.55, s * (W - 1.3)], [x, 0.55, s * (W + 0.3)], 0.17, FONTE, FER, 10, true, 0.13);
    }
  }
  // Le couronnement (la rambarde de la poupe), la rambarde de la dunette sur le pont.
  g.boite([-11.06, DUN, -W], [-10.94, DUN + 0.95, W], ACAJOU, BOIS);
  for (let z = -W + 0.3; z < W; z += 0.4) g.cyl([-5.05, DUN, z], [-5.05, DUN + 0.9, z], 0.04, NOYER, BOIS, 6);
  g.boite([-5.12, DUN + 0.9, -W], [-4.98, DUN + 0.98, W], NOYER, BOIS);
  for (const z of [-2.6, 2.6]) {
    g.cyl([-11, DUN + 0.95, z], [-11, DUN + 1.6, z], 0.04, FONTE, FER, 6);
    g.lampe([-11, DUN + 1.75, z], 0.14);
  }
  // L'échelle de la dunette, sur tribord.
  for (let k = 0; k < 9; k++) g.boite([-5.0 + k * 0.26, DUN - (k + 1) * 0.26, 1.9], [-4.74 + k * 0.26, DUN - k * 0.26 - 0.2, 2.6], CHENE, BOIS);
  // La barre, sur la dunette, et l'habitacle du compas.
  g.boite([-6.55, DUN, -0.18], [-6.25, DUN + 1.0, 0.18], ACAJOU, BOIS);
  g.roue([-6.2, DUN + 1.3, 0], X, 0.6);
  g.cyl([-5.7, DUN, 0], [-5.7, DUN + 1.0, 0], 0.18, ACAJOU, BOIS, 10);
  g.boule([-5.7, DUN + 1.12, 0], 0.2, CUIVRE, LAITON);
  // La cloison de la chambre du capitaine (sous la dunette), sa porte, et ses fenêtres sur le pont.
  g.mur([-5, -0.3, -W], Z, 2 * W, DUN + 0.3, [[0.6, 1.6, 1.3, 2.1], [W * 2 - 1.6, W * 2 - 0.6, 1.3, 2.1], [W + 0.4, W + 1.4, 0.3, 2.4]], ACAJOU, BOIS, 0.12);
  // Les mâts, les vergues et les voiles.
  const mats: [number, number, number, number][] = [
    [1, 0, 26, 0.38],
    [8.2, 1.2, 21, 0.32],
    [-8.4, DUN, 17, 0.28],
  ];
  for (const [x, y0, h, r] of mats) {
    g.cyl([x, y0, 0], [x, y0 + h, 0], r, NOYER, BOIS, 12, true, r * 0.55);
    g.cyl([x, y0, 0], [x, y0 + 0.5, 0], r * 1.25, CUIVRE, LAITON, 12);
    for (const [k, lv] of [
      [0.42, 1],
      [0.7, 0.78],
    ] as [number, number][]) {
      const y = y0 + h * k;
      const lg = h * 0.33 * lv;
      g.cyl([x, y, -lg], [x, y, lg], 0.12, NOYER, BOIS, 8);
      // La voile, gonflée (un peu vers l'avant), d'une vergue à l'autre.
      const yb = y - h * 0.22;
      const seg = 6;
      for (let i = 0; i < seg; i++) {
        const v0 = i / seg;
        const v1 = (i + 1) / seg;
        const gonfle = (v: number) => Math.sin(v * Math.PI) * 1.0;
        for (let j = 0; j < 4; j++) {
          const u0 = -1 + (j / 4) * 2;
          const u1 = -1 + ((j + 1) / 4) * 2;
          const P = (u: number, v: number): V3 => [x + 0.2 + gonfle(v) * (1 - u * u * 0.5), y + (yb - y) * v, u * lg * (1 - v * 0.08)];
          g.quad(P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), [-1, 0, 0], TOILE, TISSU);
        }
      }
    }
  }
  // Les cordages : des haubans du mât aux bords.
  for (const [x, y0, h] of mats)
    for (const s of [-1, 1]) for (const d of [-1.2, 0, 1.2]) g.tube([x, y0 + h * 0.6, 0], [x + d, (x < -5 ? DUN : x > 7.5 ? 1.2 : 0) + 1.05, s * (W - 0.05)], 0.02, [0.35, 0.28, 0.2], TISSU);
  // Le beaupré, à la proue.
  g.cyl([10.5, 1.4, 0], [16, 4.5, 0], 0.22, NOYER, BOIS, 10, true, 0.12);
  // Des tonneaux et un cabestan.
  g.cyl([3.2, 0, 0], [3.2, 0.9, 0], 0.35, ACAJOU, BOIS, 12, true, 0.28);
  for (const [x, z] of [
    [6.4, -2.2],
    [6.4, -1.5],
    [-4.2, -2.4],
  ] as [number, number][]) {
    g.cyl([x, 0, z], [x, 0.9, z], 0.32, CHENE, BOIS, 12);
    g.anneau([x, 0.2, z], [0, 1, 0], 0.33, 0.02, FONTE, FER, 12);
    g.anneau([x, 0.7, z], [0, 1, 0], 0.33, 0.02, FONTE, FER, 12);
  }
  // La chambre du capitaine : lambris, grandes fenêtres de poupe, bureau, cartes, fauteuils, lampes.
  const Y = -0.3;
  g.plancher(-11, -5, -W, W, Y, CHENE);
  g.boite([-11, DUN - 0.12, -W], [-5, DUN - 0.06, W], NOYER, BOIS);
  for (let x = -10.6; x < -5; x += 0.9) g.boite([x - 0.07, DUN - 0.3, -W], [x + 0.07, DUN - 0.12, W], ACAJOU, BOIS);
  g.mur([-11, Y, W], MZ, 2 * W, DUN - Y, [[0.5, 1.4, 0.7, 2.2], [1.7, 2.9, 0.7, 2.2], [3.5, 4.7, 0.7, 2.2], [5.0, 5.9, 0.7, 2.2]], ACAJOU, BOIS, 0.12);
  for (const [a, b] of [
    [0.5, 1.4],
    [1.7, 2.9],
    [3.5, 4.7],
    [5.0, 5.9],
  ] as [number, number][])
    g.meneaux([-11, Y, W], MZ, a, b, 0.7, 2.2, 2);
  g.boite([-10.9, Y, -2.9], [-10.3, Y + 0.45, 2.9], CUIR_ROUGE, CUIR);
  g.boite([-8.2, Y, -0.9], [-7.0, Y + 0.78, 0.9], ACAJOU, BOIS);
  g.boite([-8.1, Y + 0.78, -0.6], [-7.3, Y + 0.785, 0.4], IVOIRE, CADRAN);
  g.fauteuil([-6.4, Y, 0], Math.PI, CUIR_BRUN);
  g.fauteuil([-9.2, Y, -2.2], 0.7, CUIR_ROUGE);
  g.lampe([-7.6, DUN - 0.6, 0]);
  g.lampe([-9.8, DUN - 0.6, 1.8], 0.1);
  g.boite([-6.0, Y, -3.1], [-5.2, Y + 2.0, -2.5], NOYER, BOIS);
  g.cadran([-10.9, 1.7, -2.9], X, 0.16);
}

// ---------------------------------------------------------------- 6.93 : la gondole du Questafière
// Une coque bombée, toute en courbes : des membrures cintrées, et entre elles de grandes vitres qui montent
// jusqu'au-dessus des épaules. À l'avant, une bulle de verre comme un cockpit : des montants qui rayonnent
// d'un moyeu de laiton ; on y descend dans le belvédère, et l'on voit le pays défiler sous ses pieds.

/** La section de la coque : une ellipse (demi-largeur A, demi-hauteur B, centre à C au-dessus du plancher). */
export const QF = { A: 2.7, B: 1.9, C: 1.4, XA: -6.5, XB: 4.6, LB: 3.0, XF: 5.3 } as const;
/** Le facteur de la bulle de proue : 1 jusqu'à XB, puis il se referme jusqu'au nez. */
export const echelleQF = (x: number) => (x <= QF.XB ? 1 : Math.sqrt(Math.max(0, 1 - ((x - QF.XB) / QF.LB) ** 2)));
/** Un point de la coque : à l'abscisse x, à l'angle φ (0 : la quille, π : le faîte ; + : tribord). */
export const pointQF = (x: number, phi: number): V3 => {
  const e = echelleQF(x);
  return [x, QF.C - QF.B * e * Math.cos(phi), QF.A * e * Math.sin(phi)];
};
/** L'angle où la coque rencontre le plancher, à l'abscisse x. */
const phiPlancher = (x: number) => Math.acos(Math.min(1, QF.C / (QF.B * echelleQF(x))));
/** La normale (vers le dehors) de la coque, approchée par le centre de la section. */
const normaleQF = (p: V3): V3 => norm([0, (p[1] - QF.C) / (QF.B * QF.B), p[2] / (QF.A * QF.A)]);

function questafiere(g: Geo, verre: Geo) {
  const { XA, XB, LB, XF, C } = QF;
  const VITRE_BAS = Math.acos((C - 0.85) / QF.B);
  const VITRE_HAUT = Math.acos((C - 3.0) / QF.B);
  const F0 = phiPlancher(XA);
  const coque = (x0: number, x1: number, p0: number, p1: number, col: V3, m: number, geo: Geo, n = 4) => {
    for (const s of [-1, 1])
      for (let k = 0; k < n; k++) {
        const a = s * (p0 + ((p1 - p0) * k) / n);
        const b = s * (p0 + ((p1 - p0) * (k + 1)) / n);
        const P = [pointQF(x0, a), pointQF(x1, a), pointQF(x1, b), pointQF(x0, b)] as const;
        geo.quad(P[0], P[1], P[2], P[3], normaleQF(pointQF((x0 + x1) / 2, (a + b) / 2)), col, m);
      }
  };
  // Le plancher, le tapis du salon.
  const W0 = QF.A * Math.sin(F0);
  g.plancher(XA, XB, -W0, W0, 0, CHENE);
  g.boite([-2.9, 0, -1.2], [1.6, 0.012, 1.2], VELOURS, TISSU);
  // Le plancher qui s'avance dans la bulle (il se resserre avec elle), et son nez de laiton.
  const nP = 5;
  for (let k = 0; k < nP; k++) {
    const x0 = XB + ((XF - XB) * k) / nP;
    const x1 = XB + ((XF - XB) * (k + 1)) / nP;
    const w0 = pointQF(x0, phiPlancher(x0))[2];
    const w1 = pointQF(x1, phiPlancher(x1))[2];
    g.quad([x0, 0, -w0], [x1, 0, -w1], [x1, 0, w1], [x0, 0, w0], [0, 1, 0], CHENE, BOIS);
  }
  const wF = pointQF(XF, phiPlancher(XF))[2];
  g.boite([XF - 0.06, -0.08, -wF], [XF, 0.01, wF], CUIVRE, LAITON);
  // Sous le nez du plancher, la cloison qui ferme la cale (en éventail, jusqu'au verre).
  {
    const f = phiPlancher(XF);
    const n = 12;
    for (let k = 0; k < n; k++) {
      const a = -f + ((2 * f) * k) / n;
      const b = -f + ((2 * f) * (k + 1)) / n;
      g.tri([XF, 0, 0], pointQF(XF, a), pointQF(XF, b), X, NOYER, BOIS);
    }
  }
  // Les flancs : neuf travées entre des membrures cintrées ; en bas un lambris, puis la grande vitre qui monte
  // par-dessus l'épaule, et au faîte le plafond lambrissé.
  const n = 9;
  const pas = (XB - XA) / n;
  for (let i = 0; i < n; i++) {
    const x0 = XA + i * pas;
    const x1 = x0 + pas;
    coque(x0, x1, F0, VITRE_BAS, ACAJOU, BOIS, g, 2);
    coque(x0, x1, VITRE_BAS, VITRE_HAUT, [0.6, 0.75, 0.8], VERRE, verre, 6);
    coque(x0, x1, VITRE_HAUT, Math.PI, NOYER, BOIS, g, 3);
  }
  // Les membrures : de l'acajou cintré, cerclé de laiton là où il tient la vitre.
  const arc = (x: number, p0: number, p1: number, r: number, col: V3, m: number, k = 14) => {
    for (const s of [-1, 1])
      for (let j = 0; j < k; j++) g.tube(pointQF(x, s * (p0 + ((p1 - p0) * j) / k)), pointQF(x, s * (p0 + ((p1 - p0) * (j + 1)) / k)), r, col, m);
  };
  for (let i = 0; i <= n; i++) {
    const x = XA + i * pas;
    arc(x, F0, Math.PI, i === n ? 0.09 : 0.06, i === n ? CUIVRE : ACAJOU, i === n ? LAITON : BOIS);
  }
  // Les lisses de laiton qui bordent la vitre, d'un bout à l'autre.
  for (const s of [-1, 1])
    for (const ph of [VITRE_BAS, VITRE_HAUT]) g.tube(pointQF(XA, s * ph), pointQF(XB, s * ph), 0.03);
  // Le plafond : trois poutres, des tuyaux de laiton, les lampes.
  for (const z of [-0.8, 0, 0.8]) {
    const y = C + QF.B * Math.sqrt(1 - (z / QF.A) ** 2) - 0.08;
    g.boite([XA, y - 0.1, z - 0.07], [XB, y + 0.05, z + 0.07], ACAJOU, BOIS);
  }
  g.tube([XA, 3.05, -1.15], [XB, 3.05, -1.15], 0.03);
  g.tube([XA, 3.05, 1.15], [XB, 3.05, 1.15], 0.03, [0.72, 0.38, 0.2]);
  for (const x of [-4.6, -1.4, 1.8]) g.lampe([x, 2.75, 0]);
  // La bulle de proue, comme un cockpit : du verre partout, des montants qui rayonnent du moyeu, un cercle.
  const nX = 12;
  const nPhi = 32;
  const XH = XB + LB * Math.sqrt(1 - 0.24 * 0.24);
  const xs = (j: number) => XB + ((XH - XB) * j) / nX;
  for (let j = 0; j < nX; j++)
    for (let k = 0; k < nPhi; k++) {
      const a = (k / nPhi) * Math.PI * 2;
      const b = ((k + 1) / nPhi) * Math.PI * 2;
      const P = [pointQF(xs(j), a), pointQF(xs(j + 1), a), pointQF(xs(j + 1), b), pointQF(xs(j), b)] as const;
      const m = pointQF((xs(j) + xs(j + 1)) / 2, (a + b) / 2);
      verre.quad(P[0], P[1], P[2], P[3], norm([(m[0] - XB) / (LB * LB), (m[1] - C) / (QF.B * QF.B), m[2] / (QF.A * QF.A)]), [0.6, 0.75, 0.8], VERRE);
    }
  // Le moyeu : un anneau de laiton autour du nez, et sa petite vitre ronde.
  const anneauQF = (x: number, r: number, col: V3, m: number) => {
    for (let k = 0; k < nPhi; k++) g.tube(pointQF(x, (k / nPhi) * Math.PI * 2), pointQF(x, ((k + 1) / nPhi) * Math.PI * 2), r, col, m);
  };
  anneauQF(XH, 0.07, CUIVRE, LAITON);
  {
    const k = 16;
    const nez: V3 = [XB + LB, C, 0];
    for (let i = 0; i < k; i++) verre.tri(nez, pointQF(XH, (i / k) * Math.PI * 2), pointQF(XH, ((i + 1) / k) * Math.PI * 2), X, [0.6, 0.75, 0.8], VERRE);
  }
  // Les huit montants rayonnants (de la grande membrure au moyeu), et le cercle à mi-course.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    for (let j = 0; j < nX; j++) g.tube(pointQF(xs(j), a), pointQF(xs(j + 1), a), 0.05, NOYER, BOIS);
  }
  anneauQF(XB + LB * Math.sqrt(1 - 0.62 * 0.62), 0.04, CUIVRE, LAITON);
  // La rambarde du belvédère, au bord du plancher.
  {
    const nR = 10;
    let avant: V3 | undefined;
    for (let k = 0; k <= nR; k++) {
      const z = -wF + 0.1 + ((2 * wF - 0.2) * k) / nR;
      const x = XF - 0.12 - 0.25 * (z / wF) ** 2;
      const p: V3 = [x, 0.75, z];
      if (k % 2 === 0) g.tube([x, 0, z], p, 0.018);
      if (avant) g.tube(avant, p, 0.03);
      avant = p;
    }
  }
  // La poupe : une cloison bombée et son grand œil-de-bœuf, aux rayons de laiton.
  {
    const c: V3 = [XA, 1.7, 0];
    const R = 0.9;
    const k = 40;
    const bord = (ph: number): V3 => {
      // Du centre de l'œil, vers la coque ou le plancher : là où la cloison s'arrête.
      const dz = Math.sin(ph);
      const dy = Math.cos(ph);
      const a = (dz / QF.A) ** 2 + (dy / QF.B) ** 2;
      const b = 2 * ((c[1] - C) * dy) / (QF.B * QF.B);
      const cc = ((c[1] - C) / QF.B) ** 2 - 1;
      let t = (-b + Math.sqrt(b * b - 4 * a * cc)) / (2 * a);
      if (dy < 0) t = Math.min(t, -c[1] / dy);
      return [XA, c[1] + dy * t, dz * t];
    };
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2;
      const b = ((i + 1) / k) * Math.PI * 2;
      const i0: V3 = [XA, c[1] + Math.cos(a) * R, Math.sin(a) * R];
      const i1: V3 = [XA, c[1] + Math.cos(b) * R, Math.sin(b) * R];
      g.quad(i0, bord(a), bord(b), i1, X, ACAJOU, BOIS);
      verre.tri(c, i0, i1, X, [0.6, 0.75, 0.8], VERRE);
    }
    g.anneau([XA + 0.03, c[1], 0], X, R, 0.06, CUIVRE, LAITON, 28);
    g.anneau([XA + 0.03, c[1], 0], X, 0.22, 0.04, CUIVRE, LAITON, 14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.tube([XA + 0.03, c[1] + Math.cos(a) * 0.22, Math.sin(a) * 0.22], [XA + 0.03, c[1] + Math.cos(a) * R, Math.sin(a) * R], 0.022);
    }
  }
  // La passerelle : la barre, le télégraphe, deux pupitres sous les vitres.
  g.boite([3.35, 0, -0.18], [3.65, 0.72, 0.18], ACAJOU, BOIS);
  g.roue([3.5, 0.95, 0], MX, 0.34);
  g.cyl([2.9, 0, 1.0], [2.9, 1.0, 1.0], 0.07, CUIVRE, LAITON, 10);
  g.boule([2.9, 1.12, 1.0], 0.16, CUIVRE, LAITON);
  g.console([3.2, 0, -1.85], Math.PI / 2, 1.4, 3);
  g.console([3.2, 0, 1.85], -Math.PI / 2, 1.4, 3);
  // Le belvédère : deux fauteuils face à la bulle, pour rester là à regarder.
  g.fauteuil([4.75, 0, -0.62], -0.12, CUIR_ROUGE);
  g.fauteuil([4.75, 0, 0.62], 0.12, CUIR_ROUGE);
  g.table([4.35, 0, 0], 0.22, 0.55);
  // Le salon : des fauteuils tournés vers les vitres, la table des cartes.
  for (const x of [-2.2, 0.6]) {
    g.fauteuil([x, 0, -1.25], -Math.PI / 2 + 0.35);
    g.fauteuil([x, 0, 1.25], Math.PI / 2 - 0.35);
  }
  g.table([-0.8, 0, 0], 0.55);
  g.boite([-1.1, 0.76, -0.3], [-0.5, 0.765, 0.3], IVOIRE, CADRAN);
  // Le fumoir : la banquette de cuir sous l'œil-de-bœuf, un bar.
  g.boite([XA + 0.05, 0, -1.6], [XA + 0.7, 0.45, 1.6], CUIR_ROUGE, CUIR);
  g.boite([-4.6, 0, 1.3], [-3.6, 1.05, 1.75], ACAJOU, BOIS);
  g.boite([-4.65, 1.05, 1.25], [-3.55, 1.1, 1.8], CUIVRE, LAITON);
  g.table([-4.9, 0, -0.8], 0.4, 0.6);
  // Au-dessus des vitres : le ventre de l'enveloppe (sa toile rapiécée, ses membrures de laiton), et les haubans
  // qui pendent la gondole. Le même fuseau que dehors (aerien.ts), vu d'en dessous.
  const ORX = 20;
  const ORY = 14.7;
  const rayon = (xv: number) => {
    const u = xv / 46;
    return Math.abs(u) >= 1 ? 0 : 11.5 * Math.pow(1 - u * u, 0.55) * (1 + 0.06 * u);
  };
  const env = (x: number, a: number): V3 => [x, Math.cos(a) * rayon(x + ORX) + ORY, Math.sin(a) * rayon(x + ORX)];
  const nE = 16;
  const nA = 12;
  for (let i = 0; i < nE; i++)
    for (let k = 0; k < nA; k++) {
      const x0 = -16 + (34 * i) / nE;
      const x1 = -16 + (34 * (i + 1)) / nE;
      const a0 = Math.PI - 1.2 + (2.4 * k) / nA;
      const a1 = Math.PI - 1.2 + (2.4 * (k + 1)) / nA;
      const col: V3 = k % 3 === 0 ? [0.8, 0.6, 0.24] : (i * 7 + k * 3) % 11 === 0 ? [0.48, 0.34, 0.22] : k % 2 ? [0.7, 0.58, 0.4] : [0.76, 0.64, 0.45];
      const c = env((x0 + x1) / 2, (a0 + a1) / 2);
      g.quad(env(x0, a0), env(x1, a0), env(x1, a1), env(x0, a1), norm([0, c[1] - ORY, c[2]]), col, k % 3 === 0 ? LAITON : TISSU);
    }
  for (const x of [-5.2, -1.2, 2.8])
    for (const z of [-1.1, 1.1]) g.tube([x, 3.1, z], [x + 0.6, env(x + 0.6, Math.PI + z * 0.15)[1], z * 1.6], 0.02, [0.55, 0.45, 0.32], FER);
}

// ---------------------------------------------------------------- La passerelle d'un vaisseau

function passerelle(g: Geo) {
  const R = 4.4;
  const H = 3.1;
  const n = 10;
  // Le sol (un parquet en rond), le plafond à caissons.
  g.plancher(-R, R, -R, R, 0, CHENE, 0.2);
  g.boite([-R, H, -R], [R, H + 0.08, R], NOYER, BOIS);
  for (let k = -3; k <= 3; k++) {
    g.boite([k * 1.2 - 0.06, H - 0.18, -R], [k * 1.2 + 0.06, H, R], ACAJOU, BOIS);
    g.boite([-R, H - 0.18, k * 1.2 - 0.06], [R, H, k * 1.2 + 0.06], ACAJOU, BOIS);
  }
  // Les cloisons, en décagone : la grande verrière à l'avant, des hublots aux postes de bord, la porte à l'arrière.
  for (let k = 0; k < n; k++) {
    const a0 = ((k - 0.5) / n) * Math.PI * 2;
    const a1 = ((k + 0.5) / n) * Math.PI * 2;
    const p0: V3 = [Math.cos(a0) * R, 0, Math.sin(a0) * R];
    const p1: V3 = [Math.cos(a1) * R, 0, Math.sin(a1) * R];
    const l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    const u: V3 = [(p1[0] - p0[0]) / l, 0, (p1[2] - p0[2]) / l];
    const trous: [number, number, number, number][] =
      k === 0 || k === 1 || k === n - 1 ? [[0.1, l - 0.1, 0.6, 2.8]] : k === 5 ? [[l / 2 - 0.6, l / 2 + 0.6, 0, 2.3]] : [[l / 2 - 0.45, l / 2 + 0.45, 1.3, 2.2]];
    g.mur(p0, u, l, H, trous, ACAJOU, BOIS, 0.12);
    if (k === 0 || k === 1 || k === n - 1) g.meneaux(p0, u, 0.1, l - 0.1, 0.6, 2.8, 3);
    if (k !== 0 && k !== 1 && k !== n - 1 && k !== 5) {
      // Un poste : une console sous le hublot.
      const a = (k / n) * Math.PI * 2;
      g.console([Math.cos(a) * (R - 0.5), 0, Math.sin(a) * (R - 0.5)], a + Math.PI, 1.3, 3);
      g.anneau([Math.cos(a) * (R - 0.08), 1.75, Math.sin(a) * (R - 0.08)], [Math.cos(a), 0, Math.sin(a)], 0.5, 0.04, CUIVRE, LAITON, 18);
    }
  }
  // La barre devant la verrière, le fauteuil du capitaine sur son estrade, les lampes, le grand tuyau d'orgue.
  g.boite([3.2, 0, -0.25], [3.5, 0.95, 0.25], NOYER, BOIS);
  g.roue([3.4, 1.25, 0], MX, 0.38);
  g.console([3.6, 0, -1.4], Math.PI, 1.2, 3);
  g.console([3.6, 0, 1.4], Math.PI, 1.2, 3);
  g.cyl([-1.6, 0, 0], [-1.6, 0.2, 0], 1.1, NOYER, BOIS, 16);
  g.anneau([-1.6, 0.2, 0], [0, 1, 0], 1.1, 0.03, CUIVRE, LAITON, 20);
  g.fauteuil([-1.6, 0.2, 0], 0, CUIR_ROUGE, 0.7);
  g.boite([-1.7, 0.2 + 1.04, -0.38], [-1.8, 0.2 + 1.2, 0.38], CUIVRE, LAITON);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    g.lampe([Math.cos(a) * 2.6, H - 0.4, Math.sin(a) * 2.6], 0.11);
  }
  g.anneau([0, H - 0.05, 0], [0, 1, 0], 2.6, 0.04, CUIVRE, LAITON, 24);
  // L'escalier vers l'observatoire.
  g.colimacon([-3.4, 0, 2.3], 3.2, 0.8, Math.PI);
  // L'observatoire : un balcon rond sous une coupole de laiton (ouverte entre les côtes).
  const Y = 3.2;
  const C: V3 = [-4.6, Y, 0];
  g.cyl([C[0], Y - 0.08, 0], [C[0], Y, 0], 2.4, CHENE, BOIS, 20);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    g.cyl([C[0] + Math.cos(a) * 2.3, Y, Math.sin(a) * 2.3], [C[0] + Math.cos(a) * 2.3, Y + 1.0, Math.sin(a) * 2.3], 0.025, CUIVRE, LAITON, 5, false);
  }
  g.anneau([C[0], Y + 1.0, 0], [0, 1, 0], 2.3, 0.035, CUIVRE, LAITON, 24);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    let p: V3 = [C[0] + Math.cos(a) * 2.4, Y, Math.sin(a) * 2.4];
    for (let i = 1; i <= 8; i++) {
      const th = (i / 8) * (Math.PI / 2);
      const q: V3 = [C[0] + Math.cos(a) * 2.4 * Math.cos(th), Y + 2.4 * Math.sin(th), Math.sin(a) * 2.4 * Math.cos(th)];
      g.tube(p, q, 0.04);
      p = q;
    }
  }
  g.anneau([C[0], Y + 1.2, 0], [0, 1, 0], 2.0, 0.03, CUIVRE, LAITON, 24);
  // Une lunette astronomique de laiton sur son pied.
  g.cyl([C[0] + 1.0, Y, 0.6], [C[0] + 1.0, Y + 1.1, 0.6], 0.04, NOYER, BOIS, 6);
  g.cyl([C[0] + 0.7, Y + 1.0, 0.6], [C[0] + 1.6, Y + 1.5, 0.6], 0.07, CUIVRE, LAITON, 10, true, 0.1);
}

/** Les triangles d'un intérieur. */
export function geometrie(type: TypeInterieur): Float32Array {
  const g = new Geo();
  if (type === 'dirigeable') gondole(g);
  else if (type === 'questafiere') questafiere(g, new Geo());
  else if (type === 'montgolfiere') nacelle(g);
  else if (type === 'avion') avion(g);
  else if (type === 'navire') navire(g);
  else passerelle(g);
  return new Float32Array(g.v);
}

/** 6.93 : les vitres d'un intérieur (le Questafière seul en a ; ailleurs, de simples ouvertures). */
export function geometrieVerre(type: TypeInterieur): Float32Array {
  const verre = new Geo();
  if (type === 'questafiere') questafiere(new Geo(), verre);
  return new Float32Array(verre.v);
}

// ---------------------------------------------------------------- Le dessin

const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aMat;
uniform mat4 uVP;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying float vMat;
void main() { vPos = aPos; vNor = aNor; vCol = aCol; vMat = aMat; gl_Position = uVP * vec4(aPos, 1.0); }`;

const FS = `
precision mediump float;
varying vec3 vPos; varying vec3 vNor; varying vec3 vCol; varying float vMat;
uniform vec3 uSoleil; uniform vec3 uCoulSoleil; uniform vec3 uCiel; uniform vec3 uOeil;
uniform float uNuit; uniform float uT; uniform vec3 uTeinteLampes;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float bruit(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 n = normalize(vNor);
  vec3 v = normalize(uOeil - vPos);
  if (dot(n, v) < 0.0) n = -n;
  int m = int(vMat + 0.5);
  vec3 c = vCol;
  float spec = 0.0; float brillance = 16.0; float env = 0.0;
  if (m == 0) {
    // Le bois : un fil qui court, des cernes, un vernis.
    vec2 q = abs(n.y) > 0.6 ? vPos.xz : (abs(n.x) > 0.6 ? vPos.zy : vPos.xy);
    float fil = bruit(vec2(q.x * 1.5, q.y * 22.0)) * 0.6 + bruit(vec2(q.x * 0.4, q.y * 6.0)) * 0.4;
    float cerne = smoothstep(0.35, 0.65, fract(fil * 5.0 + q.x * 0.3));
    c *= 0.78 + 0.3 * cerne;
    spec = 0.18; brillance = 24.0;
  } else if (m == 1) {
    // Le laiton : chaud, brillant, qui reflète la pièce.
    spec = 1.1; brillance = 40.0; env = 0.45;
  } else if (m == 2) {
    // Le cuir capitonné : des boutons, des plis, un peu de lustre.
    vec2 q = abs(n.y) > 0.6 ? vPos.xz : (abs(n.x) > 0.6 ? vPos.zy : vPos.xy);
    vec2 g = fract(q * 6.0) - 0.5;
    float bouton = smoothstep(0.08, 0.0, length(g));
    float pli = 1.0 - 0.25 * smoothstep(0.1, 0.5, length(g));
    c *= pli * (1.0 - 0.5 * bouton) * (0.9 + 0.15 * bruit(q * 40.0));
    spec = 0.25; brillance = 10.0;
  } else if (m == 3) {
    c *= 0.9 + 0.12 * bruit(vPos.xz * 30.0 + vPos.y * 30.0);
  } else if (m == 4) {
    spec = 0.35; brillance = 20.0;
  } else if (m == 5) {
    // L'osier tressé.
    vec2 q = abs(n.y) > 0.6 ? vPos.xz : (abs(n.x) > 0.6 ? vPos.zy : vPos.xy);
    float rang = sin(q.y * 38.0 + sin(q.x * 38.0) * 1.4);
    float brin = 0.5 + 0.5 * sin(q.x * 38.0);
    c *= 0.68 + 0.22 * smoothstep(-0.6, 0.6, rang) + 0.12 * brin;
  } else if (m == 6) {
    // Une lampe, une flamme : elle brille d'elle-même, et vacille.
    float vac = 0.85 + 0.15 * sin(uT * 9.0 + vPos.x * 3.0) * sin(uT * 5.3 + vPos.z * 2.0);
    gl_FragColor = vec4(c * (1.1 + uNuit * 0.4) * vac, 1.0);
    return;
  } else if (m == 8) {
    // 6.93 : le verre. Presque rien de face, un reflet du ciel sur les courbes, l'éclat du soleil ; la nuit,
    // les lampes de la pièce s'y mirent.
    float fr = pow(1.0 - abs(dot(n, v)), 3.0);
    vec3 ls = normalize(uSoleil);
    float sp = pow(max(dot(reflect(-ls, n), v), 0.0), 80.0) * (1.0 - uNuit);
    vec3 refl = mix(uCiel, uTeinteLampes * 0.5, uNuit * 0.8);
    float a = min(0.55, 0.04 + 0.3 * fr + uNuit * 0.05);
    vec3 cv = refl * a + uCoulSoleil * sp * 0.8;
    gl_FragColor = vec4(cv, max(a, max(cv.r, max(cv.g, cv.b))));
    return;
  } else if (m == 7) {
    // Un cadran : de l'ivoire, des graduations.
    float a = atan(vPos.z, vPos.y);
    c *= 0.9 + 0.1 * step(0.5, fract(a * 6.0));
  }
  vec3 l = normalize(uSoleil);
  float jour = 1.0 - uNuit;
  float diffus = max(dot(n, l), 0.0) * jour * 0.75;
  // La lumière de la pièce : le jour qui entre par les fenêtres (le ciel) et les lampes, chaudes, plus fortes la nuit.
  vec3 lampes = uTeinteLampes * (0.28 + uNuit * 0.35);
  vec3 ambiant = uCiel * (0.35 * jour + 0.04) * (0.6 + 0.4 * n.y * 0.5 + 0.2) + lampes;
  vec3 col = c * (ambiant + uCoulSoleil * diffus);
  vec3 r = reflect(-l, n);
  col += uCoulSoleil * spec * pow(max(dot(r, v), 0.0), brillance) * jour;
  // Le laiton reflète les lampes de la pièce (un reflet chaud, qui dépend du regard).
  col += c * env * (0.4 + 0.6 * pow(1.0 - max(dot(n, v), 0.0), 2.0)) * vec3(1.0, 0.85, 0.6);
  col += c * spec * 0.25 * pow(max(dot(reflect(-v, n), vec3(0.0, 1.0, 0.0)), 0.0), 6.0) * lampes;
  gl_FragColor = vec4(col, 1.0);
}`;

export interface RegardInterieur {
  /** Où sont nos yeux (repère du véhicule), et vers où l'on regarde (unitaire). */
  oeil: V3;
  dir: V3;
  /** L'angle de vue vertical (radians). */
  champ: number;
}

export interface LumiereInterieure {
  /** Le soleil, dans le repère du véhicule. */
  soleil: V3;
  coulSoleil: V3;
  ciel: V3;
  nuit: number;
  t: number;
  /** 6.98 : la couleur des lampes de la pièce (chaude par défaut ; plus froide dans un vaisseau importé). */
  lampes?: V3;
}

export interface MoteurInterieur {
  dessiner(r: RegardInterieur, l: LumiereInterieure, L: number, H: number): void;
  detruire(): void;
}

function perspective(fov: number, asp: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}
function mult(a: Float32Array, b: Float32Array): Float32Array {
  const o = new Float32Array(16);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) o[j * 4 + i] = a[i]! * b[j * 4]! + a[4 + i]! * b[j * 4 + 1]! + a[8 + i]! * b[j * 4 + 2]! + a[12 + i]! * b[j * 4 + 3]!;
  return o;
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** La matrice vue-projection d'un regard (le haut est toujours le haut). */
export function vueProjection(r: RegardInterieur, asp: number, pres = 0.05, loin = 200): Float32Array {
  const avant = norm(r.dir);
  const droite = norm(cr(avant, [0, 1, 0]));
  const haut = cr(droite, avant);
  const vue = new Float32Array([droite[0], haut[0], -avant[0], 0, droite[1], haut[1], -avant[1], 0, droite[2], haut[2], -avant[2], 0, -dot(droite, r.oeil), -dot(haut, r.oeil), dot(avant, r.oeil), 1]);
  return mult(perspective(r.champ, asp, pres, loin), vue);
}

/** Arme le moteur sur une toile transparente (qu'on pose sur la vue du dehors). */
/** 6.98 : la géométrie d'un intérieur importé (glTF : x babord-tribord inversé, y en haut, z la proue), dans notre
 * repère (x l'avant, y le haut, z tribord) : le métal des parois, les lumières qui brillent d'elles-mêmes, le verre. */
export function geometrieImportee(i: Interieur3D): { opaque: Float32Array; verre: Float32Array } {
  const g = new Geo();
  const v = new Geo();
  const P = (j: number): V3 => [i.p[j + 2]!, i.p[j + 1]!, -i.p[j]!];
  for (let t = 0; t < i.k.length; t++) {
    const a = P(t * 9), b = P(t * 9 + 3), c = P(t * 9 + 6);
    const n = norm(croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const col: V3 = [i.c[t * 3]! / 255, i.c[t * 3 + 1]! / 255, i.c[t * 3 + 2]! / 255];
    const k = i.k[t];
    if (k === 1) v.tri(a, b, c, n, col, VERRE);
    else g.tri(a, b, c, n, col, k === 2 ? LAMPE : FER);
  }
  return { opaque: new Float32Array(g.v), verre: new Float32Array(v.v) };
}
/** 6.98 : un point de vue importé, dans notre repère. */
export const vueVersRepere = (pos: V3): V3 => [pos[2], pos[1], -pos[0]];

export function armerInterieur(toile: HTMLCanvasElement, type: TypeInterieur, importe?: { opaque: Float32Array; verre: Float32Array }): MoteurInterieur | undefined {
  const gl = toile.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return undefined;
  const sh = (t: number, src: string) => {
    const s = gl.createShader(t)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(p);
  const donnees = importe?.opaque ?? geometrie(type);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, donnees, gl.STATIC_DRAW);
  const n = donnees.length / FLOTTANTS;
  // 6.93 : les vitres, à part (dessinées après, par transparence).
  const verre = importe?.verre ?? geometrieVerre(type);
  const bv = verre.length ? gl.createBuffer() : null;
  if (bv) {
    gl.bindBuffer(gl.ARRAY_BUFFER, bv);
    gl.bufferData(gl.ARRAY_BUFFER, verre, gl.STATIC_DRAW);
  }
  const nv = verre.length / FLOTTANTS;
  const U = (s: string) => gl.getUniformLocation(p, s);
  const attributs = () => {
    const st = FLOTTANTS * 4;
    for (const [nom, k, o] of [
      ['aPos', 3, 0],
      ['aNor', 3, 12],
      ['aCol', 3, 24],
      ['aMat', 1, 36],
    ] as const) {
      const a = gl.getAttribLocation(p, nom);
      if (a < 0) continue;
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, k, gl.FLOAT, false, st, o);
    }
  };
  return {
    dessiner(r, l, L, H) {
      if (toile.width !== L || toile.height !== H) {
        toile.width = L;
        toile.height = H;
      }
      gl.viewport(0, 0, L, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      attributs();
      gl.uniformMatrix4fv(U('uVP'), false, vueProjection(r, L / H));
      gl.uniform3fv(U('uSoleil'), l.soleil);
      gl.uniform3fv(U('uCoulSoleil'), l.coulSoleil);
      gl.uniform3fv(U('uCiel'), l.ciel);
      gl.uniform3fv(U('uOeil'), r.oeil);
      gl.uniform1f(U('uNuit'), l.nuit);
      gl.uniform3fv(U('uTeinteLampes'), l.lampes ?? [1, 0.72, 0.42]);
      gl.uniform1f(U('uT'), l.t);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.drawArrays(gl.TRIANGLES, 0, n);
      if (bv) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bv);
        attributs();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.drawArrays(gl.TRIANGLES, 0, nv);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    },
    detruire() {
      gl.deleteBuffer(b);
      if (bv) gl.deleteBuffer(bv);
      gl.deleteProgram(p);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
