// L'arène : deux camps dans un combat, et le combat libre (entraînement) dont rien ne reste.
// En combat libre, héros et antagonistes jouent sur leurs vraies fiches (sorts, dés, PV) ;
// un instantané de chaque fiche est pris à son entrée en lice et remis à la fin.
import type { BaseQuete } from '../donnees/base';
import type { Heros } from './heros';
import type { Id } from './types';

/** « nous » : la Compagnie et ses alliés (ou le camp ◆ en combat libre) ; « eux » : les autres. */
export type Camp = 'nous' | 'eux';

/** Le camp d'un combattant ; sans réglage, les héros sont avec toi, le reste contre toi. */
export function campDe(c: { camp?: Camp; sorte?: string }): Camp {
  return c.camp ?? (c.sorte === 'heros' ? 'nous' : 'eux');
}

/** Ce qu'un combat peut changer sur une fiche, et que le combat libre remet en place. */
export interface Instantane {
  pv: Heros['pv'];
  agonie?: Heros['agonie'];
  emplacementsUtilises: Heros['emplacementsUtilises'];
  ressourcesUtilisees: Heros['ressourcesUtilisees'];
  desDeVieUtilises: Heros['desDeVieUtilises'];
  concentration?: string;
}

export function prendreInstantane(h: Heros): Instantane {
  return {
    pv: { ...h.pv },
    ...(h.agonie ? { agonie: { ...h.agonie } } : {}),
    emplacementsUtilises: [...(h.emplacementsUtilises ?? [])],
    ressourcesUtilisees: { ...(h.ressourcesUtilisees ?? {}) },
    desDeVieUtilises: h.desDeVieUtilises ?? 0,
    ...(h.grimoire?.concentration ? { concentration: h.grimoire.concentration } : {}),
  };
}

/** Remettre des fiches comme à leur entrée en lice. Une fiche effacée entre-temps est ignorée. */
export async function restaurerInstantanes(db: BaseQuete, instantanes: Record<Id, Instantane>): Promise<number> {
  let n = 0;
  await db.transaction('rw', db.heros, async () => {
    for (const [id, i] of Object.entries(instantanes)) {
      const h = await db.heros.get(id);
      if (!h) continue;
      const { agonie: _a, ...sansAgonie } = h;
      const { concentration: _c, ...grimoire } = h.grimoire ?? { mineurs: [], prepares: [], livre: [] };
      const remis: Heros = {
        ...sansAgonie,
        pv: { ...i.pv },
        ...(i.agonie ? { agonie: { ...i.agonie } } : {}),
        emplacementsUtilises: [...i.emplacementsUtilises],
        ressourcesUtilisees: { ...i.ressourcesUtilisees },
        desDeVieUtilises: i.desDeVieUtilises,
        grimoire: { ...grimoire, ...(i.concentration ? { concentration: i.concentration } : {}) },
      };
      await db.heros.put(remis);
      n++;
    }
  });
  return n;
}
