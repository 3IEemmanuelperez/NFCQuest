// 6.121 : le donjon Montagne. Une seule et grande montagne, d'un tenant : des plaines du bas jusqu'aux crêtes et au
// sommet. On y marche librement, en vue à la première personne, sur un sentier qui monte (ou à travers champs). Le
// monde est une fonction continue de deux coordonnées : u, le long de la vallée (0 : le départ dans la plaine ; L :
// le sommet), et v, en travers (0 : l'axe du sentier au départ). On n'en construit qu'une fenêtre autour de soi (un
// tronçon), qu'on recentre en marchant : la montagne ne finit jamais de se dérouler, sans se répéter.
//
// La durée de la montée se choisit (1, 3, 6 ou 10 heures de marche réelle) : la montagne s'allonge et s'élève en
// conséquence ; dans le dernier tiers du sentier, l'altitude ralentit le pas de 20 %. La météo y est la sienne :
// elle change toutes les demi-heures (en mieux ou en pire), et l'altitude la transforme (le froid, le vent, la pluie
// qui tourne à la neige, les nuages qu'on traverse, la mer de nuages sous les crêtes).
import type { Saison, TypeMeteo } from './meteo';

export type DureeMontagne = 1 | 3 | 6 | 10;
export const DUREES_MONTAGNE: DureeMontagne[] = [1, 3, 6, 10];
/** Enchanteresse : la contemplation (ni danger, ni fatigue) ; Aventure : la fatigue, les rencontres et les dangers. */
export type ModeMontagne = 'enchanteresse' | 'aventure';
export const MODES_MONTAGNE: ModeMontagne[] = ['enchanteresse', 'aventure'];

/** L'altitude du départ, dans la plaine (en mètres). */
export const BASE_MONTAGNE = 620;
/** À partir de quelle part du sentier l'altitude ralentit le pas, et de combien. */
export const HAUTE_MONTAGNE = 0.7;
export const RALENTI_ALTITUDE = 0.8;

/** Chaque durée : l'altitude du sommet et la pente moyenne du sentier. */
const PROFILS: Record<DureeMontagne, { sommet: number; pente: number }> = {
  1: { sommet: 2900, pente: 0.3 },
  3: { sommet: 3350, pente: 0.18 },
  6: { sommet: 3950, pente: 0.15 },
  10: { sommet: 4400, pente: 0.13 },
};

/** La forme d'une montagne : tout ce qu'il faut pour en calculer le relief (en mètres). */
export interface GeoMontagne {
  graine: number;
  /** L'altitude du sommet, la longueur du sentier (le long de u), et l'allure du marcheur (m/s, en bas). */
  sommet: number;
  L: number;
  vitesse: number;
  /** Les phases des méandres (du sentier et de la vallée). */
  ph: [number, number, number, number];
}

export function geoMontagne(graine: number, duree: DureeMontagne): GeoMontagne {
  const p = PROFILS[duree];
  const L = (p.sommet - BASE_MONTAGNE) / p.pente;
  // Le temps de la montée : L·H/v + L·(1 − H)/(R·v) = la durée choisie.
  const vitesse = (L * (HAUTE_MONTAGNE + (1 - HAUTE_MONTAGNE) / RALENTI_ALTITUDE)) / (duree * 3600);
  const h = (k: number) => hasard2(k, 7, graine) * Math.PI * 2;
  return { graine, sommet: p.sommet, L, vitesse, ph: [h(1), h(2), h(3), h(4)] };
}

// ---------------------------------------------------------------- le bruit (déterministe)

/** Un nombre de 0 à 1, toujours le même pour ces trois entiers. */
export function hasard2(i: number, j: number, s: number): number {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function bruitValeur(x: number, y: number, s: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hasard2(i, j, s);
  const b = hasard2(i + 1, j, s);
  const c = hasard2(i, j + 1, s);
  const d = hasard2(i + 1, j + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** Un bruit doux à plusieurs octaves (de 0 à 1). */
export function fbm(x: number, y: number, s: number, octaves = 4): number {
  let t = 0;
  let a = 0.5;
  let somme = 0;
  for (let k = 0; k < octaves; k++) {
    t += a * bruitValeur(x * (1 << k), y * (1 << k), s + k * 101);
    somme += a;
    a *= 0.5;
  }
  return t / somme;
}
/** Un bruit d'arêtes (de 0 à 1) : des crêtes vives, comme des montagnes. */
function aretes(x: number, y: number, s: number, octaves = 5): number {
  let t = 0;
  let a = 0.5;
  let somme = 0;
  let poids = 1;
  for (let k = 0; k < octaves; k++) {
    let n = 1 - Math.abs(2 * bruitValeur(x * (1 << k), y * (1 << k), s + k * 57) - 1);
    n *= n * poids;
    poids = Math.min(1, n * 1.6);
    t += a * n;
    somme += a;
    a *= 0.5;
  }
  return t / somme;
}

export const lisse = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- le sentier et le relief

/** L'altitude du sentier en u (en mètres) : la plaine, la longue montée, le sommet ; au-delà, l'autre versant. */
export function altitudeSentier(g: GeoMontagne, u: number): number {
  const gain = g.sommet - BASE_MONTAGNE;
  if (u <= 0) return BASE_MONTAGNE + u * 0.004;
  if (u >= g.L) return g.sommet - (u - g.L) * 0.55;
  const t = u / g.L;
  const P0 = 0.05;
  const p = t < P0 ? 0.004 * (t / P0) : 0.004 + 0.996 * ((t - P0) / (1 - P0));
  // De petits replats et des raidillons, sans jamais redescendre.
  const vague = 0.0045 * Math.sin(t * 46 + g.ph[3]) * lisse(0.06, 0.12, t) * (1 - lisse(0.9, 0.97, t));
  return BASE_MONTAGNE + gain * (p + vague);
}

/** Le sentier en travers (v, en mètres) : ses lacets doux, et le grand coude de la vallée ; droit sur la crête. */
export function sentierV(g: GeoMontagne, u: number): number {
  const t = Math.max(0, Math.min(1, u / g.L));
  const droit = 1 - lisse(0.86, 0.97, t);
  const vallee = 650 * Math.sin(u / 4200 + g.ph[0]) + 260 * Math.sin(u / 1700 + g.ph[1]);
  const lacets = (110 * Math.sin(u / 620 + g.ph[2]) + 45 * Math.sin(u / 240 + g.ph[3])) * droit;
  return vallee - (650 * Math.sin(g.ph[0]) + 260 * Math.sin(g.ph[1])) + lacets;
}

/** La direction du sentier en u (un cap : 0 vers les u croissants, π/2 vers les v croissants). */
export function capSentier(g: GeoMontagne, u: number): number {
  return Math.atan2(sentierV(g, u + 2) - sentierV(g, u - 2), 4);
}

/** Le relief (en mètres) en tout point (u, v) de la montagne. */
export function hauteurMontagne(g: GeoMontagne, u: number, v: number): number {
  const t = u / g.L;
  const A = altitudeSentier(g, u);
  const dv = v - sentierV(g, u);
  const ad = Math.abs(dv);
  const s = g.graine;
  // La crête : vers le sommet, le sol tombe des deux côtés du sentier (au lieu de monter).
  const crete = lisse(0.85, 0.95, t) * (1 - lisse(1.06, 1.2, t));
  // Les flancs de la vallée : bas dans la plaine, hauts au cœur de la montagne.
  // Plus haut, la vallée s'ouvre en alpages, en cirques et en plateaux : la vue se dégage.
  const W = (180 + 700 * lisse(0.02, 0.3, t)) * (1 - 0.6 * lisse(0.42, 0.78, t)) * (1 - crete);
  const largeur = 480 + 380 * lisse(0.3, 0.8, t);
  let lateral = W * (1 - Math.exp(-Math.pow(ad / largeur, 1.7)));
  // Le sentier court sur un flanc : un côté monte un peu plus que l'autre.
  lateral += dv * 0.1 * lisse(0.04, 0.2, t) * (1 - crete);
  // La crête et ses à-pics.
  lateral -= 760 * crete * (1 - Math.exp(-Math.pow(ad / 230, 1.3)));
  // Les montagnes alentour : des arêtes, qui grandissent loin du sentier et avec l'altitude.
  const loin = lisse(80, 900, ad);
  const amp = (200 + W * 0.8 + 750 * lisse(0.2, 0.8, t)) * loin * (1 - 0.45 * crete);
  // Notre sommet domine ses voisins : près de lui, les montagnes alentour s'abaissent.
  const dS = Math.hypot(u - g.L, v - sentierV(g, g.L));
  const montagnes = amp * (0.22 + 0.78 * lisse(600, 7000, dS)) * (aretes(u / 2600, v / 2600, s) - 0.25);
  // Les côtes et les couloirs des versants (plus marqués en haut) : la roche qui structure la pente.
  const cotes = (25 + 150 * lisse(0.25, 0.9, t)) * lisse(25, 180, ad) * (aretes(u / 700, v / 700, s + 17, 4) - 0.35);
  // Le grain du sol, près de nous : des bosses, des combes.
  const grain = (4 + 30 * lisse(0.2, 0.9, t)) * lisse(6, 40, ad) * (fbm(u / 90, v / 90, s + 3, 3) - 0.5) * 2;
  // Le couloir du sentier : à plat en travers, à son altitude.
  const f = lisse(4, 30, ad);
  return A + f * (lateral + montagnes + cotes + grain);
}

/** Les zones qu'on traverse : chacune a sa lumière, sa végétation, son message en y entrant. */
export type ZoneMontagne = 'plaine' | 'foret' | 'alpage' | 'pierrier' | 'neiges' | 'crete' | 'sommet';
export const ZONES_MONTAGNE: ZoneMontagne[] = ['plaine', 'foret', 'alpage', 'pierrier', 'neiges', 'crete', 'sommet'];

/** La limite des neiges selon la saison (en mètres) : basse l'hiver, haute l'été. */
export const NEIGES: Record<Saison, number> = { hiver: 1100, printemps: 2100, ete: 3100, automne: 2500 };
/** La limite des arbres. */
export const LIMITE_ARBRES = 2150;

export function zoneMontagne(g: GeoMontagne, u: number, altitude: number, neige: number): ZoneMontagne {
  const t = u / g.L;
  if (t >= 0.985) return 'sommet';
  if (t >= 0.9) return 'crete';
  if (altitude >= Math.max(neige, 1700) || altitude >= 3150) return 'neiges';
  if (altitude < 1000 && t < 0.15) return 'plaine';
  if (altitude < LIMITE_ARBRES - 150) return 'foret';
  if (altitude < 2600) return 'alpage';
  return 'pierrier';
}

/** L'allure du marcheur (m/s) : réduite de 20 % dans le dernier tiers ; de moitié s'il est épuisé. */
export function allureMarche(g: GeoMontagne, u: number, energie = 100): number {
  return g.vitesse * (u / g.L >= HAUTE_MONTAGNE ? RALENTI_ALTITUDE : 1) * (energie <= 0 ? 0.5 : 1);
}

/** Où l'on en est (de 0 à 1) : la part de la montée faite, à l'altitude. */
export const progression = (g: GeoMontagne, altitude: number) => Math.max(0, Math.min(1, (altitude - BASE_MONTAGNE) / (g.sommet - BASE_MONTAGNE)));

// ---------------------------------------------------------------- l'état

/** Les dangers de l'Aventure. */
export type DangerMontagne = 'pierres' | 'torrent' | 'neve' | 'crevasse' | 'orage' | 'egare';
export const DANGERS_MONTAGNE: DangerMontagne[] = ['pierres', 'torrent', 'neve', 'crevasse', 'orage', 'egare'];

export interface EtatMontagne {
  graine: number;
  duree: DureeMontagne;
  mode: ModeMontagne;
  /** Où l'on est (en mètres), et vers où l'on regarde (cap : 0 vers le sommet, en gros). */
  u: number;
  v: number;
  cap: number;
  /** Le temps passé à marcher (en secondes). */
  marche: number;
  /** L'énergie (0 à 100 ; seulement en Aventure). */
  energie: number;
  /** La tente plantée : où, et depuis quand. */
  camp?: { u: number; v: number; cap: number; depuis: string };
  /** Le jour du premier sommet atteint (et le cairn bâti). */
  sommet?: string;
  /** La dernière zone annoncée, et l'altitude la plus haute atteinte. */
  zone?: ZoneMontagne;
  altMax: number;
  /** Quand la montagne est née (l'horloge de sa météo). */
  debut: string;
  /** Aventure : un danger qui attend notre choix ; et à quel temps de marche viendra le suivant. */
  danger?: DangerMontagne;
  prochainDanger: number;
  /** 6.125 : l'heure fixée du départ (en heures, 0 à 24) ; absente : la montagne vit à l'heure réelle. */
  heureDepart?: number;
  /** 6.125 : le temps passé sur la montagne depuis cette heure fixée (en secondes) : son horloge à elle. */
  horloge?: number;
}

/** 6.125 : les heures de départ qu'on peut fixer (sinon : le temps réel). */
export const HEURES_MONTAGNE = [6, 9, 12, 15, 18, 22] as const;

/** 6.125 : l'heure qu'il est sur la montagne : celle de son horloge, si l'heure est fixée ; sinon, rien (l'heure réelle). */
export function heureMontagne(e: Pick<EtatMontagne, 'heureDepart' | 'horloge'>): number | undefined {
  if (e.heureDepart === undefined) return undefined;
  return (((e.heureDepart + (e.horloge ?? 0) / 3600) % 24) + 24) % 24;
}

/** 6.125 : l'heure suivante du bouton 🕐 : temps réel → 6 h → 9 h → … → 22 h → temps réel. */
export function heureSuivante(h: number | undefined): number | undefined {
  if (h === undefined) return HEURES_MONTAGNE[0];
  const i = (HEURES_MONTAGNE as readonly number[]).indexOf(h);
  return i < 0 || i === HEURES_MONTAGNE.length - 1 ? undefined : HEURES_MONTAGNE[i + 1];
}

export function nouvelleMontagne(graine: number, duree: DureeMontagne, mode: ModeMontagne, maintenant = new Date(), heureDepart?: number): EtatMontagne {
  const g = geoMontagne(graine, duree);
  return {
    graine,
    duree,
    mode,
    u: 0,
    v: sentierV(g, 0),
    cap: capSentier(g, 0),
    marche: 0,
    energie: 100,
    altMax: BASE_MONTAGNE,
    debut: maintenant.toISOString(),
    prochainDanger: delaiDanger(graine, 0),
    ...(heureDepart !== undefined ? { heureDepart, horloge: 0 } : {}),
  };
}

/** Le temps de marche (s) avant le prochain danger de l'Aventure : entre 6 et 16 minutes. */
export function delaiDanger(graine: number, n: number): number {
  return 360 + hasard2(graine, n, 913) * 600;
}

/** Le danger qui convient à la zone (et à la météo). */
export function dangerPour(zone: ZoneMontagne, meteo: TypeMeteo, k: number): DangerMontagne | undefined {
  if (meteo === 'orage' && k < 0.5) return 'orage';
  if (meteo === 'brouillard' && k < 0.4) return 'egare';
  const c: Record<ZoneMontagne, DangerMontagne[]> = {
    plaine: [],
    foret: ['torrent', 'egare'],
    alpage: ['torrent', 'pierres'],
    pierrier: ['pierres', 'neve'],
    neiges: ['neve', 'crevasse'],
    crete: ['pierres', 'neve'],
    sommet: [],
  };
  const l = c[zone];
  return l.length ? l[Math.floor(k * l.length) % l.length] : undefined;
}

/** Ce que coûte un danger (en énergie) : la voie prudente (sûre, mais lente), ou la voie hardie (un pari). */
export function issueDanger(choix: 'prudent' | 'hardi', k: number): { perte: number; reussi: boolean } {
  if (choix === 'prudent') return { perte: 10, reussi: true };
  return k < 0.55 ? { perte: 0, reussi: true } : { perte: 30, reussi: false };
}

/** Ce que coûte la marche (énergie par seconde) : plus en montant haut. */
export const fatigue = (g: GeoMontagne, u: number) => (100 / (g.L / g.vitesse)) * (0.9 + 0.9 * Math.max(0, Math.min(1, u / g.L)));
/** Ce que rend la tente (énergie par seconde) : pleine forme en vingt minutes. */
export const REPOS = 100 / 1200;

// ---------------------------------------------------------------- la météo de la montagne

export type Tendance = 'mieux' | 'pire' | 'stable';
/** La météo de la vallée, de demi-heure en demi-heure. */
const ETAPE_METEO = 30 * 60000;
const GRAVITE: Record<TypeMeteo, number> = { canicule: 0, clair: 0, vent: 1, couvert: 1, brouillard: 2, pluie: 3, neige: 3, orage: 4, tempete: 5 };
const SUITES: Record<TypeMeteo, [TypeMeteo, number][]> = {
  clair: [['clair', 6], ['couvert', 2], ['vent', 1], ['brouillard', 1]],
  canicule: [['canicule', 4], ['clair', 3], ['orage', 2]],
  couvert: [['couvert', 4], ['clair', 3], ['pluie', 2], ['brouillard', 1], ['orage', 1]],
  vent: [['vent', 3], ['clair', 3], ['couvert', 2]],
  brouillard: [['brouillard', 3], ['couvert', 3], ['clair', 3]],
  pluie: [['pluie', 4], ['couvert', 4], ['orage', 1], ['clair', 1]],
  neige: [['neige', 4], ['couvert', 3], ['clair', 1], ['tempete', 1]],
  orage: [['pluie', 4], ['couvert', 3], ['orage', 2], ['clair', 1]],
  tempete: [['neige', 4], ['tempete', 2], ['couvert', 3]],
};
const DEPART: Record<Saison, TypeMeteo[]> = {
  hiver: ['clair', 'couvert', 'neige', 'brouillard', 'clair'],
  printemps: ['clair', 'couvert', 'pluie', 'clair', 'vent'],
  ete: ['clair', 'clair', 'canicule', 'orage', 'couvert'],
  automne: ['clair', 'brouillard', 'couvert', 'pluie', 'vent'],
};
/** La température de la vallée (°C) selon la saison et le temps. */
const TEMP_VALLEE: Record<Saison, number> = { hiver: 2, printemps: 13, ete: 24, automne: 12 };

/** La météo de la vallée à cet instant : une chaîne tirée de demi-heure en demi-heure depuis la naissance. */
export function meteoVallee(graine: number, debut: string, saison: Saison, maintenant: number): { type: TypeMeteo; tendance: Tendance; etape: number } {
  const t0 = Date.parse(debut) || 0;
  const n = Math.max(0, Math.floor((maintenant - t0) / ETAPE_METEO));
  const d = DEPART[saison];
  let type = d[Math.floor(hasard2(graine, 0, 31) * d.length)]!;
  const suivant = (ty: TypeMeteo, k: number): TypeMeteo => {
    let ch = SUITES[ty];
    // L'hiver, ce qui tombe tombe en neige ; l'été, la neige n'arrive pas dans la vallée.
    ch = ch.map(([x, p]) => [saison === 'hiver' && x === 'pluie' ? 'neige' : saison === 'ete' && (x === 'neige' || x === 'tempete') ? 'pluie' : x, p] as [TypeMeteo, number]);
    const tot = ch.reduce((a, [, p]) => a + p, 0);
    let r = hasard2(graine, k, 37) * tot;
    for (const [x, p] of ch) if ((r -= p) < 0) return x;
    return ty;
  };
  // (Après une très longue absence, seules les 400 dernières demi-heures comptent.)
  for (let k = Math.max(1, n - 400); k <= n; k++) type = suivant(type, k);
  const apres = suivant(type, n + 1);
  const tendance: Tendance = GRAVITE[apres] > GRAVITE[type] ? 'pire' : GRAVITE[apres] < GRAVITE[type] ? 'mieux' : 'stable';
  return { type, tendance, etape: n };
}

/** La météo là où l'on est, à cette altitude. */
export interface MeteoAltitude {
  /** Le temps qu'il fait ici (pour la pluie, la neige, le son). */
  type: TypeMeteo;
  /** Le temps de la vallée, et la tendance. */
  vallee: TypeMeteo;
  tendance: Tendance;
  temperature: number;
  vent: number;
  /** La visibilité (m), la part de ciel couvert, le gris. */
  visibilite: number;
  couverture: number;
  gris: number;
  /** Les nuages : leur base et leur épaisseur (m) ; dedans : on est dans le nuage. */
  nuages: { bas: number; epaisseur: number };
  dansLeNuage: boolean;
  /** Le dessus de la mer de nuages, quand on la domine. */
  merDeNuages?: number;
}

export function meteoAltitude(vallee: TypeMeteo, tendance: Tendance, saison: Saison, altitude: number, graine: number, etape: number): MeteoAltitude {
  const dz = altitude - BASE_MONTAGNE;
  const k = hasard2(graine, etape, 53);
  const tv = TEMP_VALLEE[saison] + (vallee === 'canicule' ? 9 : vallee === 'clair' ? 2 : vallee === 'pluie' || vallee === 'neige' ? -3 : 0) + (k - 0.5) * 4;
  const temperature = Math.round(tv - (6.5 * dz) / 1000);
  const ventVallee = { clair: 8, canicule: 5, couvert: 14, vent: 38, brouillard: 4, pluie: 20, neige: 18, orage: 35, tempete: 60 }[vallee];
  const vent = Math.round(ventVallee * (1 + dz / 1700) * (0.85 + k * 0.3));
  // La base des nuages, selon le temps de la vallée ; le brouillard d'hiver ou d'automne reste dans la vallée.
  const base = { clair: 3900, canicule: 4300, couvert: 1650, vent: 3300, brouillard: BASE_MONTAGNE + 80, pluie: 1300, neige: 1150, orage: 2100, tempete: 1000 }[vallee] + (k - 0.5) * 300;
  const epaisseur = vallee === 'brouillard' ? 380 + k * 200 : vallee === 'clair' || vallee === 'canicule' || vallee === 'vent' ? 350 : 1100 + k * 500;
  const dans = altitude >= base && altitude <= base + epaisseur && vallee !== 'canicule';
  const dessus = altitude > base + epaisseur;
  // Au-dessus des nuages bas d'un temps gris (ou du brouillard de la vallée) : le soleil, et la mer de nuages.
  const merDeNuages = dessus && ['brouillard', 'couvert'].includes(vallee) ? base + epaisseur : undefined;
  let type: TypeMeteo = vallee;
  if (merDeNuages) type = 'clair';
  else if (dans) type = ['pluie', 'neige', 'orage', 'tempete'].includes(vallee) ? vallee : 'brouillard';
  // Ce qui tombe tourne à la neige quand il gèle ; et le grand vent des cimes en fait une tempête.
  if (type === 'pluie' && temperature <= 1) type = 'neige';
  if (type === 'neige' && vent >= 65) type = 'tempete';
  if ((type === 'clair' || type === 'couvert') && vent >= 55) type = 'vent';
  if (type === 'canicule' && temperature < 24) type = 'clair';
  const plein = { clair: 0.18, canicule: 0.05, couvert: 0.85, vent: 0.45, brouillard: 0.7, pluie: 0.95, neige: 0.92, orage: 1, tempete: 1 }[type];
  const gris = { clair: 0, canicule: 0.05, couvert: 0.4, vent: 0.12, brouillard: 0.5, pluie: 0.55, neige: 0.5, orage: 0.72, tempete: 0.75 }[type];
  const visibilite = dans ? 120 + k * 260 : type === 'neige' ? 2500 : type === 'tempete' ? 700 : type === 'pluie' ? 5000 : type === 'orage' ? 4000 : type === 'brouillard' ? 1500 : merDeNuages ? 60000 : type === 'couvert' ? 22000 : 45000;
  return {
    type,
    vallee,
    tendance,
    temperature,
    vent,
    visibilite,
    couverture: merDeNuages ? 0.12 : plein,
    gris: merDeNuages ? 0 : gris,
    nuages: { bas: base, epaisseur },
    dansLeNuage: dans,
    ...(merDeNuages ? { merDeNuages } : {}),
  };
}
