// Hasard : un générateur qu'on peut injecter, pour des tests reproductibles.

/** Renvoie un nombre dans [0, 1[. Math.random convient en jeu. */
export type Hasard = () => number;

/** Générateur à graine (mulberry32) : même graine, même suite de tirages. */
export function hasardAGraine(graine: number): Hasard {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function choisir<T>(liste: readonly T[], h: Hasard): T {
  if (liste.length === 0) throw new Error('Liste vide');
  return liste[Math.floor(h() * liste.length)]!;
}

/** Tire une clé selon des poids relatifs (poids nul = jamais). */
export function choisirPondere<K extends string>(poids: Partial<Record<K, number>>, h: Hasard): K {
  const entrees = (Object.entries(poids) as [K, number][]).filter(([, p]) => p > 0);
  const total = entrees.reduce((s, [, p]) => s + p, 0);
  if (total <= 0) throw new Error('Aucun poids positif');
  let r = h() * total;
  for (const [k, p] of entrees) {
    r -= p;
    if (r < 0) return k;
  }
  return entrees.at(-1)![0];
}
