// 6.59 : la navigation (en Bêta) : le donjon Mer, vu d'en haut, à la barre d'un navire de flibustiers.
// La mer est infinie : chaque étage est un carré de 160 km qui se replie sur lui-même (ce qui sort d'un côté
// revient de l'autre), et quatre étages se suivent, reliés par des maelströms. Les îles sont si loin qu'on
// navigue des heures, voire des jours, avant de les voir monter sur l'horizon. D'autres navires croisent en
// temps réel, chacun sur sa grande boucle ; celui qu'on hèle peut se mettre à nous suivre, d'un étage à l'autre.
import { hasardAGraine, type Hasard } from './hasard';

/** Le côté d'un étage de mer, en mètres (il se replie sur lui-même). */
export const COTE_MER = 160_000;
export const ETAGES_MER = 4;
/** Un nœud, en mètres par seconde. */
export const NOEUD = 0.5144;
/** Les allures : à l'ancre (0), basses voiles, huniers, toutes voiles ; en nœuds. */
export const ALLURES = [0, 2.5, 5, 8] as const;
export type Allure = 0 | 1 | 2 | 3;
/** L'échelle du temps : le temps réel, ou dix et soixante fois plus vite. */
export const ECHELLES = [1, 10, 60] as const;
export type Echelle = (typeof ECHELLES)[number];
/** La barre : jusqu'à 4° par seconde à toutes voiles (on tourne mal quand on n'avance pas). */
export const VIRAGE = (4 * Math.PI) / 180;
/** On entre dans un maelström à moins de 180 m de son œil. */
export const RAYON_MAELSTROM = 180;
/** On peut héler un navire à moins de 600 m ; accoster à moins de 500 m d'une plage. */
export const PORTEE_VOIX = 600;
export const PORTEE_ACCOSTAGE = 500;
/** Le rattrapage du temps réel ne dépasse pas trente jours. */
export const RATTRAPAGE_MAX = 30 * 24 * 3600;

/** Les pavillons : les nations qui ont marqué les océans, les pirates et les flibustiers. */
export const PAVILLONS = ['angleterre', 'france', 'espagne', 'provinces-unies', 'portugal', 'pirate', 'flibustier'] as const;
export type Pavillon = (typeof PAVILLONS)[number];

export interface Ile {
  id: string;
  nom: string;
  x: number;
  y: number;
  /** Le rayon de la plage et la hauteur du sommet, en mètres. */
  r: number;
  h: number;
  graine: number;
}

export interface Maelstrom {
  x: number;
  y: number;
  /** Vers quel étage il mène (le suivant, ou le précédent). */
  vers: number;
}

export interface NavireCroise {
  id: string;
  nom: string;
  pavillon: Pavillon;
  /** Sa grande boucle : le centre, le rayon, la vitesse (m/s), sa phase de départ et son sens. */
  cx: number;
  cy: number;
  rayon: number;
  vitesse: number;
  phase: number;
  sens: 1 | -1;
}

export interface Etage {
  iles: Ile[];
  maelstroms: Maelstrom[];
  navires: NavireCroise[];
}

export interface Navigation {
  graine: number;
  etage: number;
  /** La position (en mètres, dans le carré de l'étage), le cap (en radians, 0 = le nord, π/2 = l'est). */
  x: number;
  y: number;
  cap: number;
  allure: Allure;
  /** L'heure (ISO) du dernier calcul : au retour, le navire a navigué pendant l'absence. */
  maj: string;
  echelle: Echelle;
  pavillon: Pavillon;
  /** Les navires qui nous suivent (leurs identifiants). */
  suiveurs: string[];
  /** Les îles déjà aperçues (« Terre en vue »). */
  vues: string[];
  /** Plongé : on marche sur le fond, le navire à l'ancre au-dessus. */
  plongee?: boolean;
}

const NOMS_ILES = [
  'Isla Tortuga', 'L’île aux Perroquets', 'Le Rocher du Pendu', 'Cayo Esmeralda', 'L’île de la Vierge Noire', 'Las Calaveras', 'L’île aux Sept Palmiers',
  'Le Morne aux Corsaires', 'Isla del Viento', 'L’île du Trésor perdu', 'La Dent du Diable', 'Cayo Hueso', 'L’île des Brumes', 'Port-Lumière', 'Isla Serpiente',
  'L’île aux Tortues', 'Le Banc des Naufragés', 'Isla Dorada', 'L’île de la Sirène', 'Le Fort Saint-Louis', 'Cayo Coral', 'L’île du Vieux Volcan',
];
const NOMS_NAVIRES = [
  'La Belle Hélène', 'Le Revenge', 'La Fortune', 'Santa Clara', 'Le Golden Hind', 'La Licorne', 'Het Wapen', 'São Gabriel', 'Le Faucon Noir', 'La Sorcière des Mers',
  'L’Intrépide', 'Nuestra Señora', 'Le Dauphin', 'La Perle', 'Le Vautour', 'L’Aurore', 'De Zeven Provinciën', 'Le Soleil Royal', 'La Couronne', 'Le Requin',
  'La Mouette', 'Le Corbeau', 'Queen Anne', 'L’Espérance', 'Le Marsouin', 'La Hardie', 'Le Diable Rouge', 'La Volage', 'Le Coureur des Vents', 'L’Éclipse', 'Le Sans-Pareil', 'La Railleuse',
];

/** Le plus court chemin d'un point à un autre sur la mer repliée (de −C/2 à C/2). */
export const ecart = (a: number, b: number) => {
  let d = (b - a) % COTE_MER;
  if (d > COTE_MER / 2) d -= COTE_MER;
  if (d < -COTE_MER / 2) d += COTE_MER;
  return d;
};
export const replier = (v: number) => ((v % COTE_MER) + COTE_MER) % COTE_MER;
export const distanceMer = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ecart(ax, bx), ecart(ay, by));
/** Le relèvement d'un point vu d'un autre (0 = nord, sens des aiguilles). */
export const relevement = (ax: number, ay: number, bx: number, by: number) => {
  const r = Math.atan2(ecart(ax, bx), -ecart(ay, by));
  return r < 0 ? r + 2 * Math.PI : r;
};

/** Un étage : ses îles bien espacées (12 à 16 km au moins), ses deux maelströms, ses navires. */
export function genererEtage(graine: number, etage: number): Etage {
  const h: Hasard = hasardAGraine(graine * 7 + etage * 101 + 3);
  const iles: Ile[] = [];
  const nb = 12 + Math.floor(h() * 5);
  for (let essai = 0; iles.length < nb && essai < 400; essai++) {
    const x = h() * COTE_MER;
    const y = h() * COTE_MER;
    if (iles.some((i) => distanceMer(i.x, i.y, x, y) < 14_000)) continue;
    const r = 350 + h() * h() * 2600;
    iles.push({ id: `e${etage}i${iles.length}`, nom: NOMS_ILES[Math.floor(h() * NOMS_ILES.length)]!, x, y, r, h: 30 + r * (0.06 + h() * 0.2), graine: Math.floor(h() * 1e6) });
  }
  const maelstroms: Maelstrom[] = [];
  for (const vers of [(etage + 1) % ETAGES_MER, (etage + ETAGES_MER - 1) % ETAGES_MER]) {
    for (let essai = 0; essai < 50; essai++) {
      const x = h() * COTE_MER;
      const y = h() * COTE_MER;
      if (iles.some((i) => distanceMer(i.x, i.y, x, y) < i.r + 4000)) continue;
      maelstroms.push({ x, y, vers });
      break;
    }
  }
  const navires: NavireCroise[] = [];
  for (let k = 0; k < 8; k++) {
    navires.push({
      id: `e${etage}n${k}`,
      nom: NOMS_NAVIRES[Math.floor(h() * NOMS_NAVIRES.length)]!,
      pavillon: PAVILLONS[Math.floor(h() * PAVILLONS.length)]!,
      cx: h() * COTE_MER,
      cy: h() * COTE_MER,
      rayon: 3000 + h() * 22000,
      vitesse: (3 + h() * 4) * NOEUD,
      phase: h() * Math.PI * 2,
      sens: h() < 0.5 ? 1 : -1,
    });
  }
  return { iles, maelstroms, navires };
}

const cache = new Map<string, Etage>();
export function etageDe(graine: number, etage: number): Etage {
  const k = `${graine}:${etage}`;
  let e = cache.get(k);
  if (!e) cache.set(k, (e = genererEtage(graine, etage)));
  return e;
}

/** Où est un navire croisé à l'instant t (secondes depuis l'origine), et vers où il fait route. */
export function positionNavire(n: NavireCroise, t: number): { x: number; y: number; cap: number } {
  const a = n.phase + (n.sens * n.vitesse * t) / n.rayon;
  const x = replier(n.cx + Math.sin(a) * n.rayon);
  const y = replier(n.cy - Math.cos(a) * n.rayon);
  // La tangente à la boucle, dans le sens de la marche.
  const cap = a + (n.sens > 0 ? Math.PI / 2 : -Math.PI / 2);
  return { x, y, cap: ((cap % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) };
}

/** Le temps du monde : les secondes depuis le 1er janvier 2026 (le même pour tous les navires). */
export const tempsMonde = (quand: Date) => (quand.getTime() - Date.UTC(2026, 0, 1)) / 1000;

export function nouvelleNavigation(h: Hasard, pavillon: Pavillon = 'flibustier', maintenant = new Date()): Navigation {
  const graine = Math.floor(h() * 1e9);
  const e = etageDe(graine, 0);
  // On part près d'une île (à 3 km de sa plage), le cap au large.
  const ile = e.iles[0]!;
  const a = h() * Math.PI * 2;
  return {
    graine,
    etage: 0,
    x: replier(ile.x + Math.sin(a) * (ile.r + 3000)),
    y: replier(ile.y - Math.cos(a) * (ile.r + 3000)),
    cap: a,
    allure: 0,
    maj: maintenant.toISOString(),
    echelle: 1,
    pavillon,
    suiveurs: [],
    vues: [ile.id],
  };
}

export interface Evenement {
  sorte: 'terre' | 'maelstrom' | 'ile';
  nom?: string;
  vers?: number;
}

/** L'île la plus proche, et sa distance à la plage. */
export function ilePlusProche(n: Pick<Navigation, 'graine' | 'etage' | 'x' | 'y'>): { ile: Ile; plage: number; cap: number } | undefined {
  let best: { ile: Ile; plage: number; cap: number } | undefined;
  for (const ile of etageDe(n.graine, n.etage).iles) {
    const d = distanceMer(n.x, n.y, ile.x, ile.y) - ile.r;
    if (!best || d < best.plage) best = { ile, plage: d, cap: relevement(n.x, n.y, ile.x, ile.y) };
  }
  return best;
}

/** On voit une île tant qu'elle dépasse l'horizon (la courbure de la Terre, 20 m d'œil) et que la brume la laisse voir. */
export function ileVisible(distance: number, hauteur: number, brume = 1): boolean {
  const R = 6_371_000;
  const horizon = Math.sqrt(2 * R * 20) + Math.sqrt(2 * R * hauteur);
  return distance < Math.min(horizon, 45_000 * brume);
}

/**
 * Faire avancer le navire de `dt` secondes de jeu : la barre (−1, 0, 1), l'allure ; il s'arrête devant une
 * plage (et jette l'ancre), passe à l'étage suivant dans un maelström, et note les terres qu'il voit monter.
 */
export function naviguer(n: Navigation, dt: number, barre: number, vitesse = ALLURES[n.allure] * NOEUD): { nav: Navigation; evenements: Evenement[] } {
  const ev: Evenement[] = [];
  const v = vitesse;
  let cap = n.cap;
  if (barre && v > 0.05) cap = (((cap + barre * VIRAGE * (0.35 + (0.65 * n.allure) / 3) * dt) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let { x, y, etage, allure } = n;
  const vues = [...n.vues];
  // Par pas de 200 m au plus : on ne traverse ni une île ni un maelström sans les voir.
  let reste = v * dt;
  while (reste > 0) {
    const p = Math.min(200, reste);
    reste -= p;
    const nx = replier(x + Math.sin(cap) * p);
    const ny = replier(y - Math.cos(cap) * p);
    const e = etageDe(n.graine, etage);
    const plage = e.iles.find((i) => distanceMer(nx, ny, i.x, i.y) < i.r + 120);
    if (plage) {
      allure = 0;
      ev.push({ sorte: 'ile', nom: plage.nom });
      reste = 0;
      break;
    }
    x = nx;
    y = ny;
    const m = e.maelstroms.find((q) => distanceMer(x, y, q.x, q.y) < RAYON_MAELSTROM);
    if (m) {
      etage = m.vers;
      // On ressort de l'autre maelström, celui qui ramène, et l'on s'en écarte d'un mille.
      const retour = etageDe(n.graine, etage).maelstroms.find((q) => q.vers === n.etage) ?? etageDe(n.graine, etage).maelstroms[0]!;
      x = replier(retour.x + Math.sin(cap) * 1800);
      y = replier(retour.y - Math.cos(cap) * 1800);
      ev.push({ sorte: 'maelstrom', vers: etage });
    }
  }
  for (const ile of etageDe(n.graine, etage).iles)
    if (!vues.includes(ile.id) && ileVisible(distanceMer(x, y, ile.x, ile.y) - ile.r, ile.h)) {
      vues.push(ile.id);
      ev.push({ sorte: 'terre', nom: ile.nom });
    }
  return { nav: { ...n, x, y, cap, etage, allure, vues }, evenements: ev };
}

/** Au retour : le navire a fait route pendant l'absence (en ligne droite, à son allure, à son échelle). */
export function rattraper(n: Navigation, maintenant = new Date()): { nav: Navigation; evenements: Evenement[]; secondes: number } {
  const ecoule = Math.max(0, Math.min(RATTRAPAGE_MAX, (maintenant.getTime() - new Date(n.maj).getTime()) / 1000)) * n.echelle;
  if (!ecoule || !n.allure) return { nav: { ...n, maj: maintenant.toISOString() }, evenements: [], secondes: ecoule };
  const r = naviguer(n, ecoule, 0);
  return { nav: { ...r.nav, maj: maintenant.toISOString() }, evenements: r.evenements, secondes: ecoule };
}

/** Les navires de l'étage à cet instant, ceux qui nous suivent groupés derrière nous, en formation. */
export function naviresEnVue(n: Navigation, quand: Date): (NavireCroise & { x: number; y: number; cap: number; suit: boolean })[] {
  const t = tempsMonde(quand);
  const tous = Array.from({ length: ETAGES_MER }, (_, k) => etageDe(n.graine, k).navires).flat();
  return tous
    .filter((m) => n.suiveurs.includes(m.id) || m.id.startsWith(`e${n.etage}n`))
    .map((m) => {
      const k = n.suiveurs.indexOf(m.id);
      if (k >= 0) {
        // En formation : en arrière, de part et d'autre de notre sillage.
        const cote = k % 2 ? 1 : -1;
        const rang = Math.floor(k / 2) + 1;
        const dx = -Math.sin(n.cap) * 140 * rang + Math.cos(n.cap) * 90 * cote;
        const dy = Math.cos(n.cap) * 140 * rang + Math.sin(n.cap) * 90 * cote;
        return { ...m, x: replier(n.x + dx), y: replier(n.y + dy), cap: n.cap, suit: true };
      }
      return { ...m, ...positionNavire(m, t), suit: false };
    });
}

/** Héler un navire : il se met à nous suivre, ou reprend sa route. */
export function heler(n: Navigation, id: string): Navigation {
  return { ...n, suiveurs: n.suiveurs.includes(id) ? n.suiveurs.filter((x) => x !== id) : [...n.suiveurs, id] };
}

/** Le cap en degrés, et ses huit points cardinaux. */
export const capDegres = (cap: number) => Math.round(((cap * 180) / Math.PI + 360) % 360);
