// 5.9 : peupler un donjon de FP X à FP Y. Ses monstres errants ne sortent que de cette plage.
import { candidates, signeDe, surpriseRencontre, valeurFp, type Bestiaire, type Creature, type Rencontre } from './bestiaire';
import { libelleFp } from './combat';
import type { Donjon, Peuplement } from './donjon';
import type { Hasard } from './hasard';
import { SRD, universDe } from './univers';
import { t } from '../i18n';

export const dansPeuplement = (p: Peuplement, fp: string) => {
  const v = valeurFp(fp);
  return v >= valeurFp(p.fpMin) && v <= valeurFp(p.fpMax);
};

/** « FP 1/4 à 2 ». */
export const textePeuplement = (p: Peuplement) =>
  p.fpMin === p.fpMax ? t('peuplement.un', { fp: libelleFp(p.fpMin) }) : t('peuplement.plage', { a: libelleFp(p.fpMin), b: libelleFp(p.fpMax) });

const avec = (b: Bestiaire, creatures: Creature[]): Bestiaire => ({ ...b, creatures, parId: new Map(creatures.map((c) => [c.id, c])) });

/**
 * Une rencontre dans un donjon : les créatures de son univers (sinon les habitants des souterrains),
 * à la mesure de la Compagnie. Peuplé, seules celles de la plage de FP ; si la plage dépasse la Compagnie,
 * une seule créature de la plage, et c'est une rencontre élevée.
 */
export function rencontreDuDonjon(b: Bestiaire, d: Pick<Donjon, 'universId' | 'peuplement'>, niveaux: number[], h: Hasard, dehors = false): Rencontre | undefined {
  const deLUnivers = d.universId && d.universId !== SRD.id ? b.creatures.filter((c) => universDe(c) === d.universId) : [];
  // 6.3 : à ciel ouvert, les habitants de la forêt ; dessous, ceux des souterrains.
  const ou = dehors ? ({ terrain: 'foret' } as const) : ({ typeLieu: 'souterrain' } as const);
  if (!d.peuplement) {
    if (deLUnivers.length) return surpriseRencontre(avec(b, deLUnivers), { niveaux }, h);
    return surpriseRencontre(b, { ...ou, niveaux }, h);
  }
  const p = d.peuplement;
  let vivier = (deLUnivers.length ? deLUnivers : candidates(b, { ...ou, niveaux })).filter((c) => dansPeuplement(p, c.fp));
  // Les souterrains n'ont personne dans cette plage : tout le SRD.
  if (!vivier.length && !deLUnivers.length) vivier = b.creatures.filter((c) => universDe(c) === SRD.id && dansPeuplement(p, c.fp));
  if (!vivier.length) return undefined;
  const r = surpriseRencontre(avec(b, vivier), { niveaux }, h);
  if (r) return r;
  const c = vivier[Math.floor(h() * vivier.length)]!;
  return { creature: c, nombre: 1, xp: c.xp, difficulte: 'elevee', signe: signeDe(c, h) };
}
