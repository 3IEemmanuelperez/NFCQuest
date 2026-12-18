// Le badge Événement (2.1) : ce qui arrive et n'entre dans aucun autre badge.
// Un orage, une cheville tordue, un rêve, une décision, une réponse de l'Oracle…
import donneesFr from '../../data/evenements.json';
import donneesEn from '../../data/en/evenements.json';
import donneesEs from '../../data/es/evenements.json';
import type { BaseQuete } from '../donnees/base';
import { choisir, type Hasard } from './hasard';
import { evoluerFil } from './jeu';
import type { Id } from './types';
import { t, selonLangue, vivant } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

type Themes = Record<string, { nom: string; idees: string[] }>;
const THEMES = vivant(() => donnees.themes as Themes);

export interface IdeeEvenement {
  theme: string;
  texte: string;
}

/** Trois idées, de trois thèmes différents. */
export function troisIdees(h: Hasard = Math.random): IdeeEvenement[] {
  const themes = Object.keys(THEMES);
  const pris: string[] = [];
  while (pris.length < 3 && pris.length < themes.length) {
    const t = choisir(themes, h);
    if (!pris.includes(t)) pris.push(t);
  }
  return pris.map((t) => ({ theme: THEMES[t]!.nom, texte: choisir(THEMES[t]!.idees, h) }));
}

/** Une idée au hasard, de n'importe quel thème. */
export function surprise(h: Hasard = Math.random): IdeeEvenement {
  return troisIdees(h)[0]!;
}

export interface Evenement {
  texte: string;
  /** Un moment fort (★). */
  fort: boolean;
  /** Le fil que l'événement fait avancer. */
  filId?: Id;
}

/** Note l'événement : le texte, l'étoile, et l'histoire du fil choisi. */
export async function noterEvenement(db: BaseQuete, entreeId: Id, e: Evenement, maintenant = new Date()): Promise<void> {
  const texte = e.texte.trim();
  let resume = t('evenement.resume');
  if (e.filId) {
    const { fil } = await evoluerFil(db, entreeId, e.filId, 'note', texte, maintenant);
    resume = t('evenement.resumeFil', { titre: fil.titre });
  }
  await db.entrees
    .where('id')
    .equals(entreeId)
    .modify((x) => {
      x.resume = resume;
      if (texte) x.texteJoueur = texte;
      else delete x.texteJoueur;
      if (e.fort) x.fort = true;
      else delete x.fort;
    });
}
