// Fils narratifs : promesses, soupçons, dettes, menaces, mystères ; leurs évolutions et leur horloge.
import donneesFr from '../../data/fils.json';
import donneesEn from '../../data/en/fils.json';
import donneesEs from '../../data/es/fils.json';
import { choisirFrais, type Hasard } from './hasard';
import type { Id } from './types';
import { t, selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type NatureFil = keyof typeof donnees.natures;
export type SorteEvolution = keyof typeof donnees.sortes;
export type StatutFil = 'ouvert' | 'resolu' | 'abandonne';

export const NATURES = Object.keys(donnees.natures) as NatureFil[];
export const nomNature = (n: NatureFil) => donnees.natures[n];
export const nomSorteEvolution = (s: SorteEvolution) => donnees.sortes[s];
export const HORLOGE_PAR_DEFAUT = donnees.horlogeParDefaut;

export interface Evolution {
  sorte: SorteEvolution;
  texte?: string;
  le: string;
  queteId?: Id;
  jour?: number;
}

export interface Horloge {
  segments: number;
  remplis: number;
}

export interface Fil {
  /** Depuis la 2.0 : l'élément d'Aventure dont il est né. */
  prepare?: string;
  id: Id;
  titre: string;
  nature: NatureFil;
  statut: StatutFil;
  pnjIds: Id[];
  lieuIds: Id[];
  indiceIds: Id[];
  horloge?: Horloge;
  evolutions: Evolution[];
  queteId?: Id; // quête d'origine ; le fil lui survit s'il n'est pas résolu
  creeLe: string;
}

export interface EvolutionProposee {
  sorte: SorteEvolution;
  texte: string;
}

/** Remplace {pnj} et {lieu} par des noms liés au fil, ou par des mots génériques. */
export function remplir(gabarit: string, noms: { pnjs: string[]; lieux: string[] }, h: Hasard): string {
  const un = (l: string[], defaut: string) => (l.length ? l[Math.floor(h() * l.length)]! : defaut);
  return gabarit.replaceAll('{pnj}', un(noms.pnjs, t('fils.quelquun'))).replaceAll('{lieu}', un(noms.lieux, t('fils.lieuProche')));
}

/** 3 propositions : une complication, une aide, une révélation. */
export function proposerEvolutions(noms: { pnjs: string[]; lieux: string[] }, h: Hasard): EvolutionProposee[] {
  return (['complication', 'aide', 'revelation'] as const).map((sorte) => ({
    sorte,
    texte: remplir(choisirFrais(donnees.evolutions[sorte], `fil:${sorte}`, h), noms, h),
  }));
}

/** Surprise : le fil évolue de lui-même, par une rumeur ou un message. */
export function surpriseFil(noms: { pnjs: string[]; lieux: string[] }, h: Hasard): EvolutionProposee {
  const sorte = h() < 0.5 ? 'rumeur' : 'message';
  return { sorte, texte: remplir(choisirFrais(donnees.surprises[sorte], `fil:${sorte}`, h), noms, h) };
}

export const horlogePleine = (f: Fil): boolean => !!f.horloge && f.horloge.remplis >= f.horloge.segments;
