// Le tirage au hasard d'une créature du Bestiaire : un FP, des univers, et le sort décide.
import type { Creature } from './bestiaire';
import { estAntagonisteCreature, universDe } from './univers';

/** Les créatures possibles pour un tirage : ce FP (ou tous si vide), dans les univers choisis. */
export function candidats(creatures: Creature[], fp: string, univers: string[]): Creature[] {
  const u = new Set(univers);
  // Un antagoniste est unique : le hasard ne le tire pas.
  return creatures.filter((c) => (!fp || c.fp === fp) && u.has(universDe(c)) && !estAntagonisteCreature(c));
}

/** Une créature au hasard parmi les candidats (jamais la même deux fois de suite, si possible). */
export function tirerCreature(
  creatures: Creature[],
  fp: string,
  univers: string[],
  precedente?: string,
  hasard: () => number = Math.random,
): Creature | undefined {
  const tous = candidats(creatures, fp, univers);
  const choix = tous.length > 1 && precedente ? tous.filter((c) => c.id !== precedente) : tous;
  return choix.length ? choix[Math.floor(hasard() * choix.length)] : undefined;
}
