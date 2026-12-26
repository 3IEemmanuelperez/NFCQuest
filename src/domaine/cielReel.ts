// 6.88 : le ciel réel d'un instant, pour un lieu : où sont le soleil, la lune (et sa phase), les planètes et les
// étoiles, en directions « monde » (x est, y haut, z sud). Et les constellations de Questaria (module 5 de Quest
// and Dragon) : les vraies étoiles, sous des noms à nous.
import { azimutDe, couleurEtoile, direction, hauteurDe, joursJ2000, lune, planete, PLANETES, POLE_GALACTIQUE, soleil, tempsSideral, type Planete, type V3 } from './astronomie';
import { BIG_DIPPER, ETOILES, TRACES } from '../donnees/ciel';

export interface Lieu {
  lat: number;
  lon: number;
}
export const LIEU_PAR_DEFAUT: Lieu = { lat: 48.85, lon: 2.35 };

/** « 48.85,2.35 » → un lieu (Paris si le texte ne se lit pas). */
export function lieuDe(texte: string | undefined): Lieu {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(texte ?? '');
  if (!m) return LIEU_PAR_DEFAUT;
  const lat = Math.max(-89.9, Math.min(89.9, Number(m[1])));
  const brute = Number(m[2]);
  const lon = brute >= -180 && brute <= 180 ? brute : ((((brute + 180) % 360) + 360) % 360) - 180;
  return { lat, lon };
}

export interface CielReel {
  date: Date;
  lieu: Lieu;
  soleil: V3;
  hauteurSoleil: number;
  lune: V3;
  hauteurLune: number;
  /** De 0 (nouvelle) à 1, croissante jusqu'à 0,5 (pleine). */
  phase: number;
  /** La part éclairée du disque, de 0 à 1. */
  eclairee: number;
  planetes: { id: Planete; dir: V3; mag: number }[];
  /** Par étoile : x, y, z, magnitude, r, g, b. */
  etoiles: Float32Array;
  /** Le pôle nord galactique (la Voie lactée est le grand cercle autour). */
  galaxie: V3;
  /** De 0 (jour) à 1 (nuit noire) : quand les étoiles se montrent. */
  nuit: number;
  /** L'heure sidérale locale (degrés). */
  lst: number;
}

export const NB_ETOILES = ETOILES.length / 4;
/** Les étoiles, prêtes au calcul : ascension droite, déclinaison (degrés), magnitude, couleur. */
const CAT = Array.from({ length: NB_ETOILES }, (_, i) => ({
  ra: ETOILES[i * 4]! / 100,
  dec: ETOILES[i * 4 + 1]! / 100,
  mag: ETOILES[i * 4 + 2]! / 100,
  coul: couleurEtoile(ETOILES[i * 4 + 3]! / 100),
}));

/** Le ciel à cet instant, en ce lieu. */
export function calculerCiel(date: Date, lieu: Lieu = LIEU_PAR_DEFAUT): CielReel {
  const d = joursJ2000(date);
  const lst = tempsSideral(d, lieu.lon);
  const s = soleil(d);
  const dirS = direction(s.ra, s.dec, lst, lieu.lat);
  const l = lune(d);
  let dirL = direction(l.ra, l.dec, lst, lieu.lat);
  // La parallaxe de la lune : vue de la surface, elle paraît plus basse (jusqu'à un degré à l'horizon).
  {
    const h = hauteurDe(dirL);
    const az = azimutDe(dirL);
    const h2 = ((h - 0.95 * Math.cos((h * Math.PI) / 180)) * Math.PI) / 180;
    const a = (az * Math.PI) / 180;
    dirL = [Math.sin(a) * Math.cos(h2), Math.sin(h2), -Math.cos(a) * Math.cos(h2)];
  }
  const etoiles = new Float32Array(NB_ETOILES * 7);
  CAT.forEach((e, i) => {
    const v = direction(e.ra, e.dec, lst, lieu.lat);
    etoiles.set([v[0], v[1], v[2], e.mag, e.coul[0], e.coul[1], e.coul[2]], i * 7);
  });
  const hs = hauteurDe(dirS);
  return {
    date,
    lieu,
    soleil: dirS,
    hauteurSoleil: hs,
    lune: dirL,
    hauteurLune: hauteurDe(dirL),
    phase: l.phase,
    eclairee: l.eclairee,
    planetes: PLANETES.map((id) => {
      const p = planete(id, d);
      return { id, dir: direction(p.ra, p.dec, lst, lieu.lat), mag: p.mag };
    }),
    etoiles,
    galaxie: direction(POLE_GALACTIQUE.ra, POLE_GALACTIQUE.dec, lst, lieu.lat),
    nuit: Math.max(0, Math.min(1, (-hs - 2) / 14)),
    lst,
  };
}

/** Une direction locale pour des coordonnées célestes (degrés), dans un ciel calculé. */
export const directionDans = (c: CielReel, ra: number, dec: number) => direction(ra, dec, c.lst, c.lieu.lat);

// ——— Les constellations de Questaria ———

export type IdConstellation = 'chariot' | 'guet' | 'couronne' | 'paladin';
export interface Constellation {
  id: IdConstellation;
  /** Le palier d'apprentissage (module 5). */
  palier: number;
  /** Son nom réel (clé des tracés IAU). */
  reel: string;
  /** Ses tracés : des lignes brisées de points (ascension droite, déclinaison, en centièmes de degré). */
  traces: number[][][];
}

/** L'Étoile du Guet : l'étoile polaire (alpha de la Petite Ourse). */
export const GUET = { ra: 37.9545, dec: 89.2641 };

export const CONSTELLATIONS: Constellation[] = [
  { id: 'chariot', palier: 1, reel: 'UMa', traces: BIG_DIPPER },
  { id: 'guet', palier: 1, reel: 'UMi', traces: TRACES['UMi']! },
  { id: 'couronne', palier: 2, reel: 'Cas', traces: TRACES['Cas']! },
  // Le Paladin : sa figure à nous, plus simple que le tracé officiel d'Orion (la tête, les épaules, la ceinture,
  // les pieds) : Meissa, Bételgeuse, Bellatrix, Mintaka, Alnilam, Alnitak, Saïph, Rigel.
  {
    id: 'paladin',
    palier: 2,
    reel: 'Ori',
    traces: [
      [
        [8879, 741],
        [8378, 993],
        [8128, 635],
      ],
      [
        [8879, 741],
        [8519, -194],
        [8694, -967],
      ],
      [
        [8128, 635],
        [8300, -30],
        [7863, -820],
      ],
      [
        [8300, -30],
        [8405, -120],
        [8519, -194],
      ],
    ],
  },
];

/** L'équivalent, en heure de la journée « type » des moteurs (le jour de 7 h à 18 h 30, les crépuscules de 5 h à 7 h
 *  et de 18 h 30 à 21 h 30), de la hauteur réelle du soleil : ainsi les couleurs du ciel suivent le vrai jour (couchers
 *  tôt l'hiver, tard l'été, la nuit noire quand le soleil passe sous −18°). */
export function heureEquivalente(c: CielReel): number {
  const hs = c.hauteurSoleil;
  const formule = (Math.asin(Math.max(-1, Math.min(1, Math.sin((hs * Math.PI) / 180) / 1.05))) * 12) / Math.PI;
  // Le matin, le soleil est à l'est (x > 0).
  if (c.soleil[0] >= 0) {
    if (hs < -18) return 4.5;
    if (hs < 0) return 5 + ((hs + 18) / 18) * 1.5;
    if (hs < 6) return 6.5 + (hs / 6) * 0.6;
    return Math.max(7.1, 6 + formule);
  }
  if (hs < -18) return 22;
  if (hs < 0) return 18.5 + (-hs / 18) * 3;
  if (hs < 6) return 17.6 + ((6 - hs) / 6) * 0.9;
  return Math.min(17.6, 18 - formule);
}

/** 6.92 : la course de la lune dans les 24 heures qui viennent : quand elle se lève, quand elle se couche (si elle le fait). */
export function courseDeLaLune(depuis: Date, lieu: Lieu = LIEU_PAR_DEFAUT): { lever?: Date; coucher?: Date } {
  const hauteur = (t: number) => {
    const d = joursJ2000(new Date(t));
    const l = lune(d);
    return hauteurDe(direction(l.ra, l.dec, tempsSideral(d, lieu.lon), lieu.lat)) - 0.6;
  };
  const r: { lever?: Date; coucher?: Date } = {};
  const pas = 10 * 60000;
  let avant = hauteur(depuis.getTime());
  for (let t = depuis.getTime() + pas; t <= depuis.getTime() + 24 * 3600000; t += pas) {
    const h = hauteur(t);
    if (avant < 0 && h >= 0 && !r.lever) r.lever = new Date(t);
    if (avant >= 0 && h < 0 && !r.coucher) r.coucher = new Date(t);
    avant = h;
  }
  return r;
}
