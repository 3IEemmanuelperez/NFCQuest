// 6.41 : les photos du voyage. Un instant du paysage, gardé tel qu'il est à l'écran : une ligne dans le
// Journal du jour (avec sa vignette), et l'album « Voyage » du Questadex, qui les réunit toutes.
import type { BaseQuete } from '../donnees/base';
import { t } from '../i18n';
import { enregistrerImage } from './images';
import { ajouterEntree, lireEtat } from './jeu';
import type { Moment } from './types';

const momentDe = (d: Date): Moment => {
  const h = d.getHours();
  return h < 6 ? 'nuit' : h < 12 ? 'matin' : h < 18 ? 'apres-midi' : 'soir';
};

/** Garder une photo du voyage ; renvoie l'entrée du Journal qui la porte. */
export async function garderPhotoVoyage(db: BaseQuete, image: { type: string; donnees: ArrayBuffer }, legende: string, maintenant = new Date()): Promise<string> {
  const { quete, journee } = await lireEtat(db);
  const id = await ajouterEntree(db, {
    badge: 'note',
    contexte: {
      jour: journee?.numero ?? quete?.jourCourant ?? 0,
      moment: journee?.moment ?? momentDe(maintenant),
      mode: journee?.mode ?? 'indetermine',
    },
    resume: t('voyage.photoResume', { legende }),
    creeLe: maintenant.toISOString(),
    ...(quete ? { queteId: quete.id } : {}),
    ...(journee ? { journeeId: journee.id } : {}),
  });
  await enregistrerImage(db, 'voyage', id, image, maintenant);
  return id;
}
