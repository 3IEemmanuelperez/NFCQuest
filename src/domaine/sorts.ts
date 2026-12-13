// Les sorts du SRD 5.2.1 et les règles d'incantation des classes (D&D 2024).
import tables from '../../data/classes.json';
import effetsJson from '../../data/sorts-effets.json';
import profilsJson from '../../data/sorts-profils.json';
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
  /** Les sorts créés par le joueur : leur univers (« Dragons »…) et leurs dés, saisis à la main. */
  universId?: string;
  effet?: EffetSaisi;
  /** Le profil de jeu de la créature que le sort fait venir (monture, esprit, objet animé…). */
  profil?: ProfilSort;
}

/** Un profil de jeu, tel que le SRD l'imprime à la fin de certains sorts : ses valeurs dépendent du niveau du sort. */
export interface ProfilSort {
  nom: string;
  /** Les mots du texte du sort qui ouvrent le profil (« monture d’outre-monde »). */
  lien: string;
  type: string;
  ca: string;
  pv: string;
  vitesse: string;
  /** valeur, modificateur, jet de sauvegarde */
  caracs: Record<'for' | 'dex' | 'con' | 'int' | 'sag' | 'cha', [number, number, number]>;
  details: [string, string][];
  sections: [string, [string, string][]][];
}

type ProfilBrut = ProfilSort & { debut: string };
const PROFILS = (profilsJson as unknown as { profils: Record<string, ProfilBrut> }).profils;

/**
 * L'extraction du SRD a collé quelques profils de jeu à la fin du paragraphe « Emplacement de niveau supérieur ».
 * On les détache ici, d'après une table recopiée à la main (data/sorts-profils.json).
 */
export function avecProfil(s: Sort): Sort {
  const p = PROFILS[s.id];
  if (!p) return s;
  const { debut, ...profil } = p;
  const i = s.superieur?.indexOf(debut) ?? -1;
  const superieur = i > 0 ? s.superieur!.slice(0, i).trim() : s.superieur;
  return { ...s, ...(superieur ? { superieur } : {}), profil };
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
    const sorts = d.sorts.map(avecProfil);
    return { sorts, parId: new Map(sorts.map((s) => [s.id, s])), attribution: d._attribution };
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

/**
 * Ce que le grimoire du Magicien peut contenir (SRD 5.2.1) : six sorts du 1er niveau au départ ;
 * à chaque niveau gagné, deux sorts d'un niveau pour lequel il a des emplacements à ce moment-là.
 * Renvoie, pour chaque niveau de sort k, combien de sorts de niveau k ou plus le livre peut avoir.
 */
export function plafondsDuLivre(h: Heros): number[] {
  const plafonds: number[] = []; // un « choix » par sort, avec le niveau maximal permis
  for (let i = 0; i < 6; i++) plafonds.push(1);
  for (let n = 2; n <= Math.max(1, h.niveau); n++) {
    const max = limites({ ...h, niveau: n }).niveauMax;
    plafonds.push(max, max);
  }
  return Array.from({ length: 10 }, (_, k) => plafonds.filter((p) => p >= k).length);
}

/** Peut-on ajouter ce sort au grimoire sans dépasser ce que la règle permet ? */
export function peutCopier(h: Heros, s: Sort, livre: Sort[]): boolean {
  const plafonds = plafondsDuLivre(h);
  for (let k = 1; k <= s.niveau; k++) {
    if (livre.filter((x) => x.niveau >= k).length + 1 > plafonds[k]!) return false;
  }
  return true;
}

/** « 6 sorts du 1er niveau ou plus, 4 du 2e ou plus, 2 du 3e » : la règle du grimoire, en clair. */
export function regleDuLivre(h: Heros): string {
  const p = plafondsDuLivre(h);
  const morceaux = [];
  for (let k = 2; k <= 9 && p[k]! > 0; k++) morceaux.push(`${p[k]} au plus du niveau ${k} ou plus`);
  return `${p[1]} sorts en tout${morceaux.length ? `, dont ${morceaux.join(', ')}` : ', tous du 1er niveau'}.`;
}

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

/** Une ligne de dés d'un sort : « 8d6 feu, +1d6 par niveau d'emplacement au-delà ». */
export interface LigneEffet {
  des: string;
  bonus: number;
  type: string;
  parNiveau: string;
}

export interface EffetSaisi {
  lignes: LigneEffet[];
  fois?: number;
  foisParNiveau?: number;
  foisPaliers?: number[];
  paliers?: boolean;
  soins?: boolean;
  /**
   * Le modificateur ajouté à la première ligne : `true`, celui d'incantation ; `'arme'` (5.3.0),
   * le meilleur de Force ou de Dextérité, pour les sorts qui se manient comme une arme.
   */
  mod?: boolean | 'arme';
  /** 5.3.0 : les dés « par niveau » ne s'ajoutent que tous les `pas` niveaux d'emplacement (« tous les deux niveaux »). */
  pas?: number;
}
const EFFETS = effetsJson as Record<string, EffetSaisi>;

/** Les dés d'un sort : ceux saisis par le joueur, sinon ceux de la table du SRD. */
export const effetBrut = (s: Sort): EffetSaisi | undefined => s.effet ?? EFFETS[s.id];

export interface EffetSort {
  /** Les lignes d'un lancer, répétées autant de fois qu'il y a de traits ou de rayons. */
  lignes: { formule: string; type: string }[];
  fois: number;
  soins: boolean;
  /** « 3 × (1d4 + 1) force », « 10d6 feu », « 4d8 + 3 soins » */
  libelle: string;
}

const palier = (niveauPerso: number) => (niveauPerso >= 17 ? 3 : niveauPerso >= 11 ? 2 : niveauPerso >= 5 ? 1 : 0);

/**
 * Ce que fait un sort aux PV, d'après une table écrite à la main (data/sorts-effets.json) :
 * emplacement supérieur (dés ou traits en plus), sort mineur selon le niveau du personnage,
 * modificateur d'incantation quand le texte le dit. Les sorts absents de la table n'ont pas de bouton :
 * les dés de leur texte restent à lancer d'un toucher.
 */
export function effetDuSort(
  s: Sort,
  emplacement: number,
  niveauPerso: number,
  modIncantation: number,
  modArme = 0,
): EffetSort | undefined {
  const e = effetBrut(s);
  if (!e || !e.lignes.length || e.lignes.some((l) => !/^\d+d\d+$/.test(l.des))) return undefined;
  const au = Math.floor(Math.max(0, emplacement - s.niveau) / Math.max(1, e.pas ?? 1));
  const p = palier(niveauPerso);
  const lignes = e.lignes.map((l, i) => {
    const [, n, f] = /(\d+)d(\d+)/.exec(l.des)!;
    let nombre = Number(n);
    if (e.paliers) nombre += p;
    const plus = /(\d+)d(\d+)/.exec(l.parNiveau);
    if (plus && au) nombre += Number(plus[1]) * au;
    const bonus = l.bonus + (i === 0 ? (e.mod === 'arme' ? modArme : e.mod ? modIncantation : 0) : 0);
    return {
      formule: `${nombre}d${f}${bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''}`,
      type: e.soins ? 'soins' : l.type,
    };
  });
  const fois = e.foisPaliers ? e.foisPaliers[p]! : (e.fois ?? 1) + (e.foisParNiveau ?? 0) * au;
  const un = lignes.map((l) => `${l.formule} ${l.type}`.trim()).join(' + ');
  return {
    lignes,
    fois,
    soins: Boolean(e.soins),
    libelle: fois > 1 ? `${fois} × (${un})` : un,
  };
}

/** Le modificateur d'un sort qui se manie comme une arme : le meilleur de Force ou de Dextérité. */
export const modArmeDe = (mod: Record<'for' | 'dex', number>) => Math.max(mod.for, mod.dex);

/** Un sort qui se manie comme une arme (Arme psychique) : on attaque avec la maîtrise et ce modificateur. */
export const sortArme = (s: Sort) => effetBrut(s)?.mod === 'arme';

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
