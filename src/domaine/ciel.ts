// 6.23 : le ciel vivant du QuestHorizon Engine. Le soleil et la lune respirent dans leur halo,
// comme le dé qui brille sur un critique ; les nuages ont de vraies formes, et passent lentement.
// Ici, la partie calculée (testable) ; le dessin vit dans ui/ciel.ts.
import { hasardAGraine } from './hasard';
import type { TypeMeteo } from './meteo';
import { melanger, type Rgb } from './paysage';

// ---------------------------------------------------------------- les halos

/**
 * La couleur du halo du soleil le long de sa course : blanc le matin, jaune vers midi, orangé le soir,
 * puis rouge-orangé au ras de l'horizon du couchant. Elle prend un peu de la couleur du ciel bas.
 * `x` : 0 au lever, 1 au coucher ; `hauteur` : 0 à l'horizon, 1 au zénith.
 */
export function teinteHaloSoleil(x: number, hauteur: number, cielBas: Rgb): Rgb {
  const BLANC: Rgb = [255, 250, 236];
  const JAUNE: Rgb = [255, 222, 120];
  const ORANGE: Rgb = [255, 146, 58];
  const BRAISE: Rgb = [255, 96, 36];
  let c: Rgb = x < 0.5 ? melanger(BLANC, JAUNE, Math.max(0, (x - 0.12) / 0.38)) : melanger(JAUNE, ORANGE, Math.min(1, (x - 0.5) / 0.35));
  // Le soir, quand il touche presque l'horizon, il rougit.
  if (x > 0.5 && hauteur < 0.25) c = melanger(c, BRAISE, 1 - hauteur / 0.25);
  return melanger(c, cielBas, 0.18);
}

/** La couleur du halo de la lune : un argent froid, un peu doré quand elle est basse. */
export function teinteHaloLune(hauteur: number): Rgb {
  return hauteur < 0.2 ? [226, 214, 176] : [196, 210, 236];
}

/**
 * Le pouls d'un astre, tiré de la graine du jour : deux jours à la même heure n'ont pas le même souffle.
 * `periode` en secondes ; `ampleur` de 0 à 1 ; `double` mêle un second souffle (au nombre d'or) ;
 * `rayons` : le soleil darde de longs rais lents ; `blafarde` : la lune rayonne, auréolée d'un anneau.
 */
export interface Pouls {
  periode: number;
  ampleur: number;
  phase: number;
  double: boolean;
  rayons: boolean;
  blafarde: boolean;
}

export function poulsAstre(graine: number, sorte: 'soleil' | 'lune'): Pouls {
  const h = hasardAGraine((graine ^ (sorte === 'soleil' ? 0x50e1 : 0x1a7e)) >>> 0);
  const soleil = sorte === 'soleil';
  return {
    periode: soleil ? 3.5 + h() * 3 : 5 + h() * 4,
    ampleur: 0.35 + h() * 0.45,
    phase: h() * Math.PI * 2,
    double: h() < 0.35,
    rayons: soleil && h() < 0.4,
    blafarde: !soleil && h() < 0.35,
  };
}

/** Où en est le souffle à l'instant `t` (secondes) : de 0 (halo retenu) à 1 (halo plein). */
export function souffle(p: Pouls, t: number): number {
  const w = (Math.PI * 2) / p.periode;
  let s = Math.sin(t * w + p.phase);
  if (p.double) s = s * 0.65 + Math.sin(t * w * 1.618 + p.phase * 2) * 0.35;
  // Une montée douce et un plein un peu tenu, comme le dé : ease-in-out.
  const u = (s + 1) / 2;
  return u * u * (3 - 2 * u);
}

// ---------------------------------------------------------------- les nuages

export type SorteNuage = 'cumulus' | 'cirrus' | 'nappe' | 'tour';

/** Combien de nuages de chaque sorte pour 400 px de ciel, et leur allure (px par seconde, au premier plan). */
export interface PlanNuages {
  cumulus: number;
  cirrus: number;
  nappes: number;
  tours: number;
  /** Les nuages couchés par le vent (plus longs que hauts). */
  etires: number;
  vitesse: number;
  /** Les nuages bas, posés près de l'horizon (brouillard). */
  bas: boolean;
}

export function planNuages(meteo: TypeMeteo | undefined): PlanNuages {
  switch (meteo ?? 'clair') {
    case 'canicule':
      return { cumulus: 1, cirrus: 2, nappes: 0, tours: 0, etires: 1, vitesse: 1.2, bas: false };
    case 'vent':
      return { cumulus: 9, cirrus: 3, nappes: 0, tours: 0, etires: 1.7, vitesse: 7, bas: false };
    case 'couvert':
      return { cumulus: 6, cirrus: 0, nappes: 7, tours: 0, etires: 1.3, vitesse: 2.4, bas: false };
    case 'pluie':
      return { cumulus: 4, cirrus: 0, nappes: 9, tours: 0, etires: 1.4, vitesse: 2.8, bas: false };
    case 'orage':
      return { cumulus: 2, cirrus: 0, nappes: 8, tours: 3, etires: 1.2, vitesse: 3.4, bas: false };
    case 'neige':
      return { cumulus: 3, cirrus: 0, nappes: 9, tours: 0, etires: 1.4, vitesse: 1.6, bas: false };
    case 'tempete':
      return { cumulus: 2, cirrus: 0, nappes: 10, tours: 0, etires: 2, vitesse: 6.5, bas: true };
    case 'brouillard':
      return { cumulus: 0, cirrus: 0, nappes: 7, tours: 0, etires: 2, vitesse: 1, bas: true };
    default:
      return { cumulus: 8, cirrus: 3, nappes: 0, tours: 0, etires: 1, vitesse: 2.2, bas: false };
  }
}

/**
 * Le nombre de nuages pour une largeur de ciel : proportionnel jusqu'à 720 px, puis plafonné (un grand
 * ciel en a davantage, sans devenir un plafond) ; jamais moins d'un si la météo en veut.
 */
export const combienDe = (pour400: number, largeur: number) => (pour400 <= 0 ? 0 : Math.max(1, Math.round((pour400 * Math.min(largeur, 720)) / 400)));

/**
 * La hauteur d'un nuage dans le ciel (en part de la hauteur de l'horizon, 0 en haut) selon sa profondeur :
 * les proches hauts, les lointains bas vers l'horizon. `alea` entre 0 et 1 le fait varier.
 */
export const hauteurNuage = (profondeur: number, alea: number) => Math.min(0.8, Math.max(0.04, 0.68 - 0.56 * profondeur + (alea - 0.5) * 0.22));

/**
 * Un nuage traverse le ciel en quelques minutes : la vitesse (px/s) selon la profondeur
 * (0 au loin, lent ; 1 au premier plan).
 */
export const vitesseNuage = (plan: PlanNuages, profondeur: number) => plan.vitesse * (0.3 + 0.7 * profondeur);
