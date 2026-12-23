// 5.10 : les langues de Questaria.
//
// L'architecture, en quatre couches :
//  1. Les textes de l'interface : des clés (« reglages.titre ») et un dictionnaire par langue.
//     Le français (fr.ts) est la référence : toute clé y existe ; une autre langue peut n'en
//     avoir qu'une partie, le reste retombe sur le français (jamais d'écran vide).
//  2. Les données de jeu (data/*.json) : une version par langue, data/en/…, data/es/…,
//     tirées du SRD 5.2.1 officiel de chaque langue, avec les mêmes identifiants.
//  3. Le moteur qui lit les fiches (dés cliquables, résumés du journal) : des motifs par langue.
//  4. Les unités : mètres et kilomètres en français et en espagnol, pieds et miles en anglais.
//
// Ce que le joueur écrit (univers, journal, notes) reste dans sa langue : rien ne se traduit.
import { fr, type Cle } from './fr';
import { en } from './en';
import { es } from './es';
import { ja } from './ja';

export type { Cle };
export type Langue = 'fr' | 'en' | 'es' | 'ja';
/** 6.48 : les langues qui ont leurs données de jeu (le SRD officiel) ; le japonais lit le SRD anglais. */
export type LangueDonnees = 'fr' | 'en' | 'es';

export interface InfoLangue {
  code: Langue;
  /** Son nom, dans sa propre langue. */
  nom: string;
  /** Prête à être choisie dans les Réglages. */
  prete: boolean;
}

export const LANGUES: InfoLangue[] = [
  { code: 'fr', nom: 'Français', prete: true },
  { code: 'en', nom: 'English', prete: true },
  { code: 'es', nom: 'Español', prete: true },
  { code: 'ja', nom: '日本語', prete: true },
];

export type Dictionnaire = Partial<Record<Cle, string>>;
const DICTIONNAIRES: Record<Langue, Dictionnaire> = { fr, en, es, ja };

/** La langue du téléphone, si Questaria la parle ; le français sinon. */
export function langueDuTelephone(langues: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language]): Langue {
  for (const l of langues) {
    const code = l.slice(0, 2).toLowerCase();
    const info = LANGUES.find((x) => x.code === code && x.prete);
    if (info) return info.code;
  }
  return 'fr';
}

let courante: Langue = 'fr';
export const langue = () => courante;
/** 6.48 : la langue des fiches du SRD : celle de l'app, sauf le japonais (pas de SRD japonais : on lit l'anglais). */
export const langueSrd = (): LangueDonnees => (courante === 'ja' ? 'en' : courante);
/** Change la langue des textes (l'app se recharge ensuite pour tout redessiner). */
export function choisirLangue(l: Langue) {
  courante = l;
}

export type Variables = Record<string, string | number>;

// 6.13 : les corrections du relecteur, posées par-dessus le dictionnaire de la langue courante.
let surcouche: Record<string, string> = {};
/** Les corrections de la langue courante (voir domaine/lexique.ts). */
export function poserSurcouche(m: Record<string, string>) {
  surcouche = m;
}
/** Le texte d'origine d'une clé, sans les corrections (pour l'éditeur du lexique). */
export function texteOriginal(cle: string, l: Langue = courante): string | undefined {
  return (DICTIONNAIRES[l] as Record<string, string>)[cle] ?? (fr as Record<string, string>)[cle];
}
/** Toutes les clés de l'interface, dans l'ordre du dictionnaire français. */
export const toutesLesCles = (): string[] => Object.keys(fr);

/** « Bonjour {nom} » + { nom: 'Mira' } → « Bonjour Mira ». */
function remplir(modele: string, v?: Variables): string {
  if (!v) return modele;
  return modele.replace(/\{(\w+)\}/g, (tout, k: string) => (k in v ? String(v[k]) : tout));
}

/** Le texte d'une clé, dans la langue courante (le français s'il manque). */
export function t(cle: Cle, v?: Variables): string {
  // Une clé inconnue s'affiche telle quelle : visible à l'écran, mais jamais de plantage.
  return remplir(surcouche[cle] ?? DICTIONNAIRES[courante][cle] ?? (fr as Record<string, string>)[cle] ?? cle, v);
}

/**
 * Le pluriel : la clé « x » a ses formes « x.un » et « x.plusieurs » (le japonais n'aurait que « x.plusieurs »).
 * En français, 0 et 1 sont au singulier ; en anglais et en espagnol, seul 1 l'est (en japonais, les deux formes
 * sont les mêmes).
 */
export function tp(cle: string, n: number, v?: Variables): string {
  const un = courante === 'fr' ? n < 2 : n === 1;
  const k = `${cle}.${un ? 'un' : 'plusieurs'}` as Cle;
  return t(k, { n, ...v });
}

/** La locale des dates et des nombres (« 16 décembre 2026 », « December 16, 2026 »). */
export const locale = (): string => ({ fr: 'fr-FR', en: 'en-US', es: 'es-ES', ja: 'ja-JP' })[courante];

/**
 * Une table de libellés (les moments de la journée, les noms des badges…) qui se traduit à la lecture :
 * ces tables sont créées au chargement des modules, avant que la langue soit choisie.
 */
export function table<K extends string>(cles: Record<K, Cle>): Record<K, string> {
  return new Proxy(cles as unknown as Record<K, string>, {
    get: (cibles, k) => (typeof k === 'string' && k in cibles ? t((cibles as Record<string, Cle>)[k]!) : undefined),
  });
}

/**
 * Une liste de choix dont le nom se traduit à la lecture : `[{ id, cle, … }]` devient `[{ id, nom, … }]`,
 * le nom étant lu dans la langue courante à chaque fois.
 */
export function nommes<T extends { cle: Cle }>(liste: T[]): (Omit<T, 'cle'> & { readonly nom: string })[] {
  return liste.map(({ cle, ...reste }) =>
    Object.defineProperty({ ...reste }, 'nom', { get: () => t(cle), enumerable: true }),
  ) as (Omit<T, 'cle'> & { readonly nom: string })[];
}

/**
 * Le libellé français d'un texte affiché dans la langue courante (« Back » → « Retour ») : pour les tables
 * rangées par libellé français, comme les icônes posées d'office sur les boutons courants.
 */
export function enFrancais(texte: string): string {
  if (courante === 'fr') return texte;
  const d = DICTIONNAIRES[courante] as Record<string, string>;
  const cle = Object.keys(surcouche).find((k) => surcouche[k] === texte) ?? Object.keys(d).find((k) => d[k] === texte);
  return cle ? (fr as Record<string, string>)[cle]! : texte;
}

/** Le texte d'une clé dans chaque langue : pour reconnaître un résumé du journal écrit dans une autre langue. */
export function dansToutes(cle: Cle): string[] {
  const toutes = (['fr', 'en', 'es', 'ja'] as Langue[]).map((l) => DICTIONNAIRES[l][cle] ?? (fr as Record<string, string>)[cle] ?? cle);
  // 6.13 : un résumé écrit avec une phrase corrigée se reconnaît aussi.
  return surcouche[cle] ? [...toutes, surcouche[cle]] : toutes;
}

/**
 * Un objet relu à chaque accès : `vivant(() => x)` se comporte comme x, mais x est recalculé à chaque lecture.
 * Pour une table de données gardée dans une constante de module, alors que la langue n'est choisie qu'ensuite.
 */
export function vivant<T extends object>(f: () => T): T {
  return new Proxy(f(), {
    get: (_c, k) => Reflect.get(f(), k),
    has: (_c, k) => Reflect.has(f(), k),
    ownKeys: () => Reflect.ownKeys(f()),
    getOwnPropertyDescriptor: (_c, k) => {
      const d = Reflect.getOwnPropertyDescriptor(f(), k);
      return d ? { ...d, configurable: true } : undefined;
    },
  });
}

/**
 * Un contenu de Questaria écrit dans chaque langue (data/x.json, data/en/x.json, data/es/x.json), de même forme :
 * on lit toujours celui de la langue courante. Les clés, les nombres et les codes sont les mêmes partout.
 * 6.48 : sans version japonaise, le japonais lit l'anglais.
 */
export function selonLangue<T extends object>(fr: T, en: unknown, es: unknown, ja?: unknown): T {
  const versions: Record<Langue, T> = { fr, en: en as T, es: es as T, ja: (ja ?? en) as T };
  return vivant(() => versions[courante]);
}

/** Pour les tests : les clés qu'une langue n'a pas encore traduites. */
export function manquantes(l: Langue): Cle[] {
  return (Object.keys(fr) as Cle[]).filter((k) => !(k in DICTIONNAIRES[l]));
}

/** Pour les tests : les clés d'une langue qui n'existent pas en français (fautes de frappe). */
export function orphelines(l: Langue): string[] {
  return Object.keys(DICTIONNAIRES[l]).filter((k) => !(k in fr));
}
