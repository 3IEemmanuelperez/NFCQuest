// Le Songe (3.4) : l'économiseur d'écran de Questaria, à l'ancienne, qu'on lance soi-même depuis
// l'onglet Dés. Il fait défiler les portraits des monstres (les photos prises après les avoir
// vaincus), en tableaux animés : lente dérive, braises, brume, vitrail, phosphore, constellation.
// Un « songe », c'est un réglage de ce défilé ; on peut en garder plusieurs.
import type { BaseQuete } from '../donnees/base';
import type { Categorie } from './bestiaire';
import type { Hasard } from './hasard';
import { cleNom } from './lieux';

/** Il faut au moins ce nombre de portraits pour s'endormir. */
export const MIN_PORTRAITS = 25;

export type Tableau = 'derive' | 'braises' | 'brume' | 'vitrail' | 'phosphore' | 'astres';

export const TABLEAUX: { t: Tableau; nom: string; texte: string }[] = [
  { t: 'derive', nom: 'Lente dérive', texte: 'Le portrait glisse et s’approche, dans une poussière d’or.' },
  { t: 'braises', nom: 'Braises', texte: 'Des braises montent devant le portrait, comme au coin du feu.' },
  { t: 'brume', nom: 'Brume', texte: 'Le monstre sort lentement d’un brouillard qui se dissipe.' },
  { t: 'vitrail', nom: 'Vitrail', texte: 'Le portrait se compose en lames de lumière, comme un vitrail.' },
  { t: 'phosphore', nom: 'Phosphore', texte: 'Vert sur noir, lignes de balayage : l’écran du Donjon.' },
  { t: 'astres', nom: 'Constellation', texte: 'Un médaillon d’or tourne lentement sous un ciel étoilé.' },
];
export const NOMS_TABLEAUX = Object.fromEntries(TABLEAUX.map((x) => [x.t, x.nom])) as Record<Tableau, string>;

export type Ordre = 'hasard' | 'alpha' | 'categorie';
export const NOMS_ORDRES: Record<Ordre, string> = { hasard: 'Au hasard', alpha: 'De A à Z', categorie: 'Du commun au légendaire' };

export type Legende = 'aucune' | 'nom' | 'complete';
export const NOMS_LEGENDES: Record<Legende, string> = { aucune: 'Aucune', nom: 'Le nom', complete: 'Le nom, le FP et le type' };

export interface Songe {
  id: string;
  nom: string;
  /** Les tableaux qui se succèdent (au moins un). */
  tableaux: Tableau[];
  /** Combien de secondes pour chaque portrait. */
  duree: number;
  ordre: Ordre;
  legende: Legende;
  /** L'heure, discrète, dans un coin (pour la salle d'attente). */
  horloge: boolean;
  /** Les particules (poussière, braises, étoiles) : 0 aucune, 1 peu, 2 normal, 3 beaucoup. */
  particules: 0 | 1 | 2 | 3;
  /** Filtres : seulement ces univers (identifiants), seulement ces catégories. Vides : tout. */
  univers: string[];
  categories: Categorie[];
  creeLe: string;
}

/** Le songe de base, toujours là : tous les tableaux, tous les portraits. */
export const SONGE_QUESTARIA: Songe = {
  id: 'songe-questaria',
  nom: 'Le Songe de Questaria',
  tableaux: TABLEAUX.map((x) => x.t),
  duree: 9,
  ordre: 'hasard',
  legende: 'complete',
  horloge: true,
  particules: 2,
  univers: [],
  categories: [],
  creeLe: '2026-12-10T00:00:00.000Z',
};

export function nouveauSonge(maintenant = new Date()): Songe {
  return { ...SONGE_QUESTARIA, id: crypto.randomUUID(), nom: 'Mon songe', creeLe: maintenant.toISOString() };
}

export const DUREES = [5, 7, 9, 12, 15, 20] as const;

/** Mélanger (Fisher-Yates). */
function melanger<T>(l: T[], h: Hasard): T[] {
  const r = [...l];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** Ce qu'il faut savoir d'un portrait pour le programme : sa créature. */
export interface Figure {
  creatureId: string;
  nom: string;
  universId: string;
  categorie: Categorie;
}

const RANG: Record<Categorie, number> = { commun: 0, 'peu-commun': 1, rare: 2, 'tres-rare': 3, legendaire: 4 };

/** Les portraits que garde un songe (ses filtres d'univers et de catégories). */
export function retenues(s: Pick<Songe, 'univers' | 'categories'>, figures: Figure[]): Figure[] {
  return figures.filter((f) => (!s.univers.length || s.univers.includes(f.universId)) && (!s.categories.length || s.categories.includes(f.categorie)));
}

export interface Plan {
  figure: Figure;
  tableau: Tableau;
}

/**
 * Le programme d'un tour : chaque portrait retenu une fois, dans l'ordre voulu, chacun avec un
 * tableau ; jamais deux fois de suite le même tableau (s'il y en a plusieurs).
 */
export function programme(s: Songe, figures: Figure[], h: Hasard): Plan[] {
  let l = retenues(s, figures);
  if (s.ordre === 'hasard') l = melanger(l, h);
  else if (s.ordre === 'alpha') l = [...l].sort((a, b) => cleNom(a.nom).localeCompare(cleNom(b.nom)));
  else l = [...l].sort((a, b) => RANG[a.categorie] - RANG[b.categorie] || cleNom(a.nom).localeCompare(cleNom(b.nom)));
  const t = s.tableaux.length ? s.tableaux : SONGE_QUESTARIA.tableaux;
  let avant: Tableau | undefined;
  return l.map((figure) => {
    const possibles = t.length > 1 ? t.filter((x) => x !== avant) : t;
    const tableau = possibles[Math.floor(h() * possibles.length)]!;
    avant = tableau;
    return { figure, tableau };
  });
}

/** Un songe peut-il se lancer ? Sinon, pourquoi. */
export function pret(s: Songe, figures: Figure[]): { ok: true; n: number } | { ok: false; n: number; raison: string } {
  const n = retenues(s, figures).length;
  if (n >= MIN_PORTRAITS) return { ok: true, n };
  return {
    ok: false,
    n,
    raison: `Il faut au moins ${MIN_PORTRAITS} portraits${s.univers.length || s.categories.length ? ' (avec ses filtres)' : ''} : ${n} pour l’instant.`,
  };
}

// ---------------------------------------------------------------- le carnet des songes

export async function listerSonges(db: BaseQuete): Promise<Songe[]> {
  const l = await db.songes.toArray();
  return [SONGE_QUESTARIA, ...l.sort((a, b) => a.creeLe.localeCompare(b.creeLe))];
}

export async function enregistrerSonge(db: BaseQuete, s: Songe): Promise<void> {
  if (s.id === SONGE_QUESTARIA.id) return;
  await db.songes.put(s);
}

export async function effacerSonge(db: BaseQuete, id: string): Promise<void> {
  await db.songes.delete(id);
}
