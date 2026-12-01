// Voyage : allures du PHB 2024, terrains du DMG 2024, heures, distance et incidents de halte.
import donnees from '../../data/voyage.json';
import { choisir, type Hasard } from './hasard';
import type { Meteo } from './meteo';
import type { Moment } from './types';

export type Allure = 'lente' | 'normale' | 'rapide';
export type Terrain = 'plaine' | 'foret' | 'colline' | 'montagne' | 'marais' | 'neige' | 'route' | 'chemin';

export interface Trajet {
  destination: string;
  distanceKm: number; // distance estimée au départ
  parcouruKm: number;
  terrain: Terrain;
  allure: Allure; // allure choisie (l'allure effective peut être plafonnée par le terrain)
  eau: boolean; // près de l'eau
  depuisJour: number;
}

export interface Incident {
  signe: string;
  amorce: string;
}

export const ALLURES: Allure[] = ['lente', 'normale', 'rapide'];
export const TERRAINS = Object.keys(donnees.terrains) as Terrain[];
export const HEURES_PAR_JOUR = donnees.heuresParJour;
/** Heure de jeu à l'Aube. */
export const HEURE_AUBE = 6;

export const nomAllure = (a: Allure) => donnees.allures[a].nom;
export const effetAllure = (a: Allure) => donnees.allures[a].effet;
export const nomTerrain = (t: Terrain) => donnees.terrains[t].nom;
const infosTerrain = (t: Terrain) =>
  donnees.terrains[t] as { allureMax: Allure; navigation: number; chanceIncident: number; note?: string };

/** Le terrain plafonne l'allure (DMG 2024, Maximum Pace). */
export function allureEffective(allure: Allure, terrain: Terrain): Allure {
  const max = infosTerrain(terrain).allureMax;
  return ALLURES.indexOf(allure) > ALLURES.indexOf(max) ? max : allure;
}

/** « 13,5 km » */
export function km(n: number): string {
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;
}

export function kmParHeure(allure: Allure): number {
  return donnees.allures[allure].kmh;
}

/** Une journée de marche normale, pour convertir « 2 jours de marche » en km. */
export const KM_PAR_JOUR_NORMAL = kmParHeure('normale') * HEURES_PAR_JOUR;

export function resteKm(t: Trajet): number {
  return Math.max(0, Math.round((t.distanceKm - t.parcouruKm) * 10) / 10);
}

export interface Marche {
  trajet: Trajet;
  km: number;
  reste: number;
  arrive: boolean;
}

export function marcher(t: Trajet, heures: number): Marche {
  const km = Math.round(kmParHeure(allureEffective(t.allure, t.terrain)) * heures * 10) / 10;
  const trajet = { ...t, parcouruKm: Math.round((t.parcouruKm + km) * 10) / 10 };
  const reste = resteKm(trajet);
  return { trajet, km, reste, arrive: reste === 0 };
}

/** Heure de jeu (0–24+) vers moment de la journée. */
export function momentDeLHeure(h: number): Moment {
  const x = ((h % 24) + 24) % 24;
  if (x >= 5 && x < 12) return 'matin';
  if (x >= 12 && x < 18) return 'apres-midi';
  if (x >= 18 && x < 21) return 'soir';
  return 'nuit';
}

/** « 14 h » */
export function libelleHeure(h: number): string {
  return `${Math.floor(((h % 24) + 24) % 24)} h`;
}

/**
 * Marche forcée (DMG 2024, Extended Travel) : à la fin de chaque heure au-delà de 8,
 * JS de Constitution DD 10 + 1 par heure au-delà de 8, sinon 1 niveau d'Épuisement.
 * Renvoie le DD de chaque heure concernée.
 */
export function marcheForcee(heuresAvant: number, heures: number): number[] {
  const dd: number[] = [];
  for (let k = heuresAvant + 1; k <= heuresAvant + heures; k++) {
    if (k > HEURES_PAR_JOUR) dd.push(10 + (k - HEURES_PAR_JOUR));
  }
  return dd;
}

export const REGLE_MARCHE_FORCEE =
  "Marche forcée : à la fin de chaque heure au-delà de 8, JS de Constitution (DD 10 + 1 par heure au-delà de 8), sinon 1 niveau d'Épuisement.";

/** Rappels de règles du trajet : allure, navigation, particularités du terrain. */
export function reglesTrajet(t: Trajet): string[] {
  const effective = allureEffective(t.allure, t.terrain);
  const regles: string[] = [];
  if (effective !== t.allure) {
    regles.push(`Le terrain (${nomTerrain(t.terrain)}) impose une allure ${nomAllure(effective)}.`);
  }
  regles.push(`Allure ${nomAllure(effective)} (${km(kmParHeure(effective))}/h) : ${effetAllure(effective)}`);
  const nav = infosTerrain(t.terrain).navigation;
  if (nav > 0) regles.push(`Pour ne pas s'égarer : Sagesse (Survie) DD ${nav}.`);
  const note = infosTerrain(t.terrain).note;
  if (note) regles.push(note);
  return regles;
}

// ---------------------------------------------------------------- incidents de halte

function reserve(terrain: Terrain, meteo: Meteo | undefined, moment: Moment): Incident[] {
  const i = donnees.incidents;
  return [
    ...i[terrain],
    ...i.commun,
    ...(meteo?.type === 'brouillard' ? i.brouillard : []),
    ...(moment === 'nuit' ? i.nuit : []),
  ];
}

export function chanceIncident(terrain: Terrain, meteo: Meteo | undefined, moment: Moment): number {
  let p = infosTerrain(terrain).chanceIncident;
  if (meteo?.type === 'brouillard') p += donnees.bonus.brouillard;
  if (meteo?.type === 'orage') p += donnees.bonus.orage;
  if (moment === 'nuit') p += donnees.bonus.nuit;
  return Math.min(p, 0.9);
}

/** Surprise de halte : un incident précédé d'un signe, ou rien (null). */
export function tirerIncident(
  terrain: Terrain,
  meteo: Meteo | undefined,
  moment: Moment,
  h: Hasard,
): Incident | null {
  if (h() >= chanceIncident(terrain, meteo, moment)) return null;
  return choisir(reserve(terrain, meteo, moment), h);
}

/** 3 propositions : trois incidents plausibles et différents pour ce terrain et cette météo. */
export function proposerIncidents(
  terrain: Terrain,
  meteo: Meteo | undefined,
  moment: Moment,
  h: Hasard,
  n = 3,
): Incident[] {
  const pool = [...reserve(terrain, meteo, moment)];
  const liste: Incident[] = [];
  while (liste.length < n && pool.length > 0) {
    const k = Math.floor(h() * pool.length);
    liste.push(pool.splice(k, 1)[0]!);
  }
  return liste;
}
