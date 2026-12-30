// Les réglages de l'app, rangés en un seul endroit (page Réglages, en bas de Quête).
// Gardés dans le navigateur (localStorage), un réglage par clé : les anciennes clés
// (bruit des dés, journal replié) sont reprises telles quelles, rien ne se perd.
import { choisirLangue, LANGUES, langueDuTelephone, type Langue } from '../i18n';
import { normaliserCaches, type ModuleCachable } from './modules';

export type FrequenceRencontres = 'jamais' | 'rares' | 'normales' | 'frequentes';

/** 6.3 : combien de fois on peut fuir un combat par descente dans un donjon (0 = sans limite, par défaut). */
export type FuitesDonjon = 0 | 1 | 3 | 5;
export const FUITES: FuitesDonjon[] = [0, 1, 3, 5];

/** 6.5 : les météos qui peuvent toucher un donjon à ciel ouvert (chacune se décoche). */
export type MeteoDonjon = 'pluie' | 'orage' | 'vent' | 'neige' | 'brouillard' | 'canicule';
export const METEOS_DONJON: MeteoDonjon[] = ['pluie', 'orage', 'vent', 'neige', 'brouillard', 'canicule'];

/** 6.7 : le dessin du paysage en tête de la quête : collines en couches, ou fil de fer. */
export type StylePaysage = 'couches' | 'filDeFer';
export const STYLES_PAYSAGE: StylePaysage[] = ['couches', 'filDeFer'];

/** La couleur du phosphore du Donjon : vert comme un vieux moniteur, ou orange comme le Bull Micral. */
export type CouleurDonjon = 'vert' | 'orange';

export interface Reglages {
  /** Le bruit des dés. */
  son: boolean;
  /** Le journal ouvert par défaut sur le tableau de bord. */
  journalOuvert: boolean;
  /** Sur la fiche d'une créature : Traits, Actions… repliés au départ. */
  ficheRepliee: boolean;
  /** Dans le Donjon : la position (Pos 12/07) et la direction. */
  donjonPosition: boolean;
  /** Dans le Donjon : les monstres qui surgissent en marchant. */
  donjonRencontres: FrequenceRencontres;
  /** Dans le Donjon : le fil de fer en vert ou en orange. */
  donjonCouleur: CouleurDonjon;
  /** 6.8 : le set de murs des donjons ('' : le Classique) ; chaque donjon peut en choisir un autre. */
  donjonSet: string;
  /** 6.3 : dans le Donjon, les fuites permises par descente (0 = sans limite). */
  donjonFuites: FuitesDonjon;
  /** 6.5 : les météos permises dans les donjons à ciel ouvert (toutes par défaut). */
  donjonMeteos: MeteoDonjon[];
  /** 6.6 : les sons de la météo (pluie, vent, tonnerre…), fabriqués sans fichier. */
  donjonMeteoSon: boolean;
  /** Sur les cartes : la rose des vents, le cartouche et l'échelle. */
  carteHabillage: boolean;
  /** 5.8 : une ration mangée à chaque nuit au camp. */
  rations: boolean;
  /** 5.8 : la marche forcée, au-delà de 8 heures de route. */
  marcheForcee: boolean;
  /** 6.7 : le paysage du voyage, en bandeau en tête de la quête. */
  paysage: boolean;
  /** 6.7.1 : les sons du paysage sur l'accueil, par vagues (décochés par défaut). */
  paysageSon: boolean;
  /** 6.26 : la mélodie du générique. */
  generiqueSon: boolean;
  /** 6.30 : le chant du voyage, quand on contemple le paysage sans rien toucher. */
  paysageMusique: boolean;
  /** 6.41 : les couches du paysage glissent lentement, en parallaxe. */
  paysageParallaxe: boolean;
  /** 6.43 : le mode veilleuse : le paysage en plein écran garde l'écran allumé (décoché par défaut). */
  veilleuse: boolean;
  /** 6.44 : les remerciements (le générique et son final) en fil de fer, couleur du Donjon. */
  remerciementsFil: boolean;
  /** 6.7 : son dessin. */
  paysageStyle: StylePaysage;
  /** 6.7 : le ciel du paysage suit l'horloge du téléphone (prêt, pas encore proposé dans les Réglages). */
  paysageHeureReelle: boolean;
  /** 6.36 : une photo en fond des écrans essentiels (décoché par défaut). */
  fondsEcran: boolean;
  /** 6.36 : le fond va et vient doucement (immobile par défaut). */
  fondsBouge: boolean;
  /** 6.12 : sur un grand écran en paysage (tablette), Grimoire, Quête et Dés côte à côte. */
  grimoireOuvert: boolean;
  /** 6.13 : le mode relecteur, qui ouvre le Lexique dans les livres du Grimoire (décoché par défaut). */
  relecteur: boolean;
  /** 6.58 : les donjons en couleurs plutôt qu'en fil de fer (décoché par défaut). */
  donjonCouleurs: boolean;
  /** 6.62 : la Compagnie en sprites qui marchent (le bandeau du voyage, la Nature, vue de dos). */
  groupeAnime: boolean;
  /** 6.63 : le scroll façon démo des années 80 sur la page de garde (décoché par défaut). */
  scrollGarde: boolean;
  /** 6.68 : la cinématique des voyages en Questaberge (décollage, approche, cabine, atterrissage). */
  voyageSpatial: boolean;
  /** 6.68 : son grondement de réacteurs. */
  voyageSpatialSon: boolean;
  /** 6.67 : les modules cachés (interface épurée, ou à la carte) ; aucun : l'interface complète. */
  modulesCaches: ModuleCachable[];
  /** 6.56 : la Bêta : les nouveautés à l'essai (la ville, les combats vivants, le marais, la nature) se montrent. */
  beta: boolean;
  /** 6.88 : le vrai ciel (étoiles, lune, planètes, soleil à leur place réelle) dans les vues en 3D. */
  cielReel: boolean;
  /** 6.94 : la musique classique pendant l'amarrage automatique à une station. */
  musiqueAmarrage: boolean;
  /** 6.101 : le voyage en temps réel : une durée réelle au départ, le véhicule dans le bandeau. */
  voyageReel: boolean;
  /** 6.88 : où l'on regarde le ciel (latitude, longitude) : par défaut, Paris. */
  cielLieu: string;
  /** 6.118 : la météo locale (au lieu du ciel), à la place de celle de la quête, dans les bandeaux et sur la route. */
  meteoLocale: boolean;
  /** 6.88 : sur la carte du ciel, les tracés et noms réels de toutes les constellations. */
  cielNomsReels: boolean;
  /** 5.10 : la langue de l'interface et du SRD (par défaut, celle du téléphone). */
  langue: Langue;
}

export const REGLAGES_DEFAUT: Reglages = {
  son: true,
  journalOuvert: true,
  ficheRepliee: true,
  donjonPosition: true,
  donjonRencontres: 'normales',
  donjonCouleur: 'vert',
  donjonSet: '',
  donjonFuites: 0,
  donjonMeteos: [...METEOS_DONJON],
  donjonMeteoSon: true,
  carteHabillage: true,
  rations: true,
  marcheForcee: true,
  paysage: true,
  paysageSon: false,
  generiqueSon: true,
  paysageMusique: true,
  paysageParallaxe: true,
  veilleuse: false,
  remerciementsFil: false,
  paysageStyle: 'couches',
  paysageHeureReelle: false,
  fondsEcran: false,
  fondsBouge: false,
  grimoireOuvert: true,
  relecteur: false,
  beta: false,
  donjonCouleurs: false,
  groupeAnime: true,
  scrollGarde: false,
  modulesCaches: [],
  voyageSpatial: true,
  voyageSpatialSon: true,
  cielReel: true,
  musiqueAmarrage: true,
  voyageReel: false,
  cielLieu: '48.85,2.35',
  meteoLocale: false,
  cielNomsReels: false,
  langue: 'fr',
};

export const NOMS_COULEURS: Record<CouleurDonjon, string> = {
  vert: 'Vert',
  orange: 'Orange',
};

/** Multiplicateur de la chance de rencontre, selon le réglage. */
export const FACTEUR_RENCONTRES: Record<FrequenceRencontres, number> = {
  jamais: 0,
  rares: 0.5,
  normales: 1,
  frequentes: 2,
};

export const NOMS_FREQUENCES: Record<FrequenceRencontres, string> = {
  jamais: 'Jamais',
  rares: 'Rares',
  normales: 'Normales',
  frequentes: 'Fréquentes',
};

const CLES: Record<keyof Reglages, string> = {
  son: 'nfcquest.son',
  journalOuvert: 'nfcquest.journal',
  ficheRepliee: 'nfcquest.ficheRepliee',
  donjonPosition: 'nfcquest.donjonPosition',
  donjonRencontres: 'nfcquest.donjonRencontres',
  donjonCouleur: 'nfcquest.donjonCouleur',
  donjonSet: 'nfcquest.donjonSet',
  donjonFuites: 'nfcquest.donjonFuites',
  donjonMeteos: 'nfcquest.donjonMeteos',
  donjonMeteoSon: 'nfcquest.donjonMeteoSon',
  carteHabillage: 'nfcquest.carteHabillage',
  rations: 'nfcquest.rations',
  marcheForcee: 'nfcquest.marcheForcee',
  paysage: 'nfcquest.paysage',
  paysageSon: 'nfcquest.paysageSon',
  generiqueSon: 'nfcquest.generiqueSon',
  paysageMusique: 'nfcquest.paysageMusique',
  paysageParallaxe: 'nfcquest.paysageParallaxe',
  veilleuse: 'nfcquest.veilleuse',
  remerciementsFil: 'nfcquest.remerciementsFil',
  paysageStyle: 'nfcquest.paysageStyle',
  paysageHeureReelle: 'nfcquest.paysageHeureReelle',
  fondsEcran: 'nfcquest.fondsEcran',
  fondsBouge: 'nfcquest.fondsBouge',
  grimoireOuvert: 'nfcquest.grimoireOuvert',
  relecteur: 'nfcquest.relecteur',
  beta: 'nfcquest.beta',
  donjonCouleurs: 'nfcquest.donjonCouleurs',
  groupeAnime: 'nfcquest.groupeAnime',
  scrollGarde: 'nfcquest.scrollGarde',
  modulesCaches: 'nfcquest.modulesCaches',
  voyageSpatial: 'nfcquest.voyageSpatial',
  voyageSpatialSon: 'nfcquest.voyageSpatialSon',
  langue: 'nfcquest.langue',
  cielReel: 'nfcquest.cielReel',
  musiqueAmarrage: 'nfcquest.musiqueAmarrage',
  voyageReel: 'nfcquest.voyageReel',
  cielLieu: 'nfcquest.cielLieu',
  meteoLocale: 'nfcquest.meteoLocale',
  cielNomsReels: 'nfcquest.cielNomsReels',
};

// Les anciennes clés gardent leurs anciennes valeurs (« non », « ferme »).
const VRAI: Partial<Record<keyof Reglages, [string, string]>> = {
  son: ['oui', 'non'],
  journalOuvert: ['ouvert', 'ferme'],
  ficheRepliee: ['oui', 'non'],
  donjonPosition: ['oui', 'non'],
  donjonMeteoSon: ['oui', 'non'],
  carteHabillage: ['oui', 'non'],
  rations: ['oui', 'non'],
  marcheForcee: ['oui', 'non'],
  paysage: ['oui', 'non'],
  paysageSon: ['oui', 'non'],
  generiqueSon: ['oui', 'non'],
  paysageMusique: ['oui', 'non'],
  paysageParallaxe: ['oui', 'non'],
  veilleuse: ['oui', 'non'],
  remerciementsFil: ['oui', 'non'],
  paysageHeureReelle: ['oui', 'non'],
  fondsEcran: ['oui', 'non'],
  fondsBouge: ['oui', 'non'],
  grimoireOuvert: ['oui', 'non'],
  relecteur: ['oui', 'non'],
  beta: ['oui', 'non'],
  donjonCouleurs: ['oui', 'non'],
  groupeAnime: ['oui', 'non'],
  scrollGarde: ['oui', 'non'],
  voyageSpatial: ['oui', 'non'],
  voyageSpatialSon: ['oui', 'non'],
  cielReel: ['oui', 'non'],
  musiqueAmarrage: ['oui', 'non'],
  voyageReel: ['oui', 'non'],
  meteoLocale: ['oui', 'non'],
  cielNomsReels: ['oui', 'non'],
};

function stockage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function lireReglages(): Reglages {
  const s = stockage();
  const r: Reglages = { ...REGLAGES_DEFAUT, langue: langueDuTelephone() };
  if (!s) return r;
  try {
    for (const k of Object.keys(CLES) as (keyof Reglages)[]) {
      const v = s.getItem(CLES[k]);
      if (v === null) continue;
      const vf = VRAI[k];
      if (vf) (r as unknown as Record<string, unknown>)[k] = v !== vf[1];
      else if (k === 'donjonRencontres' && v in FACTEUR_RENCONTRES) r.donjonRencontres = v as FrequenceRencontres;
      else if (k === 'donjonCouleur' && v in NOMS_COULEURS) r.donjonCouleur = v as CouleurDonjon;
      else if (k === 'donjonSet') r.donjonSet = v.slice(0, 64);
      else if (k === 'donjonFuites' && FUITES.includes(Number(v) as FuitesDonjon)) r.donjonFuites = Number(v) as FuitesDonjon;
      else if (k === 'modulesCaches') r.modulesCaches = normaliserCaches(v.split(','));
      else if (k === 'donjonMeteos') r.donjonMeteos = METEOS_DONJON.filter((m) => v.split(',').includes(m));
      else if (k === 'paysageStyle' && (STYLES_PAYSAGE as string[]).includes(v)) r.paysageStyle = v as StylePaysage;
      else if (k === 'cielLieu' && /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(v)) r.cielLieu = v;
      else if (k === 'langue' && LANGUES.some((l) => l.code === v && l.prete)) r.langue = v as Langue;
    }
  } catch {
    /* rien : les réglages par défaut */
  }
  return r;
}

let courant: Reglages | undefined;
const abonnes = new Set<(r: Reglages) => void>();

export function reglages(): Reglages {
  if (!courant) {
    courant = lireReglages();
    choisirLangue(courant.langue);
  }
  return courant;
}

export function changerReglage<K extends keyof Reglages>(k: K, v: Reglages[K]) {
  courant = { ...reglages(), [k]: v };
  if (k === 'langue') choisirLangue(v as Langue);
  const s = stockage();
  try {
    const vf = VRAI[k];
    s?.setItem(CLES[k], vf ? (v ? vf[0] : vf[1]) : String(v));
  } catch {
    /* rien */
  }
  for (const f of abonnes) f(courant);
}

export function abonnerReglages(f: (r: Reglages) => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

/** 6.67 : ce réglage a-t-il déjà été enregistré une fois (sinon, c'est le premier lancement) ? */
export function reglageEnregistre(k: keyof Reglages): boolean {
  try {
    return stockage()?.getItem(CLES[k]) != null;
  } catch {
    return true;
  }
}

/** Pour les tests : oublier la copie en mémoire. */
export function relireReglages() {
  courant = undefined;
}
