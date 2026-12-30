// Le Donjon (3.0) : un dungeon crawler à l'ancienne, en fil de fer, comme sur le PicoCalc.
// Une grille de cases (murs, couloirs, coffres, pièges, escaliers), un héros qui avance case
// par case, et tout ce qui arrive passe par ce que l'app sait déjà faire : la rencontre et le
// combat du Bestiaire, les trouvailles et l'inventaire, les dés.
import type { BaseQuete } from '../donnees/base';
import type { Hasard } from './hasard';
import { choisir } from './hasard';
import { ajouterEntree, arriver, lireEtat } from './jeu';
import type { BadgeId } from '../badges';
import type { Id, Moment } from './types';
import type { Declencheur } from './actions';
import type { Fp } from './combat';
import { t, type Cle, locale } from '../i18n';
import { type Carac } from './bestiaire';
import { libelleBourse, type Bourse } from './trouvailles';

/**
 * Les cases : '#' mur, '.' couloir, 'C' coffre, 'T' piège (caché), 'S' escalier, 'D' entrée (5.7 : il peut y en avoir plusieurs),
 * 'E' échelle (relie deux niveaux, à la même place), 'P' passage secret (un mur tant qu'il n'est pas ouvert).
 * 6.2, le dehors : 'H' haie (un mur végétal), 'A' arbre, 'R' rocher, 'W' eau (on les voit mais on ne les traverse pas),
 * 'O' sol à ciel ouvert, 'K' entrée de caverne (elle descend, comme un escalier).
 * 6.8 : 'L' mur libre (un mur dessiné par le joueur dans son set : statue, tapisserie, grille…).
 * 6.50, la ville (toujours sur un seul plan) : 'V' trottoir, 'X' passage piéton, 'U' arrêt de bus, 'G' station de
 * taxi (on y marche) ; 'Z' chaussée (on la voit, on ne la traverse pas) ; 'B' bâtiment, 'Q' porte d'un bâtiment
 * (on y entre en lui faisant face), 'J' haie basse.
 */
export type Case = '#' | '.' | 'C' | 'T' | 'S' | 'D' | 'E' | 'P' | 'H' | 'A' | 'R' | 'W' | 'O' | 'K' | 'L' | 'V' | 'X' | 'U' | 'G' | 'Z' | 'B' | 'Q' | 'J';
export type Cap = 0 | 1 | 2 | 3; // 0 Nord, 1 Est, 2 Sud, 3 Ouest
export type OrigineDonjon = 'hasard' | 'csv' | 'dessin';

export interface Donjon {
  id: Id;
  nom: string;
  origine: OrigineDonjon;
  largeur: number;
  hauteur: number;
  /** Les cases, ligne par ligne (largeur × hauteur caractères), niveau après niveau. */
  cases: string;
  /** Le nombre de niveaux (1 si absent) : le niveau 1 en haut, les suivants dessous. */
  niveaux?: number;
  /** Le niveau où se tient le héros (0 = le premier). */
  z?: number;
  /** Les passages secrets déjà ouverts (indices de case). */
  ouverts?: number[];
  /** Les déclencheurs posés dans l'éditeur : « à cette place, cette action fait ceci ». */
  declencheurs?: Declencheur[];
  /** Les déclencheurs « une seule fois » déjà joués. */
  joues?: string[];
  /** Les pièges repérés (on peut les désamorcer ou les enjamber) ; et les cases déjà jaugées par la Perception passive. */
  reperes?: number[];
  sentis?: number[];
  /** Le héros de tête : celui que visent les pièges. */
  tete?: Id;
  /** Jusqu'où l'on voit, en cases (5 avec une lumière ou la vision dans le noir ; 1 dans le noir). */
  portee?: number;
  /** La partie en cours. */
  x: number;
  y: number;
  cap: Cap;
  etage: number;
  /** Les cases déjà vues ('1') ou non ('0'), pour la carte. */
  vues: string;
  /** Les coffres ouverts et les pièges déclenchés (indices de case). */
  faits: number[];
  /** D'où viennent les monstres : 'srd' (les habitants des souterrains) ou un univers. */
  universId?: string;
  /** 6.73 : les escaliers et portails liés : chaque bout mène à l'autre (n'importe quel niveau). */
  liens?: Lien[];
  /** 6.73 : les monstres postés à la main : on les rencontre en entrant sur leur case. */
  postes?: Poste[];
  /** 6.73 : les postes déjà rencontrés (leurs identifiants). */
  postesVus?: string[];
  /** Le lieu de la quête dont ce donjon est le dessous (badge Lieu) ; remplacé par `portes` dès la 5.7. */
  lieuId?: Id;
  /** 5.7 : chaque entrée (case 'D') peut mener à un lieu de la quête : indice de case → lieu. */
  portes?: Record<number, Id>;
  /** 5.7 : le lieu par lequel la Compagnie est entrée (ou ressortie) en dernier. */
  porteActuelle?: Id;
  /** 5.9 : les monstres qui surgissent en marchant, de FP min à FP max (sinon, à la mesure de la Compagnie). */
  peuplement?: Peuplement;
  /** 6.8 : le set de murs de ce donjon (sinon, celui des Réglages). */
  setId?: Id;
  /** 6.50 : un donjon de ville (un seul plan, des trottoirs, des bâtiments, le taxi et le bus). */
  ville?: boolean;
  /** 6.50 : les bâtiments de la ville : indice d'une porte ('Q') → son nom et ce qu'on y fait. */
  batiments?: Record<number, Batiment>;
  /** 6.50 : les tarifs du taxi et du bus au départ de ce donjon (sinon, ceux par défaut). */
  trajets?: Partial<Record<Transport, Tarif>>;
  /** 6.57 : un donjon Nature (en Bêta) : son relief, ses points A et B, la marche (la grille ne sert pas). */
  nature?: import('./nature').Nature;
  /** 6.57 : un donjon Mer (en Bêta) : le fond, les algues, la marche. */
  mer?: import('./mer').Mer;
  /** 6.121 : un donjon Montagne (en Bêta) : une seule grande montagne, des plaines au sommet (la grille ne sert pas). */
  montagne?: import('./montagne').EtatMontagne;
  /** 6.111 : ce donjon n'est que le support d'un vrai voyage, parti du Garage (il ne paraît pas dans la liste). */
  voyage?: import('./voyageLibre').VoyageLibre;
  /** Pas faits depuis la dernière rencontre : la suivante se rapproche. */
  pas: number;
  creeLe: string;
  majLe: string;
}

/** 6.50 : ce qu'on fait dans un bâtiment : regarder des photos (le Songe), un film (les montages), attendre un badge. */
export type ChoixBatiment = 'songe' | 'films' | 'rencontre' | 'lieu';
export const CHOIX_BATIMENT: ChoixBatiment[] = ['songe', 'films', 'rencontre', 'lieu'];
export interface Batiment {
  nom: string;
  choix: ChoixBatiment[];
}
/** 6.50 : les deux façons de changer de donjon en ville. */
export type Transport = 'taxi' | 'bus';
/** Un tarif : le prix en pièces de cuivre, la durée en minutes. */
export interface Tarif {
  prix: number;
  minutes: number;
}
/** Taxi : 5 pa, 1 h 30 ; bus : 5 pc, trois fois plus long. */
export const TARIFS: Record<Transport, Tarif> = { taxi: { prix: 50, minutes: 90 }, bus: { prix: 5, minutes: 270 } };
export const tarifDe = (d: Pick<Donjon, 'trajets'>, m: Transport): Tarif => ({ ...TARIFS[m], ...d.trajets?.[m] });
/** La case du transport : 'U' l'arrêt de bus, 'G' la station de taxi. */
export const CASE_TRANSPORT: Record<Transport, Case> = { bus: 'U', taxi: 'G' };
/** Le bâtiment d'une porte : le sien, ou une porte sans nom qui propose tout. */
export const batimentEn = (d: Pick<Donjon, 'batiments'>, i: number): Batiment => d.batiments?.[i] ?? { nom: '', choix: [...CHOIX_BATIMENT] };
/** Un donjon de ville : il a des trottoirs. */
export const estUrbain = (d: Grille) => /[VXUG]/.test(d.cases);

const IDS_CAPS = ['nord', 'est', 'sud', 'ouest'] as const;
/** Nord, Est, Sud, Ouest : lus dans la langue courante (NOMS_CAPS[0], NOMS_CAPS.map…). */
export const NOMS_CAPS: readonly string[] = new Proxy([...IDS_CAPS], {
  get: (a, k) => (typeof k === 'string' && /^\d$/.test(k) && a[Number(k)] ? t(`cap.${a[Number(k)]!}`) : Reflect.get(a, k)),
});

/** Une grille : une ou plusieurs couches de largeur × hauteur cases. */
export type Grille = Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> & { z?: number };

export const nbNiveaux = (g: Grille) => Math.max(1, Math.round(g.cases.length / (g.largeur * g.hauteur)));

/** « Pos 12/07 · Dir Nord » : la colonne (x) puis la ligne (y), comptées depuis 0 comme dans l'éditeur. */
export function position(d: Pick<Donjon, 'x' | 'y' | 'cap'> & { z?: number; niveaux?: number }): string {
  const deux = (n: number) => String(n).padStart(2, '0');
  const niv = (d.niveaux ?? 1) > 1 ? t('donjon.niv', { n: (d.z ?? 0) + 1 }) : '';
  return t('donjon.position', { x: deux(d.x), y: deux(d.y), niv, cap: NOMS_CAPS[d.cap]! });
}
const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;

// ---------------------------------------------------------------- la grille

/** L'indice d'une case (au niveau z, par défaut celui du héros). */
export const indice = (d: Pick<Donjon, 'largeur' | 'hauteur'> & { z?: number }, x: number, y: number, z = d.z ?? 0) =>
  z * d.largeur * d.hauteur + y * d.largeur + x;

/** La case telle qu'on la vit : un passage secret fermé est un mur, ouvert c'est un couloir. */
export function caseEn(d: Grille & { ouverts?: number[] }, x: number, y: number, z = d.z ?? 0): Case {
  if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur || z < 0 || z >= nbNiveaux(d)) return '#';
  const i = indice(d, x, y, z);
  const c = d.cases[i] as Case;
  if (c === 'P') return d.ouverts?.includes(i) ? '.' : '#';
  return c;
}

/** La case telle qu'elle est dessinée (un passage secret reste 'P'). */
export function caseBrute(d: Grille, x: number, y: number, z = d.z ?? 0): Case {
  if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur || z < 0 || z >= nbNiveaux(d)) return '#';
  return d.cases[indice(d, x, y, z)] as Case;
}

/** Une case qu'on ne traverse pas : un mur, une haie, un arbre, un rocher, l'eau (6.2) ; la chaussée, un bâtiment (6.50). */
export const estMur = (c: Case) => '#LHARWZBQJ'.includes(c);
/** Une paroi : elle arrête le regard (un mur, une haie, un bâtiment). Un arbre, un rocher, l'eau ou la chaussée laissent voir derrière. */
export const bloqueVue = (c: Case) => '#HLBQJ'.includes(c);
/** 6.50 : la ville à ciel ouvert : le trottoir, le passage piéton, les arrêts, la chaussée. */
export const solDeVille = (c: Case) => 'VXUGZ'.includes(c);
/** Ce qui fait descendre : un escalier, une entrée de caverne (6.2). */
export const descend = (c: Case) => c === 'S' || c === 'K';

/**
 * 6.3 : la case est-elle à ciel ouvert ? Le sol du dehors, oui. Un coffre, un piège, une entrée ou une caverne
 * posés dehors (une case voisine est à ciel ouvert) aussi. Un couloir, un escalier, une échelle : jamais.
 */
export function dehorsEn(d: Grille & { ouverts?: number[] }, x: number, y: number, z = d.z ?? 0): boolean {
  const c = caseEn(d, x, y, z);
  if (c === 'O' || solDeVille(c)) return true;
  if (c !== 'C' && c !== 'T' && c !== 'D' && c !== 'K') return false;
  return [0, 1, 2, 3].some((k) => {
    const v = caseEn(d, x + DX[k as Cap], y + DY[k as Cap], z);
    return v === 'O' || solDeVille(v);
  });
}

/** 6.3 : nager devant soi : la rive d'en face, si l'on peut y prendre pied, après une ou plusieurs cases d'eau. */
export function rivedEnFace(d: Donjon): { x: number; y: number } | undefined {
  let k = 1;
  while (caseEn(d, d.x + DX[d.cap] * k, d.y + DY[d.cap] * k) === 'W') k++;
  if (k === 1) return undefined;
  const x = d.x + DX[d.cap] * k;
  const y = d.y + DY[d.cap] * k;
  return estMur(caseEn(d, x, y)) ? undefined : { x, y };
}

/** 6.3 : traverser l'eau à la nage, jusqu'à la rive d'en face. */
export function traverser(d: Donjon): Donjon {
  const r = rivedEnFace(d);
  if (!r) return d;
  const pas = Math.abs(r.x - d.x) + Math.abs(r.y - d.y);
  return voir({ ...d, ...r, pas: d.pas + pas });
}

/** La case à `avant` pas devant et `cote` pas sur le côté (négatif = gauche), vue depuis le héros. */
export function relative(d: Grille & Pick<Donjon, 'x' | 'y' | 'cap'> & { ouverts?: number[] }, avant: number, cote: number): Case {
  const c = d.cap;
  const droite = ((c + 1) % 4) as Cap;
  const x = d.x + DX[c] * avant + DX[droite] * cote;
  const y = d.y + DY[c] * avant + DY[droite] * cote;
  return caseEn(d, x, y);
}

/** Les coordonnées de la case à `avant` pas devant, `cote` sur le côté. */
export function devant(d: Pick<Donjon, 'x' | 'y' | 'cap'>, avant = 1, cote = 0): { x: number; y: number } {
  const droite = ((d.cap + 1) % 4) as Cap;
  return { x: d.x + DX[d.cap] * avant + DX[droite] * cote, y: d.y + DY[d.cap] * avant + DY[droite] * cote };
}

function remplacer(s: string, i: number, c: string): string {
  return s.slice(0, i) + c + s.slice(i + 1);
}

// ---------------------------------------------------------------- génération au hasard

/**
 * 6.3 : l'allure d'un donjon au hasard : sous terre, en forêt, en labyrinthe de haies, ou mêlant ruines et forêt.
 * 6.56 : le marais (en Bêta), pour un petit ou un moyen terrain seulement.
 */
export type StyleDonjon = 'interieur' | 'foret' | 'haies' | 'mixte' | 'marais';
export const STYLES_DONJON: StyleDonjon[] = ['interieur', 'foret', 'haies', 'mixte', 'marais'];
/** 6.56 : les styles en Bêta (cachés sans elle). */
export const STYLES_BETA: StyleDonjon[] = ['marais'];
/** 6.56 : les tailles permises à un style (0 petit, 1 moyen, 2 grand) : le marais ne va pas au-delà du moyen. */
export const taillesPermises = (s: StyleDonjon): number[] => (s === 'marais' ? [0, 1] : [0, 1, 2]);

/** Un labyrinthe creusé (backtracker), avec quelques salles et boucles, puis peuplé ; 6.3 : puis habillé selon son style. */
export function genererDonjon(etage: number, h: Hasard, taille?: number, style: StyleDonjon = 'interieur'): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  // Toujours impair : les couloirs sont sur les cases impaires.
  const t = taille ?? Math.min(41, 15 + 4 * (etage - 1));
  const n = t % 2 ? t : t + 1;
  const g: string[] = Array.from({ length: n * n }, () => '#');
  const pose = (x: number, y: number, c: string) => (g[y * n + x] = c);
  const lit = (x: number, y: number) => g[y * n + x]!;
  // 1. Le labyrinthe.
  const pile: [number, number][] = [[1, 1]];
  pose(1, 1, '.');
  while (pile.length) {
    const [x, y] = pile[pile.length - 1]!;
    const voisins = [0, 1, 2, 3]
      .map((k) => [x + DX[k as Cap] * 2, y + DY[k as Cap] * 2, k] as const)
      .filter(([a, b]) => a > 0 && b > 0 && a < n - 1 && b < n - 1 && lit(a, b) === '#');
    if (!voisins.length) {
      pile.pop();
      continue;
    }
    const [a, b, k] = choisir(voisins, h);
    pose(x + DX[k as Cap], y + DY[k as Cap], '.');
    pose(a, b, '.');
    pile.push([a, b]);
  }
  // 2. Des salles.
  const salles = 1 + Math.floor(n / 10) + Math.floor(h() * 3);
  for (let s = 0; s < salles; s++) {
    const w = 2 + Math.floor(h() * 3) * 2 + 1;
    const hh = 2 + Math.floor(h() * 2) * 2 + 1;
    const x0 = 1 + 2 * Math.floor(h() * Math.max(1, (n - 2 - w) / 2));
    const y0 = 1 + 2 * Math.floor(h() * Math.max(1, (n - 2 - hh) / 2));
    for (let y = y0; y < Math.min(n - 1, y0 + hh); y++) for (let x = x0; x < Math.min(n - 1, x0 + w); x++) pose(x, y, '.');
  }
  // 3. Quelques boucles : un labyrinthe parfait lasse vite.
  for (let k = 0; k < n; k++) {
    const x = 1 + Math.floor(h() * (n - 2));
    const y = 1 + Math.floor(h() * (n - 2));
    if (lit(x, y) !== '#') continue;
    const horiz = lit(x - 1, y) === '.' && lit(x + 1, y) === '.';
    const vert = lit(x, y - 1) === '.' && lit(x, y + 1) === '.';
    if (horiz !== vert) pose(x, y, '.');
  }
  const d = { largeur: n, hauteur: n, cases: g.join('') };
  const peuple = peupler(d, h);
  return style === 'interieur' ? peuple : habiller(peuple, style, h);
}

/**
 * 6.3 : habiller un donjon creusé pour le dehors. Les murs deviennent des haies, des arbres, des rochers ;
 * les couloirs, du sol à ciel ouvert. Rien ne se ferme : seuls des murs s'ouvrent, et l'eau ne coupe jamais
 * un chemin. En mixte, une ruine de pierre reste debout au milieu de la forêt. L'escalier du dehors devient
 * une entrée de caverne.
 */
export function habiller(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>, style: Exclude<StyleDonjon, 'interieur'>, h: Hasard): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  const { largeur: L, hauteur: H } = d;
  const g = [...d.cases];
  // La ruine de pierre du mixte : un rectangle qui garde ses murs et ses couloirs.
  const rw = Math.max(5, Math.floor(L * 0.45)) | 1;
  const rh = Math.max(5, Math.floor(H * 0.45)) | 1;
  const rx = 1 + 2 * Math.floor(h() * Math.max(1, (L - 2 - rw) / 2));
  const ry = 1 + 2 * Math.floor(h() * Math.max(1, (H - 2 - rh) / 2));
  const ruine = (x: number, y: number) => style === 'mixte' && x >= rx && x < rx + rw && y >= ry && y < ry + rh;
  const bord = (x: number, y: number) => x === 0 || y === 0 || x === L - 1 || y === H - 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < L; x++) {
      const i = y * L + x;
      if (ruine(x, y)) continue;
      const c = g[i]!;
      if (c === '.') g[i] = 'O';
      else if (c === '#') {
        // 6.56 : le marais : une lisière d'arbres morts et de roseaux tout autour, et dedans l'eau stagnante,
        // les roseaux, quelques arbres et rochers ; çà et là, un îlot de terre ferme s'ouvre sur le chemin.
        if (style === 'marais') {
          if (bord(x, y)) g[i] = h() < 0.6 ? 'A' : 'H';
          else if (h() < 0.1) g[i] = 'O';
          else {
            const r = h();
            g[i] = r < 0.5 ? 'W' : r < 0.8 ? 'H' : r < 0.95 ? 'A' : 'R';
          }
        } else if (style === 'haies') g[i] = !bord(x, y) && h() < 0.06 ? 'A' : 'H';
        else if (bord(x, y)) g[i] = h() < 0.75 ? 'A' : 'H';
        // La forêt s'éclaircit : un tiers des murs s'ouvre en clairières.
        else if (h() < 0.3) g[i] = 'O';
        else {
          const r = h();
          g[i] = r < 0.62 ? 'A' : r < 0.85 ? 'H' : 'R';
        }
      }
    }
  let cases = g.join('');
  // L'eau : une ou deux mares, posées case à case, sans jamais couper un chemin.
  if (style !== 'haies' && style !== 'marais') {
    const total = (s: string) => [...s].filter((c) => !estMur(c as Case)).length;
    const depart = premiereCaseLibre({ largeur: L, hauteur: H, cases });
    const joignables = (s: string) => (depart ? distances({ largeur: L, hauteur: H, cases: s }, depart.x, depart.y).filter((v) => v >= 0).length : 0);
    const mares = 1 + Math.floor(h() * 2);
    for (let m = 0; m < mares; m++) {
      const libres = [...cases].flatMap((c, i) => (c === 'O' && !ruine(i % L, Math.floor(i / L)) ? [i] : []));
      if (!libres.length) break;
      let file = [libres[Math.floor(h() * libres.length)]!];
      for (let k = 0; k < 4 && file.length; k++) {
        const i = file.shift()!;
        if (cases[i] !== 'O') continue;
        const essai = remplacer(cases, i, 'W');
        if (joignables(essai) !== total(essai)) continue;
        cases = essai;
        const x = i % L;
        const y = Math.floor(i / L);
        file = [...file, ...[0, 1, 2, 3].map((q) => (y + DY[q as Cap]) * L + x + DX[q as Cap])];
      }
    }
  }
  // L'escalier du dehors : une entrée de caverne.
  const s = cases.indexOf('S');
  if (s >= 0 && !ruine(s % L, Math.floor(s / L))) cases = remplacer(cases, s, 'K');
  return { largeur: L, hauteur: H, cases };
}

/** 6.50 : les tailles d'un quartier (petit, moyen, grand), toujours sur un seul plan. */
export const TAILLES_VILLE = [21, 31, 41] as const;

/**
 * 6.50 : un quartier au hasard. Une rue tous les dix pas, dans les deux sens : deux files de chaussée bordées
 * d'un trottoir de chaque côté ; un passage piéton là où le trottoir traverse la rue. Entre les rues, des pâtés
 * de bâtiments, avec leurs portes sur le trottoir, quelques jardins (haies basses, arbres) ; un arrêt de bus et
 * une station de taxi sur le trottoir ; l'entrée au bord du quartier. Tout trottoir rejoint tous les autres.
 */
export function genererQuartier(taille: number, h: Hasard): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> & { portes: number[] } {
  const n = Math.max(11, Math.min(100, taille));
  // Le rôle d'une rangée : 'z' chaussée, 'v' trottoir, 'b' pâté de maisons.
  const role = (k: number) => {
    const m = k % 10;
    return m === 4 || m === 5 ? 'z' : m === 3 || m === 6 ? 'v' : 'b';
  };
  const g: Case[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const rx = role(x);
      const ry = role(y);
      if (rx === 'z' && ry === 'z') g.push('Z');
      // Le trottoir qui traverse la rue : un passage piéton.
      else if ((rx === 'z' && ry === 'v') || (ry === 'z' && rx === 'v')) g.push('X');
      else if (rx === 'z' || ry === 'z') g.push('Z');
      else if (rx === 'v' || ry === 'v') g.push('V');
      else g.push('B');
    }
  // Le quartier se ferme sur ses bords : les rues finissent contre une façade.
  for (let k = 0; k < n * n; k++) if (k < n || k >= n * (n - 1) || k % n === 0 || k % n === n - 1) g[k] = 'B';
  const lit = (x: number, y: number): Case => (x < 0 || y < 0 || x >= n || y >= n ? 'B' : g[y * n + x]!);
  const pose = (x: number, y: number, c: Case) => (g[y * n + x] = c);
  const voisinTrottoir = (x: number, y: number) => [0, 1, 2, 3].some((k) => lit(x + DX[k as Cap], y + DY[k as Cap]) === 'V');
  // Les façades : une porte de temps en temps, un jardin (haie basse, arbre) ailleurs.
  const portes: number[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (lit(x, y) !== 'B' || !voisinTrottoir(x, y)) continue;
      const r = h();
      if (r < 0.2) {
        pose(x, y, 'Q');
        portes.push(y * n + x);
      } else if (r < 0.3) pose(x, y, 'J');
      else if (r < 0.36) pose(x, y, 'A');
    }
  // Au moins une porte.
  if (!portes.length) {
    const i = g.findIndex((c, k) => c === 'B' && voisinTrottoir(k % n, Math.floor(k / n)));
    if (i >= 0) {
      g[i] = 'Q';
      portes.push(i);
    }
  }
  // L'arrêt de bus et la station de taxi, sur deux trottoirs.
  const trottoirs = () => g.flatMap((c, i) => (c === 'V' ? [i] : []));
  for (const c of ['U', 'G'] as const) {
    const l = trottoirs();
    if (l.length) g[l[Math.floor(h() * l.length)]!] = c;
  }
  // L'entrée : le premier trottoir, en haut à gauche du quartier.
  const entree = trottoirs()[0];
  if (entree !== undefined) g[entree] = 'D';
  return { largeur: n, hauteur: n, cases: g.join(''), portes };
}

/** 6.50 : des noms de bâtiments, pour les portes d'un quartier au hasard. */
export function nommerBatiments(portes: number[], noms: string[], h: Hasard): Record<number, Batiment> {
  const reste = [...noms];
  const r: Record<number, Batiment> = {};
  for (const i of portes) {
    if (!reste.length) reste.push(...noms);
    const nom = reste.splice(Math.floor(h() * reste.length), 1)[0]!;
    r[i] = { nom, choix: [...CHOIX_BATIMENT] };
  }
  return r;
}

/** 6.50 : payer `prix` pièces de cuivre, en faisant la monnaie ; rien si la bourse n'y suffit pas. */
export function payer(b: Bourse, prix: number): Bourse | undefined {
  const total = b.po * 100 + b.pa * 10 + b.pc;
  if (total < prix) return undefined;
  let reste = total - prix;
  const po = Math.min(b.po, Math.floor(reste / 100));
  reste -= po * 100;
  const pa = Math.min(b.pa + (b.po - po) * 10, Math.floor(reste / 10));
  return { po, pa, pc: reste - pa * 10 };
}
/** 6.50 : un prix en pièces de cuivre, lisible : « 5 pa », « 1 po, 2 pa », « gratuit ». */
export function prixLisible(prix: number): string {
  if (prix <= 0) return t('ville.gratuit');
  return libelleBourse({ po: Math.floor(prix / 100), pa: Math.floor((prix % 100) / 10), pc: prix % 10 });
}
/** 6.50 : une durée en minutes : « 1 h 30 », « 4 h 30 », « 45 min ». */
export function dureeLisible(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (!h) return t('ville.dureeM', { m });
  return m ? t('ville.dureeHM', { h, m: String(m).padStart(2, '0') }) : t('ville.dureeH', { h });
}

/** 6.50 : le donjon de ville où revenir après un badge, un film ou des photos pris dans un bâtiment. */
const CLE_RETOUR_VILLE = 'nfcquest.ville.retour';
export function retenirRetourVille(id: Id) {
  try {
    localStorage.setItem(CLE_RETOUR_VILLE, id);
  } catch {
    // Sans stockage, pas de retour proposé : on retrouve le donjon dans la liste.
  }
}
export function lireRetourVille(): Id | undefined {
  try {
    return localStorage.getItem(CLE_RETOUR_VILLE) ?? undefined;
  } catch {
    return undefined;
  }
}
export function oublierRetourVille() {
  try {
    localStorage.removeItem(CLE_RETOUR_VILLE);
  } catch {
    // rien à oublier
  }
}

/** La porte que le héros a devant lui (en ville). */
export function porteDevant(d: Donjon): number | undefined {
  const p = devant(d, 1, 0);
  return caseEn(d, p.x, p.y) === 'Q' ? indice(d, p.x, p.y) : undefined;
}

/** Les distances (en pas) depuis une case, pour placer l'escalier au plus loin. */
export function distances(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>, x0: number, y0: number): number[] {
  const dist = Array.from({ length: d.largeur * d.hauteur }, () => -1);
  const file: [number, number][] = [[x0, y0]];
  dist[y0 * d.largeur + x0] = 0;
  while (file.length) {
    const [x, y] = file.shift()!;
    for (let k = 0; k < 4; k++) {
      const a = x + DX[k as Cap];
      const b = y + DY[k as Cap];
      if (estMur(caseEn(d, a, b)) || dist[b * d.largeur + a]! >= 0) continue;
      dist[b * d.largeur + a] = dist[y * d.largeur + x]! + 1;
      file.push([a, b]);
    }
  }
  return dist;
}

/** Le départ, l'escalier au plus loin, des coffres dans les culs-de-sac, des pièges dans les couloirs. */
export function peupler(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>, h: Hasard): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  let cases = d.cases;
  const depart = premiereCaseLibre(d);
  if (!depart) return d;
  cases = remplacer(cases, indice(d, depart.x, depart.y), 'D');
  const dd = { ...d, cases };
  const dist = distances(dd, depart.x, depart.y);
  let loin = -1;
  dist.forEach((v, i) => {
    if (v > (loin >= 0 ? dist[loin]! : 0) && cases[i] === '.') loin = i;
  });
  if (loin >= 0) cases = remplacer(cases, loin, 'S');
  const libres = [...cases].flatMap((c, i) => (c === '.' && dist[i]! > 3 ? [i] : []));
  const ouverts = (i: number) => [0, 1, 2, 3].filter((k) => !estMur(caseEn({ ...d, cases }, (i % d.largeur) + DX[k as Cap], Math.floor(i / d.largeur) + DY[k as Cap]))).length;
  const culs = libres.filter((i) => ouverts(i) === 1);
  const couloirs = libres.filter((i) => ouverts(i) === 2);
  const n = Math.max(2, Math.round((d.largeur * d.hauteur) / 120));
  for (let k = 0; k < n && culs.length; k++) cases = remplacer(cases, culs.splice(Math.floor(h() * culs.length), 1)[0]!, 'C');
  for (let k = 0; k < n && couloirs.length; k++) cases = remplacer(cases, couloirs.splice(Math.floor(h() * couloirs.length), 1)[0]!, 'T');
  return { ...d, cases };
}

function premiereCaseLibre(d: Grille): { x: number; y: number; z: number } | undefined {
  const plan = d.largeur * d.hauteur;
  const dej = d.cases.indexOf('D');
  if (dej >= 0) return { x: (dej % plan) % d.largeur, y: Math.floor((dej % plan) / d.largeur), z: Math.floor(dej / plan) };
  for (let z = 0; z < nbNiveaux(d); z++)
    for (let y = 1; y < d.hauteur - 1; y++) for (let x = 1; x < d.largeur - 1; x++) if (!estMur(caseEn(d, x, y, z))) return { x, y, z };
  return undefined;
}

// ---------------------------------------------------------------- CSV (le format du PicoCalc)

/** 6.73 : jusqu'à 24 niveaux, de 160 × 160 cases au plus (de quoi tenir les grands donjons). */
export const MAX_NIVEAUX = 24;
export const MAX_COTE = 160;

/** 6.73 : un point du donjon (colonne, ligne, niveau). */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}
/** 6.73 : un escalier (ou un portail) lié : on passe d'un bout à l'autre. */
export interface Lien {
  a: Point3;
  b: Point3;
}
/** 6.73 : un monstre posté à la main (son nom, tel que le Bestiaire le connaît, et leur nombre). */
export interface Poste extends Point3 {
  id: string;
  creature: string;
  nombre: number;
}

const memePoint = (p: Point3, x: number, y: number, z: number) => p.x === x && p.y === y && p.z === z;

/** 6.73 : l'autre bout du lien qui part d'ici, s'il y en a un. */
export function lienIci(d: Pick<Donjon, 'liens' | 'x' | 'y' | 'z'>): Point3 | undefined {
  const z = d.z ?? 0;
  for (const l of d.liens ?? []) {
    if (memePoint(l.a, d.x, d.y, z)) return l.b;
    if (memePoint(l.b, d.x, d.y, z)) return l.a;
  }
  return undefined;
}

/** 6.73 : le monstre posté ici, pas encore rencontré. */
export function posteIci(d: Pick<Donjon, 'postes' | 'postesVus' | 'x' | 'y' | 'z'>): Poste | undefined {
  const z = d.z ?? 0;
  return (d.postes ?? []).find((p) => memePoint(p, d.x, d.y, z) && !(d.postesVus ?? []).includes(p.id));
}

/**
 * 6.73 : les lignes en plus du CSV (des commentaires, que les anciens lecteurs ignorent) :
 * « # lien x,y,z > x,y,z » et « # poste x,y,z nombre Nom de la créature ». Les niveaux comptent depuis 1.
 */
export function extrasCsv(texte: string): { liens: Lien[]; postes: Poste[] } {
  const liens: Lien[] = [];
  const postes: Poste[] = [];
  const pt = (s: string): Point3 | undefined => {
    const v = s.split(',').map((x) => Number(x.trim()));
    return v.length === 3 && v.every((n) => Number.isInteger(n)) ? { x: v[0]!, y: v[1]!, z: v[2]! - 1 } : undefined;
  };
  for (const brut of texte.replace(/\r/g, '').split('\n')) {
    const l = brut.trim();
    const mL = /^#\s*lien\s+([-\d\s,]+?)\s*>\s*([-\d\s,]+)$/i.exec(l);
    if (mL) {
      const a = pt(mL[1]!);
      const b = pt(mL[2]!);
      if (a && b) liens.push({ a, b });
      continue;
    }
    const mP = /^#\s*poste\s+([-\d\s,]+?)\s+(\d+)\s+(.+)$/i.exec(l);
    if (mP) {
      const p = pt(mP[1]!);
      if (p) postes.push({ ...p, id: crypto.randomUUID(), nombre: Math.max(1, Math.min(20, Number(mP[2]))), creature: mP[3]!.trim() });
    }
  }
  return { liens, postes };
}

/** 6.73 : les liens et les postes, en lignes de commentaire du CSV. */
export function extrasVersCsv(d: Pick<Donjon, 'liens' | 'postes'>): string {
  const p = (q: Point3) => `${q.x},${q.y},${q.z + 1}`;
  return [...(d.liens ?? []).map((l) => `# lien ${p(l.a)} > ${p(l.b)}`), ...(d.postes ?? []).map((q) => `# poste ${p(q)} ${q.nombre} ${q.creature}`)].join('\n');
}

/**
 * 0 = couloir, 1 = mur, comme le DC06c du PicoCalc ; en plus, 2 = coffre, 3 = piège, 4 = escalier,
 * 5 = entrée (une ou plusieurs), 6 = échelle, 7 = passage secret ; 6.2, le dehors : 8 = haie, 9 = arbre,
 * 10 = rocher, 11 = eau, 12 = sol à ciel ouvert, 13 = entrée de caverne ; 6.8 : 14 = mur libre ; 6.50, la ville :
 * 15 = trottoir, 16 = chaussée, 17 = passage piéton, 18 = bâtiment, 19 = porte, 20 = haie basse, 21 = arrêt de bus,
 * 22 = station de taxi. Plusieurs niveaux : une ligne « --- » entre deux.
 * Les bords sont remis en mur, sauf s'ils sont déjà un obstacle (une haie, des arbres…).
 * Séparateurs acceptés : virgule, point-virgule, tabulation, espace.
 */
const CODES_CSV: Record<string, Case> = {
  '0': '.', '1': '#', '2': 'C', '3': 'T', '4': 'S', '5': 'D', '6': 'E', '7': 'P',
  '8': 'H', '9': 'A', '10': 'R', '11': 'W', '12': 'O', '13': 'K', '14': 'L',
  // 6.50, la ville.
  '15': 'V', '16': 'Z', '17': 'X', '18': 'B', '19': 'Q', '20': 'J', '21': 'U', '22': 'G',
};
export function lireCsv(texte: string): Grille {
  const blocs: string[][] = [[]];
  for (const brut of texte.replace(/\r/g, '').split('\n')) {
    const l = brut.trim();
    if (/^-{3,}/.test(l)) {
      if (blocs[blocs.length - 1]!.length) blocs.push([]);
      continue;
    }
    if (l && !l.startsWith('#') && !l.startsWith("'")) blocs[blocs.length - 1]!.push(l);
  }
  const couches = blocs.filter((b) => b.length).map((b) => b.map((l) => l.split(/[,;\t ]+/).filter(Boolean)));
  if (!couches.length) throw new Error(t('donjon.erreur.vide'));
  if (couches.length > MAX_NIVEAUX) throw new Error(t('donjon.erreur.neuf'));
  const largeur = Math.max(...couches.flat().map((r) => r.length));
  const hauteur = Math.max(...couches.map((c) => c.length));
  if (largeur < 3 || hauteur < 3) throw new Error(t('donjon.erreur.petit'));
  if (largeur > MAX_COTE || hauteur > MAX_COTE) throw new Error(t('donjon.erreur.grand'));
  const code = CODES_CSV;
  // 6.50 : une ville se ferme sur des façades, pas sur des murs de pierre.
  const ville = couches.flat(2).some((v) => ['15', '17', '21', '22'].includes(v));
  let cases = '';
  for (const rangs of couches)
    for (let y = 0; y < hauteur; y++)
      for (let x = 0; x < largeur; x++) {
        const bord = x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1;
        const v = rangs[y]?.[x];
        const c = (v !== undefined && code[v]) || '#';
        cases += bord && !estMur(c) ? (ville ? 'B' : '#') : c;
      }
  const d = { largeur, hauteur, cases };
  if (!premiereCaseLibre(d)) throw new Error(t('donjon.erreur.couloir'));
  return d;
}

export function versCsv(d: Grille): string {
  const code = Object.fromEntries(Object.entries(CODES_CSV).map(([k, c]) => [c, k])) as Record<Case, string>;
  const out: string[] = [];
  const plan = d.largeur * d.hauteur;
  for (let z = 0; z < nbNiveaux(d); z++) {
    if (z) out.push('---');
    for (let y = 0; y < d.hauteur; y++) {
      const debut = z * plan + y * d.largeur;
      out.push([...d.cases.slice(debut, debut + d.largeur)].map((c) => code[c as Case]).join(','));
    }
  }
  return out.join('\n') + '\n';
}

/** 6.50 : un quartier vide pour l'éditeur : des façades tout autour, du trottoir dedans, l'entrée en haut à gauche. */
export function grilleVilleVide(n: number): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  let cases = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) cases += x === 0 || y === 0 || x === n - 1 || y === n - 1 ? 'B' : x === 1 && y === 1 ? 'D' : 'V';
  return { largeur: n, hauteur: n, cases };
}

/** Une grille vide, entourée de murs, pour l'éditeur. */
export function grilleVide(largeur: number, hauteur: number): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  let cases = '';
  for (let y = 0; y < hauteur; y++) for (let x = 0; x < largeur; x++) cases += x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1 ? '#' : '.';
  return { largeur, hauteur, cases };
}

export function poserCase(d: Grille, x: number, y: number, c: Case, z = 0): string {
  // Les bords restent fermés : un mur, ou un obstacle du dehors (une haie, des arbres…).
  if ((x <= 0 || y <= 0 || x >= d.largeur - 1 || y >= d.hauteur - 1) && !estMur(c)) return d.cases;
  if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur) return d.cases;
  let cases = d.cases;
  return remplacer(cases, indice(d, x, y, z), c);
}

/** Un niveau de plus, dessous : tout en murs, sauf l'intérieur en couloir comme une grille neuve. */
export function ajouterNiveau(d: Grille): string {
  return d.cases + grilleVide(d.largeur, d.hauteur).cases;
}

/** Retirer le dernier niveau (il en reste toujours un). */
export function retirerNiveau(d: Grille): string {
  const n = nbNiveaux(d);
  return n <= 1 ? d.cases : d.cases.slice(0, (n - 1) * d.largeur * d.hauteur);
}

// ---------------------------------------------------------------- la partie

export function nouveauDonjon(
  grille: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>,
  nom: string,
  origine: OrigineDonjon,
  extra: {
    universId?: string;
    lieuId?: Id;
    portes?: Record<number, Id>;
    etage?: number;
    declencheurs?: Declencheur[];
    ville?: boolean;
    batiments?: Record<number, Batiment>;
    trajets?: Partial<Record<Transport, Tarif>>;
  } = {},
  maintenant = new Date(),
): Donjon {
  const depart = premiereCaseLibre(grille) ?? { x: 1, y: 1, z: 0 };
  // Le héros regarde vers le premier couloir ouvert.
  const cap = ([0, 1, 2, 3] as Cap[]).find((k) => !estMur(caseEn(grille, depart.x + DX[k], depart.y + DY[k], depart.z))) ?? 0;
  const niveaux = nbNiveaux(grille);
  const d: Donjon = {
    id: crypto.randomUUID(),
    nom,
    origine,
    ...grille,
    x: depart.x,
    y: depart.y,
    cap,
    etage: extra.etage ?? 1,
    vues: '0'.repeat(grille.cases.length),
    faits: [],
    pas: 0,
    creeLe: maintenant.toISOString(),
    majLe: maintenant.toISOString(),
    ...(extra.universId ? { universId: extra.universId } : {}),
    ...(extra.lieuId ? { lieuId: extra.lieuId } : {}),
    ...(extra.portes && Object.keys(extra.portes).length ? { portes: extra.portes } : {}),
    ...(niveaux > 1 ? { niveaux, z: depart.z } : {}),
    ...(extra.declencheurs?.length ? { declencheurs: extra.declencheurs } : {}),
    ...(extra.ville || estUrbain(grille) ? { ville: true } : {}),
    ...(extra.batiments && Object.keys(extra.batiments).length ? { batiments: extra.batiments } : {}),
    ...(extra.trajets && Object.keys(extra.trajets).length ? { trajets: extra.trajets } : {}),
  };
  return voir(d);
}

/** Marque comme vues les cases autour du héros et devant lui (jusqu'au premier mur). */
export function voir(d: Donjon): Donjon {
  let vues = d.vues;
  const marque = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur) return;
    vues = remplacer(vues, indice(d, x, y), '1');
  };
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) marque(d.x + dx, d.y + dy);
  for (let k = 1; k <= (d.portee ?? 5); k++) {
    const x = d.x + DX[d.cap] * k;
    const y = d.y + DY[d.cap] * k;
    marque(x, y);
    const droite = ((d.cap + 1) % 4) as Cap;
    marque(x + DX[droite], y + DY[droite]);
    marque(x - DX[droite], y - DY[droite]);
    if (bloqueVue(caseEn(d, x, y))) break;
  }
  return { ...d, vues };
}

export type Geste = 'avancer' | 'reculer' | 'gauche' | 'droite' | 'pas-gauche' | 'pas-droite';

/** Bouger : true si le héros a changé de case. */
export function bouger(d: Donjon, g: Geste): { d: Donjon; deplace: boolean } {
  if (g === 'gauche' || g === 'droite') {
    const cap = ((d.cap + (g === 'droite' ? 1 : 3)) % 4) as Cap;
    return { d: voir({ ...d, cap }), deplace: false };
  }
  const sens = g === 'avancer' ? d.cap : g === 'reculer' ? (((d.cap + 2) % 4) as Cap) : g === 'pas-droite' ? (((d.cap + 1) % 4) as Cap) : (((d.cap + 3) % 4) as Cap);
  const x = d.x + DX[sens];
  const y = d.y + DY[sens];
  if (estMur(caseEn(d, x, y))) return { d, deplace: false };
  return { d: voir({ ...d, x, y, pas: d.pas + 1 }), deplace: true };
}

export type Evenement =
  | { type: 'coffre'; i: number }
  | { type: 'piege'; i: number }
  /** Un piège qu'on a repéré avant de marcher dessus. */
  | { type: 'piege-repere'; i: number }
  | { type: 'escalier' }
  | { type: 'rencontre' };

/**
 * Ce qui arrive en entrant dans une case : son contenu d'abord, sinon peut-être une rencontre.
 * La chance de rencontre monte avec les pas (3 % par pas, au plus 35 %), et retombe après.
 * `facteur` suit le réglage (0 : jamais, 0,5 : rares, 1 : normales, 2 : fréquentes).
 */
export function evenementSur(d: Donjon, h: Hasard, facteur = 1): Evenement | undefined {
  const i = indice(d, d.x, d.y);
  const c = d.cases[i] as Case;
  if (c === 'C' && !d.faits.includes(i)) return { type: 'coffre', i };
  if (c === 'T' && !d.faits.includes(i)) return d.reperes?.includes(i) ? { type: 'piege-repere', i } : { type: 'piege', i };
  if (descend(c)) return { type: 'escalier' };
  if (facteur > 0 && d.pas >= 4 && h() < Math.min(0.35 * facteur, 0.03 * d.pas * facteur)) return { type: 'rencontre' };
  return undefined;
}

export const marquerFait = (d: Donjon, i: number): Donjon => ({ ...d, faits: [...d.faits, i] });
export const reposerRencontres = (d: Donjon): Donjon => ({ ...d, pas: 0 });

// ---------------------------------------------------------------- les niveaux, échelles et passages secrets

/**
 * Où mène la case du héros. Monter : une échelle qui continue au-dessus, ou l'escalier d'en haut
 * qui débouche ici. Descendre : une échelle qui continue dessous, ou un escalier (vers le niveau
 * suivant ; dans un donjon au hasard, vers un étage tout neuf).
 */
export function passages(d: Donjon): { monter: boolean; descendre: 'niveau' | 'etage' | false } {
  const z = d.z ?? 0;
  const n = nbNiveaux(d);
  const ici = caseBrute(d, d.x, d.y);
  const dessus = z > 0 ? caseBrute(d, d.x, d.y, z - 1) : '#';
  const dessous = z + 1 < n ? caseBrute(d, d.x, d.y, z + 1) : '#';
  // 6.73 : un escalier (ou un portail) lié mène où il mène, en haut comme en bas.
  const lie = lienIci(d);
  const monter = (ici === 'E' && dessus === 'E') || descend(dessus) || (!!lie && lie.z < z);
  let descendre: 'niveau' | 'etage' | false = false;
  if (lie && lie.z > z) return { monter, descendre: 'niveau' };
  if (lie && lie.z === z) return { monter, descendre: 'niveau' };
  if (ici === 'E' && dessous === 'E') descendre = 'niveau';
  else if (descend(ici)) descendre = d.origine === 'hasard' ? 'etage' : z + 1 < n ? 'niveau' : false;
  return { monter, descendre };
}

/** Changer de niveau : on arrive à la même place, ou à la case libre la plus proche. */
export function changerNiveau(d: Donjon, dz: 1 | -1): Donjon {
  // 6.73 : par un lien, on arrive à son autre bout (même sur un niveau plus lointain).
  const lie = lienIci(d);
  if (lie && (dz > 0 ? lie.z >= (d.z ?? 0) : lie.z < (d.z ?? 0)) && lie.z < nbNiveaux(d) && !estMur(caseEn(d, lie.x, lie.y, lie.z)))
    return voir({ ...d, x: lie.x, y: lie.y, z: lie.z, niveaux: nbNiveaux(d) });
  const z = (d.z ?? 0) + dz;
  if (z < 0 || z >= nbNiveaux(d)) return d;
  let { x, y } = d;
  if (estMur(caseEn(d, x, y, z))) {
    let meilleur: { x: number; y: number } | undefined;
    for (let r = 1; r < Math.max(d.largeur, d.hauteur) && !meilleur; r++)
      for (let b = y - r; b <= y + r && !meilleur; b++)
        for (let a = x - r; a <= x + r; a++)
          if (!estMur(caseEn(d, a, b, z))) {
            meilleur = { x: a, y: b };
            break;
          }
    if (meilleur) ({ x, y } = meilleur);
  }
  return voir({ ...d, x, y, z, niveaux: nbNiveaux(d) });
}

/** Les passages secrets du donjon (tous niveaux), ouverts ou non. */
export function passagesSecrets(d: Grille): { i: number; x: number; y: number; z: number }[] {
  const plan = d.largeur * d.hauteur;
  return [...d.cases].flatMap((c, i) =>
    c === 'P' ? [{ i, x: (i % plan) % d.largeur, y: Math.floor((i % plan) / d.largeur), z: Math.floor(i / plan) }] : [],
  );
}

/** Ouvrir un passage secret (par son indice). */
export function ouvrirPassage(d: Donjon, i: number): Donjon {
  if (d.cases[i] !== 'P' || d.ouverts?.includes(i)) return d;
  return voir({ ...d, ouverts: [...(d.ouverts ?? []), i] });
}

/** Le passage secret fermé le plus proche d'une case, au même niveau. */
export function passageLePlusProche(d: Donjon, x: number, y: number, z = d.z ?? 0): number | undefined {
  let best: number | undefined;
  let dist = Infinity;
  for (const p of passagesSecrets(d)) {
    if (p.z !== z || d.ouverts?.includes(p.i)) continue;
    const e = Math.abs(p.x - x) + Math.abs(p.y - y);
    if (e < dist) {
      dist = e;
      best = p.i;
    }
  }
  return best;
}

/** Le DD pour trouver un passage secret en fouillant : il monte avec les étages. */
export const ddSecret = (etage: number) => Math.min(20, 12 + Math.floor((etage - 1) / 2));

/**
 * Le caveau secret d'un donjon au hasard : un mur discret au fond d'un cul-de-sac, une échelle
 * derrière, et dessous un second niveau, une petite salle aux coffres.
 */
export function avecCaveau(g: Grille, h: Hasard): Grille {
  if (nbNiveaux(g) > 1) return g;
  const { largeur: L, hauteur: H } = g;
  const lit = (x: number, y: number) => caseBrute(g, x, y, 0);
  const ouverts = (x: number, y: number) =>
    [0, 1, 2, 3].filter((k) => !estMur(caseEn(g, x + DX[k as Cap], y + DY[k as Cap], 0))).map((k) => k as Cap);
  // Un cul-de-sac : on y pose l'échelle, et la case qui y mène devient un mur secret.
  const choix: { px: number; py: number; ex: number; ey: number }[] = [];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < L - 1; x++) {
      // Un cul-de-sac vide, ou celui d'un coffre (le coffre descend alors au caveau).
      if (lit(x, y) !== '.' && lit(x, y) !== 'C') continue;
      const o = ouverts(x, y);
      if (o.length !== 1) continue;
      const k = o[0]!;
      const px = x + DX[k];
      const py = y + DY[k];
      if (lit(px, py) !== '.') continue;
      const op = ouverts(px, py);
      // Le passage est un bout de couloir (droit ou coudé) : le mur secret s'y fond.
      if (op.length !== 2) continue;
      choix.push({ px, py, ex: x, ey: y });
    }
  if (!choix.length) return g;
  const { px, py, ex, ey } = choix[Math.floor(h() * choix.length)]!;
  let haut = remplacer(g.cases, indice(g, px, py, 0), 'P');
  haut = remplacer(haut, indice(g, ex, ey, 0), 'E');
  // Dessous : la salle secrète, autour du pied de l'échelle.
  const bas = Array.from({ length: L * H }, () => '#');
  const x0 = Math.max(1, ex - 1 - Math.floor(h() * 2));
  const y0 = Math.max(1, ey - 1 - Math.floor(h() * 2));
  const x1 = Math.min(L - 2, x0 + 2 + Math.floor(h() * 2));
  const y1 = Math.min(H - 2, y0 + 2 + Math.floor(h() * 2));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bas[y * L + x] = '.';
  for (let y = Math.max(1, ey - 1); y <= Math.min(H - 2, ey + 1); y++) for (let x = Math.max(1, ex - 1); x <= Math.min(L - 2, ex + 1); x++) bas[y * L + x] = '.';
  bas[ey * L + ex] = 'E';
  const coins = [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ].filter(([a, b]) => bas[b! * L + a!] === '.');
  for (const [a, b] of coins.slice(0, 1 + Math.floor(h() * 2))) bas[b! * L + a!] = 'C';
  return { largeur: L, hauteur: H, cases: haut + bas.join('') };
}

// ---------------------------------------------------------------- la Perception (SRD 5.2.1)

/** Les pièges cachés devant le héros (jusqu'à `loin` cases) et sur les côtés, pas encore repérés ni déclenchés. */
export function piegesProches(d: Donjon, loin = 2): number[] {
  const l: number[] = [];
  for (let k = 0; k <= loin; k++)
    for (const cote of [-1, 0, 1]) {
      if (k === 0 && cote === 0) continue;
      const { x, y } = devant(d, k, cote);
      if (caseBrute(d, x, y) !== 'T') continue;
      const i = indice(d, x, y);
      if (!d.faits.includes(i) && !d.reperes?.includes(i) && !l.includes(i)) l.push(i);
      if (estMur(caseEn(d, x, y))) break;
    }
  return l;
}

/** Les passages secrets fermés juste à côté : devant, à gauche, à droite. */
export function secretsProches(d: Donjon): number[] {
  return (
    [
      [1, 0],
      [0, -1],
      [0, 1],
    ] as const
  ).flatMap(([a, c]) => {
    const { x, y } = devant(d, a, c);
    const i = indice(d, x, y);
    return caseBrute(d, x, y) === 'P' && !d.ouverts?.includes(i) ? [i] : [];
  });
}

/**
 * La Perception passive de la Compagnie (la meilleure), jaugée une fois par élément :
 * elle repère les pièges devant (DD des secrets) et sent un passage secret tout proche (DD + 2).
 */
export function perceptionPassive(d: Donjon, pp: number): { d: Donjon; pieges: number[]; secrets: number[] } {
  const dd = ddSecret(d.etage);
  const sentis = new Set(d.sentis ?? []);
  const pieges = piegesProches(d).filter((i) => !sentis.has(i));
  const secrets = secretsProches(d).filter((i) => !sentis.has(i));
  if (!pieges.length && !secrets.length) return { d, pieges: [], secrets: [] };
  const vusP = pp >= dd ? pieges : [];
  const vusS = pp >= dd + 2 ? secrets : [];
  return {
    d: { ...d, sentis: [...sentis, ...pieges, ...secrets], reperes: [...(d.reperes ?? []), ...vusP] },
    pieges: vusP,
    secrets: vusS,
  };
}

/** Repérer les pièges proches (une fouille réussie). */
export function repererPieges(d: Donjon, loin = 3): { d: Donjon; n: number } {
  const l = piegesProches(d, loin);
  return { d: { ...d, reperes: [...(d.reperes ?? []), ...l] }, n: l.length };
}

/** Où est l'escalier, vu du héros : « devant », « derrière », « à gauche », « à droite ». */
export function directionDe(d: Pick<Donjon, 'x' | 'y' | 'cap'>, x: number, y: number): string {
  const dx = x - d.x;
  const dy = y - d.y;
  // Dans le repère du héros : avant = cap, droite = cap + 1.
  const av = dx * DX[d.cap] + dy * DY[d.cap];
  const dr = ((d.cap + 1) % 4) as Cap;
  const cote = dx * DX[dr] + dy * DY[dr];
  if (Math.abs(av) >= Math.abs(cote)) return t(av >= 0 ? 'direction.devant' : 'direction.derriere');
  return t(cote > 0 ? 'direction.droite' : 'direction.gauche');
}

// ---------------------------------------------------------------- les pièges

export interface Piege {
  nom: string;
  texte: string;
  carac: Carac;
  dd: number;
  degats: string;
  type: string;
}

const PIEGES: { id: string; carac: Carac }[] = [
  { id: 'dalle', carac: 'dex' },
  { id: 'fosse', carac: 'dex' },
  { id: 'gaz', carac: 'con' },
  { id: 'lame', carac: 'dex' },
  { id: 'bloc', carac: 'for' },
  { id: 'givre', carac: 'con' },
  { id: 'feu', carac: 'dex' },
  { id: 'murmures', carac: 'sag' },
];

/** Un piège à la mesure du héros (DMG : DD 10 à 20, dégâts par palier). */
export function tirerPiege(niveau: number, etage: number, h: Hasard): Piege {
  const x = choisir(PIEGES, h);
  const p = { nom: t(`piege.${x.id}` as Cle), texte: t(`piege.${x.id}.texte` as Cle), type: t(`piege.${x.id}.type` as Cle), carac: x.carac };
  const palier = niveau <= 4 ? 0 : niveau <= 10 ? 1 : niveau <= 16 ? 2 : 3;
  const dd = Math.min(20, [12, 14, 16, 18][palier]! + Math.floor((etage - 1) / 3));
  const degats = ['2d10', '4d10', '10d10', '18d10'][palier]!;
  return { ...p, dd, degats };
}

// ---------------------------------------------------------------- la base

export async function listerDonjons(db: BaseQuete): Promise<Donjon[]> {
  return (await db.donjons.toArray()).sort((a, b) => b.majLe.localeCompare(a.majLe));
}

export async function enregistrerDonjon(db: BaseQuete, d: Donjon, maintenant = new Date()): Promise<Donjon> {
  const x = { ...d, majLe: maintenant.toISOString() };
  await db.donjons.put(x);
  return x;
}

export async function effacerDonjon(db: BaseQuete, id: Id): Promise<void> {
  await db.donjons.delete(id);
}

// ---------------------------------------------------------------- les entrées et les lieux (5.6, 5.7)

/** Les entrées du donjon (cases 'D', dans l'ordre de lecture) ; sans aucune, la première case libre en tient lieu. */
export function entreesDe(d: Grille): number[] {
  const out: number[] = [];
  for (let i = d.cases.indexOf('D'); i >= 0; i = d.cases.indexOf('D', i + 1)) out.push(i);
  if (!out.length) {
    const p = premiereCaseLibre(d);
    if (p) out.push(indice(d, p.x, p.y, p.z));
  }
  return out;
}

export interface Peuplement {
  fpMin: Fp;
  fpMax: Fp;
}

export interface Porte {
  /** L'indice de la case. */
  i: number;
  /** Son numéro, à partir de 1 (« entrée 2 »). */
  n: number;
  lieuId?: Id;
}

/** Chaque entrée et le lieu où elle mène. Avant la 5.7, un seul lieu (lieuId), sur la première entrée. */
export function portesDe(d: Grille & Pick<Donjon, 'portes' | 'lieuId'>): Porte[] {
  return entreesDe(d).map((i, k) => {
    const lieuId = d.portes ? d.portes[i] : k === 0 ? d.lieuId : undefined;
    return { i, n: k + 1, ...(lieuId ? { lieuId } : {}) };
  });
}

export const lieuxDuDonjon = (d: Donjon): Id[] => portesDe(d).flatMap((p) => (p.lieuId ? [p.lieuId] : []));

/** Le donjon avec ces portes (l'ancien lieuId s'efface). */
function avecPortes(d: Donjon, portes: Record<number, Id>): Donjon {
  const { lieuId: _l, portes: _p, ...reste } = d;
  return Object.keys(portes).length ? { ...reste, portes } : reste;
}

function portesSans(d: Donjon, lieuId?: Id): Record<number, Id> {
  return Object.fromEntries(portesDe(d).flatMap((p) => (p.lieuId && p.lieuId !== lieuId ? [[p.i, p.lieuId]] : [])));
}

/** Le donjon sous un lieu de la quête (le badge Lieu y mène), s'il existe déjà ; le plus récent s'il y en a plusieurs. */
export async function donjonDuLieu(db: BaseQuete, lieuId: Id): Promise<Donjon | undefined> {
  return (await db.donjons.toArray()).filter((d) => lieuxDuDonjon(d).includes(lieuId)).sort((a, b) => b.majLe.localeCompare(a.majLe))[0];
}

/**
 * Lie un lieu à une entrée d'un donjon (la première libre si on n'en désigne pas), ou délie tout le donjon
 * (sans lieu). Un lieu ne mène qu'à une entrée : il quitte celle qu'il avait ailleurs.
 */
export async function lierDonjon(db: BaseQuete, donjonId: Id, lieuId?: Id, i?: number): Promise<void> {
  await db.transaction('rw', db.donjons, async () => {
    const tous = await db.donjons.toArray();
    if (lieuId) for (const x of tous) if (x.id !== donjonId && lieuxDuDonjon(x).includes(lieuId)) await db.donjons.put(avecPortes(x, portesSans(x, lieuId)));
    const d = tous.find((x) => x.id === donjonId);
    if (!d) return;
    if (!lieuId) return void (await db.donjons.put(avecPortes(d, {})));
    const ps = portesDe(d);
    const cible = i ?? (ps.find((p) => p.lieuId === lieuId) ?? ps.find((p) => !p.lieuId) ?? ps[0])?.i;
    if (cible === undefined) return;
    await db.donjons.put(avecPortes(d, { ...portesSans(d, lieuId), [cible]: lieuId }));
  });
}

/** Après l'éditeur : les lieux de ce donjon quittent les autres donjons. */
export async function reserverLieux(db: BaseQuete, d: Donjon): Promise<void> {
  const siens = lieuxDuDonjon(d);
  if (!siens.length) return;
  await db.transaction('rw', db.donjons, async () => {
    for (const x of await db.donjons.toArray()) {
      if (x.id === d.id || !lieuxDuDonjon(x).some((l) => siens.includes(l))) continue;
      let p = portesSans(x);
      for (const l of siens) p = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== l));
      await db.donjons.put(avecPortes(x, p));
    }
  });
}

/** Le lieu n'a plus de donjon (le donjon, lui, reste dans la liste). */
export async function delierLieu(db: BaseQuete, lieuId: Id): Promise<void> {
  await db.transaction('rw', db.donjons, async () => {
    for (const x of await db.donjons.toArray()) if (lieuxDuDonjon(x).includes(lieuId)) await db.donjons.put(avecPortes(x, portesSans(x, lieuId)));
  });
}

export interface ChoixEntree {
  d: Donjon;
  porte: Porte;
  /** Le nombre d'entrées du donjon. */
  total: number;
}

/** « La Moria » ou « La Moria · entrée 2 ». */
export const nomChoixEntree = (c: ChoixEntree) => (c.total > 1 ? t('donjon.entreeN', { nom: c.d.nom, n: c.porte.n }) : c.d.nom);

/** Les entrées qu'on peut donner à un lieu : les libres, et celle qu'il a déjà. */
export async function donjonsLiables(db: BaseQuete, lieuId?: Id): Promise<ChoixEntree[]> {
  const out: ChoixEntree[] = [];
  for (const d of await db.donjons.toArray()) {
    const ps = portesDe(d);
    for (const porte of ps) if (!porte.lieuId || porte.lieuId === lieuId) out.push({ d, porte, total: ps.length });
  }
  return out.sort((a, b) => a.d.nom.localeCompare(b.d.nom, locale()) || a.porte.n - b.porte.n);
}

/**
 * Entrer par la porte d'un lieu. Par la même porte qu'à la dernière fois, on reprend où l'on était ;
 * par une autre, on se retrouve à cette entrée, avec tout ce qui a déjà été vu, ouvert ou déclenché.
 */
export function entrerPar(d: Donjon, lieuId: Id): Donjon {
  const ps = portesDe(d);
  const p = ps.find((x) => x.lieuId === lieuId);
  if (!p) return d;
  if (d.porteActuelle === lieuId || (!d.porteActuelle && ps.length === 1)) return { ...d, porteActuelle: lieuId };
  const plan = d.largeur * d.hauteur;
  const z = Math.floor(p.i / plan);
  const x = (p.i % plan) % d.largeur;
  const y = Math.floor((p.i % plan) / d.largeur);
  const g = { ...d, z };
  const cap = ([0, 1, 2, 3] as Cap[]).find((k) => !estMur(caseEn(g, x + DX[k], y + DY[k], z))) ?? 0;
  return voir({ ...d, x, y, cap, porteActuelle: lieuId, ...(nbNiveaux(d) > 1 ? { z } : {}) });
}

/** L'issue sous les pieds du héros : une entrée qui mène à un lieu. */
export function issueIci(d: Donjon): Porte | undefined {
  const i = indice(d, d.x, d.y);
  return portesDe(d).find((p) => p.i === i && p.lieuId);
}

/**
 * Ressortir par une entrée : la Compagnie arrive dans ce lieu (une ligne Lieu au journal, la visite au carnet),
 * et la prochaine descente depuis ce lieu reprendra ici.
 */
export async function ressortir(db: BaseQuete, d: Donjon, lieuId: Id, maintenant = new Date()): Promise<Donjon> {
  const lieu = await db.lieux.get(lieuId);
  const x = await enregistrerDonjon(db, { ...d, porteActuelle: lieuId }, maintenant);
  const texte = t('donjon.ressort', { nom: d.nom, lieu: lieu?.nom ?? t('donjon.unLieu') });
  const entreeId = await noterDonjon(db, texte, 'lieu', maintenant);
  const { journee } = await lireEtat(db);
  if (lieu && journee?.ouverte) {
    await arriver(db, entreeId, { lieuId }, false, maintenant);
    await db.entrees.update(entreeId, { resume: texte });
  }
  return x;
}

/** Les lieux qui ont un dessous à explorer, même sans donjon lié (le hasard en fabrique un). */
export const LIEUX_DONJON = ['souterrain', 'ruines', 'forteresse', 'sanctuaire'] as const;

// ---------------------------------------------------------------- le journal

function momentReel(d: Date): Moment {
  const h = d.getHours();
  return h >= 5 && h < 12 ? 'matin' : h >= 12 && h < 18 ? 'apres-midi' : h >= 18 && h < 22 ? 'soir' : 'nuit';
}

/** Une ligne au journal, rangée dans la journée en cours (ou hors quête). */
export async function noterDonjon(db: BaseQuete, resume: string, badge: BadgeId | 'note' = 'note', maintenant = new Date()): Promise<Id> {
  const { quete, journee } = await lireEtat(db);
  return ajouterEntree(db, {
    badge,
    ...(quete ? { queteId: quete.id } : {}),
    ...(journee ? { journeeId: journee.id } : {}),
    contexte: journee ? { jour: journee.numero, moment: journee.moment, mode: journee.mode } : { jour: 0, moment: momentReel(maintenant), mode: 'indetermine' },
    resume,
    creeLe: maintenant.toISOString(),
  });
}
