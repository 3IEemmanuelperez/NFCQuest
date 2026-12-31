// 6.57 : le donjon Nature (en Bêta), d'après le Horizon Engine d'Emmanuel sur le PicoCalc : une carte de hauteurs,
// vue à la première personne par lancer de rayons (le relief devant, les collines et les montagnes derrière).
// On part d'un point A et l'on va chercher, au loin, le point B : une tour où brûle un feu. Le relief est tiré au
// hasard à chaque nouveau donjon (déplacement du point milieu, « diamant-carré »), ou lu dans un fichier CSV.
import type { VolMer } from './volMer';
import type { Ascension } from './bivouac';
import type { Ciel, EtatEspace, SorteCorps, Teinte } from './espace';
import type { Hasard } from './hasard';
import type { Route } from './route';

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
  /** 6.118 : en vrai voyage en voiture ou en camion, la route qui traverse ce pays. */
  route?: Route;
  /** 6.126 : l'aire de la route à dessiner (passée au moteur, jamais enregistrée). */
  aireRoute?: import('./route').Aire;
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
  /** 6.61 : le zeppelin : où il est (en cases), son cap, posé ou en l'air ; et nous à bord. 6.82 : son altitude
   * (en mètres), quand on le retrouve en l'air (en revenant d'une montagne). */
  zep?: { x: number; y: number; cap: number; pose: boolean; alt?: number; /** 6.114 : en vrai voyage, l'allure en vol. */ allure?: number };
  aBord?: boolean;
  /** 6.71 : le zeppelin moderne (par défaut), ou sa version steampunk (choisie en montant à bord). */
  zepStyle?: StyleDirigeable;
  /** 6.70 : l'avion (un bimoteur d'après-guerre) : où il est, son cap, au sol ou en l'air ; et nous à bord. */
  av?: { x: number; y: number; cap: number; pose: boolean; alt?: number; /** 6.114 : en vrai voyage, l'allure en vol. */ allure?: number };
  aBordAvion?: boolean;
  /** 6.61 : la carte de cette Nature dans l'Atlas. */
  carteId?: string;
  /** 6.82 : les mètres d'un cran de hauteur (2,6 par défaut) : les massifs des hautes montagnes voient plus grand. */
  mpc?: number;
  /** 6.82 : l'altitude (en mètres) ajoutée à tout le relief : un massif est perché sur son socle. */
  socle?: number;
  /** 6.82 : cette Nature est un massif régénéré sous le dirigeable (sa classe), et le pays où l'on reviendra. */
  massif?: { classe: Exclude<ClasseAltitude, 'sol'>; plateforme: number; retour: Nature };
  /** 6.83 : l'ascension de Bivouac, préparée dès l'atterrissage sur la plateforme. */
  ascension?: Ascension;
  /** 6.84 : l'espace, autour de cette Nature (notre planète) : où l'on en est, ce qu'on a découvert. */
  espace?: EtatEspace;
  /** 6.84 : cette Nature est le sol d'un autre astre : son nom, ses couleurs, son ciel. */
  planete?: { corpsId: string; nom: string; sorte: SorteCorps; teinte: Teinte; ciel: Ciel; /** 6.117 : la graine de son relief, et la région survolée (0, 0 : celle où l'on s'est posé). */ graine?: number; region?: { x: number; y: number } };
  /** 6.89 : cette Nature est une fenêtre de mer, survolée depuis un donjon Mer (son étage, son centre, l'île du navire). */
  merVol?: VolMer;
  /** 6.96 : un désert : de grandes dunes de sable, pas d'eau, pas d'arbres ; la caravane posée sur un reg. */
  desert?: boolean;
  /** 6.99 : on pilote son propre vaisseau du Garage (son id) ; il vole comme l'USS Questerprise. */
  vaisseauPerso?: string;
  /** 6.108 : on pilote son propre avion du Garage (son id) ; il vole comme l'avion d'origine. */
  avionPerso?: string;
  /** 6.110 : au volant d'un véhicule terrestre du Garage (son id), là où il roule (en cases), et son cap. */
  auVolant?: { perso: string; x: number; y: number; cap: number; /** 6.114 : en vrai voyage, l'allure. */ allure?: number; /** 6.118 : on suit la route de soi-même (false : on tient le volant). */ auto?: boolean; /** 6.126 : un repos long en cours (dates en ms). */ repos?: { debut: number; fin: number } };
  /** 6.103 : un donjon Espace : l'espace infini est le donjon (cette Nature n'en est que le support). */
  espaceInfini?: true;
  /** 6.121 : les mètres d'une case (20 par défaut) : un tronçon du donjon Montagne voit plus fin (10). */
  mpCase?: number;
  /** 6.121 : un tronçon du donjon Montagne : les couleurs et les arbres suivent l'altitude vraie (hm : l'altitude en
   * mètres, plus le niveau de l'eau), sous la limite des neiges de la saison ; en automne, les mélèzes dorent. */
  montagne?: { neige: number; automne?: boolean; /** L'origine du tronçon (en cases) : le grain du sol et les arbres ne bougent pas quand on le recentre. */ ox: number; oy: number };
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

// ---------------------------------------------------------------- 6.96 : le désert

/** Les tailles d'un désert : petit (65 × 65) et moyen (129 × 129), sur un seul étage. */
export const TAILLES_DESERT = [65, 129] as const;

/**
 * 6.96 : un champ de grandes dunes. Des crêtes transversales au vent, sinueuses (le relief déforme leur tracé), au
 * versant au vent long et doux, au versant sous le vent court et raide ; entre elles, des couloirs plats ; leur
 * hauteur varie d'un endroit à l'autre. Ici et là, un inselberg de roche (infranchissable). Jamais d'eau.
 */
export function genererDunes(n: number, h: Hasard): number[] {
  const fond = genererRelief(n, h, 0.5);
  const tordre = genererRelief(n, h, 0.62);
  const force = genererRelief(n, h, 0.55);
  const vent = h() * Math.PI;
  const ux = Math.cos(vent);
  const uy = Math.sin(vent);
  // La longueur d'onde : 20 à 26 cases (400 à 520 m) entre deux crêtes.
  const L = 20 + h() * 6;
  const brut = new Float64Array(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const le = (x * ux + y * uy) / L + ((tordre[i]! - 128) / 255) * 1.8 + 0.3 * Math.sin((-x * uy + y * ux) / (L * 1.9));
      const f = le - Math.floor(le);
      // Le couloir (0 → 0,2), le versant au vent (0,2 → 0,75), la crête, le versant sous le vent (0,75 → 1).
      const profil = f < 0.2 ? 0 : f < 0.75 ? Math.pow((f - 0.2) / 0.55, 1.4) : Math.pow(1 - (f - 0.75) / 0.25, 1.7);
      const a = 0.35 + 0.65 * (force[i]! / 255);
      brut[i] = 70 + (fond[i]! / 255) * 34 + profil * a * 52;
    }
  // Un lissage léger : des crêtes nettes, mais pas en escalier.
  const hm = new Array<number>(n * n);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      let k = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const a = Math.min(n - 1, Math.max(0, x + dx));
          const b = Math.min(n - 1, Math.max(0, y + dy));
          const w = dx || dy ? 1 : 3;
          s += brut[b * n + a]! * w;
          k += w;
        }
      hm[y * n + x] = Math.round(Math.max(EAU + 6, Math.min(ROC - 4, s / k)));
    }
  // Les inselbergs : une à trois buttes de roche, aux flancs raides.
  const nb = 1 + Math.floor(h() * 3);
  for (let k = 0; k < nb; k++) {
    const cx = n * (0.2 + h() * 0.6);
    const cy = n * (0.2 + h() * 0.6);
    // Une butte à sommet plat, plus large que haute, au contour un peu irrégulier.
    const r = 3 + h() * (n / 22);
    const lobes = h() * Math.PI * 2;
    for (let y = Math.max(0, Math.floor(cy - r * 1.8)); y < Math.min(n, cy + r * 1.8); y++)
      for (let x = Math.max(0, Math.floor(cx - r * 1.8)); x < Math.min(n, cx + r * 1.8); x++) {
        const ang = Math.atan2(y - cy, x - cx);
        const d = Math.hypot(x - cx, y - cy) / (r * (1 + 0.18 * Math.sin(3 * ang + lobes)));
        const i = y * n + x;
        if (d < 1) hm[i] = Math.max(hm[i]!, ROC + 2);
        else if (d < 1.6) hm[i] = Math.max(hm[i]!, Math.round(hm[i]! + (ROC - 2 - hm[i]!) * ((1.6 - d) / 0.6) ** 1.5));
      }
  }
  return hm;
}

/** 6.96 : un reg (une plaine de gravier plate) autour d'un point : on y pose la caravane, le dirigeable, l'avion. */
export function aplanirAutour(hm: number[], n: number, c: Point, r: number, nh = n) {
  const h0 = hauteurCase(hm, n, c.x, c.y, nh);
  for (let y = Math.max(0, Math.floor(c.y - r * 1.8)); y < Math.min(nh, c.y + r * 1.8); y++)
    for (let x = Math.max(0, Math.floor(c.x - r * 1.8)); x < Math.min(n, c.x + r * 1.8); x++) {
      const d = Math.hypot(x - c.x, y - c.y) / r;
      if (d >= 1.8) continue;
      const i = y * n + x;
      const k = d < 1 ? 1 : 1 - (d - 1) / 0.8;
      hm[i] = Math.round(hm[i]! + (h0 - hm[i]!) * k * k * (3 - 2 * k));
    }
}

/** Une nature neuve : un relief au hasard (on retire tant que A et B ne se trouvent pas), ou celui d'un fichier.
 * 6.96 : ou un désert (de grandes dunes, sur un seul étage). */
export function nouvelleNature(h: Hasard, n: number, hm?: number[], etages = 1, desert = false): Nature | undefined {
  const nb = hm || desert ? 1 : Math.max(1, Math.min(4, Math.round(etages)));
  for (let essai = 0; essai < (hm ? 1 : 20); essai++) {
    const pays = hm ? { hm, largeur: n, hauteur: n } : desert ? { hm: genererDunes(n, h), largeur: n, hauteur: n } : genererPays(n, nb, h);
    const ab = placerAB(pays.hm, pays.largeur, h, pays.hauteur);
    if (!ab) continue;
    const { a, b } = ab;
    if (desert) aplanirAutour(pays.hm, pays.largeur, a, 9, pays.hauteur);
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
      ...(desert ? { desert: true } : {}),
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

/** 6.75 : une place au terrain d'envol (en cases), et son cap. */
export interface PlaceEnvol {
  x: number;
  y: number;
  cap: number;
}

// ---------------------------------------------------------------- 6.82 : les plateformes des hautes montagnes

/** Le plafond du zeppelin et de la montgolfière (en mètres au-dessus de la mer). */
export const PLAFOND_DIRIGEABLE = 3000;
/** Plus près du sol que cela, on se pose sur le vrai relief (le rayon a touché le sol). */
export const RAYON_SOL = 250;

/** 6.82 : quand on se pose, un rayon part vers le bas : Sol, ou une plateforme de montagne selon notre altitude. */
export type ClasseAltitude = 'sol' | 'bas' | 'moyen' | 'haut' | 'tresHaut';
export const CLASSES_ALTITUDE: ClasseAltitude[] = ['sol', 'bas', 'moyen', 'haut', 'tresHaut'];
/** Les seuils (altitude au-dessus de la mer) : en dessous de 700 m, la basse montagne ; puis 1 300 m, 2 100 m. */
const SEUILS: [ClasseAltitude, number][] = [
  ['bas', 700],
  ['moyen', 1300],
  ['haut', 2100],
];
/** De combien les sommets d'un massif dépassent sa plateforme, selon la classe. */
const SURPLOMB: Record<Exclude<ClasseAltitude, 'sol'>, number> = { bas: 200, moyen: 300, haut: 420, tresHaut: 520 };
/** Jusqu'où descendent les vallées du massif, sous la plateforme (puis la brume). */
const VALLEES: Record<Exclude<ClasseAltitude, 'sol'>, number> = { bas: 300, moyen: 500, haut: 650, tresHaut: 800 };

/** La classe d'un atterrissage : notre altitude (au-dessus de la mer), et notre hauteur au-dessus du sol. */
export function classeAtterrissage(altitude: number, auDessusDuSol: number): ClasseAltitude {
  if (auDessusDuSol <= RAYON_SOL) return 'sol';
  for (const [c, s] of SEUILS) if (altitude < s) return c;
  return 'tresHaut';
}

/** L'altitude (en mètres) d'un cran de hauteur, avec l'échelle d'une Nature. */
export const altitudeCran = (h: number, mpc = 2.6, socle = 0) => socle + (Math.max(h, EAU - 6) - EAU) * mpc;

const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * 6.82 : un massif régénéré sous le dirigeable. D'abord la plateforme (au centre, plate, à l'altitude `plateforme`
 * en mètres), puis on comble : un rebord qui tombe, une couronne de sommets (certains plus hauts que nous, de la roche
 * et des neiges), et des pentes qui descendent au loin jusqu'à la mer. L'échelle (les mètres d'un cran) suit la
 * classe : plus on est haut, plus le paysage voit grand.
 */
export function genererMassif(h: Hasard, classe: Exclude<ClasseAltitude, 'sol'>, plateforme: number): Nature {
  // Un grand pays (2,5 km de côté) : notre montagne au milieu, la plateforme sur son épaule, des vallées tout
  // autour, et, au loin, une couronne de sommets pour l'horizon.
  const n = 129;
  const c = (n - 1) / 2;
  const P = Math.max(60, plateforme);
  const V = VALLEES[classe];
  const S = SURPLOMB[classe];
  // L'échelle : du fond des vallées (un cran au-dessus de l'eau) jusqu'au sommet (250).
  const FOND = EAU + 5;
  const mpc = (V + S) / (250 - FOND);
  const socle = P - V - (FOND - EAU) * mpc;
  // Le sommet de notre montagne, à quatorze cases de la plateforme, dans une direction au hasard.
  const th = h() * Math.PI * 2;
  const DP = 14;
  const sx = c + Math.cos(th) * DP;
  const sy = c + Math.sin(th) * DP;
  // Son profil : la plateforme tombe pile à l'altitude voulue, sur son flanc.
  const R1 = DP / Math.pow(-Math.log(V / (V + S)), 1 / 1.6);
  const bruit = genererRelief(n, h, 0.6);
  const bruit2 = genererRelief(n, h, 0.5);
  const hm: number[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const b = bruit[y * n + x]! / 255;
      const b2 = bruit2[y * n + x]! / 255;
      const dp = Math.hypot(x - sx, y - sy);
      const dc = Math.hypot(x - c, y - c);
      // Notre montagne (en mètres au-dessus du fond des vallées), un peu ridée.
      let m = (V + S) * Math.exp(-Math.pow(dp / R1, 1.6)) * (0.92 + 0.16 * b);
      // La couronne lointaine : des sommets, parfois plus hauts que la plateforme.
      const couronne = lisse(34, 46, dc) * (1 - lisse(56, 63, dc));
      m = Math.max(m, couronne * (V + S * 0.6) * (0.25 + 0.75 * b * (0.6 + 0.8 * b2)));
      // Les vallées : un peu de relief.
      m = Math.max(m, V * 0.12 * b2);
      // La plateforme : plate, à l'altitude voulue, et ses abords adoucis.
      const pl = 1 - lisse(3.3, 5.5, dc);
      m = m + (V - m) * pl;
      hm.push(Math.max(FOND - 3, Math.min(255, Math.round(FOND + m / mpc))));
    }
  const a = { x: Math.round(c), y: Math.round(c) };
  const b = { x: Math.round(sx), y: Math.round(sy) };
  return { n, hm, a, b, px: a.x + 0.5, py: a.y + 0.5, dir: th, mpc, socle };
}
