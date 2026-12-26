// 6.92 : apprendre le ciel (module 5 de Quest and Dragon). Le joueur apprend vraiment, en reliant du doigt les
// étoiles des constellations ; les révisions reviennent à intervalles espacés pour ancrer la mémoire. Les paliers :
// 1 Premier regard (le Chariot, l'Étoile du Guet), 2 Les guides (la Couronne Brisée, le Paladin), 3 La lune,
// 4 L'horloge du ciel, 5 Maître du ciel. Le joueur apprend pour que le héros connaisse : le guide de la Compagnie
// gagne l'avantage aux jets de Sagesse (Survie) pour s'orienter ou prévoir le temps, par ciel dégagé.
import { CONSTELLATIONS, type IdConstellation } from './cielReel';

export interface Fiche {
  /** La boîte de révision (0 : à apprendre ; 1 à 5 : de plus en plus sûre). */
  boite: number;
  /** Quand la réviser (ms). */
  prochaine: number;
}
export interface EtatCiel {
  /** Le héros qui lit le ciel pour la Compagnie. */
  guide?: string;
  /** Le Météograph est gagné (le joueur l'a déclaré, après sa quête). */
  meteograph?: boolean;
  fiches: Partial<Record<IdConstellation, Fiche>>;
  /** Les paliers de la lune et de l'horloge du ciel, réussis. */
  lune?: boolean;
  horloge?: boolean;
}

/** Les intervalles des révisions (jours), boîte par boîte. */
export const INTERVALLES = [0, 1, 3, 7, 14, 30];
const JOUR = 86400000;

const CLE = 'nfcquest.cielApprentissage';
let cache: EtatCiel | undefined;
const abonnes = new Set<() => void>();

export function lireCiel(): EtatCiel {
  if (cache) return cache;
  try {
    const brut = typeof localStorage === 'undefined' ? null : localStorage.getItem(CLE);
    cache = brut ? (JSON.parse(brut) as EtatCiel) : { fiches: {} };
  } catch {
    cache = { fiches: {} };
  }
  if (!cache.fiches) cache.fiches = {};
  return cache;
}
export function ecrireCiel(e: EtatCiel) {
  cache = e;
  try {
    localStorage.setItem(CLE, JSON.stringify(e));
  } catch {
    /* rien */
  }
  abonnes.forEach((f) => f());
}
export function surChangementCiel(f: () => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

/** Les arêtes d'une figure : chaque paire d'étoiles reliées (en centièmes de degré), sans doublon. */
export function aretes(id: IdConstellation): [number, number][] {
  const k = CONSTELLATIONS.find((c) => c.id === id)!;
  const points: number[][] = [];
  const indice = (p: number[]) => {
    const i = points.findIndex((q) => Math.abs(q[0]! - p[0]!) < 8 && Math.abs(q[1]! - p[1]!) < 8);
    if (i >= 0) return i;
    points.push(p);
    return points.length - 1;
  };
  const vues = new Set<string>();
  const res: [number, number][] = [];
  for (const ligne of k.traces)
    for (let i = 1; i < ligne.length; i++) {
      const a = indice(ligne[i - 1]!);
      const b = indice(ligne[i]!);
      if (a === b) continue;
      const cle = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (vues.has(cle)) continue;
      vues.add(cle);
      res.push([a, b]);
    }
  sommetsCache.set(id, points);
  return res;
}
const sommetsCache = new Map<IdConstellation, number[][]>();
/** Les étoiles d'une figure (ascension droite, déclinaison, en centièmes de degré). */
export function sommets(id: IdConstellation): number[][] {
  if (!sommetsCache.has(id)) aretes(id);
  return sommetsCache.get(id)!;
}

/** Le résultat d'un tracé : avec le modèle sous les yeux (on apprend), ou de mémoire (on révise). */
export function noterTrace(f: Fiche | undefined, deMemoire: boolean, erreurs: number, maintenant = Date.now()): Fiche {
  const boite = f?.boite ?? 0;
  if (!deMemoire) return { boite, prochaine: boite === 0 ? maintenant : (f?.prochaine ?? maintenant) };
  // De mémoire : réussi (au plus une erreur) on monte d'une boîte ; sinon on redescend.
  const nb = erreurs <= 1 ? Math.min(INTERVALLES.length - 1, boite + 1) : Math.max(0, boite - 1);
  return { boite: nb, prochaine: maintenant + INTERVALLES[nb]! * JOUR };
}

export const apprise = (e: EtatCiel, id: IdConstellation) => (e.fiches[id]?.boite ?? 0) >= 1;
export const aReviser = (e: EtatCiel, id: IdConstellation, maintenant = Date.now()) => apprise(e, id) && (e.fiches[id]?.prochaine ?? 0) <= maintenant;

/** Le palier atteint (0 à 5). */
export function palier(e: EtatCiel): number {
  if (!(apprise(e, 'chariot') && apprise(e, 'guet'))) return 0;
  if (!(apprise(e, 'couronne') && apprise(e, 'paladin'))) return 1;
  if (!e.lune) return 2;
  if (!e.horloge) return 3;
  if (!CONSTELLATIONS.every((k) => (e.fiches[k.id]?.boite ?? 0) >= 3)) return 4;
  return 5;
}

/** Ce que le Météograph montre, palier par palier. */
export const FONCTIONS_METEOGRAPH = ['etoiles', 'lune', 'prevision1', 'prevision12', 'maitre'] as const;
export type FonctionMeteograph = (typeof FONCTIONS_METEOGRAPH)[number];
export const fonctionsEveillees = (p: number): FonctionMeteograph[] => FONCTIONS_METEOGRAPH.slice(0, Math.max(0, p));
