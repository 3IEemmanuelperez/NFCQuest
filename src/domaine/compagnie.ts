// La Compagnie en base : lire, enregistrer, mettre au repos, effacer une fiche.
import type { BaseQuete } from '../donnees/base';
import { progression } from './combat';
import {
  calculer,
  jetContreLaMort,
  normaliserHeros,
  nouveauHeros,
  reposCourt,
  reposLong,
  soigner,
  subirDegats,
  type Heros,
  type ResultatMort,
} from './heros';
import { lireEtat } from './jeu';
import { chargerAptitudes, recupererRessources, ressourcesDuHeros } from './aptitudes';
import { locale } from '../i18n';

/** Les héros, ceux de la Compagnie d'abord, puis par ordre d'arrivée. Les antagonistes n'en sont pas. */
export async function listerHeros(db: BaseQuete): Promise<Heros[]> {
  const tous = (await db.heros.toArray()).filter((h) => !h.antagoniste).map(normaliserHeros);
  return tous.sort((a, b) => Number(b.actif) - Number(a.actif) || a.creeLe.localeCompare(b.creeLe));
}

/** Les antagonistes du Bestiaire, par nom (ceux d'un univers seulement, si demandé). */
export async function listerAntagonistes(db: BaseQuete, universId?: string): Promise<Heros[]> {
  const tous = (await db.heros.toArray())
    .filter((h) => h.antagoniste && (!universId || h.antagoniste.universId === universId))
    .map(normaliserHeros);
  return tous.sort((a, b) => a.nom.localeCompare(b.nom, locale()));
}

/** Une fiche d'antagoniste toute neuve, rangée dans un univers. */
export function creerAntagoniste(universId: string, maintenant = new Date()): Heros {
  return { ...nouveauHeros(crypto.randomUUID(), maintenant), actif: false, antagoniste: { universId, fp: '1' } };
}

/**
 * Les héros présents : ceux de la Compagnie qui vivent la quête suivie (tous, sans quête ou pour
 * une quête d'avant la 0.19). Combat, repos, XP par défaut et rencontres ne concernent qu'eux.
 */
export async function herosPresents(db: BaseQuete): Promise<Heros[]> {
  const { quete } = await lireEtat(db);
  const ids = quete?.herosIds;
  return (await listerHeros(db)).filter((h) => h.actif && (!ids || ids.includes(h.id)));
}

export async function lireHeros(db: BaseQuete, id: string): Promise<Heros | undefined> {
  const h = await db.heros.get(id);
  return h && normaliserHeros(h);
}

export function creerHeros(maintenant = new Date()): Heros {
  return nouveauHeros(crypto.randomUUID(), maintenant);
}

/** Enregistre la fiche. Un héros tout neuf commence avec tous ses PV. */
export async function enregistrerHeros(db: BaseQuete, h: Heros): Promise<Heros> {
  const existe = await db.heros.get(h.id);
  const max = calculer(h).pvMax;
  let actuels = max;
  if (existe) {
    // Un niveau gagné (ou une Constitution en hausse) ajoute la différence ; une baisse rabote.
    const avant = calculer(normaliserHeros(existe)).pvMax;
    actuels = Math.max(0, Math.min(max, h.pv.actuels + Math.max(0, max - avant)));
  }
  const fiche = { ...h, pv: { ...h.pv, actuels } };
  await db.heros.put(fiche);
  return fiche;
}

export async function effacerHeros(db: BaseQuete, id: string): Promise<void> {
  await db.heros.delete(id);
}

/** + ou − des PV : négatif = dégâts (temporaires d'abord), positif = soins (jusqu'au max). */
export async function changerPv(db: BaseQuete, id: string, delta: number, critique = false): Promise<Heros | undefined> {
  const h = await lireHeros(db, id);
  if (!h) return undefined;
  const max = calculer(h).pvMax;
  const suivant = delta < 0 ? subirDegats(h, -delta, max, critique) : soigner(h, delta, max);
  await db.heros.put(suivant);
  return suivant;
}

export async function jeterContreLaMort(db: BaseQuete, id: string, d20: number): Promise<ResultatMort | undefined> {
  const h = await lireHeros(db, id);
  if (!h) return undefined;
  const r = jetContreLaMort(h, d20);
  await db.heros.put(r.h);
  return r;
}

// ---------------------------------------------------------------- expérience partagée

/**
 * Les XP de chaque héros : ses XP de départ, plus sa part de chaque combat et de chaque bonus
 * (divisés entre les héros présents, règle officielle). Un combat noté sans liste de héros
 * (avant la Compagnie) est partagé entre les héros actuellement dans la Compagnie.
 */
export async function xpDesHeros(db: BaseQuete): Promise<Map<string, number>> {
  const heros = await listerHeros(db);
  const actifs = heros.filter((h) => h.actif).map((h) => h.id);
  const xp = new Map(heros.map((h) => [h.id, h.xpDepart]));
  const partager = (montant: number, ids: string[] | undefined) => {
    const qui = (ids?.length ? ids : actifs).filter((id) => xp.has(id));
    if (!qui.length) return;
    const part = Math.floor(montant / qui.length);
    for (const id of qui) xp.set(id, xp.get(id)! + part);
  };
  for (const c of await db.combats.toArray()) partager(c.xp, c.herosIds);
  for (const b of await db.xpBonus.toArray()) partager(b.montant, b.herosIds);
  return xp;
}

/** Les niveaux de la Compagnie (pour calibrer rencontres et trésors) ; sans héros, l'ancien héros unique. */
export async function niveauxCompagnie(db: BaseQuete): Promise<number[]> {
  const actifs = (await herosPresents(db)).filter((h) => h.agonie?.etat !== 'mort');
  if (actifs.length) return actifs.map((h) => h.niveau);
  const xp = (await db.combats.toArray()).reduce((s, c) => s + c.xp, 0) + (await db.xpBonus.toArray()).reduce((s, b) => s + b.montant, 0);
  return [progression(xp).niveau];
}

// ---------------------------------------------------------------- repos

export async function reposDeLaCompagnie(db: BaseQuete, sorte: 'long' | 'court'): Promise<Heros[]> {
  const actifs = await herosPresents(db);
  const a = await chargerAptitudes();
  const apres = actifs.map((h) => {
    const repose = sorte === 'long' ? reposLong(h) : reposCourt(h);
    if (repose === h) return h; // les morts (et les héros à terre, pour un repos court) ne récupèrent rien
    return { ...repose, ressourcesUtilisees: recupererRessources(h, ressourcesDuHeros(h, a), sorte) };
  });
  await db.heros.bulkPut(apres);
  return apres;
}

export type BilanNuit =
  | { sorte: 'long' | 'interrompu'; heros: { id: string; nom: string; classe: string }[] }
  | { sorte: 'aucun' };

/**
 * À l'Aube : la nuit qui vient de passer a-t-elle été un repos long ? Oui si l'on a dormi
 * (camp ou abri) sans interruption ; un repos interrompu ne vaut qu'un repos court.
 * Appliqué une seule fois par nuit.
 */
export async function reposDeLaNuit(db: BaseQuete): Promise<BilanNuit> {
  const { quete } = await lireEtat(db);
  if (!quete || quete.jourCourant < 2) return { sorte: 'aucun' };
  const nuit = await db.journees.where('[queteId+numero]').equals([quete.id, quete.jourCourant - 1]).first();
  if (!nuit?.couchage) return { sorte: 'aucun' };
  const deja = (await db.meta.get('reposNuit'))?.valeur;
  if (deja === nuit.id) return { sorte: 'aucun' };
  await db.meta.put({ cle: 'reposNuit', valeur: nuit.id });
  const sorte = nuit.reposInterrompu ? 'court' : 'long';
  const heros = await reposDeLaCompagnie(db, sorte);
  if (!heros.length) return { sorte: 'aucun' };
  return { sorte: sorte === 'long' ? 'long' : 'interrompu', heros: heros.map((h) => ({ id: h.id, nom: h.nom, classe: h.classe })) };
}
