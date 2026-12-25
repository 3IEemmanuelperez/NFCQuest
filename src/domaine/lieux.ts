// Lieux : carnet des lieux visités et détails d'ambiance (badge Lieu).
import donneesFr from '../../data/lieux.json';
import donneesEn from '../../data/en/lieux.json';
import donneesEs from '../../data/es/lieux.json';
import { choisir, choisirFrais, type Hasard } from './hasard';
import type { Climat } from './meteo';
import type { Pavillon, TailleIle } from './navigation';
import type { Id } from './types';
import { selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type TypeLieu = keyof typeof donnees.types;
export const TYPES_LIEU = Object.keys(donnees.types) as TypeLieu[];
export const nomTypeLieu = (t: TypeLieu): string => donnees.types[t].nom;
export const regleReposCourt = () => donnees.reposCourt;

export interface Visite {
  queteId: Id;
  jour: number;
  le: string; // date réelle ISO
}

/** 6.68 : les aspects d'une planète. */
export const ASPECTS_PLANETE = ['tellurique', 'oceane', 'glacee', 'desertique', 'volcanique', 'luxuriante', 'gazeuse'] as const;
export type AspectPlanete = (typeof ASPECTS_PLANETE)[number];

type Rgb = [number, number, number];
/** 6.79 : de quoi peindre un globe : ses mers, ses terres, ses nuages, ses glaces, ses laves, ses bandes, ses anneaux. */
export interface PalettePlanete {
  /** Les creux (mers), du plus profond au moins profond. */
  creux: [Rgb, Rgb];
  /** Les terres, des basses aux hautes. */
  terres: [Rgb, Rgb];
  /** Au-dessus de ce niveau (0 à 1), c'est la terre. */
  niveau: number;
  nuages: number;
  nuage: Rgb;
  brume: Rgb;
  /** Des calottes de glace aux pôles. */
  calottes?: boolean;
  /** Les creux luisent (laves), même du côté de la nuit. */
  luisent?: boolean;
  /** Une géante : des bandes. */
  bandes?: Rgb[];
  /** Des anneaux, de cette couleur (les géantes en ont toujours). */
  anneaux?: Rgb;
}
/** 6.79 : une planète sur mesure, sortie du générateur : son paysage (celui d'un aspect), sa palette, sa graine. */
export interface MondePlanete {
  base: AspectPlanete;
  palette: PalettePlanete;
  graine: number;
}

export interface Lieu {
  /** Depuis la 2.0 : l'élément d'Aventure dont il est né. */
  prepare?: string;
  id: Id;
  nom: string;
  type: TypeLieu;
  eau: boolean;
  climat?: Climat; // absent : le climat de la quête en cours
  notes?: string;
  visites: Visite[];
  creeLe: string;
  /** Depuis la 1.2 : l'épingle du lieu sur chaque carte (id de carte → position, en fractions). */
  positions?: Record<string, { x: number; y: number }>;
  /** 6.60 : une île a une taille, et peut avoir un propriétaire (la Compagnie, une nation, les pirates). */
  taille?: TailleIle;
  proprietaire?: ProprietaireIle;
  /** 6.60 : l'île d'une mer (donjon) dont ce lieu est né. */
  ile?: { donjonId: Id; id: string };
  /** 6.66 : le lieu peut s'acheter (une maison, une auberge, une île…). */
  achetable?: boolean;
  /** 6.68 : une planète a un aspect (tellurique, océane, glacée…), qui peint son globe et son paysage. */
  planete?: AspectPlanete;
  /** 6.79 : une planète sur mesure (son aspect reste celui de son paysage). */
  monde?: MondePlanete;
}

export type ProprietaireIle = 'compagnie' | Pavillon;

export interface DetailAmbiance {
  sorte: 'odeur' | 'son' | 'etrange' | 'cloche';
  texte: string;
}

const NOMS_SORTES = { odeur: 'Odeur', son: 'Son', etrange: 'Étrange', cloche: 'Étrange' } as const;
export const nomSorte = (s: DetailAmbiance['sorte']) => NOMS_SORTES[s];

function reserve(type: TypeLieu, sorte: 'odeurs' | 'sons' | 'etranges'): string[] {
  return [...donnees.types[type][sorte], ...donnees.communs[sorte]];
}

/** 3 propositions : une odeur, un son, un élément étrange. */
export function proposerAmbiance(type: TypeLieu, h: Hasard): DetailAmbiance[] {
  return [
    { sorte: 'odeur', texte: choisirFrais(reserve(type, 'odeurs'), `odeur:${type}`, h) },
    { sorte: 'son', texte: choisirFrais(reserve(type, 'sons'), `son:${type}`, h) },
    { sorte: 'etrange', texte: choisirFrais(reserve(type, 'etranges'), `etrange:${type}`, h) },
  ];
}

/** Surprise : un détail, et parfois « quelque chose cloche ». */
export function surpriseAmbiance(type: TypeLieu, h: Hasard): DetailAmbiance {
  if (h() < donnees.chanceQuelqueChoseCloche) {
    return { sorte: 'cloche', texte: choisirFrais(donnees.quelqueChoseCloche, 'cloche', h) };
  }
  const sorte = choisir(['odeur', 'son', 'etrange'] as const, h);
  const cle = ({ odeur: 'odeurs', son: 'sons', etrange: 'etranges' } as const)[sorte];
  return { sorte, texte: choisirFrais(reserve(type, cle), `${sorte}:${type}`, h) };
}

/** Texte versé au journal : « Odeur : fumée de tourbe et pain chaud ». */
export function texteAmbiance(d: DetailAmbiance): string {
  return d.sorte === 'cloche' ? d.texte : `${nomSorte(d.sorte)} : ${d.texte}`;
}

/** Recherche tolérante : « gue du loup » retrouve « Gué-du-Loup ». */
export function cleNom(nom: string): string {
  return nom
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
