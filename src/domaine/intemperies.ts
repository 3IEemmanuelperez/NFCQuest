// 6.5 : la météo dans les donjons à ciel ouvert.
// Elle vient de la journée de quête (tirée à l'Aube) ; sans quête, elle suit la saison réelle.
// Chaque météo peut se décocher dans les Réglages : décochée, le ciel reste clair.
import type { TypeMeteo } from './meteo';
import { METEOS_DONJON, type MeteoDonjon } from './reglages';

export { METEOS_DONJON, type MeteoDonjon };

/** La météo qui touche le donjon : celle du jour, si elle se dessine et qu'elle est permise. */
export function meteoDuDonjon(type: TypeMeteo | undefined, permises: readonly MeteoDonjon[]): MeteoDonjon | undefined {
  // 6.40 : la tempête de neige se dessine comme la neige (en plus fort), et se décoche avec elle.
  if (type === 'tempete') return permises.includes('neige') ? 'neige' : undefined;
  return type && (METEOS_DONJON as string[]).includes(type) && permises.includes(type as MeteoDonjon) ? (type as MeteoDonjon) : undefined;
}

/** Jusqu'où l'on voit sous le ciel ouvert : la pluie et l'orage voilent, la neige plus encore, le brouillard mange tout. */
export function porteeDehors(m: MeteoDonjon | undefined): number {
  if (m === 'brouillard') return 2;
  if (m === 'neige') return 3;
  if (m === 'pluie' || m === 'orage') return 4;
  return 5;
}

/** Sous la neige, l'eau est prise par la glace : on la traverse à pied, au risque de glisser. */
export const eauGelee = (m: MeteoDonjon | undefined) => m === 'neige';
