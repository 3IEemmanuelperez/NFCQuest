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

/** 6.77 : les navires qu'on peut prendre à la barre. */
export const NAVIRES_MER = ['galion', 'questanilus', 'questacorsaire'] as const;
export type NavireMer = (typeof NAVIRES_MER)[number];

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

/**
 * 6.60 : la forme d'une île (la même en 3D et sur la carte) : le facteur du rayon de sa plage selon l'angle
 * (0 = le nord, dans le sens des aiguilles), au plus 1 : le rivage ne dépasse jamais `r`.
 */
export function formeIle(ile: Pick<Ile, 'graine'>): (a: number) => number {
  let s = ile.graine || 1;
  const h = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const bosses = Array.from({ length: 6 }, () => [h() * Math.PI * 2, 0.15 + h() * 0.25, 1 + Math.floor(h() * 3)] as const);
  const brut = (a: number) => 1 + bosses.reduce((t, [ph, amp, f]) => t + Math.sin(a * f + ph) * amp * 0.5, 0);
  let max = 0;
  for (let k = 0; k < 96; k++) max = Math.max(max, brut((k / 96) * Math.PI * 2));
  return (a) => Math.max(0.35, brut(a) / max);
}

const formes = new Map<number, (a: number) => number>();
/** 6.60 : le rayon du rivage d'une île, vu depuis (x, y) : c'est là que le navire mouille. */
export function rivage(ile: Ile, x: number, y: number): number {
  let f = formes.get(ile.graine);
  if (!f) formes.set(ile.graine, (f = formeIle(ile)));
  return ile.r * f(relevement(ile.x, ile.y, x, y));
}

/** 6.60 : la taille d'une île, d'après le rayon de sa plage. */
export type TailleIle = 'petite' | 'moyenne' | 'grande';
export const TAILLES_ILE: TailleIle[] = ['petite', 'moyenne', 'grande'];
export const tailleIle = (ile: Pick<Ile, 'r'>): TailleIle => (ile.r < 900 ? 'petite' : ile.r < 1800 ? 'moyenne' : 'grande');

/** 6.60 : environ une île sur trois appartient déjà à une nation (ou aux pirates) ; les autres sont libres. */
export function proprietaireIle(ile: Pick<Ile, 'graine'>): Pavillon | undefined {
  const g = Math.floor(ile.graine);
  return g % 3 === 0 ? PAVILLONS[Math.floor(g / 3) % PAVILLONS.length] : undefined;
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
  /** 6.60 : le nombre d'étages de cette mer (1 à 4 ; absent : 4, comme en 6.59). */
  etages?: number;
  /** 6.60 : la route récente, un point par mille parcouru : [x, y, étage] à la suite. */
  route?: number[];
  /** 6.60 : la carte de l'Atlas de cette mer, et le navire épinglé dessus. */
  carteId?: string;
  epingle?: boolean;
  /** 6.74 : le navire à la barre : le galion (par défaut), ou le Questanilus, qui plonge ; 6.77 : ou le Quest of the Seas. */
  navire?: NavireMer;
  /** 6.109 : son propre navire du Garage (son id) : il navigue comme le galion. */
  navirePerso?: string;
  /** 6.74 : le Questanilus remonte du fond : il refait surface en arrivant à la barre. */
  remontee?: boolean;
}

/** Le nombre d'étages d'une mer. */
export const etagesDe = (n: Pick<Navigation, 'etages'>) => Math.max(1, Math.min(ETAGES_MER, Math.round(n.etages ?? ETAGES_MER)));
/** La route garde au plus tant de points (un par mille, 400 milles environ). */
export const ROUTE_MAX = 400;
const PAS_ROUTE = 1852;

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
export function genererEtage(graine: number, etage: number, etages = ETAGES_MER): Etage {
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
  // Un maelström vers l'étage suivant et un vers le précédent (un seul s'il n'y a que deux étages, aucun pour un seul).
  const versListe = etages <= 1 ? [] : etages === 2 ? [1 - etage] : [(etage + 1) % etages, (etage + etages - 1) % etages];
  for (const vers of versListe) {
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
export function etageDe(graine: number, etage: number, etages = ETAGES_MER): Etage {
  const k = `${graine}:${etage}:${etages}`;
  let e = cache.get(k);
  if (!e) cache.set(k, (e = genererEtage(graine, etage, etages)));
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

export function nouvelleNavigation(h: Hasard, pavillon: Pavillon = 'flibustier', maintenant = new Date(), etages = ETAGES_MER): Navigation {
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
    etages,
  };
}

export interface Evenement {
  sorte: 'terre' | 'maelstrom' | 'ile';
  nom?: string;
  vers?: number;
}

/** L'île la plus proche, et sa distance à la plage. */
export function ilePlusProche(n: Pick<Navigation, 'graine' | 'etage' | 'x' | 'y' | 'etages'>): { ile: Ile; plage: number; cap: number } | undefined {
  let best: { ile: Ile; plage: number; cap: number } | undefined;
  for (const ile of etageDe(n.graine, n.etage, etagesDe(n)).iles) {
    const d = distanceMer(n.x, n.y, ile.x, ile.y) - rivage(ile, n.x, n.y);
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
  const nb = etagesDe(n);
  const route = [...(n.route ?? [])];
  const noter = () => {
    const k = route.length - 3;
    if (k < 0 || route[k + 2] !== etage || Math.hypot(ecart(route[k]!, x), ecart(route[k + 1]!, y)) >= PAS_ROUTE) {
      route.push(Math.round(x), Math.round(y), etage);
      if (route.length > ROUTE_MAX * 3) route.splice(0, route.length - ROUTE_MAX * 3);
    }
  };
  // Par pas de 200 m au plus : on ne traverse ni une île ni un maelström sans les voir.
  let reste = v * dt;
  while (reste > 0) {
    const p = Math.min(200, reste);
    reste -= p;
    const nx = replier(x + Math.sin(cap) * p);
    const ny = replier(y - Math.cos(cap) * p);
    const e = etageDe(n.graine, etage, nb);
    const plage = e.iles.find((i) => distanceMer(nx, ny, i.x, i.y) < i.r + 120 && distanceMer(nx, ny, i.x, i.y) < rivage(i, nx, ny) + 120);
    if (plage) {
      allure = 0;
      ev.push({ sorte: 'ile', nom: plage.nom });
      reste = 0;
      break;
    }
    x = nx;
    y = ny;
    noter();
    const m = e.maelstroms.find((q) => distanceMer(x, y, q.x, q.y) < RAYON_MAELSTROM);
    if (m) {
      etage = m.vers;
      // On ressort de l'autre maelström, celui qui ramène, et l'on s'en écarte d'un mille.
      const ailleurs = etageDe(n.graine, etage, nb).maelstroms;
      const retour = ailleurs.find((q) => q.vers === n.etage) ?? ailleurs[0] ?? m;
      x = replier(retour.x + Math.sin(cap) * 1800);
      y = replier(retour.y - Math.cos(cap) * 1800);
      ev.push({ sorte: 'maelstrom', vers: etage });
      noter();
    }
  }
  for (const ile of etageDe(n.graine, etage, nb).iles)
    if (!vues.includes(ile.id) && ileVisible(distanceMer(x, y, ile.x, ile.y) - ile.r, ile.h)) {
      vues.push(ile.id);
      ev.push({ sorte: 'terre', nom: ile.nom });
    }
  return { nav: { ...n, x, y, cap, etage, allure, vues, route }, evenements: ev };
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
  const nb = etagesDe(n);
  const tous = Array.from({ length: nb }, (_, k) => etageDe(n.graine, k, nb).navires).flat();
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

/**
 * 6.60 : l'heure d'arrivée estimée à l'île marquée la plus proche devant la proue (à ±35° du cap),
 * à l'allure et à l'échelle du temps : les secondes réelles qu'il faudra, ou rien.
 */
export function arriveeEstimee(n: Navigation, marquees: readonly string[]): { ile: Ile; secondes: number } | undefined {
  const v = ALLURES[n.allure] * NOEUD * n.echelle;
  if (v <= 0) return undefined;
  let best: { ile: Ile; d: number } | undefined;
  for (const ile of etageDe(n.graine, n.etage, etagesDe(n)).iles) {
    if (!marquees.includes(ile.id)) continue;
    const d = distanceMer(n.x, n.y, ile.x, ile.y) - rivage(ile, n.x, n.y);
    let da = Math.abs(relevement(n.x, n.y, ile.x, ile.y) - n.cap) % (2 * Math.PI);
    if (da > Math.PI) da = 2 * Math.PI - da;
    if (da > (35 * Math.PI) / 180 || d <= 0) continue;
    if (!best || d < best.d) best = { ile, d };
  }
  return best ? { ile: best.ile, secondes: best.d / v } : undefined;
}

/** 6.60 : une île de cette mer, par son identifiant (« e2i5 »). */
export function ileParId(n: Pick<Navigation, 'graine' | 'etages'>, id: string): Ile | undefined {
  const e = Number(/^e(\d+)i/.exec(id)?.[1]);
  if (!Number.isFinite(e)) return undefined;
  return etageDe(n.graine, e, etagesDe(n)).iles.find((i) => i.id === id);
}
