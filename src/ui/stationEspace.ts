// 6.91 : la station de stationnement, un dessin original (en hommage aux grandes stations du cinéma et des dessins
// animés de notre enfance) : une grande roue habitée qui tourne lentement autour de son moyeu, ses rayons, ses
// fenêtres allumées ; un axe avec ses panneaux solaires et son antenne ; un long mât d'amarrage, balisé de feux,
// terminé par l'anneau du port. En mètres, au format des maillages de l'espace (position, normale, couleur, lueur).

type V3 = [number, number, number];

class Maille {
  v: number[] = [];
  tri(a: V3, b: V3, c: V3, col: V3, lueur = 0, n?: V3) {
    let nn = n;
    if (!nn) {
      const u: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w: V3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const x: V3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...x) || 1;
      nn = [x[0] / l, x[1] / l, x[2] / l];
    }
    for (const p of [a, b, c]) this.v.push(...p, ...nn, ...col, lueur);
  }
  quad(a: V3, b: V3, c: V3, d: V3, col: V3, lueur = 0) {
    this.tri(a, b, c, col, lueur);
    this.tri(a, c, d, col, lueur);
  }
  cyl(a: V3, b: V3, r: number, col: V3, seg = 10, lueur = 0) {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = Math.hypot(...d);
    const z: V3 = [d[0] / L, d[1] / L, d[2] / L];
    const t: V3 = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const xr: V3 = [z[1] * t[2] - z[2] * t[1], z[2] * t[0] - z[0] * t[2], z[0] * t[1] - z[1] * t[0]];
    const lx = Math.hypot(...xr);
    const x: V3 = [xr[0] / lx, xr[1] / lx, xr[2] / lx];
    const y: V3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const p = (o: V3, k: number): V3 => {
      const an = (k / seg) * Math.PI * 2;
      return [o[0] + (x[0] * Math.cos(an) + y[0] * Math.sin(an)) * r, o[1] + (x[1] * Math.cos(an) + y[1] * Math.sin(an)) * r, o[2] + (x[2] * Math.cos(an) + y[2] * Math.sin(an)) * r];
    };
    for (let k = 0; k < seg; k++) {
      this.quad(p(a, k), p(b, k), p(b, k + 1), p(a, k + 1), col, lueur);
      this.tri(a, p(a, k + 1), p(a, k), col, lueur);
      this.tri(b, p(b, k), p(b, k + 1), col, lueur);
    }
  }
  sphere(c: V3, r: number, col: V3, seg = 14) {
    const P = (i: number, j: number): V3 => {
      const ph = (i / seg) * Math.PI;
      const th = (j / seg) * Math.PI * 2;
      return [c[0] + Math.sin(ph) * Math.cos(th) * r, c[1] + Math.cos(ph) * r, c[2] + Math.sin(ph) * Math.sin(th) * r];
    };
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col);
  }
  /** Un tore horizontal (autour de l'axe y) ; `couleur(u, v)` donne la couleur et la lueur de chaque facette. */
  tore(R: number, r: number, su: number, sv: number, couleur: (u: number, v: number) => [V3, number], y = 0) {
    const P = (u: number, v: number): V3 => {
      const a = (u / su) * Math.PI * 2;
      const b = (v / sv) * Math.PI * 2;
      const rr = R + Math.cos(b) * r;
      return [Math.cos(a) * rr, y + Math.sin(b) * r, Math.sin(a) * rr];
    };
    for (let u = 0; u < su; u++)
      for (let v = 0; v < sv; v++) {
        const [col, l] = couleur(u, v);
        this.quad(P(u, v), P(u + 1, v), P(u + 1, v + 1), P(u, v + 1), col, l);
      }
  }
  boite(c: V3, d: V3, col: V3, lueur = 0) {
    const [x, y, z] = c;
    const [a, b, e] = [d[0] / 2, d[1] / 2, d[2] / 2];
    const s: V3[] = [
      [x - a, y - b, z - e],
      [x + a, y - b, z - e],
      [x + a, y + b, z - e],
      [x - a, y + b, z - e],
      [x - a, y - b, z + e],
      [x + a, y - b, z + e],
      [x + a, y + b, z + e],
      [x - a, y + b, z + e],
    ];
    const f = (i: number, j: number, k: number, l: number) => this.quad(s[i]!, s[j]!, s[k]!, s[l]!, col, lueur);
    f(0, 3, 2, 1);
    f(4, 5, 6, 7);
    f(0, 4, 7, 3);
    f(1, 2, 6, 5);
    f(3, 7, 6, 2);
    f(0, 1, 5, 4);
  }
}

const BLANC: V3 = [0.82, 0.83, 0.86];
const GRIS: V3 = [0.52, 0.54, 0.58];
const SOMBRE: V3 = [0.28, 0.29, 0.33];
const FENETRE: V3 = [1, 0.86, 0.55];
const PANNEAU: V3 = [0.12, 0.2, 0.42];
const ROUGE: V3 = [1, 0.25, 0.2];
const VERT: V3 = [0.3, 1, 0.45];

/** La grande roue et ses rayons (la partie qui tourne). */
export function construireRoue(): Float32Array {
  const m = new Maille();
  const R = 600;
  m.tore(R, 62, 72, 10, (u, v) => {
    // Une bande de fenêtres allumées sur le flanc extérieur, une fenêtre sur trois éteinte.
    const flanc = v === 0 || v === 9;
    if (flanc && u % 3 !== 1) return [FENETRE, 0.9];
    return [u % 6 === 0 ? GRIS : BLANC, 0];
  });
  // Les quatre rayons, en diagonale (le mât d'amarrage passe entre eux), et leurs cabines d'ascenseur.
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const d: V3 = [Math.cos(a), 0, Math.sin(a)];
    m.cyl([d[0] * 120, 0, d[2] * 120], [d[0] * (R - 50), 0, d[2] * (R - 50)], 18, GRIS, 8);
    m.boite([d[0] * 360, 0, d[2] * 360], [44, 44, 44], SOMBRE);
  }
  return new Float32Array(m.v);
}

/** Le moyeu, l'axe, les panneaux solaires, l'antenne, le mât d'amarrage et son port (la partie fixe). */
export function construireMoyeu(): Float32Array {
  const m = new Maille();
  m.sphere([0, 0, 0], 125, BLANC);
  // Une couronne de hublots autour du moyeu.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    m.boite([Math.cos(a) * 124, 0, Math.sin(a) * 124], [14, 10, 14], FENETRE, 0.9);
  }
  // L'axe, haut et bas.
  m.cyl([0, -420, 0], [0, 420, 0], 38, GRIS, 10);
  m.cyl([0, 420, 0], [0, 470, 0], 60, SOMBRE, 10);
  m.cyl([0, -420, 0], [0, -470, 0], 60, SOMBRE, 10);
  // Les panneaux solaires, en croix, en haut et en bas.
  for (const y of [-330, 330])
    for (const s of [-1, 1]) {
      m.cyl([0, y, s * 40], [0, y, s * 140], 8, GRIS, 6);
      for (let i = 0; i < 4; i++) m.boite([0, y, s * (180 + i * 115)], [190, 3, 105], PANNEAU, 0.08);
    }
  // L'antenne, au sommet : un mât et une coupole.
  m.cyl([0, 470, 0], [0, 560, 0], 6, BLANC, 6);
  for (let k = 0; k < 12; k++) {
    const a0 = (k / 12) * Math.PI * 2;
    const a1 = ((k + 1) / 12) * Math.PI * 2;
    m.tri([0, 560, 0], [Math.cos(a1) * 70, 600, Math.sin(a1) * 70], [Math.cos(a0) * 70, 600, Math.sin(a0) * 70], BLANC);
  }
  m.boite([0, 565, 0], [10, 10, 10], ROUGE, 1);
  // Le mât d'amarrage, vers +x, balisé de feux verts ; au bout, l'anneau du port et ses feux.
  m.cyl([120, 0, 0], [1100, 0, 0], 26, GRIS, 10);
  for (let x = 200; x <= 1060; x += 86) {
    m.boite([x, 30, 0], [8, 8, 8], VERT, 1);
    m.boite([x, -30, 0], [8, 8, 8], VERT, 1);
  }
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * Math.PI * 2;
    const a1 = ((k + 1) / 16) * Math.PI * 2;
    const p = (a: number, r: number, x: number): V3 => [x, Math.cos(a) * r, Math.sin(a) * r];
    m.quad(p(a0, 70, 1100), p(a1, 70, 1100), p(a1, 70, 1150), p(a0, 70, 1150), BLANC);
    m.quad(p(a0, 70, 1150), p(a1, 70, 1150), p(a1, 40, 1150), p(a0, 40, 1150), GRIS);
    if (k % 4 === 0) m.boite(p(a0, 76, 1150), [10, 10, 10], FENETRE, 1);
  }
  return new Float32Array(m.v);
}
