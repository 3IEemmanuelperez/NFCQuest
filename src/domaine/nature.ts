// 6.57 : le donjon Nature (en Bêta), d'après le Horizon Engine d'Emmanuel sur le PicoCalc : une carte de hauteurs,
// vue à la première personne par lancer de rayons (le relief devant, les collines et les montagnes derrière).
// On part d'un point A et l'on va chercher, au loin, le point B : une tour où brûle un feu. Le relief est tiré au
// hasard à chaque nouveau donjon (déplacement du point milieu, « diamant-carré »), ou lu dans un fichier CSV.
import type { Hasard } from './hasard';

/** Les seuils d'altitude (0 à 255), comme sur le PicoCalc : l'eau, les basses terres, les collines, la roche. */
export const EAU = 55;
export const BAS = 100;
export const MOYEN = 170;
export const ROC = 215;
/** Une case de la carte vaut 20 mètres. */
export const METRES_PAR_CASE = 20;

/**
 * Ce qu'on prend au mât d'amarrage : le Quest of Air (le zeppelin moderne), le Questafière (steampunk), l'USS
 * Questerprise ; 6.78 : la Questagolfière (la montgolfière), le Quest of the Stars et le Quest of Shadows.
 */
export type StyleDirigeable = 'moderne' | 'steampunk' | 'questerprise' | 'montgolfiere' | 'etoiles' | 'ombres';
/** 6.78 : les vaisseaux de l'espace qu'on pilote comme un dirigeable (vite, et sans hélices). */
export const VAISSEAUX_PILOTES: readonly StyleDirigeable[] = ['questerprise', 'etoiles', 'ombres'];
/** Arrivé au feu : à moins d'une case et demie. */
export const RAYON_ARRIVEE = 1.5;
/** Un pas : une case ; un tour : un douzième de cercle (30°), pour bien regarder le paysage. */
export const PAS = 1;
export const TOUR = Math.PI / 6;
/** Les tailles d'une carte au hasard : petite (65 × 65) et grande (129 × 129). */
export const TAILLES_NATURE = [65, 129] as const;

export interface Point {
  x: number;
  y: number;
}

export interface Nature {
  /** Le côté de la carte, en cases (6.61 : sa largeur, si elle n'est pas carrée). */
  n: number;
  /** 6.61 : le nombre de lignes, si la carte n'est pas carrée (deux étages côte à côte) ; absent : n. */
  nh?: number;
  /** 6.61 : le nombre d'étages (1 à 4), d'un seul tenant, rangés en carré ; et le côté d'un étage. */
  etages?: number;
  cote?: number;
  /** Les hauteurs, ligne par ligne (n × nh valeurs de 0 à 255). */
  hm: number[];
  a: Point;
  b: Point;
  /** La position du héros (au centre des cases : x + 0,5) et sa direction (en radians, 0 = vers l'est). */
  px: number;
  py: number;
  dir: number;
  /** Le feu est atteint. */
  arrive?: boolean;
  /** 6.61 : le zeppelin : où il est (en cases), son cap, posé ou en l'air ; et nous à bord. */
  zep?: { x: number; y: number; cap: number; pose: boolean };
  aBord?: boolean;
  /** 6.71 : le zeppelin moderne (par défaut), ou sa version steampunk (choisie en montant à bord). */
  zepStyle?: StyleDirigeable;
  /** 6.70 : l'avion (un bimoteur d'après-guerre) : où il est, son cap, au sol ou en l'air ; et nous à bord. */
  av?: { x: number; y: number; cap: number; pose: boolean };
  aBordAvion?: boolean;
  /** 6.61 : la carte de cette Nature dans l'Atlas. */
  carteId?: string;
}

/** Le nombre de lignes d'une nature (sa hauteur en cases). */
export const lignesDe = (nat: Pick<Nature, 'n' | 'nh'>) => nat.nh ?? nat.n;

/** 6.61 : le rangement des étages (comme la mer) : colonnes et rangées. */
export function dispositionNature(etages: number): { cols: number; rangs: number } {
  return etages <= 1 ? { cols: 1, rangs: 1 } : etages === 2 ? { cols: 2, rangs: 1 } : { cols: 2, rangs: 2 };
}

/** 6.61 : l'étage où se trouve un point (0 à 3), d'après le côté d'un étage. */
export function etageNature(nat: Pick<Nature, 'etages' | 'cote' | 'n'>, x: number, y: number): number {
  const { cols } = dispositionNature(nat.etages ?? 1);
  const c = (nat.cote ?? nat.n) - 1;
  return Math.min(cols - 1, Math.max(0, Math.floor(x / c))) + Math.max(0, Math.floor(y / c)) * cols;
}

// ---------------------------------------------------------------- le relief

/** Un relief au hasard : diamant-carré sur un côté 2^k + 1, puis lissé et étalé de 0 à 255. */
export function genererRelief(n: number, h: Hasard, rugosite = 0.58): number[] {
  const g = new Float64Array(n * n);
  const at = (x: number, y: number) => g[y * n + x]!;
  const set = (x: number, y: number, v: number) => (g[y * n + x] = v);
  const r = () => h() * 2 - 1;
  set(0, 0, r());
  set(n - 1, 0, r());
  set(0, n - 1, r());
  set(n - 1, n - 1, r());
  let amp = 1;
  for (let pas = n - 1; pas > 1; pas >>= 1) {
    const m = pas >> 1;
    // Diamant : le centre de chaque carré.
    for (let y = m; y < n; y += pas)
      for (let x = m; x < n; x += pas) set(x, y, (at(x - m, y - m) + at(x + m, y - m) + at(x - m, y + m) + at(x + m, y + m)) / 4 + r() * amp);
    // Carré : le milieu de chaque arête.
    for (let y = 0; y < n; y += m)
      for (let x = (y / m) % 2 ? 0 : m; x < n; x += pas) {
        let s = 0;
        let k = 0;
        for (const [dx, dy] of [[-m, 0], [m, 0], [0, -m], [0, m]] as const) {
          const a = x + dx;
          const b = y + dy;
          if (a >= 0 && b >= 0 && a < n && b < n) {
            s += at(a, b);
            k++;
          }
        }
        set(x, y, s / k + r() * amp);
      }
    amp *= rugosite;
  }
  // Un lissage léger : des pentes qu'on peut gravir.
  const l = new Float64Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      let k = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = x + dx;
          const b = y + dy;
          if (a >= 0 && b >= 0 && a < n && b < n) {
            s += at(a, b) * (dx || dy ? 1 : 2);
            k += dx || dy ? 1 : 2;
          }
        }
      l[y * n + x] = s / k;
    }
  let min = Infinity;
  let max = -Infinity;
  for (const v of l) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  // Une courbe douce : plus de basses terres et de collines, des sommets plus rares.
  return Array.from(l, (v) => Math.round(255 * Math.pow((v - min) / (max - min || 1), 1.25)));
}

/**
 * Une carte de hauteurs lue dans un CSV : des nombres de 0 à 255 séparés par des virgules, des points-virgules,
 * des espaces ou des retours à la ligne (n lignes de n valeurs, ou n × n lignes d'une valeur, comme les hm65x65).
 */
export function lireHauteurs(texte: string): { n: number; hm: number[] } {
  const v = texte
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number)
    .filter((x) => Number.isFinite(x));
  const n = Math.floor(Math.sqrt(v.length));
  if (n < 9) throw new Error('relief trop petit');
  if (n > 257) throw new Error('relief trop grand');
  return { n, hm: v.slice(0, n * n).map((x) => Math.max(0, Math.min(255, Math.round(x)))) };
}

/** La hauteur d'une case (les bords prolongent la carte). */
export const hauteurCase = (hm: number[], n: number, x: number, y: number, nh = n) => hm[Math.max(0, Math.min(nh - 1, y)) * n + Math.max(0, Math.min(n - 1, x))]!;

/** La hauteur en un point quelconque, entre quatre cases. */
export function hauteurEn(hm: number[], n: number, x: number, y: number, nh = n): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const a = hauteurCase(hm, n, x0, y0, nh);
  const b = hauteurCase(hm, n, x0 + 1, y0, nh);
  const c = hauteurCase(hm, n, x0, y0 + 1, nh);
  const d = hauteurCase(hm, n, x0 + 1, y0 + 1, nh);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Ce qui arrête la marche : l'eau, la roche des sommets, le bord du monde. */
export type Obstacle = 'eau' | 'roc' | 'bord';
export function obstacleEn(hm: number[], n: number, x: number, y: number, nh = n): Obstacle | undefined {
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  if (cx < 1 || cy < 1 || cx > n - 2 || cy > nh - 2) return 'bord';
  const v = hauteurCase(hm, n, cx, cy, nh);
  if (v <= EAU) return 'eau';
  if (v >= ROC) return 'roc';
  return undefined;
}

/** Les distances en pas (4 voisins) depuis une case, sur les cases praticables ; −1 : hors d'atteinte. */
export function distancesNature(hm: number[], n: number, depart: Point, nh = n): Int32Array {
  const d = new Int32Array(n * nh).fill(-1);
  const i0 = depart.y * n + depart.x;
  d[i0] = 0;
  const file = [i0];
  for (let k = 0; k < file.length; k++) {
    const i = file[k]!;
    const x = i % n;
    const y = (i - x) / n;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = x + dx;
      const b = y + dy;
      const j = b * n + a;
      if (obstacleEn(hm, n, a + 0.5, b + 0.5, nh) || d[j]! >= 0) continue;
      d[j] = d[i]! + 1;
      file.push(j);
    }
  }
  return d;
}

/**
 * Les points A et B : A sur une case praticable près d'un bord, B loin de A et joignable à pied (parmi les
 * plus lointaines). Rien si la carte n'offre pas assez de terre ferme d'un seul tenant.
 */
export function placerAB(hm: number[], n: number, h: Hasard, nh = n): { a: Point; b: Point } | undefined {
  const libres: Point[] = [];
  const marge = Math.max(2, Math.floor(Math.min(n, nh) / 10));
  for (let y = 1; y < nh - 1; y++)
    for (let x = 1; x < n - 1; x++) if (!obstacleEn(hm, n, x + 0.5, y + 0.5, nh) && (x < marge || y < marge || x >= n - marge || y >= nh - marge)) libres.push({ x, y });
  const cote = Math.min(n, nh);
  for (let essai = 0; essai < 12 && libres.length; essai++) {
    const a = libres[Math.floor(h() * libres.length)]!;
    const d = distancesNature(hm, n, a, nh);
    const joignables: [number, number][] = [];
    d.forEach((v, i) => v > 0 && joignables.push([i, v]));
    if (joignables.length < cote * 2) continue;
    joignables.sort((p, q) => q[1] - p[1]);
    const loin = joignables.slice(0, Math.max(1, Math.floor(joignables.length * 0.08)));
    const [i, v] = loin[Math.floor(h() * loin.length)]!;
    if (v < cote * 0.6) continue;
    return { a, b: { x: i % n, y: Math.floor(i / n) } };
  }
  return undefined;
}

/**
 * 6.61 : le relief de plusieurs étages d'un seul tenant : un grand relief carré (2 × (n − 1) + 1 de côté), coupé en
 * deux pour deux étages ; pour trois, le quart restant devient une mer intérieure, aux rivages adoucis.
 */
export function genererPays(n: number, etages: number, h: Hasard): { hm: number[]; largeur: number; hauteur: number } {
  if (etages <= 1) return { hm: genererRelief(n, h), largeur: n, hauteur: n };
  const N = 2 * (n - 1) + 1;
  const grand = genererRelief(N, h);
  const hauteur = etages === 2 ? n : N;
  const hm = grand.slice(0, N * hauteur);
  if (etages === 3) {
    const c = n - 1;
    const fondu = Math.max(4, Math.round(n * 0.22));
    for (let y = 0; y < hauteur; y++)
      for (let x = 0; x < N; x++) {
        // La distance au quart vide (en bas à droite) : dedans, la mer ; tout près, la côte qui descend.
        const dx = x - c;
        const dy = y - c;
        const dedans = Math.min(dx, dy);
        if (dedans < -fondu) continue;
        const f = Math.max(0, Math.min(1, (dedans + fondu) / (fondu * 2)));
        const i = y * N + x;
        hm[i] = Math.round(hm[i]! * (1 - f) + Math.min(hm[i]!, EAU - 18) * f);
      }
  }
  return { hm, largeur: N, hauteur };
}

/** Une nature neuve : un relief au hasard (on retire tant que A et B ne se trouvent pas), ou celui d'un fichier. */
export function nouvelleNature(h: Hasard, n: number, hm?: number[], etages = 1): Nature | undefined {
  const nb = hm ? 1 : Math.max(1, Math.min(4, Math.round(etages)));
  for (let essai = 0; essai < (hm ? 1 : 20); essai++) {
    const pays = hm ? { hm, largeur: n, hauteur: n } : genererPays(n, nb, h);
    const ab = placerAB(pays.hm, pays.largeur, h, pays.hauteur);
    if (!ab) continue;
    const { a, b } = ab;
    const nat: Nature = {
      n: pays.largeur,
      ...(pays.hauteur !== pays.largeur ? { nh: pays.hauteur } : {}),
      ...(nb > 1 ? { etages: nb, cote: n } : {}),
      hm: pays.hm,
      a,
      b,
      px: a.x + 0.5,
      py: a.y + 0.5,
      dir: Math.atan2(b.y - a.y, b.x - a.x),
    };
    return { ...nat, zep: placerZeppelin(nat) };
  }
  return undefined;
}

/** 6.61 : peut-on poser le zeppelin ici ? Sur la terre ferme, ni dans l'eau ni sur les rochers des sommets. */
export const peutSePoser = (nat: Pick<Nature, 'hm' | 'n' | 'nh'>, x: number, y: number) => !obstacleEn(nat.hm, nat.n, x, y, lignesDe(nat));

/** 6.61 : le zeppelin, au départ : amarré tout près du point A (la case praticable la plus proche, à deux pas). */
export function placerZeppelin(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'a' | 'b'>): { x: number; y: number; cap: number; pose: boolean } {
  const cap = Math.atan2(nat.b.y - nat.a.y, nat.b.x - nat.a.x);
  const nh = lignesDe(nat);
  // Près de A, plutôt vers l'intérieur des terres (A est près d'un bord), et sur un terrain aussi plat que possible.
  const cx = nat.n / 2;
  const cy = nh / 2;
  let best: { x: number; y: number; note: number } | undefined;
  for (let r = 3; r < 14; r++)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = nat.a.x + 0.5 + Math.cos(a) * r;
      const y = nat.a.y + 0.5 + Math.sin(a) * r;
      if (!peutSePoser(nat, x, y)) continue;
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const pente = Math.abs(hauteurCase(nat.hm, nat.n, ix + 1, iy, nh) - hauteurCase(nat.hm, nat.n, ix - 1, iy, nh)) + Math.abs(hauteurCase(nat.hm, nat.n, ix, iy + 1, nh) - hauteurCase(nat.hm, nat.n, ix, iy - 1, nh));
      const note = pente + r * 0.6 + Math.hypot(x - cx, y - cy) * 0.05;
      if (!best || note < best.note) best = { x, y, note };
    }
  return best ? { x: best.x, y: best.y, cap, pose: true } : { x: nat.a.x + 0.5, y: nat.a.y + 0.5, cap, pose: true };
}

/** 6.70 : la longueur d'une piste, en cases (20 m chacune) : de quoi rouler, s'arracher, ou s'arrêter. */
export const PISTE = 9;

/** 6.70 : une piste tient-elle ici, dans ce cap ? Des cases praticables, sans trop de pente, sur toute sa longueur. */
export function pisteEn(nat: Pick<Nature, 'hm' | 'n' | 'nh'>, x: number, y: number, cap: number, longueur = PISTE): boolean {
  const nh = lignesDe(nat);
  let h0: number | undefined;
  for (let k = 0; k <= longueur; k++) {
    const px = x + Math.cos(cap) * k;
    const py = y + Math.sin(cap) * k;
    if (px < 2 || py < 2 || px > nat.n - 2 || py > nh - 2) return false;
    if (!peutSePoser(nat, px, py)) return false;
    const h = hauteurCase(nat.hm, nat.n, Math.floor(px), Math.floor(py), nh);
    h0 ??= h;
    if (Math.abs(h - h0) > 4 + k * 0.6) return false;
  }
  return true;
}

/**
 * 6.70 : l'avion, au départ : au bout d'une piste près du point A (plate, praticable, assez longue), à l'écart du
 * zeppelin ; son cap suit la piste.
 */
export function placerAvion(nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'a' | 'b' | 'zep'>): { x: number; y: number; cap: number; pose: boolean } {
  const vers = Math.atan2(nat.b.y - nat.a.y, nat.b.x - nat.a.x);
  let best: { x: number; y: number; cap: number; note: number } | undefined;
  for (let r = 3; r < 26 && !best; r += 1)
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = nat.a.x + 0.5 + Math.cos(a) * r;
      const y = nat.a.y + 0.5 + Math.sin(a) * r;
      if (nat.zep && Math.hypot(nat.zep.x - x, nat.zep.y - y) < 4) continue;
      for (let c = 0; c < 16; c++) {
        const cap = vers + (c / 16) * Math.PI * 2;
        if (!pisteEn(nat, x, y, cap)) continue;
        const note = r + Math.abs(Math.atan2(Math.sin(cap - vers), Math.cos(cap - vers))) * 2;
        if (!best || note < best.note) best = { x, y, cap, note };
      }
    }
  return best ? { x: best.x, y: best.y, cap: best.cap, pose: true } : { ...placerZeppelin(nat), pose: true };
}

/** 6.70 : à côté de l'avion au sol (on peut embarquer). */
export const presDeLAvion = (nat: Pick<Nature, 'av' | 'px' | 'py'>) => !!nat.av?.pose && Math.hypot(nat.av.x - nat.px, nat.av.y - nat.py) < 1.6;

/** 6.61 : à côté du zeppelin posé (on peut embarquer) : à moins d'une case et demie. */
export const presDuZeppelin = (nat: Pick<Nature, 'zep' | 'px' | 'py'>) => !!nat.zep?.pose && Math.hypot(nat.zep.x - nat.px, nat.zep.y - nat.py) < 1.6;

// ---------------------------------------------------------------- la marche

export type GesteNature = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'pas-gauche' | 'pas-droite';

const tourner = (a: number) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/** Un geste : un pas (une case) ou un douzième de tour. Le pas s'arrête devant l'eau, la roche ou le bord. */
export function marcher(nat: Nature, g: GesteNature): { nat: Nature; obstacle?: Obstacle; pas: boolean } {
  if (g === 'gauche' || g === 'droite') return { nat: { ...nat, dir: tourner(nat.dir + (g === 'gauche' ? -TOUR : TOUR)) }, pas: false };
  const angle = nat.dir + (g === 'reculer' ? Math.PI : g === 'pas-gauche' ? -Math.PI / 2 : g === 'pas-droite' ? Math.PI / 2 : 0);
  const x = nat.px + Math.cos(angle) * PAS;
  const y = nat.py + Math.sin(angle) * PAS;
  // Le milieu du pas aussi : on ne saute pas par-dessus un ruisseau d'une case.
  const nh = lignesDe(nat);
  const o = obstacleEn(nat.hm, nat.n, (nat.px + x) / 2, (nat.py + y) / 2, nh) ?? obstacleEn(nat.hm, nat.n, x, y, nh);
  if (o) return { nat, obstacle: o, pas: false };
  const arrive = nat.arrive || Math.hypot(x - (nat.b.x + 0.5), y - (nat.b.y + 0.5)) <= RAYON_ARRIVEE;
  return { nat: { ...nat, px: x, py: y, ...(arrive ? { arrive: true } : {}) }, pas: true };
}

/** La distance jusqu'au feu, en mètres. */
export const distanceAuFeu = (nat: Nature) => Math.round(Math.hypot(nat.b.x + 0.5 - nat.px, nat.b.y + 0.5 - nat.py) * METRES_PAR_CASE);

/** L'angle du feu par rapport au regard, de −π à π (0 : droit devant ; positif : sur la droite). */
export function angleDuFeu(nat: Pick<Nature, 'px' | 'py' | 'dir' | 'b'>): number {
  const a = Math.atan2(nat.b.y + 0.5 - nat.py, nat.b.x + 0.5 - nat.px) - nat.dir;
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** Le relief en CSV (n lignes de n valeurs), pour le partager ou le reprendre. */
export const hauteursVersCsv = (nat: Pick<Nature, 'n' | 'nh' | 'hm'>) =>
  Array.from({ length: lignesDe(nat) }, (_, y) => nat.hm.slice(y * nat.n, (y + 1) * nat.n).join(',')).join('\n') + '\n';

/** 6.75 : la hauteur du regard au terrain d'envol (en mètres, au-dessus du sol). */
export const OEIL_ENVOL = 4;
/** 6.75 : une place au terrain d'envol (en cases), et son cap. */
export interface PlaceEnvol {
  x: number;
  y: number;
  cap: number;
}

/**
 * 6.75 : de combien monter un œil (à h0 mètres, en o) pour voir le point c (à m mètres au-dessus de son sol)
 * par-dessus le relief `haut` (en mètres) ; 0 s'il se voit déjà.
 */
export function hausseEnvol(haut: (x: number, y: number) => number, o: { x: number; y: number }, h0: number, c: { x: number; y: number }, m: number): number {
  const hc = haut(c.x, c.y) + m;
  let plus = 0;
  for (let f = 0.02; f < 0.97; f += 0.03) {
    const sol = haut(o.x + (c.x - o.x) * f, o.y + (c.y - o.y) * f) + 3;
    const ligne = h0 + plus + (hc - h0 - plus) * f;
    if (sol > ligne) plus += (sol - ligne) / (1 - f);
  }
  return plus;
}

/**
 * 6.75 : le relief en mètres (un cran vaut 2,6 m) au point près, tel que la maille du pays le dessine : la hauteur de
 * la case k y est posée à k cases du bord (et la mer à -14 m au bord du monde). Au ras du sol, c'est elle qu'on voit.
 */
export function reliefEnvol(nat: Pick<Nature, 'hm' | 'n' | 'nh'>): (x: number, y: number) => number {
  const nh = lignesDe(nat);
  return (cx, cy) => {
    const h = (Math.max(hauteurEn(nat.hm, nat.n, cx, cy, nh), EAU - 6) - EAU) * 2.6;
    const f = Math.max(0, Math.min(1, Math.min(cx, cy, nat.n - 1 - cx, nh - 1 - cy) / 8));
    const k = f * f * (3 - 2 * f);
    return h * k - 14 * (1 - k);
  };
}

/**
 * 6.75 : le terrain d'envol, vu de nos yeux : le dirigeable sur la gauche, l'avion sur la droite.
 * L'avion reste sur sa piste (elle est faite pour lui) : on cherche d'où le voir à droite du regard, le plus possible de
 * dos (il décollera droit devant lui) ; le dirigeable reste où il est garé s'il tombe sur notre gauche, sinon il vient
 * se poser devant nous, sur la gauche. À défaut, on cherche d'où voir les deux là où ils sont, en montant le moins.
 * `large` : l'écran est en paysage (le champ est plus large).
 */
export function terrainDEnvol(
  nat: Pick<Nature, 'hm' | 'n' | 'nh' | 'px' | 'py' | 'dir'>,
  garesZep: PlaceEnvol | undefined,
  garesAvion: PlaceEnvol | undefined,
  large: boolean,
): { regard: number; oeil: { x: number; y: number }; plus: number; zep?: PlaceEnvol; av?: PlaceEnvol } | undefined {
  const nh = lignesDe(nat);
  const dedans = (x: number, y: number) => x > 2 && y > 2 && x < nat.n - 2 && y < nh - 2;
  const haut = reliefEnvol(nat);
  const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const hausse = (o: { x: number; y: number }, c: { x: number; y: number }, m: number) => hausseEnvol(haut, o, haut(o.x, o.y) + OEIL_ENVOL, c, m);
  // Pas de mur sous le nez : dans le champ, à moins de six cases, le sol reste sous nos yeux.
  const champ = large ? 0.75 : 0.3;
  const mur = (o: { x: number; y: number }, regard: number) => {
    const h0 = haut(o.x, o.y) + OEIL_ENVOL;
    let plus = 0;
    for (const da of [-champ, -champ / 2, 0, champ / 2, champ])
      for (const d of [0.6, 1.2, 2, 3, 4, 5, 6]) plus = Math.max(plus, haut(o.x + Math.cos(regard + da) * d, o.y + Math.sin(regard + da) * d) - h0 - d * 1.5);
    return plus;
  };
  // De combien monter l'œil pour tout voir (les deux appareils, et par-dessus un mur trop proche).
  const plusHaut = (o: { x: number; y: number }, regard: number, zep?: PlaceEnvol, av?: PlaceEnvol) =>
    Math.max(mur(o, regard), zep ? hausse(o, zep, 20) : 0, av ? hausse(o, av, 2) : 0);
  // Le dirigeable est grand : il reste où il est garé, sur notre gauche. L'avion vient sur la droite, tout près, le nez
  // dans notre regard, une piste devant lui (s'il n'y est pas déjà) : il décollera droit devant lui.
  const phi = large ? 0.3 : 0.1; // les angles (en radians) où on les veut, de part et d'autre du regard
  const avionADroite = (oeil: { x: number; y: number }, regard: number): PlaceEnvol | undefined => {
    if (garesAvion) {
      const ecart = angle(Math.atan2(garesAvion.y - oeil.y, garesAvion.x - oeil.x) - regard);
      const dist = Math.hypot(garesAvion.x - oeil.x, garesAvion.y - oeil.y);
      if (ecart > 0.02 && ecart < champ * 0.8 && dist > (large ? 4 : 2.5) && dist < (large ? 8 : 7) && hausse(oeil, garesAvion, 2) < 8) return garesAvion;
    }
    for (const d of large ? [5, 6, 7, 8] : [3, 3.5, 4, 5, 6])
      for (const psi of [phi, phi * 0.6, phi * 1.4]) {
        const a = regard + psi;
        const x = oeil.x + Math.cos(a) * d;
        const y = oeil.y + Math.sin(a) * d;
        if (Math.abs(haut(x, y) - haut(oeil.x, oeil.y)) > 15 || hausse(oeil, { x, y }, 2) >= 8) continue;
        const cap = [0, 1, -1, 2, -2].map((k) => regard + k * (Math.PI / 12)).find((c) => pisteEn(nat, x, y, c, 5));
        if (cap !== undefined) return { x, y, cap };
      }
    return undefined;
  };
  if (garesZep) {
    let mieux: { note: number; regard: number; oeil: { x: number; y: number }; av?: PlaceEnvol } | undefined;
    for (const r of large ? [9, 10, 11, 12, 14] : [9, 10, 11, 12, 14])
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 2 * Math.PI;
        const oeil = { x: garesZep.x + Math.cos(a) * r, y: garesZep.y + Math.sin(a) * r };
        if (!dedans(oeil.x, oeil.y) || !peutSePoser(nat, oeil.x, oeil.y)) continue;
        const regard = Math.atan2(garesZep.y - oeil.y, garesZep.x - oeil.x) + phi;
        const note = Math.max(mur(oeil, regard), hausse(oeil, garesZep, 20)) + r * 0.5;
        if (mieux && note >= mieux.note) continue;
        const av = garesAvion ? avionADroite(oeil, regard) : undefined;
        if (!garesAvion || av) mieux = { note, regard, oeil, ...(av ? { av } : {}) };
      }
    if (mieux) return { regard: mieux.regard, oeil: mieux.oeil, plus: plusHaut(mieux.oeil, mieux.regard, garesZep, mieux.av), zep: garesZep, ...(mieux.av ? { av: mieux.av } : {}) };
  } else if (garesAvion) {
    // L'avion seul : on se tient derrière lui, à le regarder partir.
    let mieux: { note: number; regard: number; oeil: { x: number; y: number } } | undefined;
    for (const r of [3, 4, 5, 6])
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 2 * Math.PI;
        const oeil = { x: garesAvion.x + Math.cos(a) * r, y: garesAvion.y + Math.sin(a) * r };
        if (!dedans(oeil.x, oeil.y) || !peutSePoser(nat, oeil.x, oeil.y)) continue;
        const regard = Math.atan2(garesAvion.y - oeil.y, garesAvion.x - oeil.x);
        const note = mur(oeil, regard) + hausse(oeil, garesAvion, 2) + Math.abs(angle(garesAvion.cap - regard)) * 10 + r;
        if (!mieux || note < mieux.note) mieux = { note, regard, oeil };
      }
    if (mieux) return { regard: mieux.regard, oeil: mieux.oeil, plus: plusHaut(mieux.oeil, mieux.regard, undefined, garesAvion), av: garesAvion };
  }
  // Sinon, là où ils sont garés : d'où les voir en montant le moins (le dirigeable à gauche, l'avion à droite).
  const cible = garesZep && garesAvion ? { x: (garesZep.x + garesAvion.x) / 2, y: (garesZep.y + garesAvion.y) / 2 } : garesZep ?? garesAvion;
  if (!cible) return undefined;
  let mieux: { note: number; regard: number; oeil: { x: number; y: number } } | undefined;
  for (const r of large ? [6, 8, 10, 12, 14] : [8, 10, 12, 14, 16])
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 2 * Math.PI;
      const oeil = { x: cible.x + Math.cos(a) * r, y: cible.y + Math.sin(a) * r };
      if (!dedans(oeil.x, oeil.y) || !peutSePoser(nat, oeil.x, oeil.y)) continue;
      const regard = Math.atan2(cible.y - oeil.y, cible.x - oeil.x);
      // La droite du regard : (-fy, fx) ; l'avion doit y être.
      if (garesZep && garesAvion && -Math.sin(regard) * (garesAvion.x - garesZep.x) + Math.cos(regard) * (garesAvion.y - garesZep.y) <= 0) continue;
      // Ni trop près (ils ne tiendraient pas à l'écran) ; et monter le moins possible.
      const pres = [garesZep, garesAvion].some((p) => p && Math.hypot(p.x - oeil.x, p.y - oeil.y) < (p === garesZep ? (large ? 7 : 9) : 3));
      const note = plusHaut(oeil, regard, garesZep, garesAvion) + r * 2 + (pres ? 200 : 0);
      if (!mieux || note < mieux.note) mieux = { note, regard, oeil };
    }
  return mieux ? { regard: mieux.regard, oeil: mieux.oeil, plus: plusHaut(mieux.oeil, mieux.regard, garesZep, garesAvion), ...(garesZep ? { zep: garesZep } : {}), ...(garesAvion ? { av: garesAvion } : {}) } : undefined;
}
