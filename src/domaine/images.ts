// Les photos de Questaria (4.0) : chaque famille peut avoir les siennes. Les créatures gardent leurs
// portraits (depuis la 2.6) ; les héros, les PNJ, les lieux, les objets magiques, les haltes et
// événements, les donjons, les aventures et les quêtes ont les leurs ici, une photo par fiche.
// Elles remplissent le Questadex et nourrissent le Songe. Personne n'impose quand les prendre.
import type { BaseQuete } from '../donnees/base';
import { cleNom } from './lieux';
import { creaturesAvecPortrait, enregistrerPortrait, lirePortrait, retirerPortrait } from './portraits';
import { depuisBase64, versBase64 } from './photos';
import { nommes, table, type Cle } from '../i18n';

/** 6.41 : « voyage », les photos du paysage du voyage (l'entrée du Journal qui les porte). */
export type Famille = 'creature' | 'heros' | 'pnj' | 'lieu' | 'objet' | 'moment' | 'voyage' | 'donjon' | 'aventure' | 'quete' | 'vehicule';

export const FAMILLES = nommes<{ f: Famille; cle: Cle }>([
  { f: 'creature', cle: 'famille.creature' },
  { f: 'heros', cle: 'famille.heros' },
  { f: 'pnj', cle: 'famille.pnj' },
  { f: 'lieu', cle: 'famille.lieu' },
  { f: 'objet', cle: 'famille.objet' },
  { f: 'moment', cle: 'famille.moment' },
  { f: 'voyage', cle: 'famille.voyage' },
  { f: 'donjon', cle: 'famille.donjon' },
  { f: 'aventure', cle: 'famille.aventure' },
  { f: 'quete', cle: 'famille.quete' },
  { f: 'vehicule', cle: 'famille.vehicule' },
]);
export const NOMS_FAMILLES = table<Famille>({
  creature: 'famille.creature',
  heros: 'famille.heros',
  pnj: 'famille.pnj',
  lieu: 'famille.lieu',
  objet: 'famille.objet',
  moment: 'famille.moment',
  voyage: 'famille.voyage',
  donjon: 'famille.donjon',
  aventure: 'famille.aventure',
  quete: 'famille.quete',
  vehicule: 'famille.vehicule',
});

/** Une image d'une autre famille que les créatures. */
export interface ImageFiche {
  /** `famille:cibleId` */
  id: string;
  famille: Exclude<Famille, 'creature'>;
  cibleId: string;
  type: string;
  donnees: ArrayBuffer;
  priseLe: string;
}

export interface ImageSauvegarde extends Omit<ImageFiche, 'donnees'> {
  base64: string;
}

export const imageVersSauvegarde = ({ donnees, ...reste }: ImageFiche): ImageSauvegarde => ({ ...reste, base64: versBase64(donnees) });
export const imageDepuisSauvegarde = ({ base64, ...reste }: ImageSauvegarde): ImageFiche => ({ ...reste, donnees: depuisBase64(base64) });

/** Un objet magique se reconnaît à son nom : la même photo dans l'Inventaire et dans les Règles. */
export const cleObjet = (nom: string) => cleNom(nom);

const idImage = (famille: Famille, cibleId: string) => `${famille}:${cibleId}`;

export interface ImageLue {
  type: string;
  donnees: ArrayBuffer;
  priseLe: string;
}

export async function lireImage(db: BaseQuete, famille: Famille, cibleId: string): Promise<ImageLue | undefined> {
  if (famille === 'creature') return lirePortrait(db, cibleId);
  return db.images.get(idImage(famille, cibleId));
}

export async function enregistrerImage(
  db: BaseQuete,
  famille: Famille,
  cibleId: string,
  image: { type: string; donnees: ArrayBuffer },
  maintenant = new Date(),
): Promise<void> {
  if (famille === 'creature') {
    await enregistrerPortrait(db, cibleId, image, maintenant);
    return;
  }
  await db.images.put({ id: idImage(famille, cibleId), famille, cibleId, type: image.type, donnees: image.donnees, priseLe: maintenant.toISOString() });
}

export async function retirerImage(db: BaseQuete, famille: Famille, cibleId: string): Promise<void> {
  if (famille === 'creature') return retirerPortrait(db, cibleId);
  await db.images.delete(idImage(famille, cibleId));
}

/** Les fiches d'une famille qui ont leur photo (sans lire les images). */
export async function avecImage(db: BaseQuete, famille: Famille): Promise<Set<string>> {
  if (famille === 'creature') return creaturesAvecPortrait(db);
  const ids = (await db.images.where('famille').equals(famille).primaryKeys()) as string[];
  return new Set(ids.map((id) => id.slice(famille.length + 1)));
}

/** Toutes les photos, famille par famille (les identifiants seulement). */
export async function toutesLesImages(db: BaseQuete): Promise<Record<Famille, Set<string>>> {
  const r = Object.fromEntries(FAMILLES.map((x) => [x.f, new Set<string>()])) as Record<Famille, Set<string>>;
  r.creature = await creaturesAvecPortrait(db);
  for (const id of (await db.images.toCollection().primaryKeys()) as string[]) {
    const i = id.indexOf(':');
    const f = id.slice(0, i) as Famille;
    r[f]?.add(id.slice(i + 1));
  }
  return r;
}

/** Les entrées du journal qui ont droit à leur photo : les haltes de la Route et les événements. */
export function estMoment(e: { badge: string; resume: string }): boolean {
  return e.badge === 'evenement' || (e.badge === 'route' && /halte/i.test(e.resume));
}
