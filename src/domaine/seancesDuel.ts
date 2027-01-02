// 6.132 : les séances pratiques de l'école de pilotage. On est placé face à un adversaire, dans une situation
// d'école (il est dans ta queue, face à face, il te croise…) ; on choisit sa manœuvre ; on voit ce qu'elle donne
// contre la réponse d'un bon pilote ; et l'on est noté, corrigé, avec les explications : où elle te place, qui peut
// tirer, ce que la meilleure aurait donné, et le principe à retenir. L'art du combat aérien.
import {
  angleVers,
  appliquer,
  allureDe,
  aspectDe,
  dansLaQueue,
  jouerTour,
  manoeuvre,
  nouveauDuel,
  notesManoeuvres,
  permises,
  portee,
  tirPossible,
  vueVers,
  type Aspect,
  type Duel,
  type Manoeuvre,
  type Portee,
  type Repere,
  type SorteProfil,
  type V3,
  type Vue,
} from './duel';

/** Une situation d'école : où est l'adversaire, où va-t-il, par rapport à nous (à l'origine, cap à l'est). */
export interface Situation {
  /** Sa clé (duel.seance.s.<cle>.titre / .brief / .principe). */
  cle: string;
  lui: Repere;
}

const R = (pos: V3, av: V3, haut: V3 = [0, 1, 0]): Repere => ({ pos, av, haut });
export const MOI_SEANCE: Repere = R([0, 0, 0], [1, 0, 0]);

/** Les situations d'école, de la plus simple à la plus délicate. (z+ est à notre droite.) */
export const SITUATIONS: Situation[] = [
  { cle: 'queue', lui: R([160, 0, 0], [1, 0, 0]) },
  { cle: 'fuyard', lui: R([430, 0, 0], [1, 0, 0]) },
  { cle: 'sixHeures', lui: R([-150, 0, 0], [1, 0, 0]) },
  { cle: 'colle', lui: R([-60, 0, 0], [1, 0, 0]) },
  { cle: 'faceAFace', lui: R([380, 0, 0], [-1, 0, 0]) },
  { cle: 'croiseDroite', lui: R([150, 0, 180], [0, 0, -1]) },
  { cle: 'flancGauche', lui: R([40, 0, -220], [1, 0, 0]) },
  { cle: 'dessus', lui: R([60, 90, 0], [-1, 0, 0]) },
];

/** Une situation au hasard : l'adversaire quelque part autour de nous, à portée, cap quelconque. */
export function situationAuHasard(hasard: () => number): Situation {
  const a = hasard() * Math.PI * 2;
  const d = 90 + hasard() * 320;
  const cap = hasard() * Math.PI * 2;
  const y = (hasard() - 0.5) * 80;
  return { cle: 'hasard', lui: R([Math.cos(a) * d, Math.round(y), Math.sin(a) * d], [Math.cos(cap), 0, Math.sin(cap)]) };
}

/** Le duel d'une séance : nous (pilote 0) à l'origine, lui placé selon la situation ; personne n'a encore manœuvré. */
export function duelDeSeance(s: Situation, profils: [SorteProfil, SorteProfil], reacteurs: [boolean, boolean]): Duel {
  const d = nouveauDuel(profils[0], profils[1], reacteurs);
  d.pilotes[0].repere = MOI_SEANCE;
  d.pilotes[1].repere = s.lui;
  return d;
}

/** Ce que l'on voit de la situation, au départ : où il est, ce qu'on voit de lui, à quelle distance, qui tire. */
export interface Tableau {
  vue: Vue;
  aspect: Aspect;
  distance: number;
  portee: Portee;
  /** Il est dans notre viseur / nous sommes dans le sien / il est dans notre queue. */
  jeTire: boolean;
  ilTire: boolean;
  ilEstDansMaQueue: boolean;
  jeSuisDansSaQueue: boolean;
}

export function tableau(moi: Repere, lui: Repere): Tableau {
  const d = Math.hypot(lui.pos[0] - moi.pos[0], lui.pos[1] - moi.pos[1], lui.pos[2] - moi.pos[2]);
  return {
    vue: vueVers(moi, lui),
    aspect: aspectDe(moi, lui),
    distance: Math.round(d),
    portee: portee(d),
    jeTire: !!tirPossible(moi, lui),
    ilTire: !!tirPossible(lui, moi),
    ilEstDansMaQueue: dansLaQueue(lui, moi),
    jeSuisDansSaQueue: dansLaQueue(moi, lui),
  };
}

export type Note = 'excellent' | 'bien' | 'aRevoir';

export interface Analyse {
  mn: Manoeuvre;
  /** Sa note et son rang parmi les manœuvres permises (0 : la meilleure). */
  valeur: number;
  rang: number;
  note: Note;
  /** Contre la réponse de l'adversaire : le tableau d'arrivée, et les dégâts donnés et reçus. */
  apres: Tableau;
  donnes: number;
  recus: number;
  /** Sur toutes ses réponses possibles : combien nous laissent tirer, combien le laissent tirer. */
  reponses: number;
  jeTireSur: number;
  ilTireSur: number;
}

export interface Seance {
  duel: Duel;
  /** La réponse de l'adversaire : celle d'un bon pilote (sa meilleure manœuvre). */
  reponse: Manoeuvre;
  /** Nos manœuvres permises, de la meilleure à la moins bonne. */
  classement: { mn: Manoeuvre; note: number }[];
}

export function preparerSeance(s: Situation, profils: [SorteProfil, SorteProfil], reacteurs: [boolean, boolean]): Seance {
  const duel = duelDeSeance(s, profils, reacteurs);
  return { duel, reponse: notesManoeuvres(duel, 1)[0]!.mn, classement: notesManoeuvres(duel, 0) };
}

/** Analyse une manœuvre de la séance : sa note, et ce qu'elle donne. */
export function analyser(se: Seance, lettre: string): Analyse {
  const mn = manoeuvre(lettre)!;
  const { duel, classement, reponse } = se;
  const rang = Math.max(0, classement.findIndex((c) => c.mn.lettre === lettre));
  const valeur = classement[rang]!.note;
  const meilleure = classement[0]!.note;
  const pire = classement.at(-1)!.note;
  const ecart = meilleure - valeur;
  const etendue = Math.max(0.5, meilleure - pire);
  const note: Note = rang === 0 || ecart <= 0.12 ? 'excellent' : ecart <= etendue * 0.3 ? 'bien' : 'aRevoir';
  const suite = jouerTour(duel, lettre, reponse.lettre);
  const moi = suite.pilotes[0].repere;
  const lui = suite.pilotes[1].repere;
  const tirs = suite.historique.at(-1)!.tirs;
  const ra = appliquer(duel.pilotes[0].repere, mn, allureDe(duel.pilotes[0]));
  const siennes = permises(duel.pilotes[1]);
  let jeTireSur = 0;
  let ilTireSur = 0;
  for (const sn of siennes) {
    const rb = appliquer(duel.pilotes[1].repere, sn, allureDe(duel.pilotes[1]));
    if (tirPossible(ra, rb)) jeTireSur++;
    if (tirPossible(rb, ra)) ilTireSur++;
  }
  return {
    mn,
    valeur,
    rang,
    note,
    apres: tableau(moi, lui),
    donnes: tirs.filter((t) => t.de === 0).reduce((a, t) => a + t.degats, 0),
    recus: tirs.filter((t) => t.de === 1).reduce((a, t) => a + t.degats, 0),
    reponses: siennes.length,
    jeTireSur,
    ilTireSur,
  };
}

/** L'angle (degrés) sous lequel on voit l'adversaire : 0, droit devant. */
export const angleSur = (moi: Repere, lui: Repere) => Math.round(angleVers(moi, lui));
