// 6.127 : une seule galaxie pour tous les voyages dans l'espace. Sa graine, la carte des systèmes visités, les astres
// découverts (et leur lieu dans le Carnet), ceux où l'on s'est posé : tout reste d'un voyage à l'autre.
import type { BaseQuete } from '../donnees/base';
import type { EtatEspace, SystemeCarte } from './espace';

export interface Galaxie {
  graine: number;
  systemes: SystemeCarte[];
  decouvertes: string[];
  posees: string[];
  lieux: Record<string, string>;
}

export const CLE_GALAXIE = 'galaxie';

export async function lireGalaxie(db: BaseQuete): Promise<Galaxie | undefined> {
  return (await db.meta.get(CLE_GALAXIE))?.valeur as Galaxie | undefined;
}

/** Le départ d'un voyage : dans la galaxie connue (sa carte, ses découvertes), ou une neuve qui devient la nôtre. */
export function departDansLaGalaxie(depart: EtatEspace, g: Galaxie | undefined): EtatEspace {
  if (!g || !depart.infini) return depart;
  const connus = new Set(g.systemes.map((s) => s.id));
  const systemes = [...g.systemes, ...depart.infini.systemes.filter((s) => !connus.has(s.id))];
  return {
    ...depart,
    decouvertes: [...new Set([...g.decouvertes, ...depart.decouvertes])],
    lieux: { ...g.lieux, ...depart.lieux },
    infini: { ...depart.infini, systemes, posees: [...new Set([...g.posees, ...depart.infini.posees])] },
  };
}

/** Ce que le voyage a appris rejoint la galaxie (sans rien perdre de ce qu'elle savait déjà). */
export function fusionnerGalaxie(g: Galaxie | undefined, e: EtatEspace): Galaxie | undefined {
  if (!e.infini) return g;
  if (g && g.graine !== e.graine) return g;
  const avant = g ?? { graine: e.graine, systemes: [], decouvertes: [], posees: [], lieux: {} };
  const connus = new Set(avant.systemes.map((s) => s.id));
  return {
    graine: avant.graine,
    systemes: [...avant.systemes, ...e.infini.systemes.filter((s) => !connus.has(s.id))],
    decouvertes: [...new Set([...avant.decouvertes, ...e.decouvertes])],
    posees: [...new Set([...avant.posees, ...e.infini.posees])],
    lieux: { ...avant.lieux, ...e.lieux },
  };
}

export async function memoriserGalaxie(db: BaseQuete, e: EtatEspace): Promise<void> {
  const g = fusionnerGalaxie(await lireGalaxie(db), e);
  if (g) await db.meta.put({ cle: CLE_GALAXIE, valeur: g });
}
