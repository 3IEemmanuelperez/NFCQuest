// Le Songe (3.4) : l'économiseur d'écran de Questaria, à l'ancienne, qu'on lance soi-même depuis
// l'onglet Dés. Il fait défiler les photos du Questadex (4.0 : créatures, héros, PNJ, lieux,
// objets magiques, haltes et événements, donjons, aventures, quêtes) en tableaux animés : lente
// dérive, braises, brume, vitrail, phosphore, constellation. Un « songe », c'est un réglage de ce
// défilé ; on peut en garder plusieurs.
import type { BaseQuete } from '../donnees/base';
import type { Categorie } from './bestiaire';
import { FAMILLES, type Famille } from './images';
import type { Hasard } from './hasard';
import { cleNom } from './lieux';
import { t, table, type Cle } from '../i18n';

/** Il faut au moins ce nombre de photos (familles choisies confondues) pour s'endormir. */
export const MIN_PORTRAITS = 25;

export type Tableau = 'derive' | 'braises' | 'brume' | 'vitrail' | 'phosphore' | 'astres' | 'persiennes' | 'mosaique' | 'spirale' | 'orage' | 'parchemin';

const IDS_TABLEAUX: Tableau[] = ['derive', 'braises', 'brume', 'vitrail', 'phosphore', 'astres', 'persiennes', 'mosaique', 'spirale', 'orage', 'parchemin'];

/** Les tableaux, nom et description lus dans la langue courante. */
export const TABLEAUX: { t: Tableau; readonly nom: string; readonly texte: string }[] = IDS_TABLEAUX.map((id) => ({
  t: id,
  get nom() {
    return t(`songe.tableau.${id}`);
  },
  get texte() {
    return t(`songe.tableau.${id}.texte`);
  },
}));
export const NOMS_TABLEAUX = table<Tableau>(Object.fromEntries(IDS_TABLEAUX.map((id) => [id, `songe.tableau.${id}`])) as Record<Tableau, Cle>);

export type Ordre = 'hasard' | 'alpha' | 'categorie';
export const NOMS_ORDRES = table<Ordre>({ hasard: 'songe.ordre.hasard', alpha: 'songe.ordre.alpha', categorie: 'songe.ordre.categorie' });

export type Legende = 'aucune' | 'nom' | 'complete';
export const NOMS_LEGENDES = table<Legende>({ aucune: 'songe.legende.aucune', nom: 'songe.legende.nom', complete: 'songe.legende.complete' });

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
  /** Les familles de photos où il puise (4.0). Absent (songe d'avant) : les créatures seules. */
  familles?: Famille[];
  /** Filtres des créatures : seulement ces univers (identifiants), seulement ces catégories. Vides : tout. */
  univers: string[];
  categories: Categorie[];
  /** 6.32 : les univers dont on ne veut pas (leurs créatures restent hors du Songe). */
  universExclus?: string[];
  /** 6.32 : un seul univers, et rien d'autre : ses créatures seules, photos et vidéos. */
  universSeul?: string;
  creeLe: string;
}

/** Le songe de base, toujours là : tous les tableaux, tous les portraits. */
export const SONGE_QUESTARIA: Songe = {
  id: 'songe-questaria',
  get nom() {
    return t('songe.questaria');
  },
  tableaux: TABLEAUX.map((x) => x.t),
  duree: 9,
  ordre: 'hasard',
  legende: 'complete',
  horloge: true,
  particules: 2,
  familles: FAMILLES.map((x) => x.f),
  univers: [],
  categories: [],
  creeLe: '2026-12-10T00:00:00.000Z',
};

export function nouveauSonge(maintenant = new Date()): Songe {
  return { ...SONGE_QUESTARIA, id: crypto.randomUUID(), nom: t('songe.monSonge'), creeLe: maintenant.toISOString() };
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

/** Ce qu'il faut savoir d'une photo pour le programme. */
export interface Figure {
  famille: Famille;
  /** L'identifiant de la fiche (la créature, le héros, le lieu…). */
  cibleId: string;
  nom: string;
  /** Pour les créatures : leur univers et leur catégorie. */
  universId?: string;
  categorie?: Categorie;
}

export const cleFigure = (f: Pick<Figure, 'famille' | 'cibleId'>) => `${f.famille}:${f.cibleId}`;
export const famillesDe = (s: Pick<Songe, 'familles'>): Famille[] => s.familles ?? ['creature'];

const RANG: Record<Categorie, number> = { commun: 0, 'peu-commun': 1, rare: 2, 'tres-rare': 3, legendaire: 4 };

/** Les photos que garde un songe : ses familles, puis ses filtres d'univers et de catégories (créatures). */
export function retenues(s: Pick<Songe, 'univers' | 'categories' | 'familles' | 'universExclus' | 'universSeul'>, figures: Figure[]): Figure[] {
  // 6.32 : un seul univers : ses créatures, et elles seules.
  if (s.universSeul)
    return figures.filter((f) => f.famille === 'creature' && f.universId === s.universSeul && (!s.categories.length || (f.categorie !== undefined && s.categories.includes(f.categorie))));
  const fam = famillesDe(s);
  const exclus = s.universExclus ?? [];
  return figures.filter(
    (f) =>
      fam.includes(f.famille) &&
      !(f.famille === 'creature' && f.universId !== undefined && exclus.includes(f.universId)) &&
      (f.famille !== 'creature' ||
        ((!s.univers.length || (f.universId !== undefined && s.univers.includes(f.universId))) &&
          (!s.categories.length || (f.categorie !== undefined && s.categories.includes(f.categorie))))),
  );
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
  else l = [...l].sort((a, b) => (a.categorie ? RANG[a.categorie] : -1) - (b.categorie ? RANG[b.categorie] : -1) || cleNom(a.nom).localeCompare(cleNom(b.nom)));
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
    raison: t('songe.raison', {
      min: MIN_PORTRAITS,
      n,
      choix: s.univers.length || s.categories.length || s.universSeul || s.universExclus?.length || famillesDe(s).length < FAMILLES.length ? t('songe.avecChoix') : '',
    }),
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
