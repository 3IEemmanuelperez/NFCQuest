// Le genre d'un héros ou d'un PNJ (6.1) : féminin, masculin, ou non précisé (le champ est alors absent).
// Il ne sert qu'à accorder les mots du jeu (Magicienne, Naine, Maga…) ; non précisé, ils gardent leur forme officielle.
import { t } from '../i18n';

export type Genre = 'f' | 'm';
export const GENRES: Genre[] = ['f', 'm'];

/** « Féminin », « Masculin » ou « Non précisé », dans la langue de l'app. */
export const nomGenre = (g: Genre | undefined): string => t(g ? `genre.${g}` : 'genre.aucun');

/** Lit un genre venu d'une sauvegarde ou d'un fichier : tout ce qui n'est pas « f » ou « m » vaut non précisé. */
export const genreValide = (x: unknown): Genre | undefined => (x === 'f' || x === 'm' ? x : undefined);
