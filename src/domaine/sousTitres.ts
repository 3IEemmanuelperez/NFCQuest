// 6.51 : les sous-titres d'un plan du montage. Chacun commence à un instant du plan et reste jusqu'au suivant
// (le dernier, jusqu'à la fin du plan) ; un sous-titre vide fait un silence. L'ancien s'efface en fondu,
// puis le nouveau apparaît en fondu. La ligne de temps du plan : la durée de la vidéo × le nombre de passages
// (ou la durée de la photo).

export interface SousTitre {
  id: string;
  /** L'instant où il paraît, en secondes depuis le début du plan. */
  debut: number;
  texte: string;
}

/** 600 caractères au plus par sous-titre. */
export const MAX_SOUS_TITRE = 600;
/** Le fondu d'apparition (et de départ), en secondes. */
export const FONDU_SOUS_TITRE = 0.4;
/** Le pas de placement : le dixième de seconde. */
export const PAS_SOUS_TITRE = 0.1;

const arrondi = (s: number) => Math.round(s * 10) / 10;
export const trier = (l: SousTitre[]) => [...l].sort((a, b) => a.debut - b.debut);

/** Un sous-titre nouveau à cet instant (un seul par instant : on décale d'un dixième s'il y en a déjà un). */
export function ajouterSousTitre(l: SousTitre[], debut: number, d: number, id: string = crypto.randomUUID()): SousTitre[] {
  const max = arrondi(Math.max(0, d - PAS_SOUS_TITRE));
  let t = Math.max(0, Math.min(arrondi(debut), max));
  const pris = (x: number) => l.some((s) => s.debut === x);
  // Un dixième plus tard s'il le faut ; au bout du plan, un dixième plus tôt.
  while (pris(t) && t < max) t = arrondi(t + PAS_SOUS_TITRE);
  while (pris(t) && t > 0) t = arrondi(t - PAS_SOUS_TITRE);
  return trier([...l, { id, debut: t, texte: '' }]);
}

/** Changer le texte (coupé à 600 caractères). */
export const ecrireSousTitre = (l: SousTitre[], id: string, texte: string): SousTitre[] =>
  l.map((s) => (s.id === id ? { ...s, texte: texte.slice(0, MAX_SOUS_TITRE) } : s));

/** Placer un sous-titre à un instant (au dixième, dans le plan), et garder l'ordre. */
export const placerSousTitre = (l: SousTitre[], id: string, debut: number, d: number): SousTitre[] =>
  trier(l.map((s) => (s.id === id ? { ...s, debut: Math.max(0, Math.min(arrondi(debut), arrondi(Math.max(0, d - PAS_SOUS_TITRE)))) } : s)));

export const retirerSousTitre = (l: SousTitre[], id: string): SousTitre[] => l.filter((s) => s.id !== id);

/** Le sous-titre en vigueur à l'instant t (le dernier commencé). */
export function sousTitreA(l: SousTitre[], t: number): SousTitre | undefined {
  let r: SousTitre | undefined;
  for (const s of trier(l)) if (s.debut <= t + 1e-9) r = s;
  return r;
}

/**
 * Ce qui s'affiche à l'instant t d'un plan de durée d : le texte et son opacité. Chaque sous-titre tient de son
 * début au début du suivant (le dernier, jusqu'à d) ; il apparaît en fondu, et s'efface en fondu juste avant
 * que le suivant n'apparaisse. Un sous-titre vide n'affiche rien.
 */
export function sousTitreAffiche(l: SousTitre[], t: number, d: number): { texte: string; alpha: number } | undefined {
  const tri = trier(l);
  for (let i = tri.length - 1; i >= 0; i--) {
    const s = tri[i]!;
    if (s.debut > t + 1e-9) continue;
    const fin = tri[i + 1]?.debut ?? d;
    if (t >= fin || !s.texte.trim()) return undefined;
    const f = Math.max(0.05, Math.min(FONDU_SOUS_TITRE, (fin - s.debut) / 2));
    const entree = Math.min(1, (t - s.debut) / f);
    // Le dernier reste plein jusqu'à la fin du plan ; les autres partent avant le suivant.
    const sortie = tri[i + 1] ? Math.min(1, (fin - t) / f) : 1;
    return { texte: s.texte, alpha: Math.max(0, Math.min(entree, sortie)) };
  }
  return undefined;
}

/** « 0:03.4 » : un instant lisible, au dixième. */
export function instant(s: number): string {
  const t = Math.max(0, arrondi(s));
  const m = Math.floor(t / 60);
  const r = t - m * 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
}
