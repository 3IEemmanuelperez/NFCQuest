// 6.111 : le vrai voyage. Depuis le Garage, « Voyager avec » ce véhicule : on choisit un terrain et une durée, et
// l'on part tout de suite, sans donjon à créer. Le monde ne s'arrête plus : juste avant le bord d'un pays, un autre
// du même terrain se crée, et l'on y continue sur sa lancée. Le temps compte en temps réel (pendant qu'on voyage) ;
// à la fin de la durée choisie, un rappel : on termine, ou l'on continue.

import { departDeRoute, poserRoute, sorteDeRoute, surLaRoute, tracerRoute } from './route';
import type { Hasard } from './hasard';
import { genererMassif, nouvelleNature, placerAvion, type ClasseAltitude, type Nature, type StyleDirigeable } from './nature';
import type { FamilleVehicule, Vehicule } from './vehicules';

export const TERRAINS_VOYAGE = ['campagne', 'montagnes', 'desert', 'mer', 'espace'] as const;
export type TerrainVoyage = (typeof TERRAINS_VOYAGE)[number];

/** Les durées proposées, en minutes ; 0 : sans limite. */
export const DUREES_VOYAGE = [30, 60, 120, 240, 480, 0] as const;

/** Le voyage, posé sur son donjon (qui n'est que son support : il ne paraît pas dans la liste des donjons). */
export interface VoyageLibre {
  /** Le véhicule du Garage. */
  vehicule: string;
  terrain: TerrainVoyage;
  /** En minutes ; 0 : sans limite. */
  duree: number;
  /** Quand on est parti (ISO). */
  depart: string;
}

/** Les terrains où va chaque famille : les airs et la route sur la terre ; les navires sur la mer ; les vaisseaux aussi dans l'espace. */
export function terrainsDe(famille: FamilleVehicule): TerrainVoyage[] {
  if (famille === 'navire') return ['mer'];
  if (famille === 'spatial') return ['espace', 'campagne', 'montagnes', 'desert'];
  return ['campagne', 'montagnes', 'desert'];
}

/** Le côté d'un pays de voyage, en cases de 20 m : 257 (plus de 5 km), le plus grand que l'iPhone dessine à l'aise. */
export const COTE_VOYAGE = 257;

const CLASSES_MONTAGNE: Exclude<ClasseAltitude, 'sol'>[] = ['moyen', 'haut', 'tresHaut'];

/** Un pays de ce terrain (pas la mer ni l'espace, qui sont infinis d'eux-mêmes). */
export function paysDeVoyage(terrain: TerrainVoyage, h: Hasard): Nature | undefined {
  if (terrain === 'montagnes') {
    const classe = CLASSES_MONTAGNE[Math.floor(h() * CLASSES_MONTAGNE.length)]!;
    return genererMassif(h, classe, 700 + Math.round(h() * 1300));
  }
  if (terrain === 'desert') return nouvelleNature(h, COTE_VOYAGE, undefined, 1, true);
  // La campagne : quatre étages d'un seul tenant (un pays carré de 257 cases).
  return nouvelleNature(h, (COTE_VOYAGE + 1) / 2, undefined, 4);
}

/** Le style de dirigeable (ou de vaisseau qui vole sur la Nature) des véhicules d'origine du Garage. */
const STYLE_ORIGINE: Record<string, StyleDirigeable> = {
  zeppelin: 'moderne',
  'zeppelin-vapeur': 'steampunk',
  questagolfiere: 'montgolfiere',
  questerprise: 'questerprise',
  questaberge: 'questerprise',
  'quest-of-the-stars': 'etoiles',
  'quest-of-shadows': 'ombres',
};

/** Le style de vaisseau d'origine, dans l'espace. */
export function styleEspace(v: Pick<Vehicule, 'id'>): string {
  const s = STYLE_ORIGINE[v.id];
  return s === 'etoiles' || s === 'ombres' ? s : 'questerprise';
}

/** Un véhicule d'origine (pas un des siens) ? Les siens, avec leur modèle 3D, se pilotent sous leur forme. */
const estOrigine = (v: Pick<Vehicule, 'id'>) => v.id in STYLE_ORIGINE || v.id === 'avion';

/**
 * Le véhicule au départ, sur ce pays : l'avion au bout de sa piste, le dirigeable amarré, le véhicule terrestre
 * au point A ; en montagne, on part en vol (il n'y a pas de piste). Rien d'autre n'est garé dans le pays.
 */
export function aBordDuVoyage(nat: Nature, v: Pick<Vehicule, 'id' | 'famille' | 'modele3d'>, terrain: TerrainVoyage): Nature {
  const { zep: _z, av: _a, aBord: _b, aBordAvion: _c, vaisseauPerso: _v, avionPerso: _p, auVolant: _w, zepStyle: _s, ...pays } = nat;
  const perso = !estOrigine(v) && !!v.modele3d;
  // En montagne, on part en vol, au-dessus du point A (sans altitude donnée, le moteur prend celle de croisière).
  const enVol = terrain === 'montagnes';
  const enLAir = { x: pays.a.x + 0.5, y: pays.a.y + 0.5, cap: pays.dir, pose: false };
  // Au volant : là où le dirigeable se serait posé (un terrain plat, vers l'intérieur des terres).
  // 6.118 : en voiture ou en camion, sur la route : elle entre par l'ouest et traverse le pays ; on part sur elle.
  if (v.famille === 'terrestre') {
    const d0 = departDeRoute(pays);
    const r = tracerRoute(pays, d0, d0.cap, sorteDeRoute(terrain), Math.random);
    const avec = poserRoute(pays, r);
    const q = surLaRoute(r, 6);
    return { ...avec, auVolant: { perso: v.id, x: q.x, y: q.y, cap: q.cap, auto: true } };
  }
  if (v.famille === 'avion') return { ...pays, aBordAvion: true, av: enVol ? enLAir : placerAvion(nat), ...(perso ? { avionPerso: v.id } : {}) };
  const style: StyleDirigeable = perso ? (v.famille === 'spatial' ? 'questerprise' : 'moderne') : (STYLE_ORIGINE[v.id] ?? (v.famille === 'spatial' ? 'questerprise' : 'moderne'));
  const zep = enVol ? enLAir : { ...(nat.zep ?? { x: pays.px, y: pays.py, cap: pays.dir }), pose: true };
  return { ...pays, aBord: true, zepStyle: style, zep, ...(perso ? { vaisseauPerso: v.id } : {}) };
}

/**
 * Le côté par où l'on sort (en cases), quand on est à moins de `marge` cases de ce bord et qu'on va vers lui (cap
 * en radians, 0 = vers l'est, comme dans la Nature) : 'e', 'o', 's', 'n' ; ou rien.
 */
export function sortieDuPays(nat: Pick<Nature, 'n' | 'nh'>, x: number, y: number, cap: number, marge = 6): 'e' | 'o' | 's' | 'n' | undefined {
  const nh = nat.nh ?? nat.n;
  const dx = Math.cos(cap);
  const dy = Math.sin(cap);
  const cotes: ['e' | 'o' | 's' | 'n', number, number][] = [
    ['e', nat.n - x, dx],
    ['o', x, -dx],
    ['s', nh - y, dy],
    ['n', y, -dy],
  ];
  // Le bord le plus proche parmi ceux vers lesquels on va.
  let best: ['e' | 'o' | 's' | 'n', number] | undefined;
  for (const [c, d, va] of cotes) if (d < marge && va > 0.3 && (!best || d < best[1])) best = [c, d];
  return best?.[0];
}

/** Là où l'on entre dans le pays suivant (en cases) : du côté opposé, à la même hauteur relative du bord. */
export function entreeDuPays(ancien: Pick<Nature, 'n' | 'nh'>, neuf: Pick<Nature, 'n' | 'nh'>, x: number, y: number, sortie: 'e' | 'o' | 's' | 'n', marge = 6): { x: number; y: number } {
  const nh0 = ancien.nh ?? ancien.n;
  const nh1 = neuf.nh ?? neuf.n;
  const m = marge + 4;
  const borne = (v: number, max: number) => Math.max(m, Math.min(max - m, v));
  const fy = borne((y / nh0) * nh1, nh1);
  const fx = borne((x / ancien.n) * neuf.n, neuf.n);
  if (sortie === 'e') return { x: m, y: fy };
  if (sortie === 'o') return { x: neuf.n - m, y: fy };
  if (sortie === 's') return { x: fx, y: m };
  return { x: fx, y: nh1 - m };
}

/** Ce qu'il reste du voyage, en secondes (Infinity sans limite) ; il est fini quand il ne reste rien. */
export function resteDuVoyage(duree: number, ecoule: number): number {
  return duree ? Math.max(0, duree * 60 - ecoule) : Infinity;
}

/** Une durée lisible : « 1 h 05 », « 12 min ». */
export function dureeLisible(secondes: number): string {
  const m = Math.max(0, Math.round(secondes / 60));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`;
}

/** 6.114 : le plus long rattrapage d'un voyage (au-delà, on reprend où l'on en était à ce moment-là). */
export const RATTRAPAGE_VOYAGE = 30 * 24 * 3600;
/** 6.114 : en dessous (en secondes), une absence ne compte pas : on a juste changé d'écran. */
export const ABSENCE_MIN = 20;

/**
 * 6.114 : le chemin fait pendant qu'on n'était pas là, en ligne droite, de pays en pays (tous de la taille de
 * celui-ci) : la position d'arrivée (en cases) et le nombre de pays traversés (0 : on est resté dans celui-ci). On
 * passe au pays suivant à `marge` cases du bord, comme en jouant ; on glisse le long des autres bords.
 */
export function trajetHorsEcran(nat: Pick<Nature, 'n' | 'nh'>, x: number, y: number, cap: number, distance: number, marge = 10): { x: number; y: number; pays: number } {
  const nh = nat.nh ?? nat.n;
  const dx = Math.cos(cap);
  const dy = Math.sin(cap);
  const m = marge + 4;
  const borne = (v: number, max: number) => Math.max(m, Math.min(max - m, v));
  let reste = Math.max(0, distance);
  let pays = 0;
  for (let i = 0; i < 100000 && reste > 0; i++) {
    // Le temps (en cases) jusqu'au bord vers lequel on va franchement.
    let t = Infinity;
    let cote: 'e' | 'o' | 's' | 'n' | undefined;
    const essai = (c: 'e' | 'o' | 's' | 'n', d: number, va: number) => {
      if (va <= 0.3) return;
      const u = Math.max(0, (d - marge) / va);
      if (u < t) [t, cote] = [u, c];
    };
    essai('e', nat.n - x, dx);
    essai('o', x, -dx);
    essai('s', nh - y, dy);
    essai('n', y, -dy);
    if (!cote || reste < t) {
      x = Math.max(1, Math.min(nat.n - 1, x + dx * reste));
      y = Math.max(1, Math.min(nh - 1, y + dy * reste));
      reste = 0;
      break;
    }
    // On glisse le long des bords qu'on longe (sans les franchir).
    x = Math.max(1, Math.min(nat.n - 1, x + dx * t));
    y = Math.max(1, Math.min(nh - 1, y + dy * t));
    reste -= Math.max(t, 1e-3);
    pays++;
    const e = entreeDuPays(nat, nat, x, y, cote, marge);
    x = e.x;
    y = e.y;
  }
  return { x: borne(x, nat.n), y: borne(y, nh), pays };
}
