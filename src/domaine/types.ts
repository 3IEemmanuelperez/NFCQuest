// Modèle de données (voir « Spécification technique → Modèle de données »).
// La V0 n'utilise que les quêtes, les journées et le journal ; les autres tables
// (personnage, fils, PNJ, lieux, objets) arriveront par migration en V1.
import type { BadgeId } from '../badges';
import type { Climat, Meteo, Saison } from './meteo';
import type { Terrain, Trajet } from './voyage';
import { table } from '../i18n';

export type Id = string;
export type Moment = 'matin' | 'apres-midi' | 'soir' | 'nuit';
export type Mode = 'indetermine' | 'en-route' | 'sur-place';
/** Une quête qui joue une Aventure : où l'on en est. */
export interface QueteAventure {
  aventureId: Id;
  /** Le chapitre en cours. */
  chapitreId: string;
  /** Les chapitres atteints, dans l'ordre. */
  parcours: string[];
  /** Les éléments préparés déjà révélés (leur texte a été lu). */
  reveles: string[];
  /** Les cartes de l'aventure, devenues cartes du monde : id préparé → id de la carte. */
  cartes?: Record<string, Id>;
  /** L'aventure est arrivée à sa fin. */
  finie?: boolean;
}

export type IssueQuete = 'accomplie' | 'heroique' | 'echouee' | 'abandonnee';

export interface Quete {
  id: Id;
  titre: string;
  objectif: string;
  /** « active » : la quête suivie (une seule) ; « pause » : ouverte, en attente ; sinon close. */
  statut: 'active' | 'pause' | IssueQuete;
  /** D'où vient cette quête : une autre quête, et la nature du lien. */
  lien?: { queteId: Id; nature: NatureLien };
  /** Les héros qui la vivent ; absent (avant la 0.19) : toute la Compagnie. */
  herosIds?: string[];
  /** Depuis la 1.2 : la carte du monde de cette quête. */
  carteId?: Id;
  /** Depuis la 1.8 : le facteur de chaos de l'Oracle (1 à 9 ; 5 au départ). */
  chaos?: number;
  /** Depuis la 2.0 : la quête joue une Aventure préparée. */
  aventure?: QueteAventure;
  debut: string; // date réelle ISO
  fin?: string;
  jourCourant: number; // jour de quête
  saison: Saison; // saison du jour 1 ; elle avance avec les jours de quête
  climat: Climat; // climat de la région (par lieu plus tard, avec le Voyage)
  trajet?: Trajet; // voyage en cours, qui peut durer plusieurs jours
  climatActuel?: Climat; // climat du dernier lieu atteint (sinon, celui de la quête)
  /** Depuis la 6.7 : le terrain du dernier trajet, gardé après l'arrivée (le paysage du bandeau). */
  dernierTerrain?: Terrain;
  /** 6.52 : l'univers de la quête : médiéval fantastique (absent) ou urbain (les bandeaux deviennent une ville). */
  ambiance?: Ambiance;
}

/** 6.52 : l'univers d'une quête. */
export type Ambiance = 'medfan' | 'urbain';
export const AMBIANCES: Ambiance[] = ['medfan', 'urbain'];

export interface Journee {
  id: Id;
  queteId: Id;
  numero: number;
  ouverte: boolean;
  moment: Moment;
  mode: Mode;
  ouverteLe: string;
  fermeeLe?: string;
  meteo?: Meteo; // absente pour les journées créées avant la V1
  heure?: number; // heure de jeu (6 à l'Aube) ; avance avec les haltes
  heuresMarche?: number; // heures de marche du jour (marche forcée au-delà de 8)
  lieuId?: Id; // lieu où l'on se trouve (mode sur place)
  couchage?: 'camp' | 'abri'; // où l'on a dormi (Crépuscule)
  reposInterrompu?: boolean;
  /** Rouverte de nuit par un second Crépuscule : le prochain Crépuscule clôt la sortie nocturne. */
  sortieDeNuit?: boolean;
  rationId?: Id; // la ration mangée au camp (rendue si l'on change d'avis)
}

export interface Entree {
  id: Id;
  queteId?: Id;
  journeeId?: Id;
  creeLe: string;
  badge: BadgeId | 'note';
  contexte: { jour: number; moment: Moment; mode: Mode };
  resume: string; // texte généré « Aube : jour 2 »
  texteJoueur?: string; // ajout libre ou dicté
  source: 'moi-meme' | 'proposition' | 'surprise';
  /** Depuis la 2.1 : un moment fort (★), à retrouver dans le journal. */
  fort?: boolean;
  /** Depuis la 2.2 : ce que l'entrée a créé, pour pouvoir l'effacer proprement. */
  traces?: Trace[];
  /** Depuis la 5.6 : la journée avant le tap (mode, lieu), pour « Annuler ce badge ». */
  avant?: { mode: Mode; lieuId?: Id };
}

/** Ce qu'une entrée a mis dans les carnets (2.2). */
export type Trace =
  | { sorte: 'lieu'; id: Id; cree: boolean; le?: string }
  | { sorte: 'pnj'; id: Id; cree: boolean; le: string }
  | { sorte: 'objet'; id: Id; cree: boolean; quantite: number }
  | { sorte: 'indice'; id: Id }
  | { sorte: 'pieces'; po: number; pa: number; pc: number }
  | { sorte: 'fil'; id: Id }
  | { sorte: 'evolution'; filId: Id; le: string };

export const NOMS_MOMENTS = table<Moment>({
  matin: 'moment.matin',
  'apres-midi': 'moment.apres-midi',
  soir: 'moment.soir',
  nuit: 'moment.nuit',
});

/** Le mode indéterminé n'a pas de nom (rien ne s'affiche). */
export const NOMS_MODES = table<Exclude<Mode, 'indetermine'>>({
  'en-route': 'mode.en-route',
  'sur-place': 'mode.sur-place',
}) as Record<Mode, string>;

export type NatureLien = 'separation' | 'rencontre' | 'suite';
export const NOMS_LIENS = table<NatureLien>({
  separation: 'lien.separation',
  rencontre: 'lien.rencontre',
  suite: 'lien.suite',
});

export const estOuverte = (q: Quete) => q.statut === 'active' || q.statut === 'pause';

export const NOMS_ISSUES = table<IssueQuete>({
  accomplie: 'issue.accomplie',
  heroique: 'issue.heroique',
  echouee: 'issue.echouee',
  abandonnee: 'issue.abandonnee',
});

/** Le climat qui gouverne la météo : celui du dernier lieu atteint, sinon celui de la quête. */
export function climatDe(q: Quete): Climat {
  return q.climatActuel ?? q.climat;
}
