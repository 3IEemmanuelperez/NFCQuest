// 6.54 : l'héritage. Une créature faite « à partir de » une autre ne reprend d'elle que sa fiche ; si on le
// veut, elle hérite aussi de ce qui l'entoure : la photo portrait, la vidéo de la fiche, la note complète
// (son texte, et l'album de photos et de vidéos). Ce sont des copies : modifier l'une ne touche pas l'autre.
import type { BaseQuete } from '../donnees/base';
import { idNote } from './notes';
import { idVideo } from './videos';

export interface Heritage {
  portrait: boolean;
  video: boolean;
  note: boolean;
  medias: number;
}

/** Ce qu'une créature peut léguer (rien n'est lu en entier : on compte). */
export async function heritageDe(db: BaseQuete, modeleId: string): Promise<Heritage> {
  const [portrait, video, note, medias] = await Promise.all([
    db.portraits.where('creatureId').equals(modeleId).count(),
    db.videos.where('id').equals(idVideo('creature', modeleId)).count(),
    db.notes.where('id').equals(idNote('creature', modeleId)).count(),
    db.mediasNotes.where('noteId').equals(idNote('creature', modeleId)).count(),
  ]);
  return { portrait: portrait > 0, video: video > 0, note: note > 0, medias };
}

export const aLeguer = (h: Heritage) => h.portrait || h.video || h.note || h.medias > 0;

/** Copier l'héritage du modèle sur la nouvelle créature. */
export async function heriter(db: BaseQuete, modeleId: string, heritierId: string, maintenant = new Date()): Promise<void> {
  if (modeleId === heritierId) return;
  const quand = maintenant.toISOString();
  await db.transaction('rw', [db.portraits, db.videos, db.notes, db.mediasNotes], async () => {
    const portrait = await db.portraits.get(modeleId);
    if (portrait) await db.portraits.put({ ...portrait, creatureId: heritierId });
    const video = await db.videos.get(idVideo('creature', modeleId));
    if (video) await db.videos.put({ ...video, id: idVideo('creature', heritierId), cibleId: heritierId });
    const note = await db.notes.get(idNote('creature', modeleId));
    if (note) await db.notes.put({ ...note, id: idNote('creature', heritierId), cibleId: heritierId, majLe: quand });
    const medias = await db.mediasNotes.where('noteId').equals(idNote('creature', modeleId)).toArray();
    await db.mediasNotes.bulkPut(medias.map((m) => ({ ...m, id: crypto.randomUUID(), noteId: idNote('creature', heritierId) })));
  });
}
