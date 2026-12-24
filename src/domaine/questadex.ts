// Le Questadex (4.0) : la collection de Questaria, notre Pokédex à nous. Au cœur, les créatures,
// numérotées univers par univers (N° 001…), vues (en photo) ou encore en silhouette. Autour, un
// album par famille : héros, PNJ, lieux, objets magiques, haltes et événements, donjons,
// aventures, quêtes. Chacun le remplit à sa façon, quand il veut.
import { listerVehicules } from './vehicules';
import type { BaseQuete } from '../donnees/base';
import { categorieCreature, nomTypeCreature, type Bestiaire, type Categorie } from './bestiaire';
import { libelleFp, type Fp } from './combat';
import { nomClasse, nomEspece } from './heros';
import { cleObjet, FAMILLES, toutesLesImages, type Famille } from './images';
import { nomTypeLieu } from './lieux';
import { chargerRegles } from './regles';
import type { Figure } from './songe';
import { SRD, universDe, type Univers } from './univers';
import { cleNom } from './lieux';
import { locale, t } from '../i18n';

/** Une photo du Questadex, avec ce qu'il faut pour sa légende. */
export interface Photo extends Figure {
  /** La seconde ligne : « FP 5 · Fiélon (diable) », « Elfe · Magicienne niveau 3 », « ruines »… */
  detail: string;
  /** Pour les créatures : le nom de leur univers (vide pour le SRD). */
  universNom?: string;
}

/** Une créature du Questadex : son numéro dans son univers, vue ou non. */
export interface Entree {
  n: number;
  id: string;
  nom: string;
  universId: string;
  categorie: Categorie;
  vue: boolean;
}

/** Les créatures, numérotées univers par univers (dans l'ordre alphabétique), vues ou non. */
export function numeroter(b: Pick<Bestiaire, 'creatures'>, vues: Set<string>): Map<string, Entree[]> {
  const parUnivers = new Map<string, Entree[]>();
  const tri = [...b.creatures].sort((a, c) => cleNom(a.nom).localeCompare(cleNom(c.nom)));
  for (const c of tri) {
    const u = universDe(c);
    const l = parUnivers.get(u) ?? [];
    l.push({ n: l.length + 1, id: c.id, nom: c.nom, universId: u, categorie: categorieCreature(c), vue: vues.has(c.id) });
    parUnivers.set(u, l);
  }
  return parUnivers;
}

/** « N° 007 » */
export const numero = (n: number) => t('questadex.numero', { n: String(n).padStart(3, '0') });

/** Combien de vues sur combien : en tout, puis par catégorie. */
export function compter(l: Entree[]): { vues: number; total: number; parCategorie: Record<Categorie, { vues: number; total: number }> } {
  const parCategorie = {
    commun: { vues: 0, total: 0 },
    'peu-commun': { vues: 0, total: 0 },
    rare: { vues: 0, total: 0 },
    'tres-rare': { vues: 0, total: 0 },
    legendaire: { vues: 0, total: 0 },
  };
  for (const e of l) {
    parCategorie[e.categorie].total++;
    if (e.vue) parCategorie[e.categorie].vues++;
  }
  return { vues: l.filter((e) => e.vue).length, total: l.length, parCategorie };
}

/**
 * Toutes les photos, famille par famille, avec leur nom et leur légende. Une photo dont la fiche a
 * disparu (un héros effacé…) n'est pas montrée.
 */
export async function chargerPhotos(db: BaseQuete, b: Bestiaire & { univers: Univers[] }): Promise<Photo[]> {
  const imgs = await toutesLesImages(db);
  const nomsUnivers = new Map(b.univers.map((u) => [u.id, u.nom]));
  const l: Photo[] = [];
  const pousser = (famille: Famille, cibleId: string, nom: string, detail: string, extra: Partial<Photo> = {}) =>
    l.push({ famille, cibleId, nom: nom || t('questadex.sansNom'), detail, ...extra });

  for (const id of imgs.creature) {
    const c = b.parId.get(id);
    if (!c) continue;
    const u = universDe(c);
    const universNom = u === SRD.id ? '' : (nomsUnivers.get(u) ?? '');
    pousser('creature', id, c.nom, `${t('questadex.fp', { fp: libelleFp(c.fp as Fp) })} · ${nomTypeCreature(c.type)}${universNom ? ` · ${universNom}` : ''}`, {
      universId: u,
      categorie: categorieCreature(c),
      universNom,
    });
  }
  const lire = async <T extends { id: string }>(f: Famille, table: { bulkGet: (k: string[]) => Promise<(T | undefined)[]> }, fiche: (x: T) => [string, string]) => {
    const ids = [...imgs[f]];
    if (!ids.length) return;
    for (const x of await table.bulkGet(ids)) if (x) pousser(f, x.id, ...fiche(x));
  };
  await lire('heros', db.heros, (h) => [h.nom, [nomEspece(h.espece, h.genre), t('questadex.classeNiveau', { classe: nomClasse(h), n: h.niveau })].filter(Boolean).join(' · ')]);
  await lire('pnj', db.pnjs, (p) => [p.nom, p.role || t('questadex.pnj')]);
  await lire('lieu', db.lieux, (x) => [x.nom, nomTypeLieu(x.type)]);
  await lire('moment', db.entrees, (e) => [e.resume, new Date(e.creeLe).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })]);
  // 6.41 : les photos du voyage.
  await lire('voyage', db.entrees, (e) => [e.resume, new Date(e.creeLe).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' })]);
  await lire('donjon', db.donjons, (d) => [d.nom, t('questadex.donjon')]);
  await lire('aventure', db.aventures, (a) => [a.titre || t('questadex.aventure'), a.auteur ? t('questadex.de', { auteur: a.auteur }) : t('questadex.aventure')]);
  await lire('quete', db.quetes, (q) => [q.titre, t('questadex.quete')]);
  // 6.69 : les véhicules du Garage (ceux d'origine compris).
  if (imgs.vehicule.size) {
    const tous = new Map((await listerVehicules(db)).map((v) => [v.id, v]));
    for (const id of imgs.vehicule) {
      const v = tous.get(id);
      if (v) pousser('vehicule', id, v.nom, t(`vehicule.famille.${v.famille}`));
    }
  }
  // Les objets magiques se reconnaissent à leur nom : celui des Règles, ou celui de l'Inventaire.
  if (imgs.objet.size) {
    const noms = new Map<string, string>();
    // 5.32 : un objet traduit garde la photo prise sous son nom français.
    for (const o of (await chargerRegles()).objets) noms.set(cleObjet(o.nomFr ?? o.nom), o.nom);
    for (const o of await db.objets.toArray()) if (!noms.has(cleObjet(o.nom))) noms.set(cleObjet(o.nom), o.nom);
    for (const k of imgs.objet) if (noms.has(k)) pousser('objet', k, noms.get(k)!, t('questadex.objet'));
  }
  return l;
}

/** Combien de photos dans chaque famille. */
export function parFamille(photos: Photo[]): Record<Famille, Photo[]> {
  const r = Object.fromEntries(FAMILLES.map((x) => [x.f, [] as Photo[]])) as Record<Famille, Photo[]>;
  for (const p of photos) r[p.famille].push(p);
  for (const f of FAMILLES) r[f.f].sort((a, b) => cleNom(a.nom).localeCompare(cleNom(b.nom)));
  return r;
}
