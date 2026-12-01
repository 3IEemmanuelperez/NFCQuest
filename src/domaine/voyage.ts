// Voyage : allures du PHB 2024, terrains du DMG 2024, heures, distance et incidents de halte.
import donnees from '../../data/voyage.json';
import { choisirFrais, type Hasard } from './hasard';
import type { Meteo } from './meteo';
import type { Moment } from './types';

export type Allure = 'lente' | 'normale' | 'rapide';
export type Terrain =
  | 'plaine'
  | 'foret'
  | 'colline'
  | 'montagne'
  | 'marais'
  | 'neige'
  | 'route'
  | 'chemin'
  | 'eau';
export type Moyen = 'pied' | 'monture' | 'chariot' | 'bateau';

export interface Trajet {
  destination: string;
  distanceKm: number; // distance estimée au départ
  parcouruKm: number;
  terrain: Terrain;
  allure: Allure; // allure choisie (l'allure effective peut être plafonnée par le terrain)
  eau: boolean; // près de l'eau
  depuisJour: number;
  moyen?: Moyen; // absent = à pied (trajets d'avant ce réglage)
}

export interface Incident {
  signe: string;
  amorce: string;
}

export const ALLURES: Allure[] = ['lente', 'normale', 'rapide'];
/** Terrains à choisir au départ (l'eau vient avec le bateau). */
export const TERRAINS = (Object.keys(donnees.terrains) as Terrain[]).filter((t) => t !== 'eau');
export const MOYENS = Object.keys(donnees.moyens) as Moyen[];
export const HEURES_PAR_JOUR = donnees.heuresParJour;
/** Heure de jeu à l'Aube. */
export const HEURE_AUBE = 6;

export const nomAllure = (a: Allure) => donnees.allures[a].nom;
export const effetAllure = (a: Allure) => donnees.allures[a].effet;
export const nomTerrain = (t: Terrain) => donnees.terrains[t].nom;
export const nomMoyen = (m: Moyen) => donnees.moyens[m].nom;
const infosMoyen = (m: Moyen | undefined) =>
  donnees.moyens[m ?? 'pied'] as {
    facteur: number;
    allureMax?: Allure;
    terrain?: Terrain;
    sansMarcheForcee?: boolean;
    note?: string;
  };
/** Le terrain imposé par le moyen de voyage (l'eau pour le bateau), s'il y en a un. */
export const terrainImpose = (m: Moyen): Terrain | undefined => infosMoyen(m).terrain;
export const sansMarcheForcee = (m: Moyen | undefined): boolean => !!infosMoyen(m).sansMarcheForcee;
const infosTerrain = (t: Terrain) =>
  donnees.terrains[t] as { allureMax: Allure; navigation: number; chanceIncident: number; note?: string };

const plafond = (a: Allure, max: Allure | undefined): Allure =>
  max && ALLURES.indexOf(a) > ALLURES.indexOf(max) ? max : a;

/** Le terrain (DMG 2024, Maximum Pace) et le moyen de voyage plafonnent l'allure. */
export function allureEffective(allure: Allure, terrain: Terrain, moyen?: Moyen): Allure {
  return plafond(plafond(allure, infosTerrain(terrain).allureMax), infosMoyen(moyen).allureMax);
}

export function kmParHeure(allure: Allure): number {
  return donnees.allures[allure].kmh;
}

/** Une journée de marche normale (unité interne, jamais montrée au joueur). */
export const KM_PAR_JOUR_NORMAL = kmParHeure('normale') * HEURES_PAR_JOUR;

/** Une journée de voyage à allure normale avec ce moyen. */
export function kmParJour(moyen?: Moyen): number {
  return KM_PAR_JOUR_NORMAL * infosMoyen(moyen).facteur;
}

/** « 2 jours à cheval » → distance interne. */
export function distanceDepuisJours(jours: number, moyen?: Moyen): number {
  return Math.round(jours * kmParJour(moyen) * 10) / 10;
}

/** Durée de voyage restante, floue et narrative : le joueur ne voit jamais de km. */
export function dureeFloue(km: number, moyen?: Moyen): string {
  if (km <= 0) return 'tu es arrivé';
  const j = km / kmParJour(moyen);
  if (j < 0.15) return 'la destination est toute proche';
  if (j < 0.35) return 'encore quelques heures';
  if (j < 0.65) return 'encore une demi-journée';
  if (j < 0.85) return 'encore une bonne demi-journée';
  if (j < 1.25) return 'encore environ une journée';
  if (j < 1.75) return 'encore un jour et demi';
  if (j < 2.5) return 'encore environ deux jours';
  return `encore environ ${Math.round(j)} jours`;
}

/** Ce que le joueur entend par la distance totale : « environ deux jours ». */
export function dureeTotale(km: number, moyen?: Moyen): string {
  return dureeFloue(km, moyen).replace(/^encore /, '').replace('tu es arrivé', 'tout près');
}

export const JOURS_PROPOSES = [0.5, 1, 1.5, 2, 3, 4, 5, 7];
export function libelleJours(j: number): string {
  if (j === 0.5) return '½ jour';
  if (j === 1) return '1 jour';
  if (j === 1.5) return '1 jour ½';
  return `${j} jours`;
}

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
  const vitesse = kmParHeure(allureEffective(t.allure, t.terrain, t.moyen)) * infosMoyen(t.moyen).facteur;
  const km = Math.round(vitesse * heures * 10) / 10;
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
export function marcheForcee(heuresAvant: number, heures: number, moyen?: Moyen): number[] {
  const dd: number[] = [];
  if (sansMarcheForcee(moyen)) return dd;
  for (let k = heuresAvant + 1; k <= heuresAvant + heures; k++) {
    if (k > HEURES_PAR_JOUR) dd.push(10 + (k - HEURES_PAR_JOUR));
  }
  return dd;
}

export const REGLE_MARCHE_FORCEE =
  "Marche forcée : à la fin de chaque heure au-delà de 8, JS de Constitution (DD 10 + 1 par heure au-delà de 8), sinon 1 niveau d'Épuisement.";

/** Rappels de règles du trajet : allure, navigation, particularités du terrain. */
export function reglesTrajet(t: Trajet): string[] {
  const effective = allureEffective(t.allure, t.terrain, t.moyen);
  const regles: string[] = [];
  if (effective !== t.allure) {
    const parTerrain = allureEffective(t.allure, t.terrain) === effective;
    regles.push(
      parTerrain
        ? `Le terrain (${nomTerrain(t.terrain)}) impose une allure ${nomAllure(effective)}.`
        : `Voyager ${nomMoyen(t.moyen ?? 'pied')} impose une allure ${nomAllure(effective)}.`,
    );
  }
  regles.push(`Allure ${nomAllure(effective)} : ${effetAllure(effective)}`);
  const nav = infosTerrain(t.terrain).navigation;
  if (nav > 0) regles.push(`Pour ne pas s'égarer : Sagesse (Survie) DD ${nav}.`);
  const note = infosTerrain(t.terrain).note;
  if (note) regles.push(note);
  const noteMoyen = infosMoyen(t.moyen).note;
  if (noteMoyen) regles.push(noteMoyen);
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
  return choisirFrais(reserve(terrain, meteo, moment), `incident:${terrain}`, h, (i) => i.signe);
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
