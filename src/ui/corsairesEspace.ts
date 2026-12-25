// 6.78 : deux corsaires de l'espace, en hommage au grand mangaka des pirates des étoiles. Deux dessins à nous, dans
// cet esprit-là : des navires de haute mer lancés entre les astres.
// Le Quest of the Stars : une longue coque de vaisseau à quille, un château arrière haut comme un donjon aux fenêtres
// d'ambre, une flèche, deux ailes rabattues filetées de rouge sang, un éperon sous la proue, trois tuyères qui
// brûlent orange. Le Quest of Shadows : un grand croiseur noir en coin, pont plat, tourelles, la tour de passerelle
// à l'arrière, une dérive sous la quille, et les quatre tuyères carrées de Questaria qui brûlent rouge.
// Au format de la Nef (sommet : position, normale, couleur, lueur, rotation) : x à droite, y en haut, z vers la proue.
import type { ModeleVaisseau } from './nef';

type V3 = [number, number, number];

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

class Faces {
  s: number[] = [];
  tri(a: V3, b: V3, c: V3, coul: V3, feu = 0) {
    const n = unite(croix(moins(b, a), moins(c, a)));
    for (const p of [a, b, c]) this.s.push(...p, ...n, ...coul, feu, 0);
  }
  /** Les deux faces (on ne sait pas toujours de quel côté on la regarde). */
  tri2(a: V3, b: V3, c: V3, coul: V3, feu = 0) {
    this.tri(a, b, c, coul, feu);
    this.tri(a, c, b, coul, feu);
  }
  quad(a: V3, b: V3, c: V3, d: V3, coul: V3, feu = 0) {
    this.tri(a, b, c, coul, feu);
    this.tri(a, c, d, coul, feu);
  }
  quad2(a: V3, b: V3, c: V3, d: V3, coul: V3, feu = 0) {
    this.quad(a, b, c, d, coul, feu);
    this.quad(a, d, c, b, coul, feu);
  }
  boite(min: V3, max: V3, coul: V3, feu = 0) {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], coul, feu);
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], coul, feu);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], coul, feu);
    this.quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], coul, feu);
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], coul, feu);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], coul, feu);
  }
  /** Une coque, coupe après coupe : `coupe(z)` donne le demi-profil (x ≥ 0) du haut vers la quille. */
  coque(zs: number[], coupe: (z: number) => [number, number][], coul: (z: number, j: number) => V3) {
    for (let k = 0; k < zs.length - 1; k++) {
      const p = coupe(zs[k]!);
      const q = coupe(zs[k + 1]!);
      for (let j = 0; j < p.length - 1; j++)
        for (const sx of [1, -1]) {
          const a: V3 = [p[j]![0] * sx, p[j]![1], zs[k]!];
          const b: V3 = [q[j]![0] * sx, q[j]![1], zs[k + 1]!];
          const c: V3 = [q[j + 1]![0] * sx, q[j + 1]![1], zs[k + 1]!];
          const d: V3 = [p[j + 1]![0] * sx, p[j + 1]![1], zs[k]!];
          if (sx > 0) this.quad(a, d, c, b, coul(zs[k]!, j));
          else this.quad(a, b, c, d, coul(zs[k]!, j));
        }
      // Le pont : entre les deux bords hauts.
      const a: V3 = [-p[0]![0], p[0]![1], zs[k]!];
      const b: V3 = [p[0]![0], p[0]![1], zs[k]!];
      const c: V3 = [q[0]![0], q[0]![1], zs[k + 1]!];
      const d: V3 = [-q[0]![0], q[0]![1], zs[k + 1]!];
      this.quad(a, b, c, d, coul(zs[k]!, -1));
    }
    // Le tableau arrière, fermé.
    const z0 = zs[0]!;
    const p = coupe(z0);
    for (let j = 0; j < p.length - 1; j++) this.quad([p[j]![0], p[j]![1], z0], [-p[j]![0], p[j]![1], z0], [-p[j + 1]![0], p[j + 1]![1], z0], [p[j + 1]![0], p[j + 1]![1], z0], coul(z0, j));
  }
  /** Une tuyère ronde (octogone) qui regarde vers l'arrière, en z, son cœur qui brûle. */
  tuyere(x: number, y: number, z: number, r: number, cadre: V3, coeur: V3) {
    const P = (k: number, rr: number, dz: number): V3 => [x + Math.cos((k / 8) * Math.PI * 2) * rr, y + Math.sin((k / 8) * Math.PI * 2) * rr, z + dz];
    for (let k = 0; k < 8; k++) {
      this.quad(P(k, r, 3), P(k + 1, r, 3), P(k + 1, r * 1.12, -0.6), P(k, r * 1.12, -0.6), cadre);
      this.quad(P(k, r * 1.12, -0.6), P(k + 1, r * 1.12, -0.6), P(k + 1, r * 0.8, -0.6), P(k, r * 0.8, -0.6), [0.12, 0.12, 0.14]);
      this.tri([x, y, z - 0.4], P(k + 1, r * 0.8, -0.5), P(k, r * 0.8, -0.5), coeur, 1.25);
    }
  }
  /** Les quatre carrés de Questaria, sur un flanc (x = côté), autour de (y, z). */
  carres(x: number, y: number, z: number, k: number, coul: V3) {
    const sx = Math.sign(x);
    for (const [dy, dz] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ] as const) {
      const y0 = y + dy * k * 1.15;
      const z0 = z + dz * k * 1.15;
      const q: V3[] = [
        [x + sx * 0.02, y0, z0],
        [x + sx * 0.02, y0, z0 + k],
        [x + sx * 0.02, y0 + k, z0 + k],
        [x + sx * 0.02, y0 + k, z0],
      ];
      if (sx > 0) this.quad(q[0]!, q[3]!, q[2]!, q[1]!, coul, 0.3);
      else this.quad(q[0]!, q[1]!, q[2]!, q[3]!, coul, 0.3);
    }
  }
}

const pas = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

// ---------------------------------------------------------------- le Quest of the Stars

const ACIER: V3 = [0.34, 0.37, 0.4];
const ACIER2: V3 = [0.27, 0.3, 0.33];
const SOMBRE: V3 = [0.15, 0.16, 0.18];
const SANG: V3 = [0.5, 0.07, 0.07];
const AMBRE: V3 = [1, 0.74, 0.34];
const ORANGE: V3 = [1, 0.62, 0.25];
const ROUGE_Q: V3 = [0.86, 0.1, 0.08];

const POUPE_E = -28;
const PROUE_E = 30;
/** Les tuyères du Quest of the Stars : (x, y), à la poupe. */
const TUYERES_ETOILES: [number, number, number][] = [
  [0, -0.4, 2],
  [-3.6, -2.6, 1.5],
  [3.6, -2.6, 1.5],
];

export function construireQuestOfTheStars(): Float32Array {
  const f = new Faces();
  // La coque : large au milieu, fine à la proue ; la quille en V.
  const largeur = (z: number) => {
    const t = (z - POUPE_E) / (PROUE_E - POUPE_E);
    return Math.max(0.15, 5.2 * (t < 0.55 ? 0.86 + 0.14 * Math.sin((t / 0.55) * (Math.PI / 2)) : Math.pow(Math.cos(((t - 0.55) / 0.45) * (Math.PI / 2)), 0.8)));
  };
  const pont = (z: number) => 2 + Math.max(0, z - 18) * 0.12;
  const coupe = (z: number): [number, number][] => {
    const w = largeur(z);
    const y = pont(z);
    return [
      [w * 0.86, y],
      [w, y - 1.4],
      [w * 0.86, -2.2],
      [w * 0.42, -4.4],
      [0, -5.4 + Math.max(0, z - 20) * 0.25],
    ];
  };
  f.coque(pas(POUPE_E, PROUE_E, 29), coupe, (z, j) => (j === -1 ? ACIER2 : j === 0 ? (Math.floor(z / 3) % 2 ? ACIER : ACIER2) : j === 1 ? SANG : j === 2 ? ACIER2 : SOMBRE));
  // La proue se ferme sur une pointe ; dessous, l'éperon, une lame qui file vers l'avant.
  const pr = coupe(PROUE_E);
  const pointe: V3 = [0, pont(PROUE_E) - 0.6, PROUE_E + 2];
  for (let j = 0; j < pr.length - 1; j++) for (const sx of [1, -1]) f.tri2([pr[j]![0] * sx, pr[j]![1], PROUE_E], [pr[j + 1]![0] * sx, pr[j + 1]![1], PROUE_E], pointe, ACIER);
  for (const sx of [1, -1]) {
    f.tri2([0, -1.6, PROUE_E - 4], [0, -4.6, PROUE_E - 6], [0, -2.6, PROUE_E + 9], SOMBRE);
    f.tri2([sx * 0.4, -2.2, PROUE_E - 3], [0, -1.6, PROUE_E - 4], [0, -2.6, PROUE_E + 9], ACIER2);
  }
  // Le château arrière : haut comme un donjon, ses rangées de fenêtres d'ambre, sa passerelle vitrée de rouge.
  const c0 = POUPE_E + 0.3;
  const c1 = POUPE_E + 13;
  f.boite([-4.3, 2, c0], [4.3, 8, c1], ACIER);
  f.boite([-3.6, 8, c0 + 1], [3.6, 11.5, c1 - 1.5], ACIER2);
  f.boite([-2.6, 11.5, c0 + 2.5], [2.6, 13.4, c1 - 3.5], ACIER);
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < 6; k++)
      for (const sx of [1, -1]) {
        const z = c0 + 1.2 + k * 1.9;
        f.boite([sx * 4.3 - 0.06, 3 + r * 1.6, z], [sx * 4.3 + 0.06, 3.8 + r * 1.6, z + 0.9], AMBRE, 0.9);
      }
  for (let k = -3; k <= 3; k++) f.boite([k * 1.1 - 0.35, 3.4, c0 - 0.06], [k * 1.1 + 0.35, 6.6, c0 + 0.06], AMBRE, 0.9);
  // La grande baie de passerelle, vers l'avant, rougeoyante.
  f.quad([-3.4, 9, c1 - 1.45], [3.4, 9, c1 - 1.45], [3.4, 11, c1 - 1.45], [-3.4, 11, c1 - 1.45], [0.95, 0.25, 0.18], 0.9);
  // La flèche, et sa vergue.
  f.boite([-0.35, 13.4, c0 + 5], [0.35, 22, c0 + 5.7], SOMBRE);
  f.boite([-3.2, 19.6, c0 + 5.05], [3.2, 20, c0 + 5.65], SOMBRE);
  f.boite([-0.12, 22, c0 + 5.2], [0.12, 23.2, c0 + 5.5], [1, 0.3, 0.2], 1.1);
  // Les ailes : rabattues vers l'arrière, filetées de rouge sang au bord d'attaque.
  for (const sx of [1, -1]) {
    const r0: V3 = [sx * 4.6, 0, 8];
    const r1: V3 = [sx * 4.4, 0, -12];
    const b0: V3 = [sx * 17, -1.6, -18];
    const b1: V3 = [sx * 16, -1.8, -23];
    f.quad2(r0, r1, b1, b0, ACIER2);
    f.quad2(r0, b0, [b0[0], b0[1] + 0.45, b0[2] + 0.3], [r0[0], r0[1] + 0.45, r0[2] + 0.3], SANG);
    f.boite([b0[0] - sx * 0.2 - 0.3, -2.3, -24], [b0[0] - sx * 0.2 + 0.3, -1.2, -17], SOMBRE);
    f.boite([b0[0] - sx * 0.2 - 0.12, -1.6, -17.2], [b0[0] - sx * 0.2 + 0.12, -1.3, -16.9], sx > 0 ? [0.2, 1, 0.4] : [1, 0.2, 0.15], 1.2);
  }
  // La dérive sous la poupe.
  f.tri2([0, -4.6, POUPE_E + 12], [0, -4.6, POUPE_E + 2], [0, -10, POUPE_E - 1], ACIER2);
  // Les hublots le long des flancs, et nos quatre carrés à l'avant.
  for (let z = -12; z < 16; z += 2.2) for (const sx of [1, -1]) f.boite([sx * largeur(z) * 0.96 - 0.06, 0.2, z], [sx * largeur(z) * 0.96 + 0.06, 0.6, z + 0.8], AMBRE, 0.8);
  for (const sx of [1, -1]) f.carres(sx * largeur(18) * 0.99, -1.4, 17, 0.9, ROUGE_Q);
  // Le bloc des tuyères, et elles.
  f.boite([-5.6, -4.6, POUPE_E - 1], [5.6, 1.8, POUPE_E + 1.5], SOMBRE);
  for (const [x, y, r] of TUYERES_ETOILES) f.tuyere(x, y, POUPE_E - 1, r, ACIER, ORANGE);
  return new Float32Array(f.s);
}

export const SORTIES_ETOILES: V3[] = TUYERES_ETOILES.map(([x, y]) => [x, y, POUPE_E - 1.8]);

// ---------------------------------------------------------------- le Quest of Shadows

const NOIR: V3 = [0.09, 0.09, 0.11];
const NOIR2: V3 = [0.14, 0.14, 0.16];
const ARGENT: V3 = [0.48, 0.49, 0.53];
const BRAISE: V3 = [1, 0.26, 0.14];

const POUPE_O = -34;
const PROUE_O = 30;
const DEMI_T = 1.9;
/** Les quatre tuyères carrées du Quest of Shadows, en losange (nos quatre carrés, vus de dos). */
const TUYERES_OMBRES: [number, number][] = [
  [0, 3.4],
  [-4, -0.6],
  [4, -0.6],
  [0, -4.6],
];

export function construireQuestOfShadows(): Float32Array {
  const f = new Faces();
  const largeur = (z: number) => {
    const t = (z - POUPE_O) / (PROUE_O - POUPE_O);
    return Math.max(0.12, 7.2 * (t < 0.35 ? 1 : 1 - Math.pow((t - 0.35) / 0.65, 1.15)));
  };
  // Un coin : pont plat, flancs qui s'évasent jusqu'au bouchain, puis rentrent vers la quille.
  const coupe = (z: number): [number, number][] => {
    const w = largeur(z);
    return [
      [w * 0.72, 3.2],
      [w, 0],
      [w * 0.55, -3.2],
      [0, -4.4],
    ];
  };
  f.coque(pas(POUPE_O, PROUE_O, 32), coupe, (z, j) => (j === -1 ? (Math.floor((z + 40) / 4) % 2 ? NOIR2 : NOIR) : j === 0 ? NOIR2 : j === 1 ? NOIR : SOMBRE));
  const pr = coupe(PROUE_O);
  const pointe: V3 = [0, 0.4, PROUE_O + 3.5];
  for (let j = 0; j < pr.length - 1; j++) for (const sx of [1, -1]) f.tri2([pr[j]![0] * sx, pr[j]![1], PROUE_O], [pr[j + 1]![0] * sx, pr[j + 1]![1], PROUE_O], pointe, NOIR2);
  // Un filet d'argent tout au long du bouchain, et les feux rouges des flancs.
  for (let z = POUPE_O; z < PROUE_O - 2; z += 2) {
    for (const sx of [1, -1]) {
      const w0 = largeur(z);
      const w1 = largeur(z + 2);
      f.quad2([sx * w0 * 1.005, 0.12, z], [sx * w1 * 1.005, 0.12, z + 2], [sx * w1 * 1.005, -0.12, z + 2], [sx * w0 * 1.005, -0.12, z], ARGENT);
      if (Math.round(z) % 6 === 0) f.boite([sx * w0 * 0.86 - 0.08, 1.4, z], [sx * w0 * 0.86 + 0.08, 1.8, z + 0.6], BRAISE, 1);
    }
  }
  // La tour de passerelle, à l'arrière : étagée, sa bande de baies rouges.
  f.boite([-4.2, 3.2, -28], [4.2, 7, -14], NOIR2);
  f.boite([-3.2, 7, -26.5], [3.2, 10.5, -17], NOIR);
  f.boite([-2.2, 10.5, -25], [2.2, 13.2, -19], NOIR2);
  f.quad([-3.2, 8.4, -16.94], [3.2, 8.4, -16.94], [3.2, 9.6, -16.94], [-3.2, 9.6, -16.94], BRAISE, 1);
  for (const sx of [1, -1]) f.quad2([sx * 3.22, 8.4, -26], [sx * 3.22, 8.4, -17.5], [sx * 3.22, 9.2, -17.5], [sx * 3.22, 9.2, -26], BRAISE, 0.9);
  // Deux mâts d'antennes.
  f.boite([-0.2, 13.2, -23], [0.2, 19, -22.6], ARGENT);
  f.boite([1.1, 13.2, -21], [1.4, 16.5, -20.7], ARGENT);
  // La passerelle avant, basse.
  f.boite([-2.8, 3.2, 4], [2.8, 5, 12], NOIR2);
  f.quad([-2.6, 4.2, 12.06], [2.6, 4.2, 12.06], [2.6, 4.7, 12.06], [-2.6, 4.7, 12.06], BRAISE, 0.9);
  // Trois tourelles sur le pont, chacune ses deux canons.
  for (const z of [16, -4, -10]) {
    const avant = z > 0 ? 1 : z === -4 ? 1 : -1;
    f.boite([-1.6, 3.2, z - 1.6], [1.6, 4.4, z + 1.6], NOIR2);
    for (const sx of [-0.55, 0.55]) f.boite([sx - 0.18, 3.6, avant > 0 ? z + 1.4 : z - 6], [sx + 0.18, 3.95, avant > 0 ? z + 6 : z - 1.4], ARGENT);
  }
  // La grande dérive sous la quille.
  f.tri2([0, -4.2, 6], [0, -4.2, -26], [0, -11.5, -30], NOIR2);
  f.tri2([0, -4.25, 6], [0, -11.5, -30], [0, -11.2, -28.6], ARGENT);
  // Nos quatre carrés, près de la proue.
  for (const sx of [1, -1]) f.carres(sx * largeur(14) * 0.95, -1.8, 13, 0.9, ROUGE_Q);
  // Le bloc des tuyères : quatre carrés posés sur la pointe, qui brûlent rouge.
  f.boite([-7, -7.2, POUPE_O - 1], [7, 6, POUPE_O + 1.2], SOMBRE);
  for (const [x, y] of TUYERES_OMBRES) {
    const D = DEMI_T;
    const z = POUPE_O - 1;
    const c = (i: number, d: number, dz: number): V3 => [x + [0, d, 0, -d][i % 4]!, y + [d, 0, -d, 0][i % 4]!, z + dz];
    for (let i = 0; i < 4; i++) {
      f.quad(c(i, D, 0), c(i + 1, D, 0), c(i + 1, D, -1.4), c(i, D, -1.4), ARGENT);
      f.quad(c(i, D, -1.4), c(i + 1, D, -1.4), c(i + 1, D - 0.3, -1.4), c(i, D - 0.3, -1.4), SOMBRE);
    }
    f.quad(c(0, D - 0.3, -1.3), c(1, D - 0.3, -1.3), c(2, D - 0.3, -1.3), c(3, D - 0.3, -1.3), [1, 0.4, 0.22], 1.25);
  }
  return new Float32Array(f.s);
}

export const SORTIES_OMBRES: V3[] = TUYERES_OMBRES.map(([x, y]) => [x, y, POUPE_O - 2.4]);

let etoiles: ModeleVaisseau | undefined;
let ombres: ModeleVaisseau | undefined;
/** Le Quest of the Stars, prêt pour les cinématiques : de l'acier, des tuyères orange. */
export function modeleQuestOfTheStars(): ModeleVaisseau {
  etoiles ??= {
    faces: construireQuestOfTheStars(),
    sorties: SORTIES_ETOILES,
    soleil: [0.35, 0.7, 0.62],
    metal: 1,
    teinte: [1, 0.55, 0.2],
    coeur: [1, 0.85, 0.55],
    halo: 4.8,
    flamme: [
      [255, 240, 200],
      [255, 150, 60],
      [200, 60, 20],
    ],
  };
  return etoiles;
}
/** Le Quest of Shadows : du noir, des tuyères rouges. */
export function modeleQuestOfShadows(): ModeleVaisseau {
  ombres ??= {
    faces: construireQuestOfShadows(),
    sorties: SORTIES_OMBRES,
    soleil: [0.35, 0.7, 0.62],
    metal: 1,
    teinte: [1, 0.25, 0.15],
    coeur: [1, 0.7, 0.55],
    halo: 4.4,
    flamme: [
      [255, 220, 200],
      [255, 80, 40],
      [160, 20, 10],
    ],
  };
  return ombres;
}
