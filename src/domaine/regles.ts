// Les règles du SRD 5.2.1 (le PHB et le DMG dans la poche) : chapitres, sections, objets magiques,
// et le glossaire dont les termes sont touchables partout dans l'app. Données : data/regles.json et
// data/glossaire.json (scripts/extraire_regles.py), chargées à la demande.
import type { BaseQuete } from "../donnees/base";
import { t } from "../i18n";

export type Bloc =
  { t: "p" | "n" | "li" | "ol" | "h"; x: string } | { t: "tab"; l: string[][] };

export interface Section {
  id: string;
  titre: string;
  niveau: 2 | 3 | 4;
  blocs: Bloc[];
}

export interface Chapitre {
  id: string;
  titre: string;
  intro: Bloc[];
  sections: Section[];
}

export interface ObjetMagique {
  id: string;
  nom: string;
  sousTitre: string;
  blocs: Bloc[];
  /** Un objet né avec Questaria (le carnet…), pas du SRD. */
  questaria?: boolean;
  /** 5.5 : l'univers d'un objet venu d'un livre ajouté (absent : le SRD). */
  universId?: string;
}

export interface Regles {
  chapitres: Chapitre[];
  objets: ObjetMagique[];
}

export interface TermeGlossaire {
  id: string;
  terme: string;
  motif?: string;
  blocs: Bloc[];
}

let cacheRegles: Promise<Regles> | undefined;
export function chargerRegles(): Promise<Regles> {
  // Les objets propres à Questaria rejoignent ceux du SRD, rangés par ordre alphabétique.
  cacheRegles ??= Promise.all([
    import("../../data/regles.json"),
    import("../../data/objets-questaria.json"),
  ]).then(([m, q]) => {
    const r = m.default as unknown as Regles;
    const propres = (q.default as unknown as { objets: ObjetMagique[] }).objets;
    const objets = [...r.objets, ...propres].sort((a, b) =>
      a.nom.localeCompare(b.nom, "fr"),
    );
    return { ...r, objets };
  });
  return cacheRegles;
}

let cacheGlossaire: Promise<TermeGlossaire[]> | undefined;
export function chargerGlossaire(): Promise<TermeGlossaire[]> {
  cacheGlossaire ??= import("../../data/glossaire.json").then(
    (m) => m.default as unknown as TermeGlossaire[],
  );
  return cacheGlossaire;
}

/** Le nom d'un terme sans sa catégorie : « Agrippé [État] » → « Agrippé ». */
export const nomDuTerme = (terme: string) => terme.replace(/\s*\[.*\]$/, "");

// ---------------------------------------------------------------- les sous-sections d'une section

/** Une section et tout ce qui lui appartient (les sections plus fines qui la suivent). */
export function sousSections(c: Chapitre, id: string): Section[] {
  const i = c.sections.findIndex((s) => s.id === id);
  if (i < 0) return [];
  const niveau = c.sections[i]!.niveau;
  const out: Section[] = [];
  for (
    let k = i + 1;
    k < c.sections.length && c.sections[k]!.niveau > niveau;
    k++
  )
    out.push(c.sections[k]!);
  return out;
}

/** Retrouver une section (ou un objet magique) par son id. */
export function trouver(
  r: Regles,
  id: string,
):
  | { chapitre: Chapitre; section: Section }
  | { objet: ObjetMagique }
  | undefined {
  for (const c of r.chapitres) {
    const s = c.sections.find((x) => x.id === id);
    if (s) return { chapitre: c, section: s };
  }
  const o = r.objets.find((x) => x.id === id);
  return o ? { objet: o } : undefined;
}

// ---------------------------------------------------------------- recherche plein texte

export const normaliser = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[*_]/g, "")
    .replace(/[’']/g, "'")
    .toLowerCase();

const texteDe = (blocs: Bloc[]) =>
  blocs
    .map((b) => (b.t === "tab" ? b.l.map((r) => r.join(" ")).join(" ") : b.x))
    .join(" ");

export interface Trouvaille {
  id: string;
  titre: string;
  lieu: string; // le chapitre, ou « Objet magique · rareté »
  extrait: string;
  rang: number;
}

/** Tous les mots cherchés, n'importe où : les titres d'abord, puis le texte. */
export function chercherRegles(
  r: Regles,
  requete: string,
  max = 40,
): Trouvaille[] {
  const mots = normaliser(requete)
    .split(/\s+/)
    .filter((m) => m.length >= 2);
  if (!mots.length) return [];
  const resultats: Trouvaille[] = [];
  const examiner = (id: string, titre: string, lieu: string, blocs: Bloc[]) => {
    const t = normaliser(titre);
    const brut = texteDe(blocs);
    const corps = normaliser(brut);
    if (!mots.every((m) => t.includes(m) || corps.includes(m))) return;
    const rang = mots.every((m) => t.includes(m))
      ? t.startsWith(mots[0]!)
        ? 0
        : 1
      : 2;
    const pos = Math.max(0, corps.indexOf(mots[0]!));
    const debut = Math.max(0, pos - 40);
    const extrait =
      (debut > 0 ? "…" : "") +
      brut.replace(/[*_]/g, "").slice(debut, debut + 140) +
      "…";
    resultats.push({ id, titre, lieu, extrait, rang });
  };
  for (const c of r.chapitres)
    for (const s of c.sections) examiner(s.id, s.titre, c.titre, s.blocs);
  for (const o of r.objets)
    examiner(o.id, o.nom, `${t('regles.objetMagique')} · ${o.sousTitre}`, o.blocs);
  return resultats
    .sort((a, b) => a.rang - b.rang || a.titre.localeCompare(b.titre, "fr"))
    .slice(0, max);
}

// ---------------------------------------------------------------- les termes touchables

export interface Lien {
  debut: number;
  fin: number;
  id: string;
}

let motifCache: { re: RegExp; ids: string[] } | undefined;

/** Un seul motif pour tous les termes touchables, les plus longs d'abord (« Repos long » avant « Repos »). */
export function motifGlossaire(g: TermeGlossaire[]): {
  re: RegExp;
  ids: string[];
} {
  if (motifCache) return motifCache;
  const termes = g
    .filter((t) => t.motif)
    .sort((a, b) => b.motif!.length - a.motif!.length);
  const re = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${termes.map((t) => `(${t.motif})`).join("|")})(?![\\p{L}\\p{N}])`,
    "gu",
  );
  motifCache = { re, ids: termes.map((t) => t.id) };
  return motifCache;
}

/** Où sont les termes du glossaire dans un texte. */
export function liensGlossaire(texte: string, g: TermeGlossaire[]): Lien[] {
  const { re, ids } = motifGlossaire(g);
  const out: Lien[] = [];
  for (const m of texte.matchAll(re)) {
    const k = m.slice(1).findIndex((x) => x !== undefined);
    if (k >= 0)
      out.push({ debut: m.index!, fin: m.index! + m[0].length, id: ids[k]! });
  }
  return out;
}

// ---------------------------------------------------------------- marque-pages (dans la sauvegarde)

export async function lireMarquePages(db: BaseQuete): Promise<string[]> {
  const v = (await db.meta.get("marquePages"))?.valeur;
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
}

export async function basculerMarquePage(
  db: BaseQuete,
  id: string,
): Promise<string[]> {
  const avant = await lireMarquePages(db);
  const apres = avant.includes(id)
    ? avant.filter((x) => x !== id)
    : [...avant, id];
  await db.meta.put({ cle: "marquePages", valeur: apres });
  return apres;
}
