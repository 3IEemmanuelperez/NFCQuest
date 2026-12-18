// Nuits : où l'on dort, la garde (calme, incident, visiteur), le repos long.
import donneesFr from '../../data/nuits.json';
import donneesEn from '../../data/en/nuits.json';
import donneesEs from '../../data/es/nuits.json';
import { choisirFrais, type Hasard } from './hasard';
import { table, selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type Couchage = 'camp' | 'abri';
export type SorteNuit = 'calme' | 'incident' | 'visiteur';

export interface Nuit {
  sorte: SorteNuit;
  signe?: string; // absent pour une nuit calme
  texte: string; // nuit calme, ou amorce de l'événement
}

export const regleReposLong = () => donnees.reposLong;
export const regleReposInterrompu = () => donnees.reposInterrompu;
export const sansRation = () => donnees.sansRation;

export const NOMS_NUIT = table<SorteNuit>({ calme: 'nuit.calme', incident: 'nuit.incident', visiteur: 'nuit.visiteur' });

function calme(c: Couchage, h: Hasard): Nuit {
  return { sorte: 'calme', texte: choisirFrais(donnees.calmes[c], `nuit-calme:${c}`, h) };
}

function evenement(sorte: 'incident' | 'visiteur', c: Couchage, h: Hasard): Nuit {
  const liste = sorte === 'incident' ? donnees.incidents[c] : donnees.visiteurs[c];
  const e = choisirFrais(liste, `nuit-${sorte}:${c}`, h, (x) => x.signe);
  return { sorte, signe: e.signe, texte: e.amorce };
}

/** Surprise : la garde se passe sans rien, ou un événement s'annonce par un signe. */
export function tirerNuit(c: Couchage, h: Hasard): Nuit {
  if (h() >= donnees.chanceEvenement[c]) return calme(c, h);
  return evenement(h() < 0.6 ? 'incident' : 'visiteur', c, h);
}

/** 3 propositions : une nuit calme, un incident, un visiteur. */
export function proposerNuits(c: Couchage, h: Hasard): Nuit[] {
  return [calme(c, h), evenement('incident', c, h), evenement('visiteur', c, h)];
}
