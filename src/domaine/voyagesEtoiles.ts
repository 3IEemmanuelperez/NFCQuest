// 6.42 : les voyages étoilés. Un trajet qu'on aime, gardé avec son paysage du moment (saison, climat, météo,
// heure, et la photo du bandeau), dans une liste à consulter. L'Atelier d'aventure s'en ressert : un chapitre
// peut partir sur ce voyage.
import type { BaseQuete } from '../donnees/base';
import type { Climat, Saison, TypeMeteo } from './meteo';
import { depuisBase64, versBase64 } from './photos';
import type { Journee, Quete } from './types';
import { JOURS_PROPOSES, kmParJour, type Moyen, type Terrain, type Trajet } from './voyage';

export interface VoyageEtoile {
  id: string;
  /** Pour savoir si le trajet en cours est déjà étoilé : quête, jour de départ, destination. */
  cle: string;
  destination: string;
  terrain: Terrain;
  distanceKm: number;
  eau: boolean;
  enneige?: boolean;
  moyen?: Moyen;
  saison: Saison;
  climat: Climat;
  meteo?: TypeMeteo;
  heure: number;
  queteTitre?: string;
  jour?: number;
  photo?: { type: string; donnees: ArrayBuffer };
  etoileLe: string;
}

/** Ce qu'un chapitre d'aventure garde d'un voyage étoilé (sans la photo : le fichier d'aventure voyage léger). */
export type VoyagePrepare = Omit<VoyageEtoile, 'id' | 'cle' | 'photo' | 'etoileLe' | 'queteTitre' | 'jour'>;

export const cleDuTrajet = (queteId: string, t: Pick<Trajet, 'depuisJour' | 'destination'>) => `${queteId}|${t.depuisJour}|${t.destination}`;

export async function etoileDuTrajet(db: BaseQuete, queteId: string, t: Trajet): Promise<VoyageEtoile | undefined> {
  return db.voyagesEtoiles.where('cle').equals(cleDuTrajet(queteId, t)).first();
}

/** Étoiler le trajet en cours, avec son paysage du moment. */
export async function etoilerVoyage(
  db: BaseQuete,
  quete: Quete,
  journee: Journee | undefined,
  scene: { saison: Saison; climat: Climat; meteo?: TypeMeteo; heure: number },
  photo?: { type: string; donnees: ArrayBuffer },
  maintenant = new Date(),
): Promise<VoyageEtoile | undefined> {
  const t = quete.trajet;
  if (!t) return undefined;
  const v: VoyageEtoile = {
    id: crypto.randomUUID(),
    cle: cleDuTrajet(quete.id, t),
    destination: t.destination,
    terrain: t.terrain,
    distanceKm: t.distanceKm,
    eau: t.eau,
    ...(t.enneige ? { enneige: true } : {}),
    ...(t.moyen ? { moyen: t.moyen } : {}),
    saison: scene.saison,
    climat: scene.climat,
    ...(scene.meteo ? { meteo: scene.meteo } : {}),
    heure: scene.heure,
    queteTitre: quete.titre,
    ...(journee ? { jour: journee.numero } : {}),
    ...(photo ? { photo } : {}),
    etoileLe: maintenant.toISOString(),
  };
  await db.voyagesEtoiles.put(v);
  return v;
}

export async function listerVoyagesEtoiles(db: BaseQuete): Promise<VoyageEtoile[]> {
  return (await db.voyagesEtoiles.toArray()).sort((a, b) => b.etoileLe.localeCompare(a.etoileLe));
}
export const retirerVoyageEtoile = (db: BaseQuete, id: string) => db.voyagesEtoiles.delete(id);

/** Le voyage d'un chapitre, tiré d'un voyage étoilé. */
export function voyagePrepare(v: VoyageEtoile): VoyagePrepare {
  const { id: _i, cle: _c, photo: _p, etoileLe: _e, queteTitre: _q, jour: _j, ...reste } = v;
  return reste;
}

/** Le nombre de jours proposé par la Route qui approche le mieux la distance du voyage. */
export function joursPour(distanceKm: number, moyen?: Moyen): number {
  const j = distanceKm / kmParJour(moyen);
  return JOURS_PROPOSES.reduce((m, x) => (Math.abs(x - j) < Math.abs(m - j) ? x : m), JOURS_PROPOSES[0]!);
}

export interface VoyageEtoileSauvegarde extends Omit<VoyageEtoile, 'photo'> {
  photo?: { type: string; base64: string };
}
export const voyageVersSauvegarde = ({ photo, ...v }: VoyageEtoile): VoyageEtoileSauvegarde => ({
  ...v,
  ...(photo ? { photo: { type: photo.type, base64: versBase64(photo.donnees) } } : {}),
});
export const voyageDepuisSauvegarde = ({ photo, ...v }: VoyageEtoileSauvegarde): VoyageEtoile => ({
  ...v,
  ...(photo ? { photo: { type: photo.type, donnees: depuisBase64(photo.base64) } } : {}),
});
