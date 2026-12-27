// Voyage : allures du PHB 2024, terrains du DMG 2024, heures, distance et incidents de halte.
import type { VehiculeDuTrajet } from './vehicules';
import donneesFr from '../../data/voyage.json';
import donneesEn from '../../data/en/voyage.json';
import donneesEs from '../../data/es/voyage.json';
import { choisirFrais, type Hasard } from './hasard';
import type { Meteo } from './meteo';
import type { Moment } from './types';
import { t, type Cle, selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type Allure = 'lente' | 'normale' | 'rapide';
export type Terrain =
  | 'plaine'
  | 'foret'
  | 'colline'
  | 'montagne'
  // 6.10 : l'altitude.
  | 'hauteMontagne'
  | 'escarpe'
  | 'col'
  | 'glacier'
  | 'marais'
  | 'neige'
  | 'route'
  | 'chemin'
  | 'eau';
export type Moyen = 'pied' | 'monture' | 'chariot' | 'bateau' | 'train' | 'voiture' | 'avion' | 'questaberge' | 'dirigeable';

export interface Trajet {
  destination: string;
  distanceKm: number; // distance estimée au départ
  parcouruKm: number;
  terrain: Terrain;
  allure: Allure; // allure choisie (l'allure effective peut être plafonnée par le terrain)
  eau: boolean; // près de l'eau
  depuisJour: number;
  moyen?: Moyen; // absent = à pied (trajets d'avant ce réglage)
  /** 6.10 : le terrain est sous la neige (coché au départ) : terrain difficile, allure plafonnée. */
  enneige?: boolean;
  /** 6.69 : le véhicule du Garage, s'il y en a un. */
  vehicule?: VehiculeDuTrajet;
  /** 6.101 : le voyage en temps réel : quand il a commencé (ms), et combien de minutes réelles il dure (un décor : le temps de jeu suit ses règles). */
  reel?: VoyageReel;
}

/** 6.101 : un voyage en temps réel : un départ et une durée, sur l'horloge de l'appareil. */
export interface VoyageReel {
  debut: number;
  dureeMin: number;
}

/** 6.101 : où en est le voyage réel, de 0 (départ) à 1 (arrivée). */
export function progressionReelle(r: VoyageReel, maintenant = Date.now()): number {
  if (r.dureeMin <= 0) return 1;
  return Math.max(0, Math.min(1, (maintenant - r.debut) / (r.dureeMin * 60_000)));
}

/** 6.101 : les minutes réelles qui restent (arrondies au-dessus), 0 à l'arrivée. */
export function resteReelMin(r: VoyageReel, maintenant = Date.now()): number {
  return Math.max(0, Math.ceil(r.dureeMin - (maintenant - r.debut) / 60_000));
}

/** 6.101 : une durée réelle, lisible : « 12 min », « 3 h », « 3 h 05 », « 2 j 4 h ». */
export function libelleDureeReelle(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return t('reel.min', { n: m });
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h < 48) return r ? t('reel.hMin', { h, m: String(r).padStart(2, '0') }) : t('reel.h', { h });
  const j = Math.floor(h / 24);
  return t('reel.jH', { j, h: h % 24 });
}

/** 6.10 : les terrains toujours sous la neige ou la glace (pas de coche « Enneigé »). */
export const TOUJOURS_ENNEIGES: Terrain[] = ['neige', 'hauteMontagne', 'glacier'];
/** 6.10 : la haute altitude (SRD) : chaque heure de marche compte double pour l'épuisement. */
export const EN_ALTITUDE: Terrain[] = ['hauteMontagne', 'col'];
export const enAltitude = (t: Terrain) => EN_ALTITUDE.includes(t);
/** 6.10 : peut-on cocher « Enneigé » pour ce terrain ? */
export const peutEtreEnneige = (t: Terrain) => !TOUJOURS_ENNEIGES.includes(t) && t !== 'eau';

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
export function allureEffective(allure: Allure, terrain: Terrain, moyen?: Moyen, enneige = false): Allure {
  // 6.10 : sous la neige, pas d'allure rapide (comme le terrain « neige »).
  const neige = enneige && peutEtreEnneige(terrain) ? 'normale' : undefined;
  return plafond(plafond(plafond(allure, infosTerrain(terrain).allureMax), infosMoyen(moyen).allureMax), neige);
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

/** La tranche de durée d'un voyage, en jours de route. */
function tranche(km: number, moyen?: Moyen): [string, number] {
  if (km <= 0) return ['arrive', 0];
  const j = km / kmParJour(moyen);
  if (j < 0.15) return ['proche', 0];
  if (j < 0.35) return ['heures', 0];
  if (j < 0.65) return ['demi', 0];
  if (j < 0.85) return ['bonneDemi', 0];
  if (j < 1.25) return ['jour', 0];
  if (j < 1.75) return ['jourEtDemi', 0];
  if (j < 2.5) return ['deuxJours', 0];
  return ['nJours', Math.round(j)];
}

/** Durée de voyage restante, floue et narrative : le joueur ne voit jamais de km (« encore une demi-journée »). */
export function dureeFloue(km: number, moyen?: Moyen): string {
  const [cle, n] = tranche(km, moyen);
  return t(`duree.reste.${cle}` as Cle, { n });
}

/** Ce que le joueur entend par la distance totale : « environ deux jours ». */
export function dureeTotale(km: number, moyen?: Moyen): string {
  const [cle, n] = tranche(km, moyen);
  return t(`duree.total.${cle}` as Cle, { n });
}

export const JOURS_PROPOSES = [0.5, 1, 1.5, 2, 3, 4, 5, 7];
export function libelleJours(j: number): string {
  if (j === 0.5) return t('voyage.demiJour');
  if (j === 1) return t('voyage.unJour');
  if (j === 1.5) return t('voyage.jourEtDemi');
  return t('voyage.nJours', { n: j });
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
  const vitesse = kmParHeure(allureEffective(t.allure, t.terrain, t.moyen, t.enneige)) * infosMoyen(t.moyen).facteur;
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
  return t('voyage.heure', { h: Math.floor(((h % 24) + 24) % 24) });
}

/**
 * Marche forcée (DMG 2024, Extended Travel) : à la fin de chaque heure au-delà de 8,
 * JS de Constitution DD 10 + 1 par heure au-delà de 8, sinon 1 niveau d'Épuisement.
 * Renvoie le DD de chaque heure concernée.
 */
export function marcheForcee(heuresAvant: number, heures: number, moyen?: Moyen, terrain?: Terrain): number[] {
  const dd: number[] = [];
  if (sansMarcheForcee(moyen)) return dd;
  // 6.10 : en haute altitude, chaque heure de marche compte pour deux.
  const f = terrain && enAltitude(terrain) ? 2 : 1;
  for (let k = heuresAvant * f + 1; k <= (heuresAvant + heures) * f; k++) {
    if (k > HEURES_PAR_JOUR) dd.push(10 + (k - HEURES_PAR_JOUR));
  }
  return dd;
}

export const regleMarcheForcee = (): string => t('voyage.marcheForcee');

/** Rappels de règles du trajet : allure, navigation, particularités du terrain. */
export function reglesTrajet(tr: Trajet): string[] {
  const effective = allureEffective(tr.allure, tr.terrain, tr.moyen, tr.enneige);
  const regles: string[] = [];
  if (effective !== tr.allure) {
    const parTerrain = allureEffective(tr.allure, tr.terrain, undefined, tr.enneige) === effective;
    regles.push(
      parTerrain
        ? t('voyage.terrainImpose', { terrain: nomTerrain(tr.terrain), allure: nomAllure(effective) })
        : t('voyage.moyenImpose', { moyen: nomMoyen(tr.moyen ?? 'pied'), allure: nomAllure(effective) }),
    );
  }
  regles.push(t('voyage.allure', { allure: nomAllure(effective), effet: effetAllure(effective) }));
  const nav = infosTerrain(tr.terrain).navigation;
  if (nav > 0) regles.push(t('voyage.navigation', { dd: nav }));
  const note = infosTerrain(tr.terrain).note;
  if (note) regles.push(note);
  if (tr.enneige && peutEtreEnneige(tr.terrain)) regles.push(t('voyage.enneigeRegle'));
  const noteMoyen = infosMoyen(tr.moyen).note;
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
