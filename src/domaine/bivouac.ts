// 6.83 : Bivouac, en hommage au jeu d'Éric Escoffier. De la plateforme où l'on s'est posé jusqu'au sommet du
// massif : une marche (trois chemins au choix : un piège, une rencontre, un passage calme), une pente qu'on gravit
// en quelques étapes, une deuxième marche, puis la paroi, à la verticale, et le sommet, où se cache l'entrée d'un
// donjon. Tout se joue aux dés : le premier de cordée lance, ceux qui l'assurent l'aident. Et tout prend du temps,
// du vrai : la nuit tombe, on monte la tente.
import type { Hasard } from './hasard';
import type { ClasseAltitude, Nature } from './nature';

export type ClasseMassif = Exclude<ClasseAltitude, 'sol'>;
export type SorteEtape = 'marche' | 'pente' | 'paroi' | 'sommet';

/** Une section de l'ascension (une marche, une pente, la paroi, le sommet) et ses étapes (pour les grimpes). */
export interface Section {
  sorte: SorteEtape;
  etapes: number;
}

/** Ce qu'on choisit pendant une marche. */
export type Chemin = 'piege' | 'rencontre' | 'calme';

export interface Ascension {
  classe: ClasseMassif;
  sections: Section[];
  /** Où l'on en est : la section, et l'étape dans la section. */
  section: number;
  etape: number;
  /** Le premier de cordée (l'id d'un héros), et combien l'assurent. */
  premier?: string;
  encordes: number;
  /** L'Épuisement de la cordée (0 à 5) : chaque niveau retire 1 aux jets. */
  epuisement: number;
  /** Le temps réel : l'étape en cours se termine à cette heure (ISO) ; on ne repart qu'après. */
  finEtape?: string;
  /** Le rythme : le temps réel (1), ou accéléré (une minute vaut une heure). */
  rythme: 1 | 60;
  /** La nuit au bivouac : la tente est montée. */
  tente?: boolean;
  /** Les chemins proposés pour la marche en cours (tirés une fois). */
  chemins?: Chemin[];
  /** Fini : le sommet est atteint. */
  sommet?: boolean;
}

/** La difficulté d'une classe de montagne (0 à 3). */
export const RANG_CLASSE: Record<ClasseMassif, number> = { bas: 0, moyen: 1, haut: 2, tresHaut: 3 };

/** Le plan d'une ascension : plus la montagne est haute, plus la pente et la paroi ont d'étapes. */
export function planAscension(classe: ClasseMassif, h: Hasard): Section[] {
  const r = RANG_CLASSE[classe];
  const pente = Math.min(4, 2 + Math.floor(h() * 2) + (r >= 2 ? 1 : 0));
  const paroi = Math.min(5, 2 + Math.floor(h() * 2) + r);
  return [
    { sorte: 'marche', etapes: 1 },
    { sorte: 'pente', etapes: pente },
    { sorte: 'marche', etapes: 1 },
    { sorte: 'paroi', etapes: paroi },
    { sorte: 'sommet', etapes: 1 },
  ];
}

export function nouvelleAscension(classe: ClasseMassif, h: Hasard, rythme: 1 | 60 = 1): Ascension {
  return { classe, sections: planAscension(classe, h), section: 0, etape: 0, encordes: 0, epuisement: 0, rythme };
}

export const sectionDe = (a: Ascension): Section => a.sections[Math.min(a.section, a.sections.length - 1)]!;

/** Ce que demande une étape de grimpe : un seul jet (Dextérité ou Athlétisme, au choix), ou les deux ; et son DD. */
export interface Exigence {
  deux: boolean;
  dd: number;
}

/**
 * La montagne décide : en bas de la pente, un seul jet ; plus on monte, plus il faut les deux. La paroi est plus
 * dure que la pente, et chaque étape un peu plus que la précédente ; la classe de la montagne ajoute sa part.
 */
export function exigence(a: Ascension): Exigence {
  const s = sectionDe(a);
  const r = RANG_CLASSE[a.classe];
  const k = s.etapes > 1 ? a.etape / (s.etapes - 1) : 0;
  const paroi = s.sorte === 'paroi';
  const dd = 10 + r + (paroi ? 3 : 0) + Math.round(k * (paroi ? 4 : 3));
  const deux = paroi ? k >= 0.34 : k >= 0.67;
  return { deux, dd };
}

/** Le bonus de la cordée : +1 par héros qui assure, jusqu'à +2 ; et le malus de l'Épuisement. */
export const bonusCordee = (a: Pick<Ascension, 'encordes' | 'epuisement'>) => Math.min(2, a.encordes) - a.epuisement;

export interface Glissade {
  degats: number;
  /** Raté de 10 ou plus : on redescend d'une étape. */
  recule: boolean;
}

/** Une glissade : 1d6 par étape déjà gravie (au moins 1), la moitié si la cordée retient. */
export function glissade(a: Ascension, ecart: number, h: Hasard): Glissade {
  const n = Math.max(1, a.etape);
  let degats = 0;
  for (let i = 0; i < n; i++) degats += 1 + Math.floor(h() * 6);
  if (a.encordes > 0) degats = Math.max(1, Math.floor(degats / 2));
  return { degats, recule: ecart >= 10 && a.etape > 0 };
}

/** Les durées (en minutes de jeu) : une marche, une étape de pente, une étape de paroi. */
export const DUREES: Record<SorteEtape, number> = { marche: 30, pente: 20, paroi: 30, sommet: 0 };

/** Quand finit une étape commencée à `debut` (le rythme accéléré divise le temps). */
export function finDe(a: Pick<Ascension, 'rythme'>, sorte: SorteEtape, debut: Date): string {
  return new Date(debut.getTime() + (DUREES[sorte] * 60000) / a.rythme).toISOString();
}

/** Les minutes (réelles) qui restent avant de pouvoir repartir. */
export const resteAvant = (a: Pick<Ascension, 'finEtape'>, maintenant: Date) =>
  a.finEtape ? Math.max(0, Math.ceil((new Date(a.finEtape).getTime() - maintenant.getTime()) / 60000)) : 0;

/** Passer à l'étape suivante (ou à la section suivante). */
export function avancer(a: Ascension, maintenant: Date): Ascension {
  const s = sectionDe(a);
  const fin = finDe(a, s.sorte, maintenant);
  if (a.etape + 1 < s.etapes) return { ...a, etape: a.etape + 1, finEtape: fin };
  const section = a.section + 1;
  const suivante = a.sections[section];
  // Après la paroi, la cordée est fatiguée (d'autant plus que la montagne est haute).
  const fatigue = s.sorte === 'paroi' && RANG_CLASSE[a.classe] >= 2 ? 1 : 0;
  const { chemins: _c, ...reste } = a;
  void _c;
  return {
    ...reste,
    section,
    etape: 0,
    finEtape: fin,
    epuisement: Math.min(5, a.epuisement + fatigue),
    ...(suivante?.sorte === 'sommet' ? { sommet: true } : {}),
  };
}

/** Reculer d'une étape (une glissade sévère). */
export const reculer = (a: Ascension): Ascension => ({ ...a, etape: Math.max(0, a.etape - 1) });

/** Les trois chemins d'une marche, dans un ordre au hasard. */
export function tirerChemins(h: Hasard): Chemin[] {
  const c: Chemin[] = ['piege', 'rencontre', 'calme'];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [c[i], c[j]] = [c[j]!, c[i]!];
  }
  return c;
}

/** Les pièges de la montagne : leur nom (clé), le jet qui les évite, et les dégâts si on le rate. */
export interface Piege {
  cle: 'eboulis' | 'crevasse' | 'corniche' | 'avalanche' | 'pierres' | 'glace';
  carac: 'dex' | 'con' | 'sag';
  dd: number;
  des: number;
}
const PIEGES: Omit<Piege, 'dd'>[] = [
  { cle: 'eboulis', carac: 'dex', des: 2 },
  { cle: 'crevasse', carac: 'dex', des: 3 },
  { cle: 'corniche', carac: 'sag', des: 2 },
  { cle: 'avalanche', carac: 'con', des: 3 },
  { cle: 'pierres', carac: 'dex', des: 2 },
  { cle: 'glace', carac: 'dex', des: 2 },
];
export function tirerPiege(a: Pick<Ascension, 'classe'>, h: Hasard): Piege {
  const p = PIEGES[Math.floor(h() * PIEGES.length)]!;
  return { ...p, dd: 11 + RANG_CLASSE[a.classe], des: p.des + RANG_CLASSE[a.classe] };
}
/** Pendant une grimpe, une chance sur cinq qu'un piège surgisse (des pierres, de la glace) ; jamais de monstre. */
export const piegeEnGrimpe = (h: Hasard) => h() < 0.2;

/** La nuit : de 20 h à 7 h, on ne grimpe pas ; on monte la tente. */
export const estNuit = (heure: number) => heure >= 20 || heure < 7;

/** Le niveau du donjon du sommet, selon la montagne. */
export const etageDuSommet = (classe: ClasseMassif) => 1 + RANG_CLASSE[classe];

/** Les points de vue de l'ascension, le long de la voie (de la plateforme A au sommet B), en cases. */
export function pointsDeLaVoie(nat: Pick<Nature, 'a' | 'b'>, a: Ascension): { x: number; y: number; regard: number; site: number } {
  // Le chemin parcouru, de 0 (la plateforme) à 1 (le sommet).
  const total = a.sections.reduce((s, x) => s + x.etapes, 0);
  const fait = a.sections.slice(0, a.section).reduce((s, x) => s + x.etapes, 0) + a.etape;
  const f = Math.min(1, fait / Math.max(1, total - 1));
  // On part du bord de la plateforme (le dirigeable est au milieu), et l'on va jusqu'au sommet.
  const dx = nat.b.x - nat.a.x;
  const dy = nat.b.y - nat.a.y;
  const l = Math.hypot(dx, dy) || 1;
  const x0 = nat.a.x + 0.5 + (dx / l) * 2.8;
  const y0 = nat.a.y + 0.5 + (dy / l) * 2.8;
  // On s'arrête un peu avant le point B (la tour du sommet, l'entrée du donjon), pour la voir.
  const x1 = nat.b.x + 0.5 - (dx / l) * 1.6;
  const y1 = nat.b.y + 0.5 - (dy / l) * 1.6;
  const x = x0 + (x1 - x0) * f;
  const y = y0 + (y1 - y0) * f;
  const s = sectionDe(a).sorte;
  // Le regard : la marche longe le paysage (un peu de côté) ; la pente et la paroi regardent le chemin, vers le
  // haut ; au sommet, on se retourne sur tout le massif.
  const cap = Math.atan2(dy, dx);
  const regard = s === 'sommet' ? cap + Math.PI : s === 'marche' ? cap + (a.section === 0 ? 0.7 : -0.7) : cap;
  // Le site : on regarde le paysage, un peu vers le bas (plus encore accroché à la paroi, ou au sommet).
  return { x, y, regard, site: s === 'paroi' ? -0.22 : s === 'pente' ? -0.1 : s === 'sommet' ? -0.18 : -0.06 };
}
