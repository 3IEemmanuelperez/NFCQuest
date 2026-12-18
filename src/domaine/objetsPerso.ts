// Les objets magiques des univers du joueur (5.5) : ceux des livres qu'il ajoute (« Le Chaudron de Tasha »…),
// rangés comme ses créatures et ses sorts. Le SRD (et les objets nés avec Questaria) reste la base.
import type { BaseQuete } from '../donnees/base';
import type { ObjetMagique, Regles } from './regles';
import { SRD } from './univers';
import { locale } from '../i18n';

export interface ObjetPerso {
  id: string;
  universId: string;
  creeLe: string;
  objet: ObjetMagique;
}

export const universDeLObjet = (o: ObjetMagique) => o.universId ?? SRD.id;

export async function listerObjetsPerso(db: BaseQuete): Promise<ObjetMagique[]> {
  return (await db.objetsMagiques.toArray()).map((p) => ({ ...p.objet, universId: p.universId }));
}

/** Les règles avec les objets des univers du joueur, rangés avec ceux du SRD par ordre alphabétique. */
export function avecObjetsPerso(r: Regles, perso: ObjetMagique[]): Regles {
  if (!perso.length) return r;
  const objets = [...r.objets, ...perso].sort((a, b) => a.nom.localeCompare(b.nom, locale()));
  return { ...r, objets };
}

/** Un objet magique bien formé (un fichier d'univers peut venir d'ailleurs) : nom, sous-titre et paragraphes. */
export function objetValide(o: unknown): o is ObjetMagique {
  const x = o as Partial<ObjetMagique>;
  return Boolean(x && typeof x.id === 'string' && x.id && typeof x.nom === 'string' && x.nom && Array.isArray(x.blocs));
}

/** Ce qu'un objet magique apporte à l'inventaire d'un héros : magique, harmonisé, et les protections évidentes. */
export function possessionDepuisObjet(o: ObjetMagique): { nom: string; magique: true; harmonisation: boolean; bonusCa: number; bonusJs: number; notes: string } {
  const harmonisation = /harmonisation/i.test(o.sousTitre);
  const protection = /^(Anneau|Cape) de protection$/i.test(o.nom.trim()) ? 1 : 0;
  return { nom: o.nom, magique: true, harmonisation, bonusCa: protection, bonusJs: protection, notes: o.sousTitre };
}
