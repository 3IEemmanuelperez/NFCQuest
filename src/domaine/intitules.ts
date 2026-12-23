// 6.39 : les intitulés d'une fiche. Un héros, un antagoniste ou une créature qu'on crée soi-même peut
// renommer ses caractéristiques (trois lettres affichées, et le nom en entier) et ses compétences, pour un
// autre univers, un autre ton. Seuls les noms changent : derrière, c'est toujours la Force, la Dextérité…
// et les mêmes règles, les mêmes calculs, les mêmes jets.
import { CARACS, NOMS_CARACS, NOMS_CARACS_LONGS, type Carac } from './bestiaire';
import { COMPETENCES, nomCompetence } from './heros';

export interface Intitules {
  caracs?: Partial<Record<Carac, { court?: string; long?: string }>>;
  /** Par nom de compétence tel que la fiche le garde (« Discrétion »…). */
  competences?: Record<string, string>;
}

/** Trois lettres affichées, pas plus. */
export const LETTRES_COURT = 3;

export const caracCourt = (k: Carac, i?: Intitules): string => i?.caracs?.[k]?.court?.trim() || NOMS_CARACS[k];
export const caracLong = (k: Carac, i?: Intitules): string => i?.caracs?.[k]?.long?.trim() || NOMS_CARACS_LONGS[k];
export const competenceDe = (nom: string, i?: Intitules): string => i?.competences?.[nom]?.trim() || nomCompetence(nom);

/** Garder ce qui a été vraiment renommé : rogné, trois lettres au plus pour l'abrégé ; rien s'il ne reste rien. */
export function nettoyerIntitules(i?: Intitules): Intitules | undefined {
  if (!i) return undefined;
  const caracs: NonNullable<Intitules['caracs']> = {};
  for (const k of CARACS) {
    const court = i.caracs?.[k]?.court?.trim().slice(0, LETTRES_COURT);
    const long = i.caracs?.[k]?.long?.trim();
    if (court || long) caracs[k] = { ...(court ? { court } : {}), ...(long ? { long } : {}) };
  }
  const competences: Record<string, string> = {};
  for (const { nom } of COMPETENCES) {
    const v = i.competences?.[nom]?.trim();
    if (v) competences[nom] = v;
  }
  const r: Intitules = {
    ...(Object.keys(caracs).length ? { caracs } : {}),
    ...(Object.keys(competences).length ? { competences } : {}),
  };
  return Object.keys(r).length ? r : undefined;
}

/** Une fiche a-t-elle des intitulés à elle ? */
export const aDesIntitules = (i?: Intitules) => Boolean(nettoyerIntitules(i));
