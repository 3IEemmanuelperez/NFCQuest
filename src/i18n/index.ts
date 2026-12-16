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

export type Langue = 'fr' | 'en' | 'es';

export interface InfoLangue {
  code: Langue;
  /** Son nom, dans sa propre langue. */
  nom: string;
  /** Prête à être choisie dans les Réglages. */
  prete: boolean;
}

export const LANGUES: InfoLangue[] = [
  { code: 'fr', nom: 'Français', prete: true },
  { code: 'en', nom: 'English', prete: false },
  { code: 'es', nom: 'Español', prete: false },
];

export type Dictionnaire = Partial<Record<Cle, string>>;
const DICTIONNAIRES: Record<Langue, Dictionnaire> = { fr, en: {}, es: {} };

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
/** Change la langue des textes (l'app se recharge ensuite pour tout redessiner). */
export function choisirLangue(l: Langue) {
  courante = l;
}

export type Variables = Record<string, string | number>;

/** « Bonjour {nom} » + { nom: 'Mira' } → « Bonjour Mira ». */
function remplir(modele: string, v?: Variables): string {
  if (!v) return modele;
  return modele.replace(/\{(\w+)\}/g, (tout, k: string) => (k in v ? String(v[k]) : tout));
}

/** Le texte d'une clé, dans la langue courante (le français s'il manque). */
export function t(cle: Cle, v?: Variables): string {
  // Une clé inconnue s'affiche telle quelle : visible à l'écran, mais jamais de plantage.
  return remplir(DICTIONNAIRES[courante][cle] ?? (fr as Record<string, string>)[cle] ?? cle, v);
}

/**
 * Le pluriel : la clé « x » a ses formes « x.un » et « x.plusieurs » (le japonais n'aurait que « x.plusieurs »).
 * En français, 0 et 1 sont au singulier ; en anglais et en espagnol, seul 1 l'est.
 */
export function tp(cle: string, n: number, v?: Variables): string {
  const un = courante === 'fr' ? n < 2 : n === 1;
  const k = `${cle}.${un ? 'un' : 'plusieurs'}` as Cle;
  return t(k, { n, ...v });
}

/** Pour les tests : les clés qu'une langue n'a pas encore traduites. */
export function manquantes(l: Langue): Cle[] {
  return (Object.keys(fr) as Cle[]).filter((k) => !(k in DICTIONNAIRES[l]));
}

/** Pour les tests : les clés d'une langue qui n'existent pas en français (fautes de frappe). */
export function orphelines(l: Langue): string[] {
  return Object.keys(DICTIONNAIRES[l]).filter((k) => !(k in fr));
}
