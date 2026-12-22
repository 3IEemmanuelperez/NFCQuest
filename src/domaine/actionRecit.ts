// 6.19 : l'Action. Un morceau de récit que l'on joue en plusieurs étapes, comme l'ascension d'une
// falaise : des tests (un héros, une compétence, un DD si l'on veut, un bonus ou un malus), des
// notes de récit, une réponse de l'Oracle, des conséquences (des PV, du temps qui passe). En
// option, un défi : tant de réussites avant tant d'échecs. Elle peut durer plusieurs jours, et
// vit dans le journal comme une vraie entrée, que chaque étape enrichit.
// (Le bouton Action du Donjon, lui, est dans actions.ts : rien à voir.)
import type { BaseQuete } from '../donnees/base';
import { t, tp } from '../i18n';
import type { Carac } from './bestiaire';
import type { Id, Moment, Mode } from './types';

export interface Defi {
  reussites: number;
  echecs: number;
}

export type EtapeAction =
  | {
      sorte: 'test';
      le: string;
      jour: number;
      heros: string;
      /** Le nom d'une compétence (« Athlétisme ») ou une caractéristique. */
      quoi: { competence: string } | { carac: Carac };
      libelle: string;
      total: number;
      dd?: number;
      reussi?: boolean;
    }
  | { sorte: 'recit'; le: string; jour: number; texte: string }
  | { sorte: 'oracle'; le: string; jour: number; texte: string }
  | { sorte: 'pv'; le: string; jour: number; heros: string; delta: number }
  | { sorte: 'temps'; le: string; jour: number; heures: number };

export type Issue = 'reussie' | 'ratee' | 'finie';

export interface ActionRecit {
  id: Id;
  queteId: Id;
  titre: string;
  ouverteLe: string;
  jourOuverture: number;
  fermeeLe?: string;
  issue?: Issue;
  defi?: Defi;
  etapes: EtapeAction[];
  /** L'entrée du journal qui la raconte (créée à l'ouverture, réécrite à chaque étape). */
  entreeId: Id;
}

export const LIMITES_DEFI = { min: 1, max: 9 };

/** Le compte des tests tranchés. */
export function bilan(a: Pick<ActionRecit, 'etapes' | 'defi'>): { reussites: number; echecs: number; verdict?: 'reussie' | 'ratee' } {
  let reussites = 0;
  let echecs = 0;
  for (const e of a.etapes) {
    if (e.sorte !== 'test' || e.reussi === undefined) continue;
    if (e.reussi) reussites++;
    else echecs++;
  }
  // Le défi se tranche au premier seuil atteint (les échecs comptent d'abord, à égalité de tour).
  const verdict = a.defi ? (echecs >= a.defi.echecs ? 'ratee' : reussites >= a.defi.reussites ? 'reussie' : undefined) : undefined;
  return { reussites, echecs, ...(verdict ? { verdict } : {}) };
}

/** Un test : réussi si le total atteint le DD ; sans DD, c'est au joueur de trancher. */
export function trancher(total: number, dd?: number): boolean | undefined {
  return dd === undefined ? undefined : total >= dd;
}

/** La ligne du journal : le titre, et où l'on en est. */
export function resumeAction(a: ActionRecit): string {
  const b = bilan(a);
  const compte = a.defi
    ? t('ar.compteDefi', { r: b.reussites, rmax: a.defi.reussites, e: b.echecs, emax: a.defi.echecs })
    : b.reussites || b.echecs
      ? t('ar.compte', { r: b.reussites, e: b.echecs })
      : '';
  const etat = a.issue ? t(`ar.issue.${a.issue}`) : t('ar.enCours');
  return [t('ar.resume', { titre: a.titre }), etat, compte].filter(Boolean).join(' · ');
}

/** Une étape, en une ligne de journal. */
export function texteEtape(e: EtapeAction): string {
  switch (e.sorte) {
    case 'test': {
      const verdict = e.reussi === undefined ? '' : e.reussi ? t('ar.reussi') : t('ar.rate');
      const dd = e.dd !== undefined ? t('ar.dd', { dd: e.dd }) : '';
      return [t('ar.etapeTest', { heros: e.heros, libelle: e.libelle, total: e.total }), dd, verdict].filter(Boolean).join(' ');
    }
    case 'recit':
      return e.texte;
    case 'oracle':
      return t('ar.etapeOracle', { texte: e.texte });
    case 'pv':
      return e.delta < 0 ? t('ar.etapePerte', { heros: e.heros, n: -e.delta }) : t('ar.etapeGain', { heros: e.heros, n: e.delta });
    case 'temps':
      return tp('ar.etapeTemps', e.heures);
  }
}

/** Le texte de l'entrée : les étapes, une par ligne, avec le jour quand l'Action s'étend. */
export function texteAction(a: ActionRecit): string {
  let jour = a.jourOuverture;
  const lignes: string[] = [];
  for (const e of a.etapes) {
    if (e.jour !== jour) {
      jour = e.jour;
      lignes.push(t('ar.jour', { n: jour }));
    }
    lignes.push(`• ${texteEtape(e)}`);
  }
  return lignes.join('\n');
}

// ---------------------------------------------------------------- la base

async function contexte(db: BaseQuete) {
  const { lireEtat } = await import('./jeu');
  return lireEtat(db);
}

async function reecrire(db: BaseQuete, a: ActionRecit) {
  await db.actionsRecit.put(a);
  const texte = texteAction(a);
  await db.entrees
    .where('id')
    .equals(a.entreeId)
    .modify((x) => {
      x.resume = resumeAction(a);
      if (texte) x.texteJoueur = texte;
      else delete x.texteJoueur;
    });
}

/** Ouvrir une Action : elle entre dans le journal du jour, et reste ouverte jusqu'à ce qu'on la close. */
export async function ouvrirAction(db: BaseQuete, titre: string, defi?: Defi, maintenant = new Date()): Promise<ActionRecit> {
  const { quete, journee } = await contexte(db);
  if (!quete) throw new Error(t('ar.sansQuete'));
  const { ajouterEntree } = await import('./jeu');
  const propre = titre.trim().slice(0, 120) || t('ar.sansTitre');
  const borne = (n: number) => Math.min(LIMITES_DEFI.max, Math.max(LIMITES_DEFI.min, Math.round(n)));
  const jour = journee?.numero ?? quete.jourCourant;
  const a: ActionRecit = {
    id: crypto.randomUUID(),
    queteId: quete.id,
    titre: propre,
    ouverteLe: maintenant.toISOString(),
    jourOuverture: jour,
    etapes: [],
    ...(defi ? { defi: { reussites: borne(defi.reussites), echecs: borne(defi.echecs) } } : {}),
    entreeId: '',
  };
  a.entreeId = await ajouterEntree(db, {
    badge: 'note',
    contexte: { jour, moment: (journee?.moment ?? 'matin') as Moment, mode: (journee?.mode ?? 'indetermine') as Mode },
    resume: resumeAction(a),
    creeLe: maintenant.toISOString(),
    queteId: quete.id,
    ...(journee ? { journeeId: journee.id } : {}),
  });
  await db.actionsRecit.put(a);
  return a;
}

type SansDate<T> = T extends unknown ? Omit<T, 'le' | 'jour'> : never;

/** Ajouter une étape. Le temps qui passe fait avancer l'heure de la journée ouverte. */
export async function ajouterEtape(db: BaseQuete, id: Id, etape: SansDate<EtapeAction>, maintenant = new Date()): Promise<ActionRecit> {
  const a = await db.actionsRecit.get(id);
  if (!a) throw new Error(t('ar.introuvable'));
  const { quete, journee } = await contexte(db);
  const jour = journee?.numero ?? quete?.jourCourant ?? a.jourOuverture;
  if (etape.sorte === 'temps' && journee?.ouverte) {
    const { laisserPasserTemps } = await import('./jeu');
    await laisserPasserTemps(db, etape.heures);
  }
  const suite: ActionRecit = { ...a, etapes: [...a.etapes, { ...etape, le: maintenant.toISOString(), jour } as EtapeAction] };
  await reecrire(db, suite);
  return suite;
}

/** Trancher après coup un test lancé sans DD. */
export async function trancherTest(db: BaseQuete, id: Id, index: number, reussi: boolean): Promise<ActionRecit> {
  const a = await db.actionsRecit.get(id);
  if (!a) throw new Error(t('ar.introuvable'));
  const etapes = a.etapes.map((e, i) => (i === index && e.sorte === 'test' ? { ...e, reussi } : e));
  const suite = { ...a, etapes };
  await reecrire(db, suite);
  return suite;
}

/** Retirer la dernière étape (une erreur de saisie). Le temps déjà passé ne revient pas. */
export async function retirerDerniereEtape(db: BaseQuete, id: Id): Promise<ActionRecit> {
  const a = await db.actionsRecit.get(id);
  if (!a) throw new Error(t('ar.introuvable'));
  const suite = { ...a, etapes: a.etapes.slice(0, -1) };
  await reecrire(db, suite);
  return suite;
}

/** Clore l'Action : réussie, ratée, ou simplement finie. */
export async function fermerAction(db: BaseQuete, id: Id, issue: Issue, maintenant = new Date()): Promise<ActionRecit> {
  const a = await db.actionsRecit.get(id);
  if (!a) throw new Error(t('ar.introuvable'));
  const suite = { ...a, issue, fermeeLe: maintenant.toISOString() };
  await reecrire(db, suite);
  return suite;
}

/** Les Actions encore ouvertes de la quête en cours, la plus récente d'abord. */
export async function actionsOuvertes(db: BaseQuete, queteId: Id): Promise<ActionRecit[]> {
  const l = await db.actionsRecit.where('queteId').equals(queteId).toArray();
  return l.filter((a) => !a.fermeeLe).sort((x, y) => y.ouverteLe.localeCompare(x.ouverteLe));
}

/** L'Action d'une entrée du journal, s'il y en a une. */
export async function actionDeLEntree(db: BaseQuete, entreeId: Id): Promise<ActionRecit | undefined> {
  return db.actionsRecit.filter((a) => a.entreeId === entreeId).first();
}
