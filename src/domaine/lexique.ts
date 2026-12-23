// 6.13 : les lexiques éditables. En mode relecteur, chacun peut corriger les phrases de l'interface
// et les termes du glossaire, dans la langue de l'app. On ne touche jamais au texte d'origine : les
// corrections forment une couche posée par-dessus, gardée sur l'appareil (et dans la sauvegarde),
// qu'on peut retirer phrase par phrase ou d'un coup.
import { langue, poserSurcouche, type Langue } from '../i18n';
import type { Bloc, Regles, TermeGlossaire } from './regles';

/** Par langue : clé → texte corrigé. Les clés du glossaire sont « glossaire:<id>:terme » ou « glossaire:<id>:<n° de bloc> ». */
export type Corrections = Partial<Record<Langue, Record<string, string>>>;

const CLE_STOCKAGE = 'nfcquest.lexique';
/** Une phrase corrigée reste une phrase : pas un roman. */
export const LONGUEUR_CORRECTION = 2000;

let cache: Corrections | undefined;
let version = 0;
const abonnes = new Set<() => void>();

function stockage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Ne garde que des chaînes, rangées par langue connue. */
export function nettoyer(x: unknown): Corrections {
  const out: Corrections = {};
  if (!x || typeof x !== 'object') return out;
  for (const l of ['fr', 'en', 'es', 'ja'] as Langue[]) {
    const m = (x as Record<string, unknown>)[l];
    if (!m || typeof m !== 'object') continue;
    const propre: Record<string, string> = {};
    for (const [k, v] of Object.entries(m as Record<string, unknown>))
      if (typeof v === 'string' && v.trim() && k.length < 200) propre[k] = v.slice(0, LONGUEUR_CORRECTION);
    if (Object.keys(propre).length) out[l] = propre;
  }
  return out;
}

export function lireLexique(): Corrections {
  if (cache) return cache;
  try {
    cache = nettoyer(JSON.parse(stockage()?.getItem(CLE_STOCKAGE) ?? '{}'));
  } catch {
    cache = {};
  }
  return cache;
}

/** Pose les corrections de la langue courante sur l'interface. À l'ouverture, puis après chaque correction. */
export function appliquerLexique() {
  poserSurcouche({ ...(lireLexique()[langue()] ?? {}) });
}

/** Remplace toutes les corrections (import d'une sauvegarde, effacement). */
export function ecrireLexique(c: Corrections) {
  cache = nettoyer(c);
  try {
    const s = stockage();
    if (Object.keys(cache).length) s?.setItem(CLE_STOCKAGE, JSON.stringify(cache));
    else s?.removeItem(CLE_STOCKAGE);
  } catch {
    /* rien : la correction vit au moins jusqu'à la fermeture */
  }
  version++;
  appliquerLexique();
  abonnes.forEach((f) => f());
}

export const versionLexique = () => version;
export function abonnerLexique(f: () => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}

/** Les variables d'une phrase ({nom}, {n}…), triées : elles doivent survivre à la correction. */
export const variablesDe = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

export type Verdict = 'ok' | 'vide' | 'variables';
export function verifier(original: string, texte: string): Verdict {
  if (!texte.trim()) return 'vide';
  return variablesDe(original).join('|') === variablesDe(texte).join('|') ? 'ok' : 'variables';
}

/** Corrige une phrase. Revenir au texte d'origine efface la correction. */
export function corriger(cle: string, original: string, texte: string, l: Langue = langue()): Verdict {
  const v = verifier(original, texte);
  if (v !== 'ok') return v;
  const c = structuredClone(lireLexique());
  const m = { ...(c[l] ?? {}) };
  if (texte === original) delete m[cle];
  else m[cle] = texte.slice(0, LONGUEUR_CORRECTION);
  c[l] = m;
  ecrireLexique(c);
  return 'ok';
}

export function retablir(cle: string, l: Langue = langue()) {
  const c = structuredClone(lireLexique());
  if (!c[l]?.[cle]) return;
  delete c[l]![cle];
  ecrireLexique(c);
}

export function retablirTout(l: Langue = langue()) {
  const c = structuredClone(lireLexique());
  delete c[l];
  ecrireLexique(c);
}

export const nombreDeCorrections = (l: Langue = langue()) => Object.keys(lireLexique()[l] ?? {}).length;

// ---------------------------------------------------------------- le glossaire

export const cleGlossaire = (id: string, part: 'terme' | number) => `glossaire:${id}:${part}`;

/** Les blocs d'un terme qu'on corrige : tout ce qui est du texte (les tableaux restent tels quels). */
export const blocCorrigeable = (b: Bloc): b is Extract<Bloc, { x: string }> => 'x' in b;

function corrigerBlocs(id: string, blocs: Bloc[], m: Record<string, string>): Bloc[] {
  let change = false;
  const out = blocs.map((b, i) => {
    const x = m[cleGlossaire(id, i)];
    if (x === undefined || !blocCorrigeable(b)) return b;
    change = true;
    return { ...b, x };
  });
  return change ? out : blocs;
}

/** Le glossaire avec les corrections de la langue (même tableau s'il n'y en a aucune). */
export function corrigerGlossaire(g: TermeGlossaire[], m: Record<string, string> | undefined): TermeGlossaire[] {
  if (!m || !Object.keys(m).some((k) => k.startsWith('glossaire:'))) return g;
  return g.map((t) => {
    const terme = m[cleGlossaire(t.id, 'terme')];
    const blocs = corrigerBlocs(t.id, t.blocs, m);
    return terme === undefined && blocs === t.blocs ? t : { ...t, terme: terme ?? t.terme, blocs };
  });
}

/** Les règles : la section du glossaire porte le même identifiant que le terme, et suit sa correction. */
export function corrigerRegles(r: Regles, m: Record<string, string> | undefined): Regles {
  if (!m || !Object.keys(m).some((k) => k.startsWith('glossaire:'))) return r;
  return {
    ...r,
    chapitres: r.chapitres.map((c) => ({
      ...c,
      sections: c.sections.map((s) => {
        const titre = m[cleGlossaire(s.id, 'terme')];
        const blocs = corrigerBlocs(s.id, s.blocs, m);
        return titre === undefined && blocs === s.blocs ? s : { ...s, titre: titre ?? s.titre, blocs };
      }),
    })),
  };
}
