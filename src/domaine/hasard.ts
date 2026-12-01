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

// ---------------------------------------------------------------- anti-répétition

/**
 * Mémoire des derniers tirages, par table : l'app évite de reproposer ce qu'elle vient de montrer.
 * Gardée dans le navigateur (localStorage) ; simple confort, sans conséquence si elle se perd.
 */
const CLE_STOCKAGE = 'nfcquest.recents';
let memoire: Record<string, string[]> | undefined;

function lireMemoire(): Record<string, string[]> {
  if (memoire) return memoire;
  try {
    memoire = JSON.parse(globalThis.localStorage?.getItem(CLE_STOCKAGE) ?? '{}') as Record<string, string[]>;
  } catch {
    memoire = {};
  }
  return memoire;
}

function ecrireMemoire(): void {
  try {
    globalThis.localStorage?.setItem(CLE_STOCKAGE, JSON.stringify(memoire));
  } catch {
    /* stockage indisponible : la mémoire reste le temps de la session */
  }
}

/** Oublie les tirages récents (tests, ou remise à zéro). */
export function oublierTirages(): void {
  memoire = {};
  ecrireMemoire();
}

/**
 * Comme choisir(), mais écarte les éléments tirés récemment dans la même table
 * (jusqu'à la moitié de la table, 30 au plus). Si tout a été vu, on repart de la liste entière.
 */
export function choisirFrais<T>(liste: readonly T[], table: string, h: Hasard, cle: (x: T) => string = String): T {
  if (liste.length === 0) throw new Error('Liste vide');
  const m = lireMemoire();
  const recents = m[table] ?? [];
  const frais = liste.filter((x) => !recents.includes(cle(x)));
  const choix = choisir(frais.length > 0 ? frais : liste, h);
  const garde = Math.min(30, Math.floor(liste.length / 2));
  m[table] = [...recents.filter((r) => r !== cle(choix)), cle(choix)].slice(-Math.max(garde, 0));
  ecrireMemoire();
  return choix;
}
