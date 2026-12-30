// 6.123 : le duel naval, « As des as » sur la mer. Le même principe que le duel aérien : à chaque tour, chaque
// capitaine choisit en secret une manœuvre (vingt-six, de A à Z), les deux se jouent en même temps, et l'on découvre
// la nouvelle position. Mais un navire ne vole pas : tout se joue à plat, et il tire par ses flancs. Ses deux
// batteries, bâbord et tribord, tirent quand l'autre passe par le travers ; une batterie qui a tiré recharge un tour.
// Le vent compte : vent arrière ou largue, on file ; face au vent, on se traîne. Prendre l'autre par l'avant ou
// l'arrière (en enfilade), c'est le meilleur coup : ses canons ne portent pas, et nos boulets balaient tout le pont.
// Tout est déterministe (le vent ne dépend que du tour), pour que deux téléphones voient le même combat.
import { appliquer, aspectDe, angleVers, droiteDe, hasardDuel, positionEn, type Famille, type Manoeuvre, type Repere, type Segment, type V3, type Vitesse } from './duel';

export { hasardDuel };
export type DirectionNavale = 'gauche' | 'droit' | 'droite';
export const DIRECTIONS_NAVALES: DirectionNavale[] = ['gauche', 'droit', 'droite'];

const m = (lettre: string, cle: string, vitesse: Vitesse, direction: DirectionNavale, famille: Famille, picto: string, segments: Segment[]): Manoeuvre => ({ lettre, cle, vitesse, direction, famille, picto, segments });

/** Les vingt-six manœuvres d'un navire : à petite voilure (A à I), en croisière (J à T), toute la toile (U à Z). */
export const MANOEUVRES_NAVALES: Manoeuvre[] = [
  m('A', 'loferBabord', 0, 'gauche', 'frein', '↰', [{ part: 1, lacet: -35, avance: 0.6 }]),
  m('B', 'deriveBabord', 0, 'gauche', 'glisse', '⇠', [{ part: 1, avance: 0.4, cote: -0.5 }]),
  m('C', 'pivotBabord', 0, 'gauche', 'volte', '↺', [{ part: 1, lacet: -120, avance: 0.35 }]),
  m('D', 'enPanne', 0, 'droit', 'frein', '⏸', [{ part: 1, avance: 0.15 }]),
  m('E', 'culer', 0, 'droit', 'frein', '⇩', [{ part: 1, avance: -0.35 }]),
  m('F', 'virerSurAncre', 0, 'droit', 'volte', '⚓', [{ part: 1, lacet: 180, avance: 0.05 }]),
  m('G', 'loferTribord', 0, 'droite', 'frein', '↱', [{ part: 1, lacet: 35, avance: 0.6 }]),
  m('H', 'deriveTribord', 0, 'droite', 'glisse', '⇢', [{ part: 1, avance: 0.4, cote: 0.5 }]),
  m('I', 'pivotTribord', 0, 'droite', 'volte', '↻', [{ part: 1, lacet: 120, avance: 0.35 }]),
  m('J', 'abattreBabord', 1, 'gauche', 'virage', '↖', [{ part: 1, lacet: -55, avance: 1 }]),
  m('K', 'demiTourBabord', 1, 'gauche', 'renversement', '⮌', [{ part: 1, lacet: -120, avance: 0.8 }]),
  m('L', 'crabeBabord', 1, 'gauche', 'glisse', '⬉', [{ part: 1, avance: 0.85, cote: -0.4 }]),
  m('M', 'droitDevant', 1, 'droit', 'droit', '↑', [{ part: 1, avance: 1 }]),
  m('N', 'crochetBabord', 1, 'gauche', 'virage', '⤶', [
    { part: 0.4, lacet: -90, avance: 0.4 },
    { part: 0.6, avance: 0.6 },
  ]),
  m('O', 'crochetTribord', 1, 'droite', 'virage', '⤷', [
    { part: 0.4, lacet: 90, avance: 0.4 },
    { part: 0.6, avance: 0.6 },
  ]),
  m('P', 'zigzagBabord', 1, 'gauche', 'tonneau', '⥊', [
    { part: 0.5, lacet: -35, avance: 0.5 },
    { part: 0.5, lacet: 35, avance: 0.5 },
  ]),
  m('Q', 'zigzagTribord', 1, 'droite', 'tonneau', '⥋', [
    { part: 0.5, lacet: 35, avance: 0.5 },
    { part: 0.5, lacet: -35, avance: 0.5 },
  ]),
  m('R', 'crabeTribord', 1, 'droite', 'glisse', '⬈', [{ part: 1, avance: 0.85, cote: 0.4 }]),
  m('S', 'abattreTribord', 1, 'droite', 'virage', '↗', [{ part: 1, lacet: 55, avance: 1 }]),
  m('T', 'demiTourTribord', 1, 'droite', 'renversement', '⮎', [{ part: 1, lacet: 120, avance: 0.8 }]),
  m('U', 'virageSerreBabord', 2, 'gauche', 'virage', '⇖', [{ part: 1, lacet: -85, avance: 1 }]),
  m('V', 'louvoyerBabord', 2, 'gauche', 'tonneau', '⟲', [
    { part: 0.5, lacet: -50, avance: 0.5, cote: -0.2 },
    { part: 0.5, lacet: 50, avance: 0.5, cote: -0.2 },
  ]),
  m('W', 'touteLaToile', 2, 'droit', 'droit', '⇑', [{ part: 1, avance: 1.2 }]),
  m('X', 'tourComplet', 2, 'droit', 'boucle', '➰', [{ part: 1, lacet: 360, avance: 1 }]),
  m('Y', 'louvoyerTribord', 2, 'droite', 'tonneau', '⟳', [
    { part: 0.5, lacet: 50, avance: 0.5, cote: 0.2 },
    { part: 0.5, lacet: -50, avance: 0.5, cote: 0.2 },
  ]),
  m('Z', 'virageSerreTribord', 2, 'droite', 'virage', '⇗', [{ part: 1, lacet: 85, avance: 1 }]),
];

export const manoeuvreNavale = (lettre: string): Manoeuvre | undefined => MANOEUVRES_NAVALES.find((x) => x.lettre === lettre);

// ------------------------------------------------------------------ les navires

export type SorteNavire = 'vaisseau' | 'fregate';
export const SORTES_NAVIRE: SorteNavire[] = ['vaisseau', 'fregate'];

export interface ProfilNavire {
  sorte: SorteNavire;
  coque: number;
  /** Les renforts (le bordé de chêne doublé) : ils prennent les coups d'abord ; les charpentiers en refont un par
   * tour sans tirer ni être touché. */
  renforts: number;
  rapidesMax: number;
  /** Son allure, fois celle d'un navire ordinaire. */
  allure: number;
  /** Ce que pèse sa bordée (en plus des dégâts de la portée). */
  puissance: number;
  tir: Partial<Record<Famille, number>>;
  esquive: Partial<Record<Famille, number>>;
}

export const PROFILS_NAVIRE: Record<SorteNavire, ProfilNavire> = {
  // Le vaisseau de ligne : deux ponts de canons, un bordé épais ; lourd, il ne passe pas de la petite voilure à toute
  // la toile (ni l'inverse), ne tient qu'une manœuvre rapide, et tire mieux en ligne droite.
  vaisseau: { sorte: 'vaisseau', coque: 9, renforts: 3, rapidesMax: 1, allure: 0.9, puissance: 1, tir: { droit: 1, tonneau: -1, boucle: -1 }, esquive: {} },
  // La frégate : vive, elle enchaîne les manœuvres rapides, esquive mieux, tire bien en virant ; mais sa bordée est
  // plus légère et son bordé, simple.
  fregate: { sorte: 'fregate', coque: 10, renforts: 0, rapidesMax: 3, allure: 1.12, puissance: 0, tir: { virage: 1, tonneau: -1 }, esquive: { tonneau: 2, virage: 1, glisse: 1, renversement: 1 } },
};

// ------------------------------------------------------------------ le vent

/** D'où souffle le vent ce tour-ci (la direction vers laquelle il pousse, à plat) : il tourne un peu au fil des tours. */
export function ventAuTour(tour: number): V3 {
  const a = Math.PI / 2 + 0.45 * Math.sin(tour * 0.55) + 0.2 * Math.sin(tour * 1.3);
  return [Math.cos(a), 0, Math.sin(a)];
}

/** L'angle (degrés) entre l'avant du navire et le sens du vent : 0, vent arrière ; 180, vent debout. */
export function angleAuVent(r: Repere, tour: number): number {
  const v = ventAuTour(tour);
  const c = Math.max(-1, Math.min(1, r.av[0] * v[0] + r.av[2] * v[2]));
  return (Math.acos(c) * 180) / Math.PI;
}

/** Ce que le vent fait de l'allure : vent arrière (0,95), grand largue et largue (jusqu'à 1,15), près (0,8), debout (0,45). */
export function effetDuVent(angle: number): number {
  const pts: [number, number][] = [
    [0, 0.95],
    [45, 1.08],
    [80, 1.15],
    [110, 1.0],
    [135, 0.78],
    [155, 0.5],
    [180, 0.45],
  ];
  for (let i = 1; i < pts.length; i++) {
    const [a1, v1] = pts[i]!;
    const [a0, v0] = pts[i - 1]!;
    if (angle <= a1) return v0 + ((v1 - v0) * (angle - a0)) / (a1 - a0);
  }
  return 0.45;
}

export type Allure = 'arriere' | 'largue' | 'travers' | 'pres' | 'debout';
export const allureAuVent = (angle: number): Allure => (angle < 30 ? 'arriere' : angle < 75 ? 'largue' : angle < 110 ? 'travers' : angle < 145 ? 'pres' : 'debout');

/** Les navires sont plus grands que des chasseurs : leurs pas aussi (fois ceux du duel aérien). */
export const ECHELLE_NAVALE = 1.15;

// ------------------------------------------------------------------ portées, bordées

export type PorteeNavale = 'courte' | 'moyenne' | 'longue' | 'hors' | 'perdu';
export const PORTEES_NAVALES = { courte: 95, moyenne: 190, longue: 310, perdu: 700 };
const DEGATS: Record<'courte' | 'moyenne' | 'longue', number> = { courte: 4, moyenne: 2, longue: 1 };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const longueur = (a: V3) => Math.hypot(a[0], a[1], a[2]);

export function porteeNavale(d: number): PorteeNavale {
  return d <= PORTEES_NAVALES.courte ? 'courte' : d <= PORTEES_NAVALES.moyenne ? 'moyenne' : d <= PORTEES_NAVALES.longue ? 'longue' : d <= PORTEES_NAVALES.perdu ? 'hors' : 'perdu';
}

export type Bord = 'babord' | 'tribord';

/** Par quel bord a voit b (son travers), et de combien il s'en écarte (degrés ; 0 : pile par le travers). */
export function bordVers(a: Repere, b: Repere): { bord: Bord; ecart: number } {
  const v = sub(b.pos, a.pos);
  const l = longueur(v) || 1;
  const dr = droiteDe(a);
  const x = (v[0] * dr[0] + v[1] * dr[1] + v[2] * dr[2]) / l;
  const bord: Bord = x >= 0 ? 'tribord' : 'babord';
  return { bord, ecart: (Math.acos(Math.max(-1, Math.min(1, Math.abs(x)))) * 180) / Math.PI };
}

/** L'angle de tir d'une batterie (degrés autour du travers) : plus large de près. */
export const arcBordee = (d: number) => 32 + (Math.atan(30 / Math.max(d, 1)) * 180) / Math.PI;

/** La bordée possible de a sur b (sa portée, et le bord qui tire), à la fin du tour ; ou rien. */
export function bordeePossible(a: Repere, b: Repere): { portee: 'courte' | 'moyenne' | 'longue'; bord: Bord } | undefined {
  const d = longueur(sub(a.pos, b.pos));
  if (d < 28) return undefined; // bord à bord : trop près pour pointer les pièces
  const p = porteeNavale(d);
  if (p === 'hors' || p === 'perdu') return undefined;
  const { bord, ecart } = bordVers(a, b);
  return ecart <= arcBordee(d) ? { portee: p, bord } : undefined;
}

/** En enfilade : on prend l'autre par son avant ou son arrière (on voit sa proue ou sa poupe). */
export const enEnfilade = (a: Repere, b: Repere) => {
  const as = aspectDe(a, b);
  return as === 'face' || as === 'dos';
};

// ------------------------------------------------------------------ les capitaines et la partie

export interface Capitaine {
  sorte: SorteNavire;
  repere: Repere;
  coque: number;
  renforts: number;
  /** Les batteries chargées : bâbord, tribord. */
  charges: [boolean, boolean];
  derniere?: string;
  rapides: number;
  annonce?: DirectionNavale;
}

export interface Bordee {
  de: 0 | 1;
  bord: Bord;
  portee: 'courte' | 'moyenne' | 'longue';
  degats: number;
  surRenforts: number;
  enfilade: boolean;
}

export interface TourNaval {
  lettres: [string, string];
  avant: [Repere, Repere];
  /** L'allure de chacun ce tour-ci (le vent compris). */
  allures: [number, number];
  bordees: Bordee[];
}

export type FinNavale = 'victoire0' | 'victoire1' | 'nul' | 'fuite0' | 'fuite1' | 'separes';

export interface DuelNaval {
  capitaines: [Capitaine, Capitaine];
  tour: number;
  historique: TourNaval[];
  perdus?: boolean;
  fin?: FinNavale;
}

/** Le départ : les deux navires se croisent à bonne distance, sur des routes parallèles, en sens contraires. */
export function departsNavals(): [Repere, Repere] {
  return [
    { pos: [-240, 0, -70], av: [1, 0, 0], haut: [0, 1, 0] },
    { pos: [240, 0, 70], av: [-1, 0, 0], haut: [0, 1, 0] },
  ];
}

const nouveauCapitaine = (sorte: SorteNavire, repere: Repere): Capitaine => ({ sorte, repere, coque: PROFILS_NAVIRE[sorte].coque, renforts: PROFILS_NAVIRE[sorte].renforts, charges: [true, true], rapides: 0 });

export function nouveauDuelNaval(s0: SorteNavire, s1: SorteNavire): DuelNaval {
  const [r0, r1] = departsNavals();
  return { capitaines: [nouveauCapitaine(s0, r0), nouveauCapitaine(s1, r1)], tour: 1, historique: [] };
}

export type InterditNaval = 'rapides' | 'inertieLent' | 'inertieRapide' | 'zigzag' | 'boucle' | 'volte' | 'annonce';

export function interditNaval(c: Capitaine, mn: Manoeuvre): InterditNaval | undefined {
  if (c.annonce && mn.direction !== c.annonce) return 'annonce';
  const der = c.derniere ? manoeuvreNavale(c.derniere) : undefined;
  if (mn.vitesse === 2 && c.rapides >= PROFILS_NAVIRE[c.sorte].rapidesMax) return 'rapides';
  if (!der) return undefined;
  if (der.famille === 'tonneau' && mn.famille === 'tonneau') return 'zigzag';
  if (der.famille === 'volte' && mn.famille === 'volte') return 'volte';
  if (der.famille === 'boucle' && mn.famille === 'boucle') return 'boucle';
  if (c.sorte === 'vaisseau') {
    if (der.vitesse === 2 && mn.vitesse === 0) return 'inertieLent';
    if (der.vitesse === 0 && mn.vitesse === 2) return 'inertieRapide';
  } else if (der.vitesse === 2 && mn.famille === 'volte') return 'inertieLent';
  return undefined;
}

export const permisesNavales = (c: Capitaine): Manoeuvre[] => {
  const l = MANOEUVRES_NAVALES.filter((mn) => !interditNaval(c, mn));
  return l.length ? l : MANOEUVRES_NAVALES.filter((mn) => !interditNaval({ ...c, annonce: undefined } as Capitaine, mn));
};

/** L'allure d'un capitaine pour ce tour : son navire, et le vent selon son cap au départ du tour. */
export const allureNavale = (c: Capitaine, tour: number) => PROFILS_NAVIRE[c.sorte].allure * effetDuVent(angleAuVent(c.repere, tour)) * ECHELLE_NAVALE;

/** Où en est le navire à la fraction f de sa manœuvre (pour l'animation). */
export const positionNavaleEn = (r: Repere, mn: Manoeuvre, f: number, allure: number) => positionEn(r, mn, f, allure);

export function degatsBordee(tireur: Capitaine, mnT: Manoeuvre, cible: Capitaine, mnC: Manoeuvre, p: 'courte' | 'moyenne' | 'longue', enfilade: boolean): number {
  const pt = PROFILS_NAVIRE[tireur.sorte];
  const pc = PROFILS_NAVIRE[cible.sorte];
  return Math.max(0, DEGATS[p] + pt.puissance + (enfilade ? 2 : 0) + (pt.tir[mnT.famille] ?? 0) - (pc.esquive[mnC.famille] ?? 0));
}

const indiceBord = (b: Bord) => (b === 'babord' ? 0 : 1);

/** Joue un tour : les deux manœuvres en même temps, puis les bordées (des batteries chargées). */
export function jouerTourNaval(duel: DuelNaval, l0: string, l1: string): DuelNaval {
  const mns = [manoeuvreNavale(l0), manoeuvreNavale(l1)] as const;
  if (!mns[0] || !mns[1]) throw new Error('manœuvre inconnue');
  const avant: [Repere, Repere] = [duel.capitaines[0].repere, duel.capitaines[1].repere];
  const allures: [number, number] = [allureNavale(duel.capitaines[0], duel.tour), allureNavale(duel.capitaines[1], duel.tour)];
  const reps: [Repere, Repere] = [appliquer(avant[0], mns[0], allures[0]), appliquer(avant[1], mns[1], allures[1])];
  const cap: [Capitaine, Capitaine] = duel.capitaines.map((c, i) => ({
    ...c,
    repere: reps[i]!,
    derniere: [l0, l1][i]!,
    rapides: mns[i]!.vitesse === 2 ? c.rapides + 1 : 0,
    annonce: undefined,
    charges: [...c.charges] as [boolean, boolean],
  })) as [Capitaine, Capitaine];
  const bordees: Bordee[] = [];
  for (const i of [0, 1] as const) {
    const j = (1 - i) as 0 | 1;
    const b = bordeePossible(reps[i], reps[j]);
    if (!b || !duel.capitaines[i].charges[indiceBord(b.bord)]) continue;
    const enf = enEnfilade(reps[i], reps[j]);
    bordees.push({ de: i, bord: b.bord, portee: b.portee, degats: degatsBordee(duel.capitaines[i], mns[i]!, duel.capitaines[j], mns[j]!, b.portee, enf), surRenforts: 0, enfilade: enf });
  }
  // Les deux tirent : le mieux pointé (l'autre au plus près de son travers) tire le premier ; s'il le coule, l'autre
  // ne tire pas.
  if (bordees.length === 2 && bordVers(reps[1], reps[0]).ecart < bordVers(reps[0], reps[1]).ecart) bordees.reverse();
  for (const b of [...bordees]) {
    if (cap[b.de]!.coque <= 0) {
      bordees.splice(bordees.indexOf(b), 1);
      continue;
    }
    const c = cap[1 - b.de]!;
    const r = Math.min(c.renforts, b.degats);
    b.surRenforts = r;
    c.renforts -= r;
    c.coque = Math.max(0, c.coque - (b.degats - r));
  }
  // La batterie qui a tiré recharge ce tour-ci ; celle qui n'a pas tiré est prête. Les charpentiers réparent un
  // renfort quand on n'a ni tiré, ni été touché.
  for (const i of [0, 1] as const) {
    const tirs = bordees.filter((b) => b.de === i);
    cap[i].charges = [!tirs.some((b) => b.bord === 'babord'), !tirs.some((b) => b.bord === 'tribord')];
    const touche = bordees.some((b) => b.de !== i && b.degats > 0);
    const max = PROFILS_NAVIRE[cap[i].sorte].renforts;
    if (!touche && !tirs.length && cap[i].renforts < max) cap[i].renforts += 1;
  }
  const morts = [cap[0].coque <= 0, cap[1].coque <= 0];
  const d = longueur(sub(reps[0].pos, reps[1].pos));
  const suite: DuelNaval = { capitaines: cap, tour: duel.tour + 1, historique: [...duel.historique, { lettres: [l0, l1], avant, allures, bordees }] };
  if (morts[0] || morts[1]) suite.fin = morts[0] && morts[1] ? 'nul' : morts[0] ? 'victoire1' : 'victoire0';
  else if (porteeNavale(d) === 'perdu') suite.perdus = true;
  return suite;
}

/** a est-il dans le sillage de b (derrière lui, la proue sur lui, pas trop loin) ? */
export function dansLeSillage(a: Repere, b: Repere): boolean {
  const d = longueur(sub(a.pos, b.pos));
  if (d > PORTEES_NAVALES.longue) return false;
  return angleVers(b, a) >= 125 && angleVers(a, b) <= 45;
}

/** Qui est poursuivi (l'indice), à la fin d'un tour : il annonce sa direction pour le tour qui vient. */
export function poursuiviNaval(duel: DuelNaval): 0 | 1 | undefined {
  const [a, b] = [duel.capitaines[0].repere, duel.capitaines[1].repere];
  if (dansLeSillage(a, b) && !dansLeSillage(b, a)) return 1;
  if (dansLeSillage(b, a) && !dansLeSillage(a, b)) return 0;
  return undefined;
}

export function annoncerNaval(duel: DuelNaval, qui: 0 | 1, dir: DirectionNavale): DuelNaval {
  return { ...duel, capitaines: duel.capitaines.map((c, i) => (i === qui ? { ...c, annonce: dir } : c)) as [Capitaine, Capitaine] };
}

/** Perdus de vue : chacun cherche ou fuit ; deux chercheurs se retrouvent, avec leurs dégâts et leurs pièces chargées. */
export function apresPerdusNaval(duel: DuelNaval, choix: ['cherche' | 'fuit', 'cherche' | 'fuit']): DuelNaval {
  if (choix[0] === 'fuit' && choix[1] === 'fuit') return { ...duel, perdus: false, fin: 'separes' };
  if (choix[0] === 'fuit') return { ...duel, perdus: false, fin: 'fuite0' };
  if (choix[1] === 'fuit') return { ...duel, perdus: false, fin: 'fuite1' };
  const [r0, r1] = departsNavals();
  return { ...duel, perdus: false, capitaines: duel.capitaines.map((c, i) => ({ ...c, repere: i ? r1 : r0, derniere: undefined, rapides: 0, annonce: undefined, charges: [true, true] })) as [Capitaine, Capitaine] };
}

export const distanceNavale = (duel: DuelNaval) => longueur(sub(duel.capitaines[0].repere.pos, duel.capitaines[1].repere.pos));

// ------------------------------------------------------------------ l'adversaire de l'ordinateur

/** Ce que vaut une position : l'autre par le travers (et nous hors de son travers), en enfilade, à bonne distance. */
function valeurNavale(a: Repere, b: Repere, chargesA: [boolean, boolean]): number {
  const d = longueur(sub(a.pos, b.pos));
  const moi = bordVers(a, b);
  const lui = bordVers(b, a);
  let v = (90 - moi.ecart) / 90 - (90 - lui.ecart) / 90;
  if (!chargesA[indiceBord(moi.bord)]) v -= 0.3;
  if (enEnfilade(a, b)) v += 0.6;
  if (enEnfilade(b, a)) v -= 0.6;
  if (d > PORTEES_NAVALES.longue) v -= (d - PORTEES_NAVALES.longue) / 160;
  if (d < 40) v -= 0.5;
  return v;
}

export type NiveauNaval = 'cadet' | 'as';

export function choixOrdinateurNaval(duel: DuelNaval, i: 0 | 1, niveau: NiveauNaval, alea: () => number): string {
  const j = (1 - i) as 0 | 1;
  const moi = duel.capitaines[i];
  const lui = duel.capitaines[j];
  const miennes = permisesNavales(moi);
  const siennes = permisesNavales(lui);
  const aM = allureNavale(moi, duel.tour);
  const aL = allureNavale(lui, duel.tour);
  const leurs = siennes.map((sn) => ({ sn, rb: appliquer(lui.repere, sn, aL) }));
  const notes = miennes.map((mn) => {
    const ra = appliquer(moi.repere, mn, aM);
    let somme = 0;
    let pire = Infinity;
    for (const { sn, rb } of leurs) {
      let v = valeurNavale(ra, rb, moi.charges) * 1.2;
      const pa = bordeePossible(ra, rb);
      const pb = bordeePossible(rb, ra);
      if (pa && moi.charges[indiceBord(pa.bord)]) {
        const g = degatsBordee(moi, mn, lui, sn, pa.portee, enEnfilade(ra, rb));
        v += g + (g >= lui.coque + lui.renforts ? 3 : 0);
      }
      if (pb && lui.charges[indiceBord(pb.bord)]) {
        const g = degatsBordee(lui, sn, moi, mn, pb.portee, enEnfilade(rb, ra));
        v -= g * 1.05 + (g >= moi.coque + moi.renforts ? 4 : 0);
      }
      somme += v;
      pire = Math.min(pire, v);
    }
    return { mn, note: (somme / siennes.length) * 0.75 + pire * 0.25 };
  });
  notes.sort((a, b) => b.note - a.note);
  if (niveau === 'as') {
    const top = notes.filter((n) => n.note >= notes[0]!.note - 0.15).slice(0, 3);
    return top[Math.floor(alea() * top.length)]!.mn.lettre;
  }
  if (alea() < 0.35) return miennes[Math.floor(alea() * miennes.length)]!.lettre;
  const top = notes.slice(0, Math.min(5, notes.length));
  return top[Math.floor(alea() * top.length)]!.mn.lettre;
}

export function annonceOrdinateurNaval(duel: DuelNaval, i: 0 | 1, niveau: NiveauNaval, alea: () => number): DirectionNavale {
  return manoeuvreNavale(choixOrdinateurNaval(duel, i, niveau, alea))!.direction as DirectionNavale;
}

export function perduOrdinateurNaval(duel: DuelNaval, i: 0 | 1): 'cherche' | 'fuit' {
  const moi = duel.capitaines[i];
  const lui = duel.capitaines[1 - i]!;
  return moi.coque + moi.renforts >= lui.coque + lui.renforts - 2 ? 'cherche' : 'fuit';
}
