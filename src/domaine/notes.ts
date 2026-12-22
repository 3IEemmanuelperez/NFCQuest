// 6.11 : tes notes personnelles sur les fiches. Sous la description d'une créature, d'un sort ou d'un
// objet magique (ceux du SRD compris), ce que tu en sais, ce que tu en penses, où tu l'as croisé.
// Elles restent chez toi : dans la sauvegarde, jamais dans les fichiers d'univers qu'on partage.
import type { BaseQuete } from '../donnees/base';

export type FamilleNote = 'creature' | 'sort' | 'objet';

export interface NotePerso {
  /** « famille:cible », une seule note par fiche. */
  id: string;
  famille: FamilleNote;
  cibleId: string;
  texte: string;
  majLe: string;
}

/** Assez pour un carnet ; pas un roman. */
export const LONGUEUR_NOTE = 4000;

export const idNote = (famille: FamilleNote, cibleId: string) => `${famille}:${cibleId}`;

export async function lireNote(db: BaseQuete, famille: FamilleNote, cibleId: string): Promise<NotePerso | undefined> {
  return db.notes.get(idNote(famille, cibleId));
}

/** Écrire une note ; vide, elle s'efface. */
export async function ecrireNote(db: BaseQuete, famille: FamilleNote, cibleId: string, texte: string, maintenant = new Date()): Promise<NotePerso | undefined> {
  const id = idNote(famille, cibleId);
  const propre = texte.replace(/\s+$/, '').slice(0, LONGUEUR_NOTE);
  if (!propre.trim()) {
    await db.notes.delete(id);
    return undefined;
  }
  const n: NotePerso = { id, famille, cibleId, texte: propre, majLe: maintenant.toISOString() };
  await db.notes.put(n);
  return n;
}

/** Les fiches d'une famille qui portent une note (pour les marquer dans les listes). */
export async function fichesAnnotees(db: BaseQuete, famille: FamilleNote): Promise<Set<string>> {
  const l = await db.notes.where('famille').equals(famille).toArray();
  return new Set(l.map((n) => n.cibleId));
}
