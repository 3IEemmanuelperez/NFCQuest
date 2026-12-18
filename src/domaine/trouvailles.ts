// Trouvailles : inventaire, indices, bourse, et générateur adapté au lieu et au niveau.
import donneesFr from '../../data/trouvailles.json';
import donneesEn from '../../data/en/trouvailles.json';
import donneesEs from '../../data/es/trouvailles.json';
import { choisir, choisirFrais, type Hasard } from './hasard';
import type { TypeLieu } from './lieux';
import type { Id } from './types';
import type { Terrain } from './voyage';
import { t, selonLangue } from '../i18n';

/** Le contenu dans la langue de l'app (5.28). */
const donnees = selonLangue(donneesFr, donneesEn, donneesEs);

export type SorteObjet = keyof typeof donnees.sortes;
export const SORTES = Object.keys(donnees.sortes) as SorteObjet[];
export const nomSorte = (s: SorteObjet) => donnees.sortes[s];

export interface Origine {
  queteId?: Id;
  jour?: number;
  lieuId?: Id;
}

export interface Objet {
  /** Depuis la 2.0 : l'élément d'Aventure dont il est né. */
  prepare?: string;
  id: Id;
  nom: string;
  quantite: number;
  sorte: SorteObjet;
  valeurPo?: number;
  notes?: string;
  origine?: Origine;
  creeLe: string;
  epuise?: boolean; // quantité tombée à zéro : retiré de l'inventaire, gardé pour l'historique
}

export interface Indice {
  /** Depuis la 2.0 : l'élément d'Aventure dont il est né. */
  prepare?: string;
  id: Id;
  texte: string;
  origine?: Origine;
  filId?: Id; // relié à un fil narratif (badge Fil)
  creeLe: string;
}

export interface Bourse {
  po: number;
  pa: number;
  pc: number;
}
export const BOURSE_VIDE: Bourse = { po: 0, pa: 0, pc: 0 };

export type Trouvaille =
  | { type: 'objet'; nom: string; sorte: SorteObjet; quantite: number; valeurPo?: number }
  | { type: 'pieces'; pieces: Bourse }
  | { type: 'indice'; texte: string };

export interface ContexteTrouvaille {
  typeLieu?: TypeLieu;
  terrain?: Terrain;
}

/** Palier de niveau : 1-4, 5-10, 11-16, 17-20 (comme les paliers de jeu de D&D). */
export function palier(niveau: number): 0 | 1 | 2 | 3 {
  return niveau <= 4 ? 0 : niveau <= 10 ? 1 : niveau <= 16 ? 2 : 3;
}

const entre = ([a, b]: number[], h: Hasard) => a! + Math.floor(h() * (b! - a! + 1));

function ordinaire(ctx: ContexteTrouvaille, h: Hasard): Trouvaille {
  if (h() < 0.15) return { type: 'indice', texte: choisirFrais(donnees.indices, 'indice', h) };
  const o = donnees.ordinaires as Record<string, { nom: string; sorte: string; quantite?: number[] }[]>;
  const ici = ctx.typeLieu ? o[ctx.typeLieu] : ctx.terrain === 'route' || ctx.terrain === 'chemin' ? o.route : [];
  const x = choisirFrais([...o.commun!, ...(ici ?? [])], `ordinaire:${ctx.typeLieu ?? ctx.terrain ?? ''}`, h, (y) => y.nom);
  return { type: 'objet', nom: x.nom, sorte: x.sorte as SorteObjet, quantite: x.quantite ? entre(x.quantite, h) : 1 };
}

export function genererTrouvaille(ctx: ContexteTrouvaille, niveau: number, h: Hasard): Trouvaille {
  const p = palier(niveau);
  const c = donnees.chances;
  const r = h();
  if (r < c.magie[p]!) {
    // Un objet magique du palier, ou parfois d'un palier inférieur.
    const x = choisir(donnees.magiques[h() < 0.7 ? p : Math.max(0, p - 1)]!, h);
    return { type: 'objet', nom: x.nom, sorte: x.sorte as SorteObjet, quantite: 1 };
  }
  if (r < c.magie[p]! + c.tresor[p]!) {
    const x = choisir(donnees.tresors[p]!, h);
    return { type: 'objet', nom: x.nom, sorte: 'tresor', quantite: 1, valeurPo: x.valeurPo };
  }
  if (r < c.magie[p]! + c.tresor[p]! + c.pieces[p]!) {
    const t = donnees.pieces[p]!;
    const pieces = { po: entre(t.po, h), pa: entre(t.pa, h), pc: entre(t.pc, h) };
    if (pieces.po + pieces.pa + pieces.pc === 0) pieces.pc = 1;
    return { type: 'pieces', pieces };
  }
  return ordinaire(ctx, h);
}

export function libelleTrouvaille(x: Trouvaille): string {
  switch (x.type) {
    case 'objet':
      return `${x.quantite > 1 ? `${x.quantite} × ` : ''}${x.nom}${x.valeurPo ? ` (${t('avs.po', { n: x.valeurPo })})` : ''}`;
    case 'pieces':
      return libelleBourse(x.pieces);
    case 'indice':
      return t('trouvaille.libelleIndice', { texte: x.texte });
  }
}

/** 3 propositions : trois trouvailles différentes. */
export function proposerTrouvailles(ctx: ContexteTrouvaille, niveau: number, h: Hasard, n = 3): Trouvaille[] {
  const liste: Trouvaille[] = [];
  for (let essai = 0; essai < 40 && liste.length < n; essai++) {
    const t = genererTrouvaille(ctx, niveau, h);
    if (!liste.some((x) => libelleTrouvaille(x) === libelleTrouvaille(t))) liste.push(t);
  }
  return liste;
}

/** « 12 po, 5 pa » ; « bourse vide » */
export function libelleBourse(b: Bourse): string {
  const m = [b.po && t('piece.po', { n: b.po }), b.pa && t('piece.pa', { n: b.pa }), b.pc && t('piece.pc', { n: b.pc })].filter(Boolean);
  return m.length ? m.join(', ') : t('bourse.vide');
}

export function ajouterPieces(a: Bourse, b: Bourse): Bourse {
  return { po: Math.max(0, a.po + b.po), pa: Math.max(0, a.pa + b.pa), pc: Math.max(0, a.pc + b.pc) };
}
