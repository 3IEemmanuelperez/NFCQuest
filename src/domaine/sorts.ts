// Les sorts du SRD 5.2.1 et les règles d'incantation des classes (D&D 2024).
import tables from '../../data/classes.json';
import { calculer, CLASSES, type Heros } from './heros';

export interface Sort {
  id: string;
  nom: string;
  niveau: number; // 0 = sort mineur (tour de magie)
  ecole: string;
  classes: string[];
  incantation: string;
  rituel: boolean;
  portee: string;
  composantes: string;
  duree: string;
  concentration: boolean;
  texte: string[];
  superieur?: string; // « Emplacement de niveau supérieur. … » ou « Amélioration de sort mineur. … »
}

export interface Grimoire {
  sorts: Sort[];
  parId: Map<string, Sort>;
  attribution: string;
}

let cache: Promise<Grimoire> | undefined;

/** Les 339 sorts, chargés à la demande (fichier à part, comme le Bestiaire). */
export function chargerSorts(): Promise<Grimoire> {
  cache ??= import('../../data/sorts.json').then((m) => {
    const d = m.default as { sorts: Sort[]; _attribution: string };
    return { sorts: d.sorts, parId: new Map(d.sorts.map((s) => [s.id, s])), attribution: d._attribution };
  });
  return cache;
}

export const ECOLES = ['Abjuration', 'Divination', 'Enchantement', 'Évocation', 'Illusion', 'Invocation', 'Nécromancie', 'Transmutation'];
export const CLASSES_LANCEURS = ['barde', 'clerc', 'druide', 'ensorceleur', 'magicien', 'occultiste', 'paladin', 'rodeur'];

export const libelleNiveau = (n: number) => (n === 0 ? 'Sort mineur' : `Niveau ${n}`);

const cle = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export interface FiltreSorts {
  texte?: string;
  classe?: string;
  niveau?: number;
  ecole?: string;
  concentration?: boolean;
  rituel?: boolean;
}

export function chercherSorts(sorts: Sort[], f: FiltreSorts): Sort[] {
  const q = f.texte ? cle(f.texte.trim()) : '';
  return sorts
    .filter(
      (s) =>
        (!q || cle(s.nom).includes(q)) &&
        (!f.classe || s.classes.includes(f.classe)) &&
        (f.niveau === undefined || s.niveau === f.niveau) &&
        (!f.ecole || s.ecole === f.ecole) &&
        (!f.concentration || s.concentration) &&
        (!f.rituel || s.rituel),
    )
    .sort((a, b) => a.niveau - b.niveau || a.nom.localeCompare(b.nom, 'fr'));
}

// ---------------------------------------------------------------- les règles de chaque classe

type LigneTable = { mineurs: number; prepares: number };
const TABLES = (tables as { classes: Record<string, LigneTable[]> }).classes;

/**
 * Quand peut-on changer ses sorts préparés (SRD 5.2.1) :
 * - « tous » après un repos long (Clerc, Druide ; le Magicien, depuis son grimoire) ;
 * - « un » après un repos long (Paladin, Rôdeur) ;
 * - « niveau » : un sort à chaque niveau gagné (Barde, Ensorceleur, Occultiste).
 */
export type Changement = 'tous' | 'un' | 'niveau';
export const CHANGEMENT: Record<string, Changement> = {
  clerc: 'tous',
  druide: 'tous',
  magicien: 'tous',
  paladin: 'un',
  rodeur: 'un',
  barde: 'niveau',
  ensorceleur: 'niveau',
  occultiste: 'niveau',
};

export const REGLE_CHANGEMENT: Record<Changement, string> = {
  tous: 'Après un repos long, tu peux changer tous tes sorts préparés.',
  un: 'Après un repos long, tu peux remplacer un de tes sorts préparés.',
  niveau: 'À chaque niveau gagné, tu peux remplacer un de tes sorts préparés.',
};

export const lanceDesSorts = (h: Heros) => CLASSES_LANCEURS.includes(h.classe);

export function limites(h: Heros): { mineurs: number; prepares: number; niveauMax: number } {
  const ligne = TABLES[h.classe]?.[Math.max(1, Math.min(20, h.niveau)) - 1];
  const emp = calculer(h).emplacements;
  let niveauMax = 0;
  emp.forEach((n, i) => {
    if (n > 0) niveauMax = i + 1;
  });
  return { mineurs: ligne?.mineurs ?? 0, prepares: ligne?.prepares ?? 0, niveauMax };
}

/** Le grimoire du Magicien : six sorts du 1er niveau au départ, deux de plus à chaque niveau. */
export const pagesDuLivre = (niveau: number) => 6 + 2 * (Math.max(1, niveau) - 1);

/** Ce qui change en passant au niveau suivant, pour le dire au joueur. */
export function nouveautesDuNiveau(h: Heros): string[] {
  if (!lanceDesSorts(h)) return [];
  const avant = limites({ ...h, niveau: h.niveau - 1 });
  const apres = limites(h);
  const dit: string[] = [];
  if (apres.mineurs > avant.mineurs) dit.push(`${apres.mineurs - avant.mineurs} sort mineur de plus (${apres.mineurs})`);
  if (apres.prepares > avant.prepares) dit.push(`${apres.prepares - avant.prepares} sort préparé de plus (${apres.prepares})`);
  if (apres.niveauMax > avant.niveauMax) dit.push(`accès aux sorts du niveau ${apres.niveauMax}`);
  if (h.classe === 'magicien') dit.push('2 sorts de plus à copier dans ton grimoire');
  if (CHANGEMENT[h.classe] === 'niveau') dit.push('tu peux remplacer un sort préparé (et un sort mineur)');
  else dit.push('tu peux remplacer un sort mineur');
  return dit;
}

// ---------------------------------------------------------------- lancer un sort

/** Les formules de dés d'un texte : « 8d6 », « 2d8 + 4 ». */
export const RE_FORMULE = /\b(\d+d\d+)(\s*\+\s*\d+)?\b/g;

/**
 * La formule principale d'un sort, ajustée :
 * - lancé avec un emplacement supérieur (« augmentent de 1d6 par niveau d'emplacement au-delà du 3e ») ;
 * - sort mineur, selon le niveau du personnage (« niveaux 5 (2d10), 11 (3d10) et 17 (4d10) ») ;
 * - plus le modificateur d'incantation quand le texte le dit.
 */
export function formuleDuSort(s: Sort, emplacement: number, niveauPerso: number, modIncantation: number): string | undefined {
  const corps = s.texte.join(' ');
  const m = /(\d+)d(\d+)(\s*\+\s*votre modificateur de caractéristique d’incantation)?/.exec(corps);
  if (!m) return undefined;
  let nombre = Number(m[1]);
  let faces = Number(m[2]);
  const sup = s.superieur ?? '';
  if (s.niveau === 0) {
    const t = /niveaux\s*5\s*\((\d*)d(\d+)\),\s*11\s*\((\d*)d(\d+)\)\s*et\s*17\s*\((\d*)d(\d+)\)/.exec(sup);
    if (t) {
      const palier = niveauPerso >= 17 ? 5 : niveauPerso >= 11 ? 3 : niveauPerso >= 5 ? 1 : 0;
      if (palier) {
        nombre = Number(t[palier]) || 1;
        faces = Number(t[palier + 1]);
      }
    }
  } else if (emplacement > s.niveau) {
    const u = /de (\d+)d(\d+) par niveau d’emplacement/.exec(sup);
    if (u && Number(u[2]) === faces) nombre += Number(u[1]) * (emplacement - s.niveau);
  }
  const bonus = m[3] ? modIncantation : 0;
  return `${nombre}d${faces}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`;
}

export const demandeAttaque = (s: Sort) => /attaque de sort/i.test(s.texte.join(' '));
export function sauvegardeDemandee(s: Sort): string | undefined {
  const m = /jet de sauvegarde de (Force|Dextérité|Constitution|Intelligence|Sagesse|Charisme)/.exec(s.texte.join(' '));
  return m?.[1];
}

/** Les niveaux d'emplacement avec lesquels on peut lancer ce sort maintenant. */
export function emplacementsPossibles(h: Heros, s: Sort): { niveau: number; restants: number }[] {
  if (s.niveau === 0) return [];
  const emp = calculer(h).emplacements;
  return emp
    .map((n, i) => ({ niveau: i + 1, restants: n - (h.emplacementsUtilises[i] ?? 0) }))
    .filter((e) => e.niveau >= s.niveau && e.restants > 0);
}

/** Lancer un sort : l'emplacement est dépensé, la concentration prend la place de la précédente. */
export function lancerSort(h: Heros, s: Sort, emplacement: number | 'rituel' | 'mineur'): Heros {
  const utilises = [...h.emplacementsUtilises];
  if (typeof emplacement === 'number') {
    utilises[emplacement - 1] = (utilises[emplacement - 1] ?? 0) + 1;
  }
  const grimoire = { ...h.grimoire, ...(s.concentration ? { concentration: s.id } : {}) };
  return { ...h, emplacementsUtilises: utilises, grimoire };
}

export function finirConcentration(h: Heros): Heros {
  const { concentration: _, ...reste } = h.grimoire;
  return { ...h, grimoire: reste };
}

/** Le DD du jet de Constitution pour garder sa concentration après des dégâts. */
export const ddConcentration = (degats: number) => Math.min(30, Math.max(10, Math.floor(degats / 2)));

export function caracDIncantation(h: Heros) {
  return CLASSES[h.classe]?.caracSorts ?? h.caracSorts;
}
