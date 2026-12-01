// La Compagnie en base : lire, enregistrer, mettre au repos, effacer une fiche.
import type { BaseQuete } from '../donnees/base';
import { calculer, normaliserHeros, nouveauHeros, soigner, subirDegats, type Heros } from './heros';

/** Les héros, ceux de la Compagnie d'abord, puis par ordre d'arrivée. */
export async function listerHeros(db: BaseQuete): Promise<Heros[]> {
  const tous = (await db.heros.toArray()).map(normaliserHeros);
  return tous.sort((a, b) => Number(b.actif) - Number(a.actif) || a.creeLe.localeCompare(b.creeLe));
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
export async function changerPv(db: BaseQuete, id: string, delta: number): Promise<Heros | undefined> {
  const h = await lireHeros(db, id);
  if (!h) return undefined;
  const suivant = delta < 0 ? subirDegats(h, -delta) : soigner(h, delta, calculer(h).pvMax);
  await db.heros.put(suivant);
  return suivant;
}
