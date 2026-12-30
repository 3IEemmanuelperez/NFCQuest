// Météo : un état qui dure (voir « Proposer sans décider » dans le document de game design).
// Elle dépend du climat de la quête et de la saison, et reste souvent proche de la veille.
import donneesFr from '../../data/meteo.json';
import donneesEn from '../../data/en/meteo.json';
import donneesEs from '../../data/es/meteo.json';
import { choisirFrais, choisirPondere, type Hasard } from './hasard';
import { table, selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

/** 6.40 : la tempête de neige (« tempete ») : la neige poussée par un vent violent. */
export type TypeMeteo = 'clair' | 'couvert' | 'pluie' | 'orage' | 'brouillard' | 'vent' | 'neige' | 'tempete' | 'canicule';
export type Saison = 'printemps' | 'ete' | 'automne' | 'hiver';
export type Climat = 'tempere' | 'froid' | 'aride' | 'tropical';

/** temperature : 0 glacial, 1 froid, 2 frais, 3 doux, 4 chaud, 5 brûlant. */
export interface Meteo {
  type: TypeMeteo;
  temperature: number;
}

export interface MeteoProposee {
  meteo: Meteo;
  texte: string; // présage ou rêve
}

export const TYPES_METEO = Object.keys(donnees.types) as TypeMeteo[];
export const SAISONS: Saison[] = ['printemps', 'ete', 'automne', 'hiver'];
export const CLIMATS = Object.keys(donnees.climats) as Climat[];

export const NOMS_SAISONS = table<Saison>({
  printemps: 'saison.printemps',
  ete: 'saison.ete',
  automne: 'saison.automne',
  hiver: 'saison.hiver',
});

export const nomClimat = (c: Climat): string => donnees.climats[c].nom;
export const nomType = (t: TypeMeteo): string => donnees.types[t].nom;
export const descriptionType = (t: TypeMeteo): string => donnees.types[t].description;
export const nomTemperature = (i: number): string => donnees.temperatures[i]?.nom ?? '?';
export const plageTemperature = (i: number): string => donnees.temperatures[i]?.plage ?? '';
export const NB_TEMPERATURES = donnees.temperatures.length;

/** « pluie, frais » */
export function libelleMeteo(m: Meteo): string {
  return `${nomType(m.type)}, ${nomTemperature(m.temperature)}`;
}

// ---------------------------------------------------------------- calendrier

/** La saison avance avec les jours de quête : jour 1 = saison de départ. */
export function saisonDuJour(depart: Saison, jour: number): Saison {
  const decalage = Math.floor((Math.max(jour, 1) - 1) / donnees.dureeSaison);
  return SAISONS[(SAISONS.indexOf(depart) + decalage) % SAISONS.length]!;
}

/** Saison réelle (hémisphère nord), proposée par défaut à la création d'une quête. */
export function saisonReelle(d: Date): Saison {
  const mois = d.getMonth(); // 0 = janvier
  if (mois >= 2 && mois <= 4) return 'printemps';
  if (mois >= 5 && mois <= 7) return 'ete';
  if (mois >= 8 && mois <= 10) return 'automne';
  return 'hiver';
}

// ---------------------------------------------------------------- tirage

function cadre(climat: Climat, saison: Saison) {
  return donnees.climats[climat].saisons[saison] as {
    temperature: number;
    poids: Record<TypeMeteo, number>;
  };
}

const borner = (t: number) => Math.min(NB_TEMPERATURES - 1, Math.max(0, t));

/** Rend une météo vraisemblable : pas de neige par 30 °C, pas d'orage par grand froid. */
export function coherente(m: Meteo, climat: Climat, saison: Saison): Meteo {
  let { type, temperature } = m;
  const poids = cadre(climat, saison).poids;
  if (type === 'canicule') temperature = NB_TEMPERATURES - 1;
  if (type === 'neige' && temperature > 1) type = poids.pluie > 0 ? 'pluie' : 'couvert';
  // 6.40 : pas de tempête de neige au-dessus du froid ; il reste le vent (et la pluie qu'il pousse).
  if (type === 'tempete' && temperature > 1) type = poids.pluie > 0 ? 'orage' : 'vent';
  if (type === 'pluie' && temperature === 0) type = 'neige';
  if (type === 'orage' && temperature <= 1) type = 'vent';
  if (temperature === NB_TEMPERATURES - 1 && (type === 'clair' || type === 'couvert')) type = 'canicule';
  return { type, temperature };
}

export function tirerMeteo(climat: Climat, saison: Saison, veille: Meteo | undefined, h: Hasard): Meteo {
  const { temperature: base, poids } = cadre(climat, saison);

  // Le temps de la veille a une chance sur deux de durer, s'il a sa place dans la saison.
  const type =
    veille && poids[veille.type] > 0 && h() < donnees.persistance
      ? veille.type
      : choisirPondere(poids, h);

  // La température part de la veille (ou de la normale), varie d'un cran au plus,
  // et ne s'éloigne jamais de plus d'un cran de la normale de saison.
  let t = veille ? veille.temperature : base;
  const r = h();
  if (r < 0.2) t -= 1;
  else if (r < 0.4) t += 1;
  if (t > base + 1) t = base + 1;
  if (t < base - 1) t = base - 1;

  return coherente({ type, temperature: borner(t) }, climat, saison);
}

export function presage(type: TypeMeteo, h: Hasard): string {
  return choisirFrais(donnees.presages[type], `presage:${type}`, h);
}

export function reve(h: Hasard): string {
  return choisirFrais(donnees.reves, 'reve', h);
}

/** 3 propositions : trois météos plausibles et différentes, chacune avec un présage. */
export function proposerMeteos(
  climat: Climat,
  saison: Saison,
  veille: Meteo | undefined,
  h: Hasard,
  n = 3,
): MeteoProposee[] {
  const vues = new Set<TypeMeteo>();
  const liste: MeteoProposee[] = [];
  for (let essai = 0; essai < 50 && liste.length < n; essai++) {
    const meteo = tirerMeteo(climat, saison, veille, h);
    if (vues.has(meteo.type)) continue;
    vues.add(meteo.type);
    liste.push({ meteo, texte: presage(meteo.type, h) });
  }
  return liste;
}

/** Surprise : une météo tirée, avec un présage ou un rêve. */
export function surpriseMeteo(
  climat: Climat,
  saison: Saison,
  veille: Meteo | undefined,
  h: Hasard,
): MeteoProposee {
  const meteo = tirerMeteo(climat, saison, veille, h);
  return { meteo, texte: h() < 0.5 ? presage(meteo.type, h) : reve(h) };
}

// ---------------------------------------------------------------- règles D&D 2024 (environnement)

export const REGLES = table({
  froid: 'regleMeteo.froid',
  chaleur: 'regleMeteo.chaleur',
  precipitations: 'regleMeteo.precipitations',
  vent: 'regleMeteo.vent',
  sable: 'regleMeteo.sable',
  brouillard: 'regleMeteo.brouillard',
  neige: 'regleMeteo.neige',
});

/** Rappels courts des règles d'environnement qui s'appliquent à cette météo. */
export function effetsRegles(m: Meteo, climat: Climat): string[] {
  const effets: string[] = [];
  if (m.temperature === 0) effets.push(REGLES.froid);
  if (m.temperature === NB_TEMPERATURES - 1) effets.push(REGLES.chaleur);
  switch (m.type) {
    case 'orage':
      effets.push(REGLES.precipitations, REGLES.vent);
      break;
    case 'vent':
      effets.push(REGLES.vent);
      if (climat === 'aride') effets.push(REGLES.sable);
      break;
    case 'brouillard':
      effets.push(REGLES.brouillard);
      break;
    case 'neige':
      effets.push(REGLES.neige);
      break;
    case 'tempete':
      effets.push(REGLES.neige, REGLES.vent);
      break;
  }
  return effets;
}

/** 6.88 : un hasard qui ne change pas de toute la demi-journée réelle : sans journée de quête, la météo d'un donjon
 *  reste la même d'une vue à l'autre (après un atterrissage, en débarquant, en revenant), au lieu d'être retirée. */
export function hasardDeLaDemiJournee(date: Date = new Date()): () => number {
  let n = (date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()) * 2 + (date.getHours() >= 12 ? 1 : 0);
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 6.118 : la météo réelle, d'après un relevé (code WMO du temps présent, température en °C, vent en km/h), dans nos
 * mots : le ciel clair (la canicule au-dessus de 33 °C), couvert, le brouillard, la pluie, la neige, l'orage ; le
 * vent fort, la tempête ; et la température rangée comme dans le jeu (de glacial à brûlant).
 */
export function meteoReelle(code: number, temperature: number, vent: number): Meteo {
  const tc = Math.round(temperature);
  const temp = tc <= -18 ? 0 : tc <= 2 ? 1 : tc <= 12 ? 2 : tc <= 22 ? 3 : tc <= 37 ? 4 : 5;
  let type: TypeMeteo;
  if (code >= 95) type = 'orage';
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) type = vent >= 50 ? 'tempete' : 'neige';
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) type = vent >= 75 ? 'tempete' : 'pluie';
  else if (code === 45 || code === 48) type = 'brouillard';
  else if (vent >= 75) type = 'tempete';
  else if (vent >= 45) type = 'vent';
  else if (code >= 2) type = 'couvert';
  else type = tc >= 33 ? 'canicule' : 'clair';
  return { type, temperature: temp };
}
