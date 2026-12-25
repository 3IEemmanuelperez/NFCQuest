// 6.88 : le ciel réel de maintenant, recalculé toutes les quinze secondes (le ciel tourne lentement : un quart de
// degré par minute), pour le lieu choisi dans les Réglages.
import { calculerCiel, lieuDe, type CielReel } from '../domaine/cielReel';
import { reglages } from '../domaine/reglages';

let cache: { c: CielReel; quand: number; lieu: string } | undefined;

/** Le ciel de maintenant (ou undefined si le vrai ciel est coupé dans les Réglages). */
export function cielActuel(): CielReel | undefined {
  const r = reglages();
  if (!r.cielReel) return undefined;
  const maintenant = Date.now();
  if (!cache || maintenant - cache.quand > 15000 || cache.lieu !== r.cielLieu) cache = { c: calculerCiel(new Date(maintenant), lieuDe(r.cielLieu)), quand: maintenant, lieu: r.cielLieu };
  return cache.c;
}
