// 6.74 : l'USS Questerprise, le vaisseau du frère. Un dessin à nous : une grande soucoupe à l'avant, et derrière
// elle les quatre réacteurs carrés de Questaria — deux sur un bloc en haut, côte à côte, deux plus bas et plus
// écartés, au bout de leurs pylônes. Vus de dos, ils forment nos quatre carrés.
// Au format de la Nef (sommet : position, normale, couleur, lueur, rotation) : x à droite, y en haut,
// z vers la proue. Sans anneau.
import type { ModeleVaisseau } from './nef';

type V3 = [number, number, number];

const moins = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

const COQUE: V3 = [0.8, 0.81, 0.84];
const COQUE2: V3 = [0.72, 0.73, 0.77];
const GRIS: V3 = [0.46, 0.47, 0.52];
const SOMBRE: V3 = [0.24, 0.25, 0.29];
const CUIVRE: V3 = [0.78, 0.43, 0.18];
const BLEU: V3 = [0.36, 0.66, 1];
const HUBLOT: V3 = [1, 0.86, 0.6];
const ROUGE: V3 = [1, 0.2, 0.15];
const VERT: V3 = [0.2, 1, 0.4];

/** La soucoupe : son centre (z), sa hauteur, son rayon. */
const SOUCOUPE = { z: 20, y: 3, r: 22 };
/** Les réacteurs : deux en haut (sur le bloc), deux en bas (au bout des pylônes) ; centre (x, y) de leur sortie. */
export const REACTEURS_QUESTERPRISE: [number, number][] = [
  [-2.9, 6.6],
  [2.9, 6.6],
  [-11.5, -6],
  [11.5, -6],
];
const DEMI = 1.8;
const ARRIERE_HAUT = -30;
const ARRIERE_BAS = -32;

/** Les faces de l'USS Questerprise, au format de la Nef. */
export function construireQuesterprise(): Float32Array {
  const s: number[] = [];
  const tri = (a: V3, b: V3, c: V3, coul: V3, feu = 0) => {
    const n = unite(croix(moins(b, a), moins(c, a)));
    for (const p of [a, b, c]) s.push(...p, ...n, ...coul, feu, 0);
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, coul: V3, feu = 0) => {
    tri(a, b, c, coul, feu);
    tri(a, c, d, coul, feu);
  };
  /** Une boîte, de min à max (ses six faces). */
  const boite = (min: V3, max: V3, coul: V3, feu = 0) => {
    const [x0, y0, z0] = min;
    const [x1, y1, z1] = max;
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], coul, feu);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0], coul, feu);
    quad([x0, y0, z1], [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], coul, feu);
    quad([x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], coul, feu);
    quad([x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0], coul, feu);
    quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], coul, feu);
  };

  // --- La soucoupe : une lentille, un dôme de passerelle au sommet, un dôme de capteurs dessous.
  const { z: sz, y: sy, r: R } = SOUCOUPE;
  const profil: [number, number][] = [
    [0, 5.4], [2.4, 5.3], [3.4, 4.3], [5, 3.8], [9, 3.1], [15, 2.1], [19.5, 1.2], [R, 0.4], [R, -0.5], [20, -1.3], [14, -2.4], [7, -3.2], [3.6, -3.6], [2.2, -4.4], [0, -4.6],
  ];
  const N = 48;
  const pt = (k: number, j: number): V3 => {
    const a = (k / N) * 2 * Math.PI;
    const [r, y] = profil[j]!;
    return [Math.cos(a) * r, sy + y, sz + Math.sin(a) * r];
  };
  for (let k = 0; k < N; k++)
    for (let j = 0; j < profil.length - 1; j++) {
      // Les anneaux de panneaux, l'un clair, l'autre un peu plus gris ; une bande sombre au bord.
      const coul = j === 7 ? SOMBRE : j === 1 || j === 2 ? GRIS : (j + (k % 6 < 3 ? 0 : 1)) % 2 ? COQUE : COQUE2;
      quad(pt(k, j), pt(k + 1, j), pt(k + 1, j + 1), pt(k, j + 1), coul);
    }
  // Les hublots, en deux rangées tout autour du bord ; la passerelle, une couronne de baies.
  for (let k = 0; k < N * 2; k++) {
    if (k % 2) continue;
    const a0 = (k / (N * 2)) * 2 * Math.PI;
    const a1 = ((k + 0.7) / (N * 2)) * 2 * Math.PI;
    for (const [r, y] of [[R + 0.02, -0.05], [19.6, 1.05]] as const) {
      const p = (a: number, dy: number): V3 => [Math.cos(a) * r, sy + y + dy, sz + Math.sin(a) * r];
      quad(p(a0, -0.12), p(a1, -0.12), p(a1, 0.12), p(a0, 0.12), HUBLOT, 0.9);
    }
  }
  for (let k = 0; k < 16; k++) {
    const a0 = (k / 16) * 2 * Math.PI;
    const a1 = ((k + 0.6) / 16) * 2 * Math.PI;
    const p = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, sy + y, sz + Math.sin(a) * r];
    quad(p(a0, 3.15, 4.55), p(a1, 3.15, 4.55), p(a1, 2.65, 4.95), p(a0, 2.65, 4.95), BLEU, 0.8);
  }
  // Les feux de position : rouge à bâbord, vert à tribord.
  boite([-R - 0.3, sy - 0.2, sz - 0.4], [-R + 0.1, sy + 0.3, sz + 0.4], ROUGE, 1.2);
  boite([R - 0.1, sy - 0.2, sz - 0.4], [R + 0.3, sy + 0.3, sz + 0.4], VERT, 1.2);

  // --- Le bloc du haut, posé sur l'arrière de la soucoupe : il porte les deux réacteurs du haut.
  const bloc = { x: 5.4, y0: 3.6, y1: 9, z0: ARRIERE_HAUT, z1: 2 };
  boite([-bloc.x, bloc.y0, bloc.z0], [bloc.x, bloc.y1, bloc.z1], COQUE);
  // Son nez, en biseau vers la soucoupe.
  quad([-bloc.x, bloc.y1, bloc.z1], [bloc.x, bloc.y1, bloc.z1], [bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], [-bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], COQUE2);
  quad([-bloc.x, bloc.y0, bloc.z1], [-bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], [bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], [bloc.x, bloc.y0, bloc.z1], COQUE2);
  tri([bloc.x, bloc.y0, bloc.z1], [bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], [bloc.x, bloc.y1, bloc.z1], COQUE2);
  tri([-bloc.x, bloc.y0, bloc.z1], [-bloc.x, bloc.y1, bloc.z1], [-bloc.x * 0.6, bloc.y0 + 1, bloc.z1 + 6], COQUE2);
  // Une arête dorsale, et deux bandes bleues qui courent le long de ses flancs.
  boite([-1, bloc.y1, -24], [1, bloc.y1 + 0.8, -2], GRIS);
  for (const c of [1, -1]) boite([c * bloc.x - 0.06, 7.4, -27], [c * bloc.x + 0.06, 7.9, 0], BLEU, 0.85);
  // Les hublots du bloc.
  for (let k = 0; k < 8; k++) for (const c of [1, -1]) boite([c * bloc.x - 0.07, 5.2, -24 + k * 3], [c * bloc.x + 0.07, 5.7, -22.8 + k * 3], HUBLOT, 0.85);

  // --- La quille, sous le bloc : de la soucoupe aux pylônes.
  boite([-2.2, -1.2, -22], [2.2, 3.8, -2], COQUE2);
  boite([-1.4, -2.6, -14], [1.4, -1.2, -3], GRIS);

  // --- Les deux réacteurs du bas, sur leurs pylônes (des carrés longs, filetés de bleu).
  for (const c of [1, -1]) {
    const cx = c * 11.5;
    const cy = -6;
    boite([cx - DEMI - 0.15, cy - DEMI - 0.15, ARRIERE_BAS], [cx + DEMI + 0.15, cy + DEMI + 0.15, -4], COQUE);
    // Leurs têtes, brillantes.
    boite([cx - DEMI, cy - DEMI, -4], [cx + DEMI, cy + DEMI, -2.8], BLEU, 1.05);
    // Les bandes bleues de leurs flancs.
    boite([cx + c * (DEMI + 0.15) - 0.06, cy - 0.4, -28], [cx + c * (DEMI + 0.15) + 0.06, cy + 0.4, -6], BLEU, 0.85);
    boite([cx - 0.4, cy + DEMI + 0.1, -28], [cx + 0.4, cy + DEMI + 0.22, -6], BLEU, 0.85);
    // Le pylône : de la quille au réacteur, incliné.
    const a: V3 = [c * 2.2, 0.4, -18];
    const b: V3 = [c * 2.2, 0.4, -10];
    const d: V3 = [cx - c * DEMI, cy + 0.8, -20];
    const e: V3 = [cx - c * DEMI, cy + 0.8, -10];
    quad(a, b, e, d, COQUE2);
    const a2: V3 = [a[0], a[1] - 1, a[2]];
    const b2: V3 = [b[0], b[1] - 1, b[2]];
    const d2: V3 = [d[0], d[1] - 1, d[2]];
    const e2: V3 = [e[0], e[1] - 1, e[2]];
    quad(d2, e2, b2, a2, COQUE2);
    quad(b, b2, e2, e, GRIS);
    quad(a, d, d2, a2, GRIS);
  }

  // --- Les sorties des quatre réacteurs : un cadre de cuivre, un cœur qui brûle (bleu, pour lui).
  for (const [x, y] of REACTEURS_QUESTERPRISE) {
    const z = y > 0 ? ARRIERE_HAUT : ARRIERE_BAS;
    const D = DEMI;
    const c = (i: number, d: number, dz: number): V3 => [x + [0, d, 0, -d][i % 4]!, y + [d, 0, -d, 0][i % 4]!, z + dz];
    // Des carrés posés sur la pointe, comme ceux de la Questaberge : ❖.
    for (let i = 0; i < 4; i++) {
      quad(c(i, D, 0), c(i + 1, D, 0), c(i + 1, D, -1.4), c(i, D, -1.4), CUIVRE);
      quad(c(i, D, -1.4), c(i + 1, D, -1.4), c(i + 1, D - 0.3, -1.4), c(i, D - 0.3, -1.4), SOMBRE);
    }
    quad(c(0, D - 0.3, -1.3), c(1, D - 0.3, -1.3), c(2, D - 0.3, -1.3), c(3, D - 0.3, -1.3), [0.55, 0.85, 1], 1.25);
  }
  return new Float32Array(s);
}

/** Les sorties des réacteurs, dans le repère du vaisseau (pour les flammes et les halos). */
export const SORTIES_QUESTERPRISE: V3[] = REACTEURS_QUESTERPRISE.map(([x, y]) => [x, y, (y > 0 ? ARRIERE_HAUT : ARRIERE_BAS) - 1.4]);

let modele: ModeleVaisseau | undefined;
/** L'USS Questerprise, prêt pour les cinématiques : du métal poli, des réacteurs bleus. */
export function modeleQuesterprise(): ModeleVaisseau {
  modele ??= {
    faces: construireQuesterprise(),
    sorties: SORTIES_QUESTERPRISE,
    soleil: [0.3, 0.72, 0.62],
    metal: 1,
    teinte: [0.22, 0.5, 1],
    coeur: [0.7, 0.88, 1],
    halo: 4.6,
    flamme: [
      [220, 240, 255],
      [90, 160, 255],
      [40, 80, 255],
    ],
  };
  return modele;
}
