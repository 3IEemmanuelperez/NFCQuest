// Le Donjon (3.0) : un dungeon crawler à l'ancienne, en fil de fer, comme sur le PicoCalc.
// Une grille de cases (murs, couloirs, coffres, pièges, escaliers), un héros qui avance case
// par case, et tout ce qui arrive passe par ce que l'app sait déjà faire : la rencontre et le
// combat du Bestiaire, les trouvailles et l'inventaire, les dés.
import type { BaseQuete } from '../donnees/base';
import type { Hasard } from './hasard';
import { choisir } from './hasard';
import { ajouterEntree, lireEtat } from './jeu';
import type { BadgeId } from '../badges';
import type { Id, Moment } from './types';

/** Les cases : '#' mur, '.' couloir, 'C' coffre, 'T' piège (caché), 'S' escalier, 'D' départ. */
export type Case = '#' | '.' | 'C' | 'T' | 'S' | 'D';
export type Cap = 0 | 1 | 2 | 3; // 0 Nord, 1 Est, 2 Sud, 3 Ouest
export type OrigineDonjon = 'hasard' | 'csv' | 'dessin';

export interface Donjon {
  id: Id;
  nom: string;
  origine: OrigineDonjon;
  largeur: number;
  hauteur: number;
  /** Les cases, ligne par ligne (largeur × hauteur caractères). */
  cases: string;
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
  /** Le lieu de la quête dont ce donjon est le dessous (badge Lieu). */
  lieuId?: Id;
  /** Pas faits depuis la dernière rencontre : la suivante se rapproche. */
  pas: number;
  creeLe: string;
  majLe: string;
}

export const NOMS_CAPS = ['Nord', 'Est', 'Sud', 'Ouest'] as const;

/** « Pos 12/07 · Dir Nord » : la colonne (x) puis la ligne (y), comptées depuis 0 comme dans l'éditeur. */
export function position(d: Pick<Donjon, 'x' | 'y' | 'cap'>): string {
  const deux = (n: number) => String(n).padStart(2, '0');
  return `Pos ${deux(d.x)}/${deux(d.y)} · Dir ${NOMS_CAPS[d.cap]}`;
}
const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;

// ---------------------------------------------------------------- la grille

export const indice = (d: Pick<Donjon, 'largeur'>, x: number, y: number) => y * d.largeur + x;

export function caseEn(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>, x: number, y: number): Case {
  if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur) return '#';
  return d.cases[y * d.largeur + x] as Case;
}

export const estMur = (c: Case) => c === '#';

/** La case à `avant` pas devant et `cote` pas sur le côté (négatif = gauche), vue depuis le héros. */
export function relative(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases' | 'x' | 'y' | 'cap'>, avant: number, cote: number): Case {
  const c = d.cap;
  const droite = ((c + 1) % 4) as Cap;
  const x = d.x + DX[c] * avant + DX[droite] * cote;
  const y = d.y + DY[c] * avant + DY[droite] * cote;
  return caseEn(d, x, y);
}

function remplacer(s: string, i: number, c: string): string {
  return s.slice(0, i) + c + s.slice(i + 1);
}

// ---------------------------------------------------------------- génération au hasard

/** Un labyrinthe creusé (backtracker), avec quelques salles et boucles, puis peuplé. */
export function genererDonjon(etage: number, h: Hasard, taille?: number): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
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
  return peupler(d, h);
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

function premiereCaseLibre(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>): { x: number; y: number } | undefined {
  const dej = d.cases.indexOf('D');
  if (dej >= 0) return { x: dej % d.largeur, y: Math.floor(dej / d.largeur) };
  for (let y = 1; y < d.hauteur - 1; y++) for (let x = 1; x < d.largeur - 1; x++) if (!estMur(caseEn(d, x, y))) return { x, y };
  return undefined;
}

// ---------------------------------------------------------------- CSV (le format du PicoCalc)

/**
 * 0 = couloir, 1 = mur, comme le DC06c du PicoCalc ; en plus, 2 = coffre, 3 = piège, 4 = escalier,
 * 5 = départ. Les bords sont remis en mur. Séparateurs acceptés : virgule ou point-virgule.
 */
export function lireCsv(texte: string): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  const lignes = texte
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith("'"));
  if (!lignes.length) throw new Error('Ce fichier est vide.');
  const rangs = lignes.map((l) => l.split(/[,;\t ]+/).filter(Boolean));
  const largeur = Math.max(...rangs.map((r) => r.length));
  const hauteur = rangs.length;
  if (largeur < 3 || hauteur < 3) throw new Error('Il faut au moins 3 × 3 cases.');
  if (largeur > 100 || hauteur > 100) throw new Error('100 × 100 cases au plus.');
  const code: Record<string, Case> = { '0': '.', '1': '#', '2': 'C', '3': 'T', '4': 'S', '5': 'D' };
  let cases = '';
  for (let y = 0; y < hauteur; y++)
    for (let x = 0; x < largeur; x++) {
      const bord = x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1;
      const v = rangs[y]![x];
      cases += bord ? '#' : (v !== undefined && code[v]) || '#';
    }
  const d = { largeur, hauteur, cases };
  if (!premiereCaseLibre(d)) throw new Error('Aucun couloir : il n’y a nulle part où marcher.');
  return d;
}

export function versCsv(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>): string {
  const code: Record<Case, string> = { '.': '0', '#': '1', C: '2', T: '3', S: '4', D: '5' };
  const out: string[] = [];
  for (let y = 0; y < d.hauteur; y++) out.push([...d.cases.slice(y * d.largeur, (y + 1) * d.largeur)].map((c) => code[c as Case]).join(','));
  return out.join('\n') + '\n';
}

/** Une grille vide, entourée de murs, pour l'éditeur. */
export function grilleVide(largeur: number, hauteur: number): Pick<Donjon, 'largeur' | 'hauteur' | 'cases'> {
  let cases = '';
  for (let y = 0; y < hauteur; y++) for (let x = 0; x < largeur; x++) cases += x === 0 || y === 0 || x === largeur - 1 || y === hauteur - 1 ? '#' : '.';
  return { largeur, hauteur, cases };
}

export function poserCase(d: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>, x: number, y: number, c: Case): string {
  if (x <= 0 || y <= 0 || x >= d.largeur - 1 || y >= d.hauteur - 1) return d.cases;
  let cases = d.cases;
  // Un seul départ.
  if (c === 'D') cases = cases.replace(/D/g, '.');
  return remplacer(cases, indice(d, x, y), c);
}

// ---------------------------------------------------------------- la partie

export function nouveauDonjon(
  grille: Pick<Donjon, 'largeur' | 'hauteur' | 'cases'>,
  nom: string,
  origine: OrigineDonjon,
  extra: { universId?: string; lieuId?: Id; etage?: number } = {},
  maintenant = new Date(),
): Donjon {
  const depart = premiereCaseLibre(grille) ?? { x: 1, y: 1 };
  // Le héros regarde vers le premier couloir ouvert.
  const cap = ([0, 1, 2, 3] as Cap[]).find((k) => !estMur(caseEn(grille, depart.x + DX[k], depart.y + DY[k]))) ?? 0;
  const d: Donjon = {
    id: crypto.randomUUID(),
    nom,
    origine,
    ...grille,
    x: depart.x,
    y: depart.y,
    cap,
    etage: extra.etage ?? 1,
    vues: '0'.repeat(grille.largeur * grille.hauteur),
    faits: [],
    pas: 0,
    creeLe: maintenant.toISOString(),
    majLe: maintenant.toISOString(),
    ...(extra.universId ? { universId: extra.universId } : {}),
    ...(extra.lieuId ? { lieuId: extra.lieuId } : {}),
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
  for (let k = 1; k <= 5; k++) {
    const x = d.x + DX[d.cap] * k;
    const y = d.y + DY[d.cap] * k;
    marque(x, y);
    const droite = ((d.cap + 1) % 4) as Cap;
    marque(x + DX[droite], y + DY[droite]);
    marque(x - DX[droite], y - DY[droite]);
    if (estMur(caseEn(d, x, y))) break;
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
  const sens = g === 'avancer' ? d.cap : g === 'reculer' ? ((d.cap + 2) % 4) as Cap : g === 'pas-droite' ? ((d.cap + 1) % 4) as Cap : ((d.cap + 3) % 4) as Cap;
  const x = d.x + DX[sens];
  const y = d.y + DY[sens];
  if (estMur(caseEn(d, x, y))) return { d, deplace: false };
  return { d: voir({ ...d, x, y, pas: d.pas + 1 }), deplace: true };
}

export type Evenement =
  | { type: 'coffre'; i: number }
  | { type: 'piege'; i: number }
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
  if (c === 'T' && !d.faits.includes(i)) return { type: 'piege', i };
  if (c === 'S') return { type: 'escalier' };
  if (facteur > 0 && d.pas >= 4 && h() < Math.min(0.35 * facteur, 0.03 * d.pas * facteur)) return { type: 'rencontre' };
  return undefined;
}

export const marquerFait = (d: Donjon, i: number): Donjon => ({ ...d, faits: [...d.faits, i] });
export const reposerRencontres = (d: Donjon): Donjon => ({ ...d, pas: 0 });

// ---------------------------------------------------------------- les pièges

export interface Piege {
  nom: string;
  texte: string;
  carac: 'Dextérité' | 'Constitution' | 'Force' | 'Sagesse';
  dd: number;
  degats: string;
  type: string;
}

const PIEGES: Omit<Piege, 'dd' | 'degats'>[] = [
  { nom: 'Dalle piégée', texte: 'Une dalle s’enfonce sous ton pied ; des fléchettes jaillissent des murs.', carac: 'Dextérité', type: 'perforants' },
  { nom: 'Fosse', texte: 'Le sol se dérobe : une fosse s’ouvre sous tes pas.', carac: 'Dextérité', type: 'contondants' },
  { nom: 'Gaz empoisonné', texte: 'Un sifflement, puis une odeur âcre : un gaz verdâtre envahit le couloir.', carac: 'Constitution', type: 'de poison' },
  { nom: 'Lame pendulaire', texte: 'Une lame en croissant balaie le passage à hauteur de taille.', carac: 'Dextérité', type: 'tranchants' },
  { nom: 'Bloc qui tombe', texte: 'Un craquement au plafond : un bloc de pierre se détache.', carac: 'Force', type: 'contondants' },
  { nom: 'Glyphe de givre', texte: 'Une rune s’illumine au sol et souffle un froid mordant.', carac: 'Constitution', type: 'de froid' },
  { nom: 'Rune de feu', texte: 'Un symbole gravé s’embrase : les flammes lèchent le couloir.', carac: 'Dextérité', type: 'de feu' },
  { nom: 'Murmures', texte: 'Des voix sans corps chuchotent ton nom ; ta tête se met à tourner.', carac: 'Sagesse', type: 'psychiques' },
];

/** Un piège à la mesure du héros (DMG : DD 10 à 20, dégâts par palier). */
export function tirerPiege(niveau: number, etage: number, h: Hasard): Piege {
  const p = choisir(PIEGES, h);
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

/** Le donjon sous un lieu de la quête (le badge Lieu y mène), s'il existe déjà. */
export async function donjonDuLieu(db: BaseQuete, lieuId: Id): Promise<Donjon | undefined> {
  return (await db.donjons.toArray()).find((d) => d.lieuId === lieuId);
}

/** Les lieux qui ont un dessous à explorer. */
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
