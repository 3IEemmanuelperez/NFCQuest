import { marquerVoyageCourant } from './voyageCourant';
import { toucherSansNfc } from '../badges';
// Le Donjon (3.0) : un dungeon crawler à l'ancienne, en fil de fer vert, comme sur le PicoCalc.
// Une liste de donjons (au hasard, importés en CSV, dessinés), la partie en vue subjective,
// et un petit éditeur. Les rencontres, les coffres et les pièges passent par ce que l'app
// sait déjà faire : le Bestiaire et le Combat, les trouvailles, les dés.
import type { VNode } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  ajouterNiveau,
  avecCaveau,
  bouger,
  caseBrute,
  caseEn,
  changerNiveau,
  effacerDonjon,
  nbNiveaux,
  ouvrirPassage,
  passageLePlusProche,
  passages,
  passagesSecrets,
  perceptionPassive,
  repererPieges,
  retirerNiveau,
  voir,
  enregistrerDonjon,
  evenementSur,
  genererDonjon,
  grilleVide,
  indice,
  lireCsv,
  listerDonjons,
  LIEUX_DONJON,
  marquerFait,
  NOMS_CAPS,
  position,
  noterDonjon,
  nouveauDonjon,
  poserCase,
  relative,
  reposerRencontres,
  tirerPiege,
  versCsv,
  donjonDuLieu,
  donjonsLiables,
  entrerPar,
  issueIci,
  lieuxDuDonjon,
  lierDonjon,
  nomChoixEntree,
  portesDe,
  reserverLieux,
  ressortir,
  type ChoixEntree,
  type Peuplement,
  type Case,
  type Donjon,
  type Evenement,
  type Geste,
  type Piege,
  bloqueVue,
  dehorsEn,
  devant,
  rivedEnFace,
  traverser,
  STYLES_DONJON,
  STYLES_BETA,
  taillesPermises,
  estUrbain,
  payer,
  prixLisible,
  dureeLisible,
  retenirRetourVille,
  oublierRetourVille,
  genererQuartier,
  grilleVilleVide,
  nommerBatiments,
  TAILLES_VILLE,
  porteDevant,
  CASE_TRANSPORT,
  tarifDe,
  batimentEn,
  CHOIX_BATIMENT,
  type Batiment,
  type Tarif,
  type Transport,
  type StyleDonjon,
  lienIci,
  posteIci,
  extrasCsv,
  extrasVersCsv,
  MAX_NIVEAUX,
  type Poste,
} from '../domaine/donjon';
import { universDe as universDeCreature } from '../domaine/univers';
import { signeDe, valeurFp, type Bestiaire, type Creature, type Rencontre, NOMS_CARACS_LONGS, NOMS_DIFFICULTES } from '../domaine/bestiaire';
import {
  COMPETENCE_VERBE,
  equipement,
  modeDuJet,
  porteeVue,
  type Equipement,
  type Mode,
  complementsIci,
  modJet,
  nomJet,
  NOMS_VERBES,
  nouveauDeclencheur,
  NOMS_COMPLEMENTS,
  NOMS_EFFETS,
  phrase,
  possede,
  QUOI_JETS,
  resoudre,
  resumeDeclencheur,
  VERBES,
  type ChoixComplement,
  type Complement,
  type Effet,
  type Declencheur,
  type Issue,
  type Verbe,
} from '../domaine/actions';
import { herosPresents } from '../domaine/compagnie';
import { calculer, type Heros } from '../domaine/heros';
import { changerPv, reposDeLaCompagnie } from '../domaine/compagnie';
import { ReposCourt, signalerHeros } from './compagnie';
import { cleNom } from '../domaine/lieux';
import { chargerBestiaireComplet, SRD, type Univers } from '../domaine/univers';
import { rencontreDuDonjon, textePeuplement } from '../domaine/peuplement';
import { FPS } from '../domaine/combat';
import { niveauxCompagnie } from '../domaine/compagnie';
import { proposerTrouvailles, libelleTrouvaille, type Trouvaille } from '../domaine/trouvailles';
import { ajouterTrouvaille, laisserPasserTemps, lireBourse, lireEtat, listerLieux, listerObjets } from '../domaine/jeu';
import type { Lieu } from '../domaine/lieux';
import { libelleFp, type Fp } from '../domaine/combat';
import { choisir } from '../domaine/hasard';
import { base } from '../donnees/base';
import { lirePortrait } from '../domaine/portraits';
import { Bouton } from './commun';
import { choisirMode, jeterD20, jeterFormule } from './des';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { FicheCreature } from './bestiaire';
import { Pastille } from './creatures';
import { Ico } from './icones';
import { useReglages } from './reglages';
import { PartieNature } from './nature';
import { PartieZeppelin } from './zeppelin';
import { PartieConduite } from './conduite';
import { PartieEspace } from './espace';
import { PartieMontagne } from './montagne';
import { DUREES_MONTAGNE, HEURES_MONTAGNE, MODES_MONTAGNE, nouvelleMontagne, type DureeMontagne, type ModeMontagne } from '../domaine/montagne';
import { ListeVaisseaux } from './carteEspace';
import { DuelSpatial } from './duel';
import { SautParachute } from './parachute';
import { departInfini } from '../domaine/espaceInfini';
import { BandeauVoyage } from './voyageLibre';
import { genererMonde } from './monde';
import { VueCouleur } from './vueCouleur';
import { PartieMer } from './mer';
import { PartieMarine } from './aLaBarre';
import { nouvelleMer, TAILLES_MER } from '../domaine/mer';
import { nouvelleNavigation } from '../domaine/navigation';
import { hauteursVersCsv, lireHauteurs, nouvelleNature, TAILLES_DESERT, TAILLES_NATURE } from '../domaine/nature';
import { FACTEUR_RENCONTRES } from '../domaine/reglages';
import { PortraitDe } from './portrait';
import { locale, nommes, t, table, tp, type Cle } from '../i18n';
import { eauGelee, type MeteoDonjon, meteoDuDonjon, porteeDehors } from '../domaine/intemperies';
import { nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { Intemperies } from './intemperies';
import { type Dessin, homographie, enregistrerSet, type Piece, type Point, trapeze, projeter, setDepuisCsv, type SetMurs, setVersLigneCsv, SOMBRE, type Trait as TraitSet } from '../domaine/setsMurs';
import { ChoixSet, EcranSets } from './setsMurs';

// ---------------------------------------------------------------- la vue en fil de fer

const W = 320;
/** La taille apparente d'une case selon sa distance (0 = la case du héros). */
const ECHELLES = [1, 0.56, 0.33, 0.21, 0.14, 0.095];
const PROFONDEUR = ECHELLES.length - 1;
type Rect = { l: number; t: number; r: number; b: number };
const rect = (k: number): Rect => {
  const i = (W / 2) * (1 - ECHELLES[Math.min(k, PROFONDEUR)]!);
  return { l: i, t: i, r: W - i, b: W - i };
};
/** Le rectangle à mi-chemin entre deux profondeurs : le centre d'une case. */
const milieu = (k: number): Rect => {
  const a = rect(k);
  const b = rect(k + 1);
  return { l: (a.l + b.l) / 2, t: (a.t + b.t) / 2, r: (a.r + b.r) / 2, b: (a.b + b.b) / 2 };
};

type Ligne = [number, number, number, number, number?, Trait?]; // x1 y1 x2 y2 opacité, et sa sorte de trait
/** 6.4.1 : un trait de couleur dans le fil de fer : la ride blanche de l'eau, le joint de ses dalles. */
type Trait = 'ride' | 'joint' | 'asperite' | 'fissure';
/** 6.4.1 : une surface pleine, posée sous les traits : une dalle d'eau. */
export type Dalle = { pts: [number, number][]; o: number; sorte?: 'masque' | 'neige' | 'glace' | 'chaussee' | 'zebre' };
/** La hauteur d'une haie, en part de la hauteur d'un mur : jamais plus de la moitié du cadre. */
const HAIE = 0.45;
/** 6.50 : la haie basse de la ville, à hauteur de hanche. */
const HAIE_BASSE = 0.26;
const hauteurHaie = (c: Case) => (c === 'J' ? HAIE_BASSE : HAIE);
const estHaie = (c: Case) => c === 'H' || c === 'J';

/**
 * 6.50 : la façade d'un immeuble (dans la grille 0..12 des sets) : une corniche, deux rangées de fenêtres à
 * croisillons. La porte : une porte à imposte au rez-de-chaussée, deux fenêtres à l'étage.
 */
const fenetre = (u1: number, v1: number, u2: number, v2: number): TraitSet[] => [
  [u1, v1, u2, v1, 1], [u2, v1, u2, v2, 1], [u2, v2, u1, v2, 1], [u1, v2, u1, v1, 1],
  [(u1 + u2) / 2, v1, (u1 + u2) / 2, v2, 0], [u1, (v1 + v2) / 2, u2, (v1 + v2) / 2, 0],
];
const FACADE: TraitSet[] = [[0, 1.1, 12, 1.1, 0], ...fenetre(1.8, 2.4, 4.8, 5.4), ...fenetre(7.2, 2.4, 10.2, 5.4), ...fenetre(1.8, 7, 4.8, 10), ...fenetre(7.2, 7, 10.2, 10)];
const FACADE_PORTE: TraitSet[] = [
  [0, 1.1, 12, 1.1, 0],
  ...fenetre(1.8, 2.4, 4.8, 5.4),
  ...fenetre(7.2, 2.4, 10.2, 5.4),
  // La porte et son imposte, la poignée, la marche.
  [4.2, 12, 4.2, 6.6, 1], [4.2, 6.6, 7.8, 6.6, 1], [7.8, 6.6, 7.8, 12, 1],
  [4.2, 7.6, 7.8, 7.6, 0], [6, 6.6, 6, 7.6, 0], [7.1, 9.6, 7.1, 10.1, 1],
  [3.6, 11.6, 8.4, 11.6, 0],
];

/** 6.4.1 : le haut d'une haie taillée, en bosses arrondies entre deux points ; les coins s'arrondissent aussi. */
function bosses(L: Ligne[], x1: number, y1: number, x2: number, y2: number, o: number, n = 6) {
  const amp = Math.max(1.2, Math.hypot(x2 - x1, y2 - y1) / (n * 3.2));
  const pas = 6;
  let px = x1;
  let py = y1;
  for (let j = 0; j < n; j++) {
    for (let s = 1; s <= pas; s++) {
      const f = (j + s / pas) / n;
      const x = x1 + (x2 - x1) * f;
      const y = y1 + (y2 - y1) * f - amp * Math.sin((Math.PI * s) / pas);
      L.push([px, py, x, y, o]);
      px = x;
      py = y;
    }
  }
}

/** 6.4.1 : des stries discrètes sur une haie, parallèles à son pied, pour le volume. */
function stries(L: Ligne[], p: { x: number; haut: number; bas: number }[], o: number, tirets = 5) {
  const [a, b] = [p[0]!, p[1]!];
  for (const h of [0.38, 0.72]) {
    const ya = a.haut + (a.bas - a.haut) * h;
    const yb = b.haut + (b.bas - b.haut) * h;
    for (let j = 0; j < tirets; j++) {
      const f1 = (j + 0.2 + (h > 0.5 ? 0.3 : 0)) / tirets;
      const f2 = Math.min(1, f1 + 0.45 / tirets);
      L.push([a.x + (b.x - a.x) * f1, ya + (yb - ya) * f1, a.x + (b.x - a.x) * f2, ya + (yb - ya) * f2, o * 0.3]);
    }
  }
}

/** 6.4.1 : une haie de face, basse, dans le rectangle r (son pied au bas de r). */
function haieFace(L: Ligne[], D: Dalle[], l: number, r: number, haut: number, bas: number, o: number, n: number, proche: boolean, hauteur = HAIE) {
  const y = bas - (bas - haut) * hauteur;
  // La haie est pleine : elle cache l'eau qui se trouve derrière.
  D.push({ pts: [[l, y], [r, y], [r, bas], [l, bas]], o: 1, sorte: 'masque' });
  L.push([l, bas, r, bas, o]);
  L.push([l, y, l, bas, o]);
  L.push([r, y, r, bas, o]);
  bosses(L, l, y, r, y, o, n);
  stries(L, [{ x: l, haut: y, bas }, { x: r, haut: y, bas }], o, proche ? 6 : 3);
}

/**
 * 6.50 : le sol de la ville, dans le quadrilatère d'une case au sol (bord proche pa–pb, bord lointain qa–qb) :
 * la chaussée, sombre, son bord de trottoir ; le passage piéton, ses bandes blanches, en travers de la marche
 * (`travers`) ou dans le sens du regard.
 */
function solVille(L: Ligne[], D: Dalle[], c: Case, pa: Point, pb: Point, qa: Point, qb: Point, o: number, travers: boolean) {
  const p = (u: number, v: number): Point => {
    const ax = pa[0] + (pb[0] - pa[0]) * u;
    const ay = pa[1] + (pb[1] - pa[1]) * u;
    const bx = qa[0] + (qb[0] - qa[0]) * u;
    const by = qa[1] + (qb[1] - qa[1]) * u;
    return [ax + (bx - ax) * v, ay + (by - ay) * v];
  };
  if (c === 'Z') {
    D.push({ pts: [pa, pb, qb, qa], o, sorte: 'chaussee' });
    return;
  }
  // Le passage piéton : quatre bandes.
  for (let j = 0; j < 4; j++) {
    const s1 = 0.08 + j * 0.23;
    const s2 = s1 + 0.12;
    const pts: Point[] = travers ? [p(0.1, s1), p(0.9, s1), p(0.9, s2), p(0.1, s2)] : [p(s1, 0.04), p(s2, 0.04), p(s2, 0.96), p(s1, 0.96)];
    D.push({ pts, o, sorte: 'zebre' });
  }
  L.push([pa[0], pa[1], pb[0], pb[1], o * 0.5]);
}

/** 6.50 : un passage piéton se traverse dans quel sens ? Là où ses voisins ne sont pas de la chaussée. */
function traverseeVerticale(d: Donjon, x: number, y: number): boolean {
  return caseEn(d, x, y - 1) !== 'Z' && caseEn(d, x, y + 1) !== 'Z';
}

/** 6.4.1 : une dalle d'eau au sol, entre deux bords (proche et lointain) : sa surface bleue, ses joints, ses rides. */
function eau(L: Ligne[], D: Dalle[], pa: [number, number], pb: [number, number], ya: number, qa: [number, number], qb: [number, number], yb: number, o: number, gel = false, graine = 0) {
  // Un point de la case : u en travers (0 à 1), v en profondeur (0 proche, 1 loin).
  const pt = (u: number, v: number): [number, number] => {
    const x0 = pa[0] + (pb[0] - pa[0]) * u;
    const x1 = qa[0] + (qb[0] - qa[0]) * u;
    return [x0 + (x1 - x0) * v, ya + (yb - ya) * v];
  };
  if (gel) {
    // 6.5 : sous la neige, l'eau est prise : une glace blanc bleuté, fendue de turquoise.
    D.push({ pts: [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], o, sorte: 'glace' });
    const r = (n: number) => melange(graine * 31 + 1, n);
    for (let j = 0; j < 3; j++) {
      let u = 0.15 + r(j) * 0.7;
      let v = 0.1 + r(j + 9) * 0.3;
      for (let s = 0; s < 3; s++) {
        const u2 = Math.min(0.95, Math.max(0.05, u + (r(j * 5 + s) - 0.5) * 0.35));
        const v2 = Math.min(0.95, v + 0.12 + r(j * 7 + s) * 0.15);
        L.push([...pt(u, v), ...pt(u2, v2), o * 0.9, 'fissure']);
        u = u2;
        v = v2;
      }
    }
    return;
  }
  D.push({ pts: [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], o });
  // Les joints des dalles, deux sur deux.
  for (const u of [0.5]) L.push([...pt(u, 0), ...pt(u, 1), o * 0.6, 'joint']);
  for (const v of [0.5]) L.push([...pt(0, v), ...pt(1, v), o * 0.6, 'joint']);
  // Quelques rides blanches, en petites vagues, pour le mouvement.
  for (const [u, v] of [[0.27, 0.3], [0.7, 0.22], [0.5, 0.62], [0.18, 0.8], [0.8, 0.75]] as const) {
    const g = pt(u - 0.11, v);
    const c = pt(u, v - 0.07);
    const dr = pt(u + 0.11, v);
    L.push([...g, ...c, o * 0.85, 'ride']);
    L.push([...c, ...dr, o * 0.85, 'ride']);
  }
}

/** 6.5 : un nombre entre 0 et 1, toujours le même pour une case et un rang, mais sans motif visible. */
function melange(a: number, b: number): number {
  let x = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** 6.5 : le sol enneigé d'une case, blanc, et ses aspérités en petits traits turquoise. */
function neige(L: Ligne[], D: Dalle[], pa: [number, number], pb: [number, number], ya: number, qa: [number, number], qb: [number, number], yb: number, o: number, graine: number) {
  const pt = (u: number, v: number): [number, number] => {
    const x0 = pa[0] + (pb[0] - pa[0]) * u;
    const x1 = qa[0] + (qb[0] - qa[0]) * u;
    return [x0 + (x1 - x0) * v, ya + (yb - ya) * v];
  };
  D.push({ pts: [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], o, sorte: 'neige' });
  const r = (n: number) => melange(graine * 31 + 7, n);
  for (let j = 0; j < 6; j++) {
    const u = 0.1 + r(j) * 0.8;
    const v = 0.1 + r(j + 20) * 0.8;
    const w = 0.05 + r(j + 40) * 0.05;
    // Une petite bosse de neige : deux traits en accent.
    L.push([...pt(u - w, v), ...pt(u, v - 0.06), o * 0.95, 'asperite']);
    L.push([...pt(u, v - 0.06), ...pt(u + w * 0.7, v), o * 0.95, 'asperite']);
  }
}

/** 6.4.1 : un arbre sur quatre est mort, toujours le même (d'après sa case). */
export const arbreMort = (i: number) => ((i * 2654435761) >>> 0) % 100 < 26;

/** Une paroi de face (mur ou haie) : le rectangle r, ses pierres ou ses feuilles. */
/** 6.8 : poser les traits d'un dessin du set, projetés, vifs ou sombres. */
function tracer(L: Ligne[], traits: TraitSet[], f: (u: number, v: number) => Point, o: number) {
  for (const [x1, y1, x2, y2, i] of projeter(traits, f)) L.push([x1, y1, x2, y2, o * (i ? 1 : SOMBRE)]);
}

/** 6.8 : un mur libre sans dessin : le mur ordinaire, marqué d'un losange pour le reconnaître. */
function losange(L: Ligne[], r: Rect, o: number) {
  const cx = (r.l + r.r) / 2;
  const cy = (r.t + r.b) / 2;
  const s = (r.r - r.l) * 0.18;
  L.push([cx, cy - s, cx + s, cy, o], [cx + s, cy, cx, cy + s, o], [cx, cy + s, cx - s, cy, o], [cx - s, cy, cx, cy - s, o]);
}

function paroiFace(L: Ligne[], D: Dalle[], c: Case, r: Rect, o: number, proche: boolean, des?: Dessin) {
  const seg = (x1: number, y1: number, x2: number, y2: number, oo = o) => L.push([x1, y1, x2, y2, oo]);
  if (des) {
    // 6.8 : le dessin du set, de face. La haie garde sa hauteur basse et cache ce qu'il y a derrière.
    const haut = c === 'H' ? r.b - (r.b - r.t) * HAIE : r.t;
    if (c === 'H') D.push({ pts: [[r.l, haut], [r.r, haut], [r.r, r.b], [r.l, r.b]], o: 1, sorte: 'masque' });
    if (!des.sansContour) {
      seg(r.l, r.b, r.r, r.b);
      seg(r.l, haut, r.l, r.b);
      seg(r.r, haut, r.r, r.b);
      seg(r.l, haut, r.r, haut);
    }
    tracer(L, des.face, homographie([[r.l, haut], [r.r, haut], [r.r, r.b], [r.l, r.b]]), o);
    return;
  }
  if (estHaie(c)) {
    // 6.4.1 : une haie basse et taillée, le ciel au-dessus ; 6.50 : plus basse encore en ville.
    haieFace(L, D, r.l, r.r, r.t, r.b, o, Math.max(3, Math.round((r.r - r.l) / 28)), proche, hauteurHaie(c));
    return;
  }
  if (c === 'B' || c === 'Q') {
    // 6.50 : la façade d'un immeuble, avec ou sans sa porte.
    seg(r.l, r.b, r.r, r.b);
    seg(r.l, r.t, r.l, r.b);
    seg(r.r, r.t, r.r, r.b);
    seg(r.l, r.t, r.r, r.t);
    tracer(L, c === 'Q' ? FACADE_PORTE : FACADE, homographie([[r.l, r.t], [r.r, r.t], [r.r, r.b], [r.l, r.b]]), o);
    return;
  }
  seg(r.l, r.b, r.r, r.b);
  seg(r.l, r.t, r.l, r.b);
  seg(r.r, r.t, r.r, r.b);
  seg(r.l, r.t, r.r, r.t);
  // Quelques pierres, pour le mur d'à côté.
  if (proche) {
    const h = (r.b - r.t) / 4;
    for (let j = 1; j < 4; j++) seg(r.l, r.t + j * h, r.r, r.t + j * h, o * 0.35);
  }
  if (c === 'L') losange(L, r, o);
}

/** 6.2 : quelques étoiles au-dessus de l'horizon, quand on est à ciel ouvert ; elles tournent avec le regard. */
function etoiles(L: Ligne[], cap: number) {
  const haut = rect(1).t;
  const pos = [[0.12, 0.3], [0.27, 0.55], [0.41, 0.2], [0.58, 0.45], [0.72, 0.15], [0.86, 0.5], [0.95, 0.28]];
  for (let j = 0; j < pos.length; j++) {
    const [fx, fy] = pos[(j + cap * 2) % pos.length]!;
    const x = W * ((fx + cap * 0.23) % 1);
    const y = haut * fy;
    const s = j % 3 === 0 ? 2.4 : 1.5;
    L.push([x - s, y, x + s, y, 0.7]);
    L.push([x, y - s, x, y + s, 0.7]);
  }
}

export function lignesVue(d: Donjon, D: Dalle[] = [], meteo?: MeteoDonjon, set?: SetMurs): Ligne[] {
  const L: Ligne[] = [];
  // 6.8 : le dessin du set pour une case dressée (mur, passage secret, haie, mur libre), s'il y en a un.
  const dessinDe = (c: Case, p: { x: number; y: number }): Dessin | undefined => {
    if (!set) return undefined;
    const secret = c === '#' && caseBrute(d, p.x, p.y) === 'P';
    const piece: Piece | undefined = c === 'L' ? 'libre' : c === 'H' ? 'haie' : c === '#' ? (secret && set.pieces.secret?.face.length ? 'secret' : 'mur') : undefined;
    const des = piece ? set.pieces[piece] : undefined;
    return des && (des.face.length || des.gauche?.length || des.droite?.length) ? des : undefined;
  };
  const sol = set?.pieces.sol?.face.length ? set.pieces.sol.face : undefined;
  const plafond = set?.pieces.plafond?.face.length ? set.pieces.plafond.face : undefined;
  const seg = (x1: number, y1: number, x2: number, y2: number, o = 1) => L.push([x1, y1, x2, y2, o]);
  const fade = (k: number) => Math.max(0.35, 1 - k * 0.16);
  const loin = Math.min(PROFONDEUR, d.portee ?? PROFONDEUR);
  // 6.5 : sous la neige, le sol du dehors blanchit et l'eau gèle.
  const enneige = meteo === 'neige';
  const gel = eauGelee(meteo);
  const solDehors = (c: Case, p: { x: number; y: number }) => c !== 'W' && !bloqueVue(c) && (dehorsEn(d, p.x, p.y) || c === 'A' || c === 'R');
  // 6.2 : à ciel ouvert, pas de plafond, et les étoiles (6.3 : aussi sur un coffre, un piège, une entrée posés dehors).
  const dehors = (k: number) => {
    const p = devant(d, k, 0);
    // 6.4.1 : l'eau, les haies, les arbres et les rochers sont dehors aussi : pas de plafond au-dessus ; 6.50 : la ville aussi.
    return dehorsEn(d, p.x, p.y) || 'WHARJBQ'.includes(relative(d, k, 0));
  };
  if (dehors(0)) etoiles(L, d.cap);
  for (let k = 0; k < loin; k++) {
    const a = rect(k);
    const b = rect(k + 1);
    const o = fade(k);
    // Les côtés.
    for (const cote of [-1, 1] as const) {
      const xa = cote < 0 ? a.l : a.r;
      const xb = cote < 0 ? b.l : b.r;
      const c = relative(d, k, cote);
      const pCote = devant(d, k, cote);
      const desCote = bloqueVue(c) ? dessinDe(c, pCote) : undefined;
      if (desCote) {
        // 6.8 : le mur du set, de côté : le côté redessiné à la main, ou la face mise en perspective.
        const haie = c === 'H';
        const ya = haie ? a.b - (a.b - a.t) * HAIE : a.t;
        const yb = haie ? b.b - (b.b - b.t) * HAIE : b.t;
        if (haie) D.push({ pts: [[xa, ya], [xb, yb], [xb, b.b], [xa, a.b]], o: 1, sorte: 'masque' });
        if (!desCote.sansContour) {
          seg(xa, ya, xb, yb, o);
          seg(xa, a.b, xb, b.b, o);
          seg(xb, yb, xb, b.b, o);
          if (k === 0) seg(xa, ya, xa, a.b, o);
        }
        const main = cote < 0 ? desCote.gauche : desCote.droite;
        if (main?.length) tracer(L, main, cote < 0 ? trapeze(xa, xb, ya, yb, a.b, b.b) : trapeze(xb, xa, yb, ya, b.b, a.b), o);
        else
          tracer(
            L,
            desCote.face,
            homographie(cote < 0 ? [[xa, ya], [xb, yb], [xb, b.b], [xa, a.b]] : [[xb, yb], [xa, ya], [xa, a.b], [xb, b.b]]),
            o,
          );
      } else if (estHaie(c)) {
        // 6.4.1 : une haie basse sur le côté, au sommet arrondi, et ses stries.
        const ya = a.b - (a.b - a.t) * hauteurHaie(c);
        const yb = b.b - (b.b - b.t) * hauteurHaie(c);
        D.push({ pts: [[xa, ya], [xb, yb], [xb, b.b], [xa, a.b]], o: 1, sorte: 'masque' });
        bosses(L, xa, ya, xb, yb, o, Math.max(2, 5 - k));
        seg(xa, a.b, xb, b.b, o);
        seg(xb, yb, xb, b.b, o);
        if (k === 0) seg(xa, ya, xa, a.b, o);
        stries(L, [{ x: xa, haut: ya, bas: a.b }, { x: xb, haut: yb, bas: b.b }], o, Math.max(2, 5 - k));
      } else if (bloqueVue(c)) {
        seg(xa, a.t, xb, b.t, o);
        seg(xa, a.b, xb, b.b, o);
        seg(xb, b.t, xb, b.b, o);
        if (k === 0) seg(xa, a.t, xa, a.b, o);
        // 6.50 : la façade d'un immeuble, de côté, qui fuit vers l'horizon.
        if (c === 'B' || c === 'Q')
          tracer(L, c === 'Q' ? FACADE_PORTE : FACADE, homographie(cote < 0 ? [[xa, a.t], [xb, b.t], [xb, b.b], [xa, a.b]] : [[xb, b.t], [xa, a.t], [xa, a.b], [xb, b.b]]), o);
        // 6.8 : un mur libre sans dessin, de côté : un petit losange au milieu.
        if (c === 'L') {
          const m: Point = [(xa + xb) / 2, (a.t + a.b + b.t + b.b) / 4];
          const s = Math.abs(xb - xa) * 0.25;
          L.push([m[0], m[1] - s * 1.4, m[0] + s, m[1], o], [m[0] + s, m[1], m[0], m[1] + s * 1.4, o], [m[0], m[1] + s * 1.4, m[0] - s, m[1], o], [m[0] - s, m[1], m[0], m[1] - s * 1.4, o]);
        }
      } else {
        // Un passage : on voit la paroi du fond du couloir de côté, s'il y en a une.
        const fond = bloqueVue(relative(d, k + 1, cote)) ? relative(d, k + 1, cote) : bloqueVue(relative(d, k, cote * 2)) ? relative(d, k, cote * 2) : undefined;
        const pFond = bloqueVue(relative(d, k + 1, cote)) ? devant(d, k + 1, cote) : devant(d, k, cote * 2);
        const desFond = fond ? dessinDe(fond, pFond) : undefined;
        if (fond && desFond) paroiFace(L, D, fond, { l: Math.min(xa, xb), r: Math.max(xa, xb), t: b.t, b: b.b }, o, false, desFond);
        else if (fond && estHaie(fond)) haieFace(L, D, Math.min(xa, xb), Math.max(xa, xb), b.t, b.b, o, 2, false, hauteurHaie(fond));
        else if (fond === 'B' || fond === 'Q') paroiFace(L, D, fond, { l: Math.min(xa, xb), r: Math.max(xa, xb), t: b.t, b: b.b }, o, false);
        else if (fond) {
          seg(xa, b.t, xb, b.t, o);
          seg(xa, b.b, xb, b.b, o);
          seg(xa, b.t, xa, b.b, o);
          seg(xb, b.t, xb, b.b, o);
        }
        // 6.4.1 : l'eau sur le côté, en dalles bleues ; 6.5 : gelée ou sous la neige.
        const pc = devant(d, k, cote);
        const ic = indice(d, pc.x, pc.y);
        if (c === 'W' || (enneige && solDehors(c, pc))) {
          const la = a.r - a.l;
          const lb = b.r - b.l;
          const pa: [number, number] = cote < 0 ? [a.l - la, a.b] : [a.r, a.b];
          const pb: [number, number] = cote < 0 ? [a.l, a.b] : [a.r + la, a.b];
          const qa: [number, number] = cote < 0 ? [b.l - lb, b.b] : [b.r, b.b];
          const qb: [number, number] = cote < 0 ? [b.l, b.b] : [b.r + lb, b.b];
          if (c === 'W') eau(L, D, pa, pb, a.b, qa, qb, b.b, o, gel, ic);
          else neige(L, D, pa, pb, a.b, qa, qb, b.b, o, ic);
        }
        // 6.50 : la chaussée et le passage piéton, sur le côté.
        if (c === 'Z' || c === 'X') {
          const la = a.r - a.l;
          const lb = b.r - b.l;
          const pa: Point = cote < 0 ? [a.l - la, a.b] : [a.r, a.b];
          const pb: Point = cote < 0 ? [a.l, a.b] : [a.r + la, a.b];
          const qa: Point = cote < 0 ? [b.l - lb, b.b] : [b.r, b.b];
          const qb: Point = cote < 0 ? [b.l, b.b] : [b.r + lb, b.b];
          solVille(L, D, c, pa, pb, qa, qb, o, traverseeVerticale(d, pc.x, pc.y) === (d.cap % 2 === 0));
        }
        // Le sol du passage.
        seg(xa, a.b, xb, b.b, o * 0.45);
        // 6.8 : les dalles et la voûte du set, sur le côté (sous terre seulement).
        if ((sol || plafond) && c !== 'W' && !dehorsEn(d, pc.x, pc.y)) {
          const la = a.r - a.l;
          const lb = b.r - b.l;
          // Les bords gauche et droit de la case voisine, de près (n) et de loin (f).
          const bords = (cc: Rect, l: number): [number, number] => (cote < 0 ? [cc.l - l, cc.l] : [cc.r, cc.r + l]);
          const [na, nb] = bords(a, la);
          const [fa, fb] = bords(b, lb);
          if (sol) tracer(L, sol, homographie([[fa, b.b], [fb, b.b], [nb, a.b], [na, a.b]]), o * 0.8);
          if (plafond && !dehors(k)) tracer(L, plafond, homographie([[na, a.t], [nb, a.t], [fb, b.t], [fa, b.t]]), o * 0.8);
        }
        // Un arbre ou un rocher, sur le côté (6.2).
        if (k >= 1) {
          const p = devant(d, k, cote);
          obstacle(c, milieu(k), cote, L, o, arbreMort(indice(d, p.x, p.y)));
        }
      }
    }
    // Le sol et le plafond, en lignes fines, pour la profondeur (pas de plafond à ciel ouvert).
    seg(b.l, b.b, b.r, b.b, o * 0.45);
    if (!dehors(k) && !dehors(k + 1)) seg(b.l, b.t, b.r, b.t, o * 0.3);
    // 6.4.1 : l'eau devant, en dalles bleues ; 6.5 : gelée, ou le sol sous la neige.
    const cf = relative(d, k, 0);
    const pf = devant(d, k, 0);
    if (k >= 1 && cf === 'W') eau(L, D, [a.l, a.b], [a.r, a.b], a.b, [b.l, b.b], [b.r, b.b], b.b, o, gel, indice(d, pf.x, pf.y));
    else if (cf === 'Z' || cf === 'X') solVille(L, D, cf, [a.l, a.b], [a.r, a.b], [b.l, b.b], [b.r, b.b], o, traverseeVerticale(d, pf.x, pf.y) === (d.cap % 2 === 0));
    else if (enneige && solDehors(cf, pf)) neige(L, D, [a.l, a.b], [a.r, a.b], a.b, [b.l, b.b], [b.r, b.b], b.b, o, indice(d, pf.x, pf.y));
    // 6.8 : les dalles du sol et la voûte du set, dans la case devant (sous terre seulement).
    if ((sol || plafond) && cf !== 'W' && !bloqueVue(cf) && !dehorsEn(d, pf.x, pf.y)) {
      if (sol) tracer(L, sol, homographie([[b.l, b.b], [b.r, b.b], [a.r, a.b], [a.l, a.b]]), o * 0.8);
      if (plafond && !dehors(k)) tracer(L, plafond, homographie([[a.l, a.t], [a.r, a.t], [b.r, b.t], [b.l, b.t]]), o * 0.8);
    }
    // Ce qui se trouve dans la case devant (coffre, escalier, échelle, piège découvert, arbre, rocher, caverne).
    if (k >= 1 || relative(d, 0, 0) === 'E') objet(d, k, L, o);
    // La paroi d'en face.
    const face = relative(d, k + 1, 0);
    if (bloqueVue(face)) {
      paroiFace(L, D, face, b, o, k <= 1, dessinDe(face, devant(d, k + 1, 0)));
      return L;
    }
  }
  return L;
}

/** 6.2 : un arbre ou un rocher, au centre m de sa case ; `cote` le décale d'une case (−1 gauche, 1 droite). 6.4.1 : l'eau est au sol, en dalles. */
function obstacle(c: Case, m: Rect, cote: number, L: Ligne[], o: number, mort = false) {
  if (c !== 'A' && c !== 'R') return;
  const larg = m.r - m.l;
  const cx = (m.l + m.r) / 2 + cote * larg;
  const w = larg * 0.28;
  const sol = m.b;
  const seg = (x1: number, y1: number, x2: number, y2: number, oo = o) => L.push([x1, y1, x2, y2, oo]);
  if (c === 'A' && mort) {
    // 6.4.1 : un arbre mort, rien que des branches nues.
    const haut = m.t + (m.b - m.t) * 0.08;
    const fut = sol - (sol - haut) * 0.5;
    const t = w * 0.16;
    seg(cx - t, sol, cx - t * 0.55, fut);
    seg(cx + t, sol, cx + t * 0.55, fut);
    seg(cx - t * 1.9, sol, cx - t, sol - t);
    seg(cx + t * 1.9, sol, cx + t, sol - t);
    const H = fut - haut;
    const branche = (x: number, y: number, ang: number, long: number, n: number, oo: number) => {
      const x2 = x + Math.cos(ang) * long;
      const y2 = y - Math.sin(ang) * long;
      seg(x, y, x2, y2, oo);
      if (n > 0) {
        branche(x2, y2, ang + 0.5, long * 0.62, n - 1, oo * 0.85);
        branche(x2, y2, ang - 0.42, long * 0.58, n - 1, oo * 0.85);
      }
    };
    branche(cx, fut, Math.PI / 2 + 0.55, H * 0.42, 2, o);
    branche(cx, fut, Math.PI / 2 - 0.5, H * 0.46, 2, o);
    branche(cx, fut + H * 0.12, Math.PI / 2 - 0.05, H * 0.55, 1, o);
    // Une branche cassée, plus bas.
    seg(cx + t * 0.6, fut + H * 0.35, cx + w * 0.75, fut + H * 0.22, o * 0.8);
  } else if (c === 'A') {
    // Un tronc, puis une couronne ronde qui monte presque au ciel.
    const haut = m.t + (m.b - m.t) * 0.05;
    const fut = sol - (sol - haut) * 0.42;
    const t = w * 0.18;
    seg(cx - t, sol, cx - t * 0.7, fut);
    seg(cx + t, sol, cx + t * 0.7, fut);
    seg(cx - t * 1.8, sol, cx - t, sol - t);
    seg(cx + t * 1.8, sol, cx + t, sol - t);
    const ry = (fut - haut) / 2;
    const rx = w * 1.25;
    const cy = haut + ry;
    // Le bord du feuillage, festonné : des touffes de feuilles tout autour.
    const n = 22;
    const touffe = (j: number) => (j % 2 ? 1 : 0.84 + 0.06 * ((j * 7) % 3));
    for (let j = 0; j < n; j++) {
      const a1 = (j / n) * Math.PI * 2;
      const a2 = ((j + 1) / n) * Math.PI * 2;
      const r1 = touffe(j);
      const r2 = touffe(j + 1);
      seg(cx + Math.cos(a1) * rx * r1, cy + Math.sin(a1) * ry * r1, cx + Math.cos(a2) * rx * r2, cy + Math.sin(a2) * ry * r2);
    }
    // Deux branches dans le feuillage.
    seg(cx, fut, cx - rx * 0.4, cy, o * 0.45);
    seg(cx, fut, cx + rx * 0.35, cy - ry * 0.2, o * 0.45);
  } else if (c === 'R') {
    // Un bloc de pierre, irrégulier, et sa fissure.
    const h = w * 1.1;
    const p: [number, number][] = [
      [cx - w * 1.3, sol],
      [cx - w * 1.2, sol - h * 0.55],
      [cx - w * 0.6, sol - h],
      [cx + w * 0.4, sol - h * 0.92],
      [cx + w * 1.15, sol - h * 0.5],
      [cx + w * 1.3, sol],
    ];
    for (let j = 0; j < p.length - 1; j++) seg(p[j]![0], p[j]![1], p[j + 1]![0], p[j + 1]![1]);
    seg(cx - w * 1.3, sol, cx + w * 1.3, sol);
    seg(cx - w * 0.2, sol - h * 0.95, cx, sol - h * 0.5, o * 0.45);
    seg(cx, sol - h * 0.5, cx - w * 0.15, sol - h * 0.2, o * 0.45);
  }
}

/** Un coffre, un escalier ou un piège découvert, posé au sol de la case k. */
function objet(d: Donjon, k: number, L: Ligne[], o: number) {
  const c = relative(d, k, 0);
  const cap = d.cap;
  const DX = [0, 1, 0, -1][cap]!;
  const DY = [-1, 0, 1, 0][cap]!;
  const i = indice(d, d.x + DX * k, d.y + DY * k);
  const m = milieu(k);
  const cx = (m.l + m.r) / 2;
  const w = (m.r - m.l) * 0.28;
  const sol = m.b;
  const seg = (x1: number, y1: number, x2: number, y2: number) => L.push([x1, y1, x2, y2, o]);
  if (c === 'C' && !d.faits.includes(i)) {
    const h = w * 0.6;
    seg(cx - w, sol, cx + w, sol);
    seg(cx - w, sol - h, cx + w, sol - h);
    seg(cx - w, sol, cx - w, sol - h);
    seg(cx + w, sol, cx + w, sol - h);
    seg(cx - w, sol - h, cx - w * 0.8, sol - h * 1.5);
    seg(cx + w, sol - h, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.8, sol - h * 1.5, cx + w * 0.8, sol - h * 1.5);
    seg(cx - w * 0.15, sol - h * 0.7, cx + w * 0.15, sol - h * 0.7);
  } else if (c === 'S') {
    for (let j = 0; j < 4; j++) {
      const y = sol - (j * w) / 3;
      const r = w * (1.4 - j * 0.25);
      seg(cx - r, y, cx + r, y);
    }
    seg(cx - w * 1.4, sol, cx - w * 0.65, sol - w);
    seg(cx + w * 1.4, sol, cx + w * 0.65, sol - w);
  } else if (c === 'E') {
    // Une échelle : deux montants du sol au plafond, et ses barreaux.
    const e = w * 0.55;
    seg(cx - e, m.b, cx - e, m.t);
    seg(cx + e, m.b, cx + e, m.t);
    const n = 7;
    for (let j = 1; j < n; j++) {
      const y = m.b - ((m.b - m.t) * j) / n;
      seg(cx - e, y, cx + e, y);
    }
  } else if (c === 'T' && (d.faits.includes(i) || d.reperes?.includes(i))) {
    seg(cx - w, sol - w * 0.2, cx + w, sol + w * 0.05);
    seg(cx + w, sol - w * 0.2, cx - w, sol + w * 0.05);
  } else if (c === 'K') {
    // 6.2 : une entrée de caverne, une arche sombre dans la roche.
    const h = (m.b - m.t) * 0.62;
    const r = w * 1.05;
    seg(cx - r, sol, cx - r, sol - h + r);
    seg(cx + r, sol, cx + r, sol - h + r);
    const n = 8;
    for (let j = 0; j < n; j++) {
      const a1 = Math.PI + (j / n) * Math.PI;
      const a2 = Math.PI + ((j + 1) / n) * Math.PI;
      seg(cx + Math.cos(a1) * r, sol - h + r + Math.sin(a1) * r, cx + Math.cos(a2) * r, sol - h + r + Math.sin(a2) * r);
    }
    // La roche autour, en ligne brisée.
    const R = r * 1.9;
    const roche: [number, number][] = [
      [cx - R, sol],
      [cx - R * 0.95, sol - h * 0.6],
      [cx - R * 0.55, sol - h * 1.12],
      [cx, sol - h * 1.25],
      [cx + R * 0.6, sol - h * 1.08],
      [cx + R, sol - h * 0.55],
      [cx + R * 1.02, sol],
    ];
    for (let j = 0; j < roche.length - 1; j++) seg(roche[j]![0], roche[j]![1], roche[j + 1]![0], roche[j + 1]![1]);
  } else if (c === 'U' || c === 'G') {
    // 6.50 : le poteau de l'arrêt de bus (un petit autobus sur le panneau) ou de la station de taxi (un damier).
    const px = cx + w * 1.1;
    const haut = m.t + (m.b - m.t) * 0.22;
    seg(px, sol, px, haut);
    const pw = w * 0.9;
    const ph = w * 0.62;
    const t0 = haut - ph;
    seg(px - pw, t0, px + pw, t0);
    seg(px + pw, t0, px + pw, haut);
    seg(px + pw, haut, px - pw, haut);
    seg(px - pw, haut, px - pw, t0);
    if (c === 'U') {
      const bx = pw * 0.65;
      const by = ph * 0.3;
      const mid = t0 + ph / 2;
      seg(px - bx, mid - by, px + bx, mid - by);
      seg(px + bx, mid - by, px + bx, mid + by);
      seg(px + bx, mid + by, px - bx, mid + by);
      seg(px - bx, mid + by, px - bx, mid - by);
      seg(px - bx * 0.5, mid + by, px - bx * 0.5, mid + by * 1.6);
      seg(px + bx * 0.5, mid + by, px + bx * 0.5, mid + by * 1.6);
    } else {
      for (let j = 1; j < 4; j++) seg(px - pw + (2 * pw * j) / 4, t0, px - pw + (2 * pw * j) / 4, haut);
      seg(px - pw, t0 + ph / 2, px + pw, t0 + ph / 2);
    }
  } else obstacle(c, m, 0, L, o, arbreMort(i));
}

export function VueFilDeFer({ d, alerte, meteo, ciel, son, set }: { d: Donjon; alerte?: boolean; meteo?: MeteoDonjon; ciel?: boolean; son?: boolean; set?: SetMurs }) {
  const [lignes, dalles] = useMemo(() => {
    const D: Dalle[] = [];
    return [lignesVue(d, D, meteo, set), D] as const;
  }, [d.x, d.y, d.z, d.cap, d.cases, d.faits.length, d.ouverts?.length, d.reperes?.length, d.portee, meteo, set]);
  return (
    <div class="vue-fildefer">
    <svg class={alerte ? 'fildefer alerte' : 'fildefer'} viewBox={`0 0 ${W} ${W}`} role="img" aria-label={t('donjon.vueAria', { cap: NOMS_CAPS[d.cap]! })}>
      <rect x="0.5" y="0.5" width={W - 1} height={W - 1} class="cadre" />
      {/* L'eau d'abord (dalles, joints, rides), puis le plein des haies qui la cachent, puis le fil de fer. */}
      {dalles.filter((p) => p.sorte !== 'masque').map((p, n) => (
        <polygon key={`d${n}`} class={p.sorte === 'neige' ? 'dalle-neige' : p.sorte === 'glace' ? 'dalle-glace' : p.sorte === 'chaussee' ? 'dalle-chaussee' : p.sorte === 'zebre' ? 'dalle-zebre' : 'dalle-eau'} points={p.pts.map(([x, y]) => `${x},${y}`).join(' ')} opacity={p.o} />
      ))}
      {lignes.filter((l) => l[5]).map(([x1, y1, x2, y2, o, sorte], n) => (
        <line key={`e${n}`} x1={x1} y1={y1} x2={x2} y2={y2} opacity={o ?? 1} class={sorte} />
      ))}
      {dalles.filter((p) => p.sorte === 'masque').map((p, n) => (
        <polygon key={`m${n}`} class="plein-haie" points={p.pts.map(([x, y]) => `${x},${y}`).join(' ')} />
      ))}
      {lignes.filter((l) => !l[5]).map(([x1, y1, x2, y2, o], n) => (
        <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} opacity={o ?? 1} />
      ))}
    </svg>
    {meteo && ciel && <Intemperies meteo={meteo} son={!!son} />}
    </div>
  );
}

/** 6.8 : lire un set de murs ('' : le Classique, rien à lire). */
export function useSetMurs(id: string | undefined): SetMurs | undefined {
  const [set, setSet] = useState<SetMurs>();
  useEffect(() => {
    let vivant = true;
    if (!id) setSet(undefined);
    else void base.setsMurs.get(id).then((s) => vivant && setSet(s));
    return () => {
      vivant = false;
    };
  }, [id]);
  return set;
}

// ---------------------------------------------------------------- la carte (cases vues)

/** 6.2 : ce qui barre le passage quand on s'y cogne. */
const OBSTACLES: Partial<Record<Case, Cle>> = {
  H: 'donjon.uneHaie', A: 'donjon.unArbre', R: 'donjon.unRocher', W: 'donjon.deLEau',
  // 6.50 : la ville.
  Z: 'ville.chaussee', B: 'ville.batiment', Q: 'ville.porteFermee', J: 'donjon.uneHaie',
};
/** 6.2 : la couleur du dehors sur la carte ; 6.50 : et de la ville. */
const CARTE_DEHORS: Partial<Record<Case, string>> = {
  O: 'dehors', H: 'haie', A: 'arbre', R: 'rocher', W: 'eau', K: 'caverne',
  V: 'trottoir', X: 'pieton', U: 'bus', G: 'taxi', Z: 'chaussee', B: 'batiment', Q: 'porte', J: 'haie',
};

function Carte({ d }: { d: Donjon }) {
  const c = Math.max(4, Math.min(14, Math.floor(300 / Math.max(d.largeur, d.hauteur))));
  const fleche = ['▲', '▶', '▼', '◀'][d.cap];
  const cases: preact.JSX.Element[] = [];
  for (let y = 0; y < d.hauteur; y++)
    for (let x = 0; x < d.largeur; x++) {
      const i = indice(d, x, y);
      if (d.vues[i] !== '1') continue;
      const k = caseEn(d, x, y);
      const cls =
        k === '#' || k === 'L' ? 'mur' : k === 'S' ? 'escalier' : k === 'E' ? 'echelle' : k === 'C' && !d.faits.includes(i) ? 'coffre' : k === 'T' && d.reperes?.includes(i) && !d.faits.includes(i) ? 'piege-vu' : CARTE_DEHORS[k] ?? 'sol';
      cases.push(<rect key={i} x={x * c} y={y * c} width={c} height={c} class={cls} />);
    }
  return (
    <svg class="carte-donjon" viewBox={`0 0 ${d.largeur * c} ${d.hauteur * c}`} role="img" aria-label={t('donjon.carteAria')}>
      {cases}
      <text x={d.x * c + c / 2} y={d.y * c + c * 0.8} class="heros" font-size={c}>
        {fleche}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------- la partie

const NOMS_ORIGINES = table<'hasard' | 'csv' | 'dessin'>({ hasard: 'donjon.origine.hasard', csv: 'donjon.origine.csv', dessin: 'donjon.origine.dessin' });
const nomsDonjons = (style: StyleDonjon = 'interieur') => t(style === 'marais' ? 'donjon.nomsMarais' : style === 'foret' ? 'donjon.nomsForet' : style === 'haies' ? 'donjon.nomsHaies' : style === 'mixte' ? 'donjon.nomsMixte' : 'donjon.noms').split('|');

type Etat =
  | { type: 'rien' }
  | { type: 'rencontre'; r: Rencontre }
  /** Un coffre (i : sa case), ou un trésor donné par une action (i = −1). */
  | { type: 'coffre'; i: number; choix?: Trouvaille[] }
  | { type: 'piege'; i: number; p: Piege }
  /** Un piège repéré avant de marcher dessus : le désamorcer, l'enjamber, ou reculer. */
  | { type: 'piege-repere'; i: number; p: Piege; jet?: 'desamorcer' | 'enjamber'; note?: string }
  | { type: 'escalier' }
  | { type: 'repos'; court?: boolean }
  /** Le bouton Action : on choisit le verbe, puis le complément. */
  | { type: 'action'; verbe?: Verbe }
  /** Une action qui demande un jet de dé. */
  | { type: 'test'; phrase: string; verbe: Verbe; jet: { quoi: string; dd: number }; reussite: Issue; echec: Issue; decl?: Declencheur }
  /** 6.3 : de l'eau devant : nager (un jet d'Athlétisme) ou rester sur la rive. */
  | { type: 'eau'; jet?: boolean }
  /** 6.5 : sous la neige, l'eau est gelée : traverser la glace (un jet d'Acrobaties) ou rester sur la rive. */
  | { type: 'glace'; jet?: boolean }
  /** 6.50 : dans un bâtiment de la ville ; en attente d'un badge (Rencontre ou Lieu). */
  | { type: 'batiment'; i: number; attente?: 'rencontre' | 'lieu' }
  /** 6.50 : à l'arrêt de bus ou à la station de taxi, le choix de la destination. */
  | { type: 'transport'; m: Transport; destinations?: Donjon[]; erreur?: string };

function Partie({ initial, onSortir, onAller, accueil }: { initial: Donjon; onSortir: () => void; onAller?: (d: Donjon, message?: string) => void; accueil?: string }) {
  const [d, setD] = useState(initial);
  /** 6.50 : changer de donjon (le taxi, le bus) : l'écran des donjons ouvre l'autre partie. */
  const allerAuDonjon = (x: Donjon, m?: string) => onAller?.(x, m);
  const reg = useReglages();
  const [etat, setEtat] = useState<Etat>({ type: 'rien' });
  /** 6.8 : le set de murs du donjon (ou celui des Réglages). */
  const set = useSetMurs(d.setId ?? reg.donjonSet);
  /** 6.3 : sur une entrée de caverne, la descente se raconte autrement qu'un escalier. */
  const caverneIci = caseEn(d, d.x, d.y) === 'K';
  /** 6.3 : les fuites de cette descente (le réglage peut les limiter). */
  const [fuites, setFuites] = useState(0);
  const [carte, setCarte] = useState(false);
  const [fiche, setFiche] = useState<Creature>();
  const [message, setMessage] = useState<string | undefined>(accueil);
  /** Le récit de la dernière action, en lettres vertes sous la vue. */
  const [recit, setRecit] = useState<{ phrase: string; texte: string }>();
  const [b, setB] = useState<Bestiaire & { univers: Univers[] }>();
  const [niveaux, setNiveaux] = useState<number[]>([1]);
  const [sac, setSac] = useState<string[]>([]);
  const [heros, setHeros] = useState<Heros[]>([]);
  const touche = useRef<{ x: number; y: number } | undefined>(undefined);
  /** 5.7 : les noms des lieux, pour les issues. */
  const [nomsLieux, setNomsLieux] = useState(new Map<string, string>());

  const relireSac = () => void listerObjets(base).then((o) => setSac(o.filter((x) => !x.epuise).map((x) => x.nom)));
  const relireHeros = () => void herosPresents(base).then((h) => setHeros(h.filter((x) => x.agonie?.etat !== 'mort')));
  useEffect(() => {
    void chargerBestiaireComplet(base).then(setB);
    void niveauxCompagnie(base).then((n) => setNiveaux(n.length ? n : [1]));
    void listerLieux(base).then((l) => setNomsLieux(new Map(l.map((x) => [x.id, x.nom]))));
    relireHeros();
    relireSac();
  }, []);

  // L'équipement de la Compagnie : la lumière (ou la vision dans le noir) règle jusqu'où l'on voit.
  // 6.2 : à ciel ouvert, on voit loin, avec ou sans torche.
  const eq = useMemo(() => equipement(sac, heros), [sac, heros]);
  const cielOuvert = dehorsEn(d, d.x, d.y);
  // 6.5 : la météo du jour (sans quête, celle de la saison), si elle est permise dans les Réglages.
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  useEffect(() => {
    void lireEtat(base).then((e) => setTypeMeteo(e.etat === 'E0' ? undefined : e.journee?.meteo?.type));
  }, []);
  const [meteoHorsQuete] = useState(() => tirerMeteo('tempere', saisonReelle(new Date()), undefined, Math.random).type);
  const meteo = meteoDuDonjon(typeMeteo ?? meteoHorsQuete, reg.donjonMeteos);
  const portee = cielOuvert ? porteeDehors(meteo) : porteeVue(eq);
  useEffect(() => {
    if (d.portee !== portee) setD((v) => voir({ ...v, portee }));
  }, [portee]);
  const debout = heros.filter((h) => h.pv.actuels > 0);
  const tete = debout.find((h) => h.id === d.tete) ?? debout[0] ?? heros[0];
  const pp = debout.length ? Math.max(...debout.map((h) => calculer(h).perceptionPassive)) : 10;
  const vigie = debout.find((h) => calculer(h).perceptionPassive === pp);
  useEffect(() => {
    void enregistrerDonjon(base, d);
  }, [d]);

  const niveau = Math.max(...niveaux);
  const bloque = etat.type !== 'rien';
  const z = d.z ?? 0;
  // Dans un donjon au hasard, le caveau reste secret tant qu'on n'y est pas descendu.
  const multi = nbNiveaux(d) > 1 && (d.origine !== 'hasard' || z > 0);

  /** Ce que la case dit d'elle-même en y arrivant : une échelle, un escalier qui remonte. */
  const annoncer = (x: Donjon) => {
    const ici = caseBrute(x, x.x, x.y);
    const p = passages(x);
    const issue = issueIci(x);
    if (issue?.lieuId) setMessage(t('donjon.issueVers', { lieu: nomsLieux.get(issue.lieuId) ?? t('donjon.unLieu') }));
    // 6.50 : l'arrêt de bus, la station de taxi.
    else if (ici === 'U' || ici === 'G') setMessage(t(ici === 'U' ? 'ville.arret.bus' : 'ville.arret.taxi'));
    else if (ici === 'E')
      setMessage(
        t(p.monter && p.descendre ? 'donjon.echelleMonteDescend' : p.monter ? 'donjon.echelleMonte' : p.descendre ? 'donjon.echelleDescend' : 'donjon.echelle'),
      );
    else if (lienIci(x)) setMessage(t('donjon.lienIci', { n: lienIci(x)!.z + 1 }));
    else if (p.monter) setMessage(t('donjon.escalierRemonte'));
  };

  const declencher = (x: Donjon, e: Evenement | undefined) => {
    if (!e) return annoncer(x);
    if (e.type === 'coffre') setEtat({ type: 'coffre', i: e.i });
    else if (e.type === 'escalier') setEtat({ type: 'escalier' });
    else if (e.type === 'piege-repere') setEtat({ type: 'piege-repere', i: e.i, p: tirerPiege(niveau, x.etage, Math.random) });
    else if (e.type === 'piege') {
      setEtat({ type: 'piege', i: e.i, p: tirerPiege(niveau, x.etage, Math.random) });
      setD(marquerFait(x, e.i));
    } else if (e.type === 'rencontre' && b) {
      const r = rencontre(b, x, niveaux);
      setD(reposerRencontres(x));
      if (r) lancerRencontre(x, r);
    }
  };
  const lancerRencontre = (x: Donjon, r: Rencontre) => {
    setEtat({ type: 'rencontre', r });
    void noterDonjon(base, t('donjon.surgit', { nom: x.nom, qui: `${r.nombre > 1 ? `${r.nombre} × ` : ''}${r.creature.nom}` }));
  };

  const geste = (g: Geste) => {
    if (bloque) return;
    setMessage(undefined);
    setRecit(undefined);
    const r = bouger(d, g);
    // La Perception passive veille à chaque pas : un piège devant, un courant d'air dans un mur.
    const pa = perceptionPassive(r.d, pp);
    setD(pa.d);
    const vu = pa.pieges.length
      ? vigie
        ? t('donjon.repere', { qui: vigie.nom })
        : t('donjon.reperesTu')
      : pa.secrets.length
        ? vigie
          ? t('donjon.sent', { qui: vigie.nom })
          : t('donjon.sensTu')
        : undefined;
    // 6.73 : un monstre posté sur cette case : on le rencontre, une fois.
    const poste = r.deplace && b ? posteIci(pa.d) : undefined;
    if (poste && b) {
      const rp = rencontrePostee(b, pa.d, poste);
      const x = { ...pa.d, postesVus: [...(pa.d.postesVus ?? []), poste.id] };
      setD(x);
      if (rp) lancerRencontre(x, rp);
    } else if (r.deplace) declencher(pa.d, evenementSur(pa.d, Math.random, FACTEUR_RENCONTRES[reg.donjonRencontres]));
    else if (g === 'avancer' || g === 'reculer') {
      // 6.2 : ce qui barre le passage, nommé (un mur, une haie, un arbre, un rocher, l'eau).
      const obstacle = relative(d, g === 'avancer' ? 1 : -1, 0);
      // 6.3 : de l'eau devant soi : on peut tenter la nage.
      if (g === 'avancer' && obstacle === 'W') setEtat({ type: eauGelee(meteo) ? 'glace' : 'eau' });
      else setMessage(t(OBSTACLES[obstacle] ?? 'donjon.unMur'));
    }
    if (vu) setMessage(vu);
  };

  // ------------------------------------------------ changer de niveau ou d'étage
  const etageSuivant = () => {
    // Un étage neuf n'a qu'une entrée : elle garde le lieu par où l'on est venu.
    const lieuEtage = d.porteActuelle ?? lieuxDuDonjon(d)[0];
    const x = nouveauDonjon(avecCaveau(genererDonjon(d.etage + 1, Math.random), Math.random), d.nom, 'hasard', {
      etage: d.etage + 1,
      ...(d.universId ? { universId: d.universId } : {}),
      ...(lieuEtage ? { lieuId: lieuEtage } : {}),
    });
    setD({ ...x, id: d.id, creeLe: d.creeLe, ...(d.porteActuelle ? { porteActuelle: d.porteActuelle } : {}) });
    setEtat({ type: 'rien' });
    setRecit(undefined);
    void noterDonjon(base, t('donjon.etageSuivant', { nom: d.nom, n: d.etage + 1 }), 'lieu');
  };
  const changer = (dz: 1 | -1) => {
    const x = changerNiveau(d, dz);
    setD(x);
    setEtat({ type: 'rien' });
    // 6.73 : un lien peut mener plus bas, plus haut, ou ailleurs sur le même niveau.
    const de = d.z ?? 0;
    const a = x.z ?? 0;
    setMessage(a === de ? t('donjon.tuPasses', { x: deux(x.x), y: deux(x.y) }) : t(a > de ? 'donjon.tuDescends' : 'donjon.tuMontes', { n: a + 1 }));
  };
  const descendre = () => {
    const p = passages(d);
    if (p.descendre === 'etage') etageSuivant();
    else if (p.descendre === 'niveau') changer(1);
  };

  // ------------------------------------------------ le bouton Action
  const choisirComplement = (v: Verbe, c: ChoixComplement) => {
    const ph = phrase(v, c);
    const r = resoudre(d, v, c, Math.random);
    setMessage(undefined);
    if (r.type === 'monter') {
      setRecit({ phrase: ph, texte: t('donjon.barreaux') });
      return changer(-1);
    }
    if (r.type === 'descendre') {
      setRecit({ phrase: ph, texte: t('donjon.aTatons') });
      return descendre();
    }
    if (r.type === 'coffre') {
      setRecit(undefined);
      return setEtat({ type: 'coffre', i: indice(d, d.x, d.y) });
    }
    if (r.type === 'issue') return void appliquer(ph, r.issue, true, r.decl);
    if (r.test.type === 'objet') {
      const a = possede(sac, r.test.nom);
      return void appliquer(ph, a ? r.reussite : r.echec, a, r.decl);
    }
    setEtat({ type: 'test', phrase: ph, verbe: v, jet: r.test, reussite: r.reussite, echec: r.echec, ...(r.decl ? { decl: r.decl } : {}) });
  };

  /** Ce qui arrive : le texte, puis l'effet (passage, objet, trésor, rencontre, piège). */
  const appliquer = async (ph: string, issue: Issue, reussi: boolean, decl?: Declencheur) => {
    let x = d;
    if (decl?.unique && reussi) x = { ...x, joues: [...(x.joues ?? []), decl.id] };
    const e = issue.effet;
    let suite: Etat = { type: 'rien' };
    let texte = issue.texte?.trim() ?? '';
    if (e.type === 'ouvrir') {
      const i = e.cible ?? passageLePlusProche(x, decl?.x ?? x.x, decl?.y ?? x.y, decl?.z ?? z);
      if (i !== undefined && !x.ouverts?.includes(i)) {
        x = ouvrirPassage(x, i);
        texte ||= t('donjon.grondement');
      }
    } else if (e.type === 'objet' && e.nom.trim()) {
      const tr: Trouvaille = { type: 'objet', nom: e.nom.trim(), sorte: 'divers', quantite: 1 };
      const entree = await noterDonjon(base, t('donjon.trouvaille', { nom: tr.nom, donjon: x.nom }), 'trouvaille');
      await ajouterTrouvaille(base, entree, tr);
      relireSac();
      texte = `${texte}${texte ? ' ' : ''}${t('donjon.tuPrends', { nom: tr.nom })}`;
    } else if (e.type === 'reperer') {
      const r = repererPieges(x);
      x = r.d;
      texte = `${texte}${texte ? ' ' : ''}${r.n ? tp('donjon.piegesReperes', r.n) : t('donjon.voieSure')}`;
    } else if (e.type === 'tresor') {
      suite = { type: 'coffre', i: -1 };
    } else if (e.type === 'piege') {
      suite = { type: 'piege', i: -1, p: tirerPiege(niveau, x.etage, Math.random) };
    } else if (e.type === 'rencontre' && b) {
      const r = e.creature?.trim() ? rencontreNommee(b, e.creature) : rencontre(b, x, niveaux);
      if (r) {
        x = reposerRencontres(x);
        setD(x);
        setRecit({ phrase: ph, texte: texte || '…' });
        return lancerRencontre(x, r);
      }
    }
    if (e.type !== 'rien' && e.type !== 'reperer') void noterDonjon(base, t('donjon.journalPhrase', { nom: x.nom, phrase: `${ph}${texte ? ` — ${texte}` : ''}` }));
    setD(x);
    setRecit({ phrase: ph, texte: texte || (reussi ? t('donjon.cestFait') : t('action.rien')) });
    setEtat(suite);
  };

  /** Se reposer : le d6 dit si l'on est dérangé ; dérangé, une rencontre surgit. */
  const reposer = async (long: boolean) => {
    const de = jeterFormule(t(long ? 'donjon.reposLongDerange' : 'donjon.reposCourtDerange'), '1d6').total;
    const derange = de <= (long ? 2 : 1);
    if (derange && b) {
      const r = rencontre(b, d, niveaux);
      if (long) await reposDeLaCompagnie(base, 'court');
      relireHeros();
      signalerHeros();
      setRecit({
        phrase: t(long ? 'repos.long' : 'repos.court'),
        texte: t(long ? 'donjon.reveilSursaut' : 'donjon.pasApprochent'),
      });
      void noterDonjon(base, t(long ? 'donjon.reposDerange.long' : 'donjon.reposDerange.court', { nom: d.nom }));
      if (r) return lancerRencontre(d, r);
      return setEtat({ type: 'rien' });
    }
    if (!long) return setEtat({ type: 'repos', court: true });
    await reposDeLaCompagnie(base, 'long');
    relireHeros();
    signalerHeros();
    setD(reposerRencontres(d));
    setEtat({ type: 'rien' });
    setRecit({ phrase: t('repos.long'), texte: t('donjon.huitHeures') });
    void noterDonjon(base, t('donjon.reposLongJournal', { nom: d.nom }));
  };

  // Le clavier : flèches ou ZQSD / WASD, A et E pour pivoter, Entrée pour agir, M pour la carte.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const balise = (e.target as HTMLElement | null)?.tagName;
      if (balise === 'INPUT' || balise === 'TEXTAREA' || balise === 'SELECT') return;
      const k = e.key.toLowerCase();
      const g: Geste | undefined =
        k === 'arrowup' || k === 'z' || k === 'w' ? 'avancer' : k === 'arrowdown' || k === 's' ? 'reculer' : k === 'arrowleft' || k === 'q' || k === 'a' ? 'gauche' : k === 'arrowright' || k === 'd' || k === 'e' ? 'droite' : undefined;
      if (g) {
        e.preventDefault();
        geste(g);
      } else if (k === 'm') setCarte((c) => !c);
      else if (k === 'enter' && etat.type === 'rien') setEtat({ type: 'action' });
      else if (k === 'escape' && etat.type === 'action') setEtat({ type: 'rien' });
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });

  // Glisser du doigt sur la vue : haut avance, bas recule, côtés pivotent.
  const debut = (e: TouchEvent) => {
    const t = e.touches[0];
    if (t) touche.current = { x: t.clientX, y: t.clientY };
  };
  const fin = (e: TouchEvent) => {
    const t = e.changedTouches[0];
    const a = touche.current;
    touche.current = undefined;
    if (!t || !a) return;
    const dx = t.clientX - a.x;
    const dy = t.clientY - a.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    geste(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy < 0 ? 'avancer' : 'reculer');
  };

  if (fiche) return <FicheCreature c={fiche} onRetour={() => setFiche(undefined)} retour={t('donjon.retour')} />;

  const pe = passages(d);
  // 6.50 : en ville, la porte qu'on a devant soi, et l'arrêt où l'on se tient.
  const porte = d.ville ? porteDevant(d) : undefined;
  const ici = caseBrute(d, d.x, d.y);
  const transportIci = (['bus', 'taxi'] as Transport[]).find((m) => CASE_TRANSPORT[m] === ici);
  const entrer = (i: number) => {
    const b = batimentEn(d, i);
    void noterDonjon(base, t('ville.entre', { donjon: d.nom, nom: b.nom || t('ville.sansNom') }), 'lieu');
    setEtat({ type: 'batiment', i });
  };
  /** Quitter la partie pour un autre écran : la Quête saura nous ramener devant cette porte. */
  const sortirVers = (f: () => void) => {
    retenirRetourVille(d.id);
    f();
  };
  const partir = async (m: Transport, dest: Donjon) => {
    const tf = tarifDe(d, m);
    const b = payer(await lireBourse(base), tf.prix);
    if (!b) return setEtat({ type: 'transport', m, destinations: etat.type === 'transport' ? etat.destinations ?? [] : [], erreur: t('ville.pasAssez', { prix: prixLisible(tf.prix) }) });
    await base.meta.put({ cle: 'bourse', valeur: b });
    try {
      await laisserPasserTemps(base, tf.minutes / 60);
    } catch {
      // Hors d'une journée ouverte, le temps de la quête ne bouge pas.
    }
    await noterDonjon(base, t(`ville.trajet.${m}`, { donjon: d.nom, dest: dest.nom, duree: dureeLisible(tf.minutes), prix: prixLisible(tf.prix) }), 'route');
    // On descend à l'arrêt du même transport, s'il y en a un ; sinon à l'entrée.
    const arret = dest.cases.indexOf(CASE_TRANSPORT[m]);
    const plan = dest.largeur * dest.hauteur;
    const arrivee = arret >= 0 && arret < plan ? voir({ ...dest, x: arret % dest.largeur, y: Math.floor(arret / dest.largeur), z: 0 }) : dest;
    const x = await enregistrerDonjon(base, arrivee);
    allerAuDonjon(x, t('ville.arrive', { dest: x.nom }));
  };
  /** Pour les raccourcis Monter et Descendre : l'échelle, ou l'escalier. */
  const parLa: ChoixComplement = caseBrute(d, d.x, d.y) === 'E' ? { cle: 'echelle', nom: NOMS_COMPLEMENTS.echelle } : { cle: 'escalier', nom: NOMS_COMPLEMENTS.escalier };
  const enCours = etat.type === 'action' ? (etat.verbe ? `> ${NOMS_VERBES[etat.verbe].toUpperCase()} …` : '> …') : undefined;

  return (
    <section class="ecran donjon">
      <h1>{d.nom}</h1>
      <p class="contexte">
        {d.ville ? t('ville.titre') : t('donjon.etage', { n: d.etage })}
        {multi ? (d.origine === 'hasard' ? t('donjon.caveau') : t('donjon.niveauSur', { n: z + 1, total: nbNiveaux(d) })) : ''}
        {reg.donjonPosition ? '' : t('donjon.faceAu', { cap: NOMS_CAPS[d.cap]! })}
        {b && d.universId && d.universId !== SRD.id ? ` · ${b.univers.find((u) => u.id === d.universId)?.nom ?? ''}` : ''}
        {' · '}
        {cielOuvert ? `${t('donjon.cielOuvert')}${meteo ? ` · ${nomType(meteo).toLowerCase()}` : ''}` : eq.lumiere ? `☼ ${eq.lumiere.toLowerCase()}` : eq.visionNoir.length ? t('donjon.vision', { qui: eq.visionNoir.join(', ') }) : t('donjon.noir')}
      </p>
      {heros.length > 0 && (
        <div class="compagnie-donjon" aria-label={t('donjon.compagnieAria')}>
          {heros.map((h) => {
            const v = calculer(h);
            return (
              <button key={h.id} class={`${h.id === tete?.id ? 'en-tete' : ''}${h.pv.actuels < 1 ? ' a-terre' : ''}`} onClick={() => setD({ ...d, tete: h.id })}>
                {h.id === tete?.id ? '★ ' : ''}
                {h.nom} <span>{h.pv.actuels}/{v.pvMax}</span>
              </button>
            );
          })}
        </div>
      )}
      {reg.donjonPosition && <p class="hud-donjon">{position({ ...d, niveaux: multi ? nbNiveaux(d) : 1 })}</p>}
      <div class="cadre-vue" onTouchStart={debut} onTouchEnd={fin}>
        {carte ? (
          <Carte d={d} />
        ) : reg.donjonCouleurs ? (
          <VueCouleur d={d} alerte={etat.type === 'rencontre' || etat.type === 'piege'} meteo={meteo} ciel={cielOuvert} son={reg.donjonMeteoSon} />
        ) : (
          <VueFilDeFer d={d} alerte={etat.type === 'rencontre' || etat.type === 'piege'} meteo={meteo} ciel={cielOuvert} son={reg.donjonMeteoSon} set={set} />
        )}
        {etat.type === 'rencontre' && !carte && <Adversaire r={etat.r} />}
        {(enCours ?? message) && <p key={enCours ?? message} class="message-donjon">{enCours ?? message}</p>}
      </div>

      {recit && etat.type !== 'action' && (
        <div class="recit-donjon" aria-live="polite">
          <p class="recit-phrase">&gt; {recit.phrase.toUpperCase()}</p>
          <p>{recit.texte}</p>
        </div>
      )}

      {etat.type === 'rien' && (
        <>
          <div class="croix-donjon" aria-label={t('donjon.seDeplacer')}>
            <button class="pas" aria-label={t('donjon.pasGauche')} onClick={() => geste('pas-gauche')}>
              ⇤
            </button>
            <button aria-label={t('donjon.avancer')} onClick={() => geste('avancer')}>
              ▲
            </button>
            <button class="pas" aria-label={t('donjon.pasDroite')} onClick={() => geste('pas-droite')}>
              ⇥
            </button>
            <button aria-label={t('donjon.pivoterGauche')} onClick={() => geste('gauche')}>
              ↶
            </button>
            <button aria-label={t('donjon.reculer')} onClick={() => geste('reculer')}>
              ▼
            </button>
            <button aria-label={t('donjon.pivoterDroite')} onClick={() => geste('droite')}>
              ↷
            </button>
          </div>
          {(porte !== undefined || transportIci) && (
            <div class="croix-donjon action-donjon ville-actions">
              {porte !== undefined && (
                <button class="action" onClick={() => entrer(porte)}>
                  ⌂ {t('ville.entrerDans', { nom: batimentEn(d, porte).nom || t('ville.sansNom') })}
                </button>
              )}
              {transportIci && (
                <button
                  class="action"
                  onClick={async () => setEtat({ type: 'transport', m: transportIci, destinations: (await listerDonjons(base)).filter((x) => x.id !== d.id && !x.voyage) })}
                >
                  {t(`ville.prendre.${transportIci}`)}
                </button>
              )}
            </div>
          )}
          <div class="croix-donjon action-donjon">
            {pe.monter && <button onClick={() => choisirComplement('monter', parLa)}>{t('donjon.monter')}</button>}
            <button class="action" onClick={() => setEtat({ type: 'action' })}>
              {t('donjon.action')}
            </button>
            {pe.descendre && <button onClick={() => choisirComplement('descendre', parLa)}>{t('donjon.descendre')}</button>}
          </div>
        </>
      )}

      {etat.type === 'action' && (
        <div class="phrase-donjon">
          {!etat.verbe ? (
            <>
              <p class="recit-phrase">{t('donjon.queFais')}</p>
              <div class="croix-donjon verbes">
                {VERBES.map((v) => (
                  <button key={v.v} onClick={() => setEtat({ type: 'action', verbe: v.v })}>
                    {v.nom}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <p class="recit-phrase">{t('donjon.quoi', { verbe: NOMS_VERBES[etat.verbe] })}</p>
              <div class="complements">
                {complementsIci(d, sac).map((c) => (
                  <button key={c.cle + (c.objet ?? '')} class={c.cle === 'objet' ? 'objet' : ''} onClick={() => choisirComplement(etat.verbe!, c)}>
                    {c.cle === 'objet' ? c.objet : c.nom}
                  </button>
                ))}
              </div>
            </>
          )}
          <div class="rangee">
            {etat.verbe && (
              <Bouton discret icone="retour" onClick={() => setEtat({ type: 'action' })}>
                {t('donjon.autreVerbe')}
              </Bouton>
            )}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              {t('commun.annuler')}
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'batiment' && (() => {
        const bat = batimentEn(d, etat.i);
        const nom = bat.nom || t('ville.sansNom');
        return (
          <div class="carte batiment-ville">
            <p class="meteo-titre">⌂ {nom}</p>
            {!etat.attente ? (
              <>
                <p class="presage">{t('ville.queFaire')}</p>
                <div class="bloc">
                  {bat.choix.map((ch) => (
                    <button
                      key={ch}
                      class="ligne"
                      onClick={() => {
                        if (ch === 'songe') sortirVers(() => allerA({ onglet: 'des', desVue: 'songe' }));
                        else if (ch === 'films') sortirVers(() => allerA({ onglet: 'des', desVue: 'songe', banc: true }));
                        else {
                          retenirRetourVille(d.id);
                          setEtat({ type: 'batiment', i: etat.i, attente: ch });
                        }
                      }}
                    >
                      <span class="ligne-texte">
                        <span class="ligne-resume">{t(`ville.choix.${ch}`)}</span>
                      </span>
                      <span class="ligne-heure">▶</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p class="presage">{t(`ville.attente.${etat.attente}`, { nom })}</p>
                <p class="contexte">{t('ville.attente.aide')}</p>
                <div class="rangee">
                  <Bouton discret onClick={() => toucherSansNfc(etat.attente === 'rencontre' ? 'rencontre' : 'lieu')}>
                    {t('ville.sansBadge')}
                  </Bouton>
                </div>
              </>
            )}
            <div class="rangee">
              <Bouton
                discret
                onClick={() => {
                  oublierRetourVille();
                  setEtat({ type: 'rien' });
                }}
              >
                {t('ville.ressortir')}
              </Bouton>
            </div>
          </div>
        );
      })()}

      {etat.type === 'transport' && (() => {
        const tf = tarifDe(d, etat.m);
        return (
          <div class="carte transport-ville">
            <p class="meteo-titre">{t(`ville.prendre.${etat.m}`)}</p>
            <p class="contexte">{t('ville.tarif', { prix: prixLisible(tf.prix), duree: dureeLisible(tf.minutes) })}</p>
            {etat.erreur && <p class="carte info">{etat.erreur}</p>}
            <p class="presage">{t('ville.destination')}</p>
            {etat.destinations?.length ? (
              <div class="bloc">
                {etat.destinations.map((x) => (
                  <button key={x.id} class="ligne" onClick={() => void partir(etat.m, x)}>
                    <span class="ligne-texte">
                      <span class="ligne-resume">{x.nom}</span>
                      <span class="ligne-joueur">
                        {x.ville ? t('ville.titre') : NOMS_ORIGINES[x.origine]} · {x.largeur} × {x.hauteur}
                      </span>
                    </span>
                    <span class="ligne-heure">▶</span>
                  </button>
                ))}
              </div>
            ) : (
              <p class="contexte">{t('ville.aucuneDestination')}</p>
            )}
            <div class="rangee">
              <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
                {t('commun.annuler')}
              </Bouton>
            </div>
          </div>
        );
      })()}

      {etat.type === 'test' && (
        <JetAction
          phrase={etat.phrase}
          verbe={etat.verbe}
          jet={etat.jet}
          heros={debout}
          eq={eq}
          onResultat={(ok) => {
            const x = etat;
            void appliquer(x.phrase, ok ? x.reussite : x.echec, ok, x.decl);
          }}
          onAnnuler={() => setEtat({ type: 'rien' })}
        />
      )}

      {etat.type === 'rencontre' && (
        <div class="carte rencontre-b">
          <p class="presage">{etat.r.signe}</p>
          <p class="meteo-titre">
            {etat.r.nombre > 1 ? `${etat.r.nombre} × ` : ''}
            {etat.r.creature.nom}
          </p>
          <p class="contexte">
            {t('bestiaire.carteDetail', { fp: libelleFp(etat.r.creature.fp as Fp), xp: etat.r.xp, d: NOMS_DIFFICULTES[etat.r.difficulte] })}
          </p>
          <div class="rangee">
            <Bouton discret onClick={() => setFiche(etat.r.creature)}>
              {t('donjon.voirFiche')}
            </Bouton>
            <Bouton
              icone="combat"
              onClick={() => {
                void engagerCreature(etat.r.creature, etat.r.nombre);
                setEtat({ type: 'rien' });
                allerA({ onglet: 'grimoire', haut: 'combat' });
              }}
            >
              {t('donjon.combattre')}
            </Bouton>
            {(!reg.donjonFuites || fuites < reg.donjonFuites) && (
              <Bouton
                discret
                onClick={() => {
                  setD(bouger(d, 'reculer').d);
                  setEtat({ type: 'rien' });
                  setMessage(t('donjon.recules'));
                  setFuites((f) => f + 1);
                }}
              >
                {t('donjon.fuir')}
              </Bouton>
            )}
          </div>
          {reg.donjonFuites > 0 && (
            <p class="contexte">
              {fuites < reg.donjonFuites ? t('donjon.fuitesRestantes', { n: reg.donjonFuites - fuites }) : t('donjon.plusDeFuite')}
            </p>
          )}
        </div>
      )}

      {etat.type === 'coffre' && (
        <div class="carte">
          <p class="meteo-titre">{etat.i < 0 ? t('donjon.unTresor') : t('donjon.unCoffre')}</p>
          {!etat.choix ? (
            <>
              <p class="presage">{etat.i < 0 ? t('donjon.brille') : choisir(t('donjon.coffres').split('|'), () => (etat.i % 97) / 97)}</p>
              <div class="rangee">
                <Bouton onClick={() => setEtat({ ...etat, choix: proposerTrouvailles({ typeLieu: 'souterrain' }, niveau, Math.random, 3) })}>{etat.i < 0 ? t('donjon.regarder') : t('donjon.ouvrir')}</Bouton>
                <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
                  {t('donjon.laisser')}
                </Bouton>
              </div>
            </>
          ) : (
            <>
              <p class="contexte">{t('donjon.tuEnGardes')}</p>
              <div class="bloc">
                {etat.choix.map((tr) => (
                  <button
                    key={libelleTrouvaille(tr)}
                    class="ligne"
                    onClick={async () => {
                      const entree = await noterDonjon(base, t('donjon.trouvaille', { nom: libelleTrouvaille(tr), donjon: d.nom }), 'trouvaille');
                      await ajouterTrouvaille(base, entree, tr);
                      relireSac();
                      if (etat.i >= 0) setD(marquerFait(d, etat.i));
                      setEtat({ type: 'rien' });
                      setMessage(t('donjon.garde', { nom: libelleTrouvaille(tr) }));
                    }}
                  >
                    <span class="ligne-texte">
                      <span class="ligne-resume">{libelleTrouvaille(tr)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {etat.type === 'piege' && (
        <PiegeDeclenche
          p={etat.p}
          heros={debout}
          tete={tete}
          onFini={(bilan) => {
            void noterDonjon(base, t('donjon.piegeJournal', { nom: d.nom, piege: etat.p.nom, carac: NOMS_CARACS_LONGS[etat.p.carac], dd: etat.p.dd, bilan: bilan ? ` — ${bilan}` : '' }));
            relireHeros();
            signalerHeros();
            setEtat({ type: 'rien' });
            if (bilan) setMessage(bilan);
          }}
        />
      )}

      {etat.type === 'piege-repere' && !etat.jet && (
        <div class="carte">
          <p class="meteo-titre">{t('donjon.piegeRepere', { nom: etat.p.nom })}</p>
          <p class="presage">{t('donjon.justeATemps')}</p>
          {etat.note && <p class="contexte">{etat.note}</p>}
          <Bouton onClick={() => setEtat({ ...etat, jet: 'desamorcer' })}>{t('donjon.desamorcer')}</Bouton>
          <div class="rangee">
            <Bouton discret onClick={() => setEtat({ ...etat, jet: 'enjamber' })}>
              {t('donjon.enjamber')}
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                setD(bouger(d, 'reculer').d);
                setEtat({ type: 'rien' });
                setMessage(t('donjon.reculesPrudemment'));
              }}
            >
              {t('donjon.reculer')}
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'piege-repere' && etat.jet && (
        <JetAction
          phrase={etat.jet === 'desamorcer' ? t('donjon.desamorcerDe', { nom: etat.p.nom }) : t('donjon.enjamberDe', { nom: etat.p.nom })}
          verbe={etat.jet}
          jet={etat.jet === 'desamorcer' ? { quoi: 'dex', dd: etat.p.dd } : { quoi: 'Acrobaties', dd: 10 }}
          heros={debout}
          eq={eq}
          onAnnuler={() => setEtat({ ...etat, jet: undefined } as Etat)}
          onResultat={(ok, total) => {
            const x = etat;
            if (ok && x.jet === 'desamorcer') {
              setD(marquerFait(d, x.i));
              setEtat({ type: 'rien' });
              setRecit({ phrase: t('donjon.desamorcerDe', { nom: x.p.nom }), texte: t('donjon.declic') });
              void noterDonjon(base, t('donjon.desamorceJournal', { nom: d.nom, piege: x.p.nom }));
            } else if (ok) {
              setEtat({ type: 'rien' });
              setRecit({ phrase: t('donjon.enjamberDe', { nom: x.p.nom }), texte: t('donjon.parDessus') });
            } else if (x.jet === 'desamorcer' && total !== undefined && total > x.p.dd - 5) {
              // Raté de peu : rien ne se déclenche, on peut réessayer.
              setEtat({ type: 'piege-repere', i: x.i, p: x.p, note: t('donjon.ratePeu') });
            } else {
              setD(marquerFait(d, x.i));
              setEtat({ type: 'piege', i: x.i, p: x.p });
            }
          }}
        />
      )}

      {etat.type === 'eau' && !etat.jet && (
        <div class="carte">
          <p class="meteo-titre">{t('donjon.eau')}</p>
          <p class="presage">{rivedEnFace(d) ? t('donjon.eauRive') : t('donjon.eauLoin')}</p>
          <div class="rangee">
            {rivedEnFace(d) && <Bouton onClick={() => setEtat({ type: 'eau', jet: true })}>{t('donjon.nager')}</Bouton>}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              {t('donjon.rive')}
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'glace' && !etat.jet && (
        <div class="carte">
          <p class="meteo-titre">{t('donjon.glace')}</p>
          <p class="presage">{rivedEnFace(d) ? t('donjon.glaceRive') : t('donjon.glaceLoin')}</p>
          <div class="rangee">
            {rivedEnFace(d) && <Bouton onClick={() => setEtat({ type: 'glace', jet: true })}>{t('donjon.traverserGlace')}</Bouton>}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              {t('donjon.rive')}
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'glace' && etat.jet && (
        <JetAction
          phrase={t('donjon.surLaGlace')}
          verbe="glace"
          jet={{ quoi: 'Acrobaties', dd: 10 }}
          heros={debout}
          eq={eq}
          onAnnuler={() => setEtat({ type: 'glace' })}
          onResultat={(ok) => {
            setEtat({ type: 'rien' });
            if (!ok) {
              setRecit({ phrase: t('donjon.surLaGlace'), texte: t('donjon.glisse') });
              return;
            }
            const x = traverser(d);
            setD(x);
            setRecit({ phrase: t('donjon.surLaGlace'), texte: t('donjon.surLAutreRive') });
            declencher(x, evenementSur(x, Math.random, FACTEUR_RENCONTRES[reg.donjonRencontres]));
          }}
        />
      )}
      {etat.type === 'eau' && etat.jet && (
        <JetAction
          phrase={t('donjon.nagerVers')}
          verbe="nager"
          jet={{ quoi: 'Athlétisme', dd: 10 }}
          heros={debout}
          eq={eq}
          onAnnuler={() => setEtat({ type: 'eau' })}
          onResultat={(ok) => {
            setEtat({ type: 'rien' });
            if (!ok) {
              setRecit({ phrase: t('donjon.nagerVers'), texte: t('donjon.courant') });
              return;
            }
            const x = traverser(d);
            setD(x);
            setRecit({ phrase: t('donjon.nagerVers'), texte: t('donjon.aLaNage') });
            declencher(x, evenementSur(x, Math.random, FACTEUR_RENCONTRES[reg.donjonRencontres]));
          }}
        />
      )}

      {etat.type === 'escalier' && (
        <div class="carte">
          <p class="meteo-titre">{caverneIci ? t('donjon.uneCaverne') : t('donjon.unEscalier')}</p>
          {pe.descendre ? <p class="presage">{caverneIci ? t('donjon.caverneSouffle') : t('donjon.marches')}</p> : <p class="presage">{t('action.escalierBas')}</p>}
          <div class="rangee">
            {pe.descendre && (
              <Bouton onClick={descendre}>
                {pe.descendre === 'etage' ? t('donjon.descendreEtage', { n: d.etage + 1 }) : t('donjon.descendreNiveau', { n: z + 2 })}
              </Bouton>
            )}
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              {t('donjon.rester')}
            </Bouton>
          </div>
        </div>
      )}

      {etat.type === 'repos' && !etat.court && (
        <div class="carte repos">
          <p class="meteo-titre">{t('donjon.seReposerIci')}</p>
          <p>{t('donjon.reposAide')}</p>
          <div class="rangee">
            <Bouton icone="reposCourt" onClick={() => void reposer(false)}>
              {t('repos.court')}
            </Bouton>
            <Bouton icone="repos" onClick={() => void reposer(true)}>
              {t('repos.long')}
            </Bouton>
            <Bouton discret onClick={() => setEtat({ type: 'rien' })}>
              {t('commun.annuler')}
            </Bouton>
          </div>
        </div>
      )}
      {etat.type === 'repos' && etat.court && (
        <ReposCourt
          heros={heros.filter((h) => h.pv.actuels > 0)}
          onFini={() => {
            relireHeros();
            setEtat({ type: 'rien' });
            setRecit({ phrase: t('repos.court'), texte: t('donjon.uneHeure') });
            void noterDonjon(base, t('donjon.reposCourtJournal', { nom: d.nom }));
          }}
        />
      )}

      {etat.type === 'rien' && issueIci(d)?.lieuId && (
        <Bouton
          icone="lieu"
          onClick={async () => {
            await ressortir(base, d, issueIci(d)!.lieuId!);
            onSortir();
          }}
        >
          {t('donjon.ressortirA', { lieu: nomsLieux.get(issueIci(d)!.lieuId!) ?? t('donjon.ceLieu') })}
        </Bouton>
      )}
      <div class="rangee">
        {etat.type === 'rien' && (
          <Bouton discret icone="repos" onClick={() => setEtat({ type: 'repos' })}>
            {t('donjon.repos')}
          </Bouton>
        )}
        <Bouton discret icone="carte" onClick={() => setCarte((c) => !c)}>
          {carte ? t('donjon.laVue') : t('donjon.laCarte')}
        </Bouton>
        <Bouton discret icone="retour" onClick={onSortir}>
          {t('donjon.remonter')}
        </Bouton>
      </div>
    </section>
  );
}

const NOMS_MODES = table<Mode>({ normal: 'des.normal', avantage: 'des.avantage', desavantage: 'des.desavantage' });

/**
 * Le jet d'une action, à la façon d'un MJ : la compétence du verbe (on peut en tenter une autre),
 * le héros de la Compagnie qui a le meilleur bonus (on peut en désigner un autre), l'avantage ou le
 * désavantage que donne l'équipement, plus un bonus ou un malus. Le d20 de l'app, ou tes propres dés.
 */
function JetAction({
  phrase: ph,
  verbe,
  jet,
  heros,
  eq,
  onResultat,
  onAnnuler,
}: {
  phrase: string;
  verbe: Verbe | 'desamorcer' | 'enjamber' | 'nager' | 'glace';
  jet: { quoi: string; dd: number };
  heros: Heros[];
  eq: Equipement;
  onResultat: (reussi: boolean, total?: number) => void;
  onAnnuler: () => void;
}) {
  const [quoi, setQuoi] = useState(jet.quoi);
  const vals = heros.map((h) => calculer(h));
  /** Le bonus d'un héros pour ce jet ; les outils de voleur ajoutent la maîtrise du Roublard. */
  const bonusDe = (k: number) => {
    const h = heros[k]!;
    const v = vals[k]!;
    const outils = quoi === 'dex' && (verbe === 'desamorcer' || verbe === 'ouvrir') && eq.outils && h.classe === 'roublard' ? v.maitrise : 0;
    return modJet(quoi, v) + outils;
  };
  const meilleur = heros.length ? heros.map((_, k) => k).reduce((a, k) => (bonusDe(k) > bonusDe(a) ? k : a), 0) : -1;
  const [choisi, setChoisi] = useState<number>();
  const qui = choisi ?? meilleur;
  const conseil = modeDuJet(quoi, verbe, eq);
  const [mode, setMode] = useState<Mode>();
  const m = mode ?? conseil.mode;
  const [bonus, setBonus] = useState(0);
  const [lance, setLance] = useState<{ total: number; ok: boolean }>();
  const h = heros[qui];
  const base_ = h ? bonusDe(qui) : 0;
  const mod = base_ + bonus;
  const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
  const outilsRoublard = h && quoi === 'dex' && (verbe === 'desamorcer' || verbe === 'ouvrir') && eq.outils && h.classe === 'roublard';
  return (
    <div class="carte jet-action">
      <p class="recit-phrase">&gt; {ph.toUpperCase()}</p>
      <p class="meteo-titre">
        {t('jetDonjon.dd', { jet: nomJet(quoi), dd: jet.dd })}
      </p>
      <select
        class="saisie"
        aria-label={t('jetDonjon.autre')}
        value={quoi}
        onChange={(e) => {
          setQuoi((e.target as HTMLSelectElement).value);
          setChoisi(undefined);
          setMode(undefined);
          setLance(undefined);
        }}
      >
        {QUOI_JETS.map((q) => (
          <option key={q.quoi} value={q.quoi}>
            {q.quoi === jet.quoi ? t('jetDonjon.propose', { nom: q.nom }) : q.nom}
          </option>
        ))}
      </select>
      {heros.length > 1 && (
        <div class="univers-filtre">
          {heros.map((x, k) => (
            <button key={x.id} class={k === qui ? 'puce actif' : 'puce'} onClick={() => setChoisi(k)}>
              {x.nom} {signe(bonusDe(k))}
              {k === meilleur ? ' ★' : ''}
            </button>
          ))}
        </div>
      )}
      <div class="univers-filtre">
        {(Object.keys(NOMS_MODES) as Mode[]).map((k) => (
          <button key={k} class={m === k ? 'puce actif' : 'puce'} onClick={() => setMode(k)}>
            {NOMS_MODES[k]}
          </button>
        ))}
      </div>
      {conseil.raison && (
        <p class="contexte">
          {t('jetDonjon.raison', { mode: NOMS_MODES[conseil.mode], raison: conseil.raison })}
        </p>
      )}
      <div class="compteur-bonus">
        <span>
          {h ? `${h.nom} ${signe(base_)}` : t('jetDonjon.modificateur')}
          {outilsRoublard ? t('jetDonjon.outils') : ''}
          {bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = <strong>{signe(mod)}</strong>
        </span>
        <span class="rangee">
          <button class="choix" aria-label={t('jetDonjon.malus')} onClick={() => setBonus((x) => x - 1)}>
            −
          </button>
          <button class="choix" aria-label={t('jetDonjon.bonus')} onClick={() => setBonus((x) => x + 1)}>
            +
          </button>
        </span>
      </div>
      {lance && (
        <p class={lance.ok ? 'resultat-jet reussi' : 'resultat-jet rate'}>
          {t('jetDonjon.contre', { total: lance.total, dd: jet.dd, resultat: lance.ok ? t('jetDonjon.reussiMin') : t('jetDonjon.rateMin') })}
        </p>
      )}
      {!lance ? (
        <>
          <Bouton
            icone="des"
            onClick={() => {
              choisirMode(m);
              const l = jeterD20(`${h ? `${h.nom} · ` : ''}${t('jetDonjon.libelle', { phrase: ph, jet: nomJet(quoi), dd: jet.dd })}`, mod);
              setLance({ total: l.total, ok: l.total >= jet.dd });
            }}
          >
            {t('jetDonjon.lancer')}
          </Bouton>
          <p class="contexte">{t('jetDonjon.tesDes')}</p>
          <div class="rangee">
            <Bouton discret onClick={() => onResultat(true)}>
              {t('jetDonjon.reussi')}
            </Bouton>
            <Bouton discret onClick={() => onResultat(false)}>
              {t('jetDonjon.rate')}
            </Bouton>
            <Bouton discret onClick={onAnnuler}>
              {t('jetDonjon.renoncer')}
            </Bouton>
          </div>
        </>
      ) : (
        <Bouton onClick={() => onResultat(lance.ok, lance.total)}>{t('jetDonjon.suite')}</Bouton>
      )}
    </div>
  );
}


/**
 * Un piège qui se déclenche : il vise le héros de tête (ou un autre). Son jet de sauvegarde (son JS,
 * plus bonus ou malus), puis les dégâts : entiers, ou la moitié en cas de réussite, retirés de ses PV.
 */
function PiegeDeclenche({ p, heros, tete, onFini }: { p: Piege; heros: Heros[]; tete: Heros | undefined; onFini: (bilan?: string) => void }) {
  const [id, setId] = useState(tete?.id);
  const [bonus, setBonus] = useState(0);
  const [sauve, setSauve] = useState<boolean>();
  const [degats, setDegats] = useState<number>();
  const [saisie, setSaisie] = useState('');
  const h = heros.find((x) => x.id === id) ?? heros[0];
  const js = h ? calculer(h).js[p.carac] : 0;
  const carac = NOMS_CARACS_LONGS[p.carac];
  const mod = js + bonus;
  const signe = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
  const subis = degats === undefined ? undefined : sauve ? Math.floor(degats / 2) : degats;
  const appliquer = async () => {
    if (!h || subis === undefined) return onFini();
    const apres = await changerPv(base, h.id, -subis);
    onFini(`${t('piegeJet.perd', { nom: h.nom, n: subis })}${apres && apres.pv.actuels < 1 ? t('piegeJet.effondre') : ''}`);
  };
  return (
    <div class="carte jet-action">
      <p class="meteo-titre">{t('piegeJet.titre', { nom: p.nom })}</p>
      <p class="presage">{p.texte}</p>
      <p>{t('piegeJet.regle', { carac, dd: p.dd, degats: p.degats, type: p.type })}</p>
      {heros.length > 1 && (
        <div class="univers-filtre">
          {heros.map((x) => (
            <button key={x.id} class={x.id === h?.id ? 'puce actif' : 'puce'} onClick={() => setId(x.id)}>
              {x.id === tete?.id ? '★ ' : ''}
              {x.nom}
            </button>
          ))}
        </div>
      )}
      {sauve === undefined ? (
        <>
          <div class="compteur-bonus">
            <span>
              {h ? t('piegeJet.js', { nom: h.nom, carac, mod: signe(js) }) : t('jetDonjon.modificateur')}
              {bonus ? ` ${bonus > 0 ? '+' : '−'} ${Math.abs(bonus)}` : ''} = <strong>{signe(mod)}</strong>
            </span>
            <span class="rangee">
              <button class="choix" aria-label={t('jetDonjon.malus')} onClick={() => setBonus((x) => x - 1)}>
                −
              </button>
              <button class="choix" aria-label={t('jetDonjon.bonus')} onClick={() => setBonus((x) => x + 1)}>
                +
              </button>
            </span>
          </div>
          <Bouton
            icone="des"
            onClick={() => {
              const l = jeterD20(`${h ? `${h.nom} · ` : ''}${t('piegeJet.libelle', { carac, dd: p.dd })}`, mod);
              setSauve(l.total >= p.dd);
            }}
          >
            {t('piegeJet.leJet')}
          </Bouton>
          <div class="rangee">
            <Bouton discret onClick={() => setSauve(true)}>
              {t('jetDonjon.reussi')}
            </Bouton>
            <Bouton discret onClick={() => setSauve(false)}>
              {t('jetDonjon.rate')}
            </Bouton>
          </div>
        </>
      ) : (
        <>
          <p class={sauve ? 'resultat-jet reussi' : 'resultat-jet rate'}>{sauve ? t('piegeJet.reussie') : t('piegeJet.ratee')}</p>
          {degats === undefined ? (
            <>
              <Bouton icone="des" onClick={() => setDegats(jeterFormule(t('piegeJet.degatsLibelle', { nom: p.nom, type: p.type }), p.degats).total)}>
                {t('piegeJet.lesDegats', { f: p.degats })}
              </Bouton>
              <div class="rangee">
                <input
                  class="saisie"
                  type="number"
                  min={0}
                  placeholder={t('piegeJet.tesDes')}
                  value={saisie}
                  onInput={(e) => setSaisie((e.target as HTMLInputElement).value)}
                />
                <Bouton discret onClick={() => saisie !== '' && setDegats(Math.max(0, Number(saisie) || 0))}>
                  {t('piegeJet.valider')}
                </Bouton>
              </div>
            </>
          ) : (
            <Bouton onClick={() => void appliquer()}>{h ? t('piegeJet.perd', { nom: h.nom, n: subis ?? 0 }) : t('piegeJet.degatsContinuer', { n: subis ?? 0 })}</Bouton>
          )}
        </>
      )}
      <Bouton discret onClick={() => onFini()}>
        {t('piegeJet.ignorer')}
      </Bouton>
    </div>
  );
}

/** Une créature précise, nommée dans l'éditeur (recherche tolérante sur le nom). */
/** 6.73 : un monstre posté à la main : d'abord dans l'univers du donjon, puis dans tout le Bestiaire ; leur nombre. */
function rencontrePostee(b: Bestiaire, d: Donjon, p: Poste): Rencontre | undefined {
  const k = cleNom(p.creature);
  const u = d.universId;
  const dans = (l: Creature[]) => l.find((x) => cleNom(x.nom) === k) ?? l.find((x) => cleNom(x.nom).includes(k));
  const c = (u ? dans(b.creatures.filter((x) => universDeCreature(x) === u)) : undefined) ?? dans(b.creatures);
  if (!c) return undefined;
  return { creature: c, nombre: p.nombre, xp: c.xp * p.nombre, difficulte: 'moderee', signe: signeDe(c, Math.random) };
}

function rencontreNommee(b: Bestiaire, nom: string): Rencontre | undefined {
  const k = cleNom(nom);
  const c = b.creatures.find((x) => cleNom(x.nom) === k) ?? b.creatures.find((x) => cleNom(x.nom).includes(k));
  if (!c) return undefined;
  return { creature: c, nombre: 1, xp: c.xp, difficulte: 'moderee', signe: signeDe(c, Math.random) };
}

/** L'adversaire, au fond du couloir : son portrait s'il en a un, sinon son nom en lettres vertes. */
function Adversaire({ r }: { r: Rencontre }) {
  const [lien, setLien] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    void lirePortrait(base, r.creature.id).then((p) => {
      if (!p) return;
      u = URL.createObjectURL(new Blob([p.donnees], { type: p.type }));
      setLien(u);
    });
    return () => u && URL.revokeObjectURL(u);
  }, [r.creature.id]);
  return (
    <div class="adversaire" aria-hidden="true">
      {lien && <img src={lien} alt="" />}
      <span>
        {r.nombre > 1 ? `${r.nombre} × ` : ''}
        {r.creature.nom.toUpperCase()}
      </span>
    </div>
  );
}

/** Une rencontre à la mesure de la Compagnie : les habitants des souterrains, ou ceux d'un univers ; 5.9 : de la plage de FP du donjon. */
function rencontre(b: Bestiaire & { univers: Univers[] }, d: Donjon, niveaux: number[]): Rencontre | undefined {
  return rencontreDuDonjon(b, d, niveaux, Math.random, dehorsEn(d, d.x, d.y));
}

/** 5.9 : la plage de FP des monstres errants (FP min, FP max), ou « à la mesure de la Compagnie ». */
function ChoixPeuplement({ valeur, onChange }: { valeur: Peuplement | undefined; onChange: (p: Peuplement | undefined) => void }) {
  const p = valeur ?? { fpMin: '1/4' as Fp, fpMax: '2' as Fp };
  const changer = (k: 'fpMin' | 'fpMax', v: Fp) => {
    const n = { ...p, [k]: v };
    // Le minimum ne dépasse jamais le maximum.
    if (valeurFp(n.fpMin) > valeurFp(n.fpMax)) {
      if (k === 'fpMin') n.fpMax = v;
      else n.fpMin = v;
    }
    onChange(n);
  };
  const choix = (k: 'fpMin' | 'fpMax') => (
    <label class="champ">
      {k === 'fpMin' ? t('peuplement.min') : t('peuplement.max')}
      <select class="saisie" value={p[k]} onChange={(e) => changer(k, (e.target as HTMLSelectElement).value as Fp)}>
        {FPS.map((f) => (
          <option key={f} value={f}>
            {t('bestiaire.fpN', { fp: libelleFp(f) })}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div class="peuplement">
      <label class="case">
        <input type="checkbox" checked={!!valeur} onChange={(e) => onChange((e.target as HTMLInputElement).checked ? p : undefined)} />
        {t('peuplement.case')}
      </label>
      {valeur ? (
        <div class="rangee">
          {choix('fpMin')}
          {choix('fpMax')}
        </div>
      ) : (
        <p class="contexte">{t('peuplement.sans')}</p>
      )}
    </div>
  );
}

/** 5.9 : peupler un donjon de la liste ; s'il l'est déjà, on le dit et on demande avant d'écraser. */
function Peupler({ d, univers, onFini }: { d: Donjon; univers: Univers[]; onFini: () => void }) {
  const [p, setP] = useState<Peuplement | undefined>(d.peuplement);
  /** 6.73 : l'univers des monstres se change après coup. */
  const [u, setU] = useState(d.universId ?? SRD.id);
  const [confirmer, setConfirmer] = useState(false);
  const garder = async () => {
    const { peuplement: _, ...reste } = d;
    await enregistrerDonjon(base, { ...(p ? { ...reste, peuplement: p } : reste), universId: u });
    onFini();
  };
  const memeP = JSON.stringify(p) === JSON.stringify(d.peuplement);
  const change = !memeP || u !== (d.universId ?? SRD.id);
  return (
    <div class="carte info">
      <p class="champ-titre">{t('liste.monstres')}</p>
      <div class="univers-filtre">
        {univers.map((x) => (
          <button key={x.id} class={u === x.id ? 'puce actif' : 'puce'} onClick={() => setU(x.id)}>
            <Pastille couleur={x.couleur} /> {x.id === SRD.id ? t('liste.souterrains') : x.nom}
          </button>
        ))}
      </div>
      {d.peuplement && <p>{t('peuplement.deja', { p: textePeuplement(d.peuplement) })}</p>}
      <ChoixPeuplement
        valeur={p}
        onChange={(n) => {
          setP(n);
          setConfirmer(false);
        }}
      />
      {confirmer ? (
        <>
          <p>
            {t('peuplement.remplacerQ', { ancien: textePeuplement(d.peuplement!), nouveau: p ? textePeuplement(p) : t('peuplement.mesure') })}
          </p>
          <div class="rangee">
            <Bouton onClick={() => void garder()}>{t('peuplement.ouiRemplacer')}</Bouton>
            <Bouton discret onClick={() => setConfirmer(false)}>
              {t('commun.non')}
            </Bouton>
          </div>
        </>
      ) : (
        <div class="rangee">
          <Bouton desactive={!change} onClick={() => (d.peuplement && !memeP ? setConfirmer(true) : void garder())}>
            {d.peuplement ? t('peuplement.remplacer') : t('peuplement.peupler')}
          </Bouton>
          <Bouton discret onClick={onFini}>
            {t('commun.annuler')}
          </Bouton>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- l'éditeur

const PINCEAUX = nommes<{ c: Case; cle: Cle }>([
  { c: '#', cle: 'case.mur' },
  { c: '.', cle: 'case.couloir' },
  { c: 'C', cle: 'case.coffre' },
  { c: 'T', cle: 'case.piege' },
  { c: 'S', cle: 'case.escalier' },
  { c: 'E', cle: 'case.echelle' },
  { c: 'P', cle: 'case.secret' },
  { c: 'D', cle: 'case.entree' },
  // 6.2 : le dehors.
  { c: 'O', cle: 'case.dehors' },
  { c: 'H', cle: 'case.haie' },
  { c: 'A', cle: 'case.arbre' },
  { c: 'R', cle: 'case.rocher' },
  { c: 'W', cle: 'case.eau' },
  { c: 'K', cle: 'case.caverne' },
  // 6.8 : le mur libre, dessiné dans le set.
  { c: 'L', cle: 'case.libre' },
]);
/** 6.50 : les pinceaux de la ville (un donjon urbain ne garde que ceux-là, et l'entrée, l'arbre, le coffre, le piège). */
const PINCEAUX_VILLE = nommes<{ c: Case; cle: Cle }>([
  { c: 'V', cle: 'case.trottoir' },
  { c: 'X', cle: 'case.pieton' },
  { c: 'Z', cle: 'case.chaussee' },
  { c: 'B', cle: 'case.batiment' },
  { c: 'Q', cle: 'case.porte' },
  { c: 'J', cle: 'case.haieBasse' },
  { c: 'A', cle: 'case.arbre' },
  { c: 'U', cle: 'case.bus' },
  { c: 'G', cle: 'case.taxi' },
  { c: 'D', cle: 'case.entree' },
  { c: 'C', cle: 'case.coffre' },
  { c: 'T', cle: 'case.piege' },
]);
const CLASSES_CASES: Record<Case, string> = {
  '#': 'mur', '.': 'sol', C: 'coffre', T: 'piege', S: 'escalier', D: 'depart', E: 'echelle', P: 'secret',
  O: 'dehors', H: 'haie', A: 'arbre', R: 'rocher', W: 'eau', K: 'caverne', L: 'libre',
  V: 'trottoir', X: 'pieton', U: 'bus', G: 'taxi', Z: 'chaussee', B: 'batiment', Q: 'porte', J: 'haie-basse',
};
const SIGNES_CASES: Partial<Record<Case, string>> = {
  C: '◈', T: '✕', S: '≡', D: '★', E: '⇅', P: '?', A: '♣', R: '●', W: '≈', K: '∩', L: '◆',
  Q: '⌂', U: 'B', G: 'T', X: '≡',
};
const deux = (n: number) => String(n).padStart(2, '0');

function Editeur({ initial, onFini }: { initial: Donjon; onFini: (d?: Donjon) => void }) {
  const [d, setD] = useState<Donjon>(initial);
  /** 6.50 : la ville a ses pinceaux, un seul plan, ses portes nommées et ses tarifs. */
  const ville = Boolean(d.ville) || estUrbain(d);
  const [pinceau, setPinceau] = useState<Case | 'declencheur' | 'lien' | 'poste'>(ville ? 'V' : '#');
  /** 6.73 : les outils qui ne peignent pas (déclencheur, lien, monstre posté). */
  const outil = pinceau === 'declencheur' || pinceau === 'lien' || pinceau === 'poste';
  /** 6.73 : le départ d'un lien, en attente de son arrivée. */
  const [depart, setDepart] = useState<{ x: number; y: number; z: number }>();
  /** 6.73 : les créatures connues, pour poster un monstre (celles de l'univers du donjon d'abord). */
  const [noms, setNoms] = useState<string[]>([]);
  const [posteNom, setPosteNom] = useState('');
  const [posteNombre, setPosteNombre] = useState(1);
  useEffect(() => {
    void chargerBestiaireComplet(base).then((b) => {
      const u = initial.universId;
      const a = b.creatures.filter((c) => u && universDeCreature(c) === u).map((c) => c.nom);
      const reste = b.creatures.filter((c) => !(u && universDeCreature(c) === u)).map((c) => c.nom);
      setNoms([...new Set([...a.sort((x, y) => x.localeCompare(y, locale())), ...reste.sort((x, y) => x.localeCompare(y, locale()))])]);
    });
  }, []);
  const [z, setZ] = useState(0);
  /** 6.50 : au-delà de 21 cases, on peint dans une fenêtre de 21 × 21 qu'on fait glisser (la loupe). */
  const F = 21;
  const [ox, setOx] = useState(0);
  const [oy, setOy] = useState(0);
  const fw = Math.min(F, d.largeur);
  const fh = Math.min(F, d.hauteur);
  const glisser = (dx: number, dy: number) => {
    setOx((v) => Math.max(0, Math.min(d.largeur - fw, v + dx)));
    setOy((v) => Math.max(0, Math.min(d.hauteur - fh, v + dy)));
  };
  const [pointee, setPointee] = useState<{ x: number; y: number }>();
  const [edite, setEdite] = useState<Declencheur>();
  /** 5.6 : les lieux du carnet, pour « sous quel lieu ? » ; 5.7 : un lieu par entrée. */
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const portes = portesDe(d);
  const ou = (i: number) => {
    const plan = d.largeur * d.hauteur;
    // Comme en jeu : « Pos 07/01 », colonne puis ligne.
    const deux = (k: number) => String(k).padStart(2, '0');
    const pos = t('editeur.pos', { x: deux((i % plan) % d.largeur), y: deux(Math.floor((i % plan) / d.largeur)) });
    return n > 1 ? `${pos}${t('editeur.niv', { n: Math.floor(i / plan) + 1 })}` : pos;
  };
  /** Un lieu ne mène qu'à une entrée : le choisir ici le retire des autres. */
  const lierPorte = (i: number, lieuId: string) => {
    const p = Object.fromEntries(portes.flatMap((x) => (x.lieuId && x.i !== i && x.lieuId !== lieuId ? [[x.i, x.lieuId]] : [])));
    if (lieuId) p[i] = lieuId;
    const { lieuId: _, ...reste } = d;
    setD({ ...reste, portes: p });
  };
  useEffect(() => {
    void listerLieux(base).then((l) => setLieux([...l].sort((a, b) => a.nom.localeCompare(b.nom, locale()))));
  }, []);
  const peint = useRef(false);
  const n = nbNiveaux(d);
  const plan = d.largeur * d.hauteur;
  const decls = d.declencheurs ?? [];
  const c = Math.max(10, Math.min(24, Math.floor(340 / fw)));
  const sous = (e: PointerEvent) => {
    const svg = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const x = ox + Math.floor(((e.clientX - svg.left) / svg.width) * fw);
    const y = oy + Math.floor(((e.clientY - svg.top) / svg.height) * fh);
    if (x < 0 || y < 0 || x >= d.largeur || y >= d.hauteur) return;
    setPointee({ x, y });
    if (!outil) setD((v) => ({ ...v, cases: poserCase(v, x, y, pinceau as Case, z) }));
    else if (pinceau === 'lien' && e.type === 'pointerdown') {
      const p = { x, y, z };
      const deja = (d.liens ?? []).some((l) => [l.a, l.b].some((q) => q.x === x && q.y === y && q.z === z));
      if (deja) return;
      if (!depart) setDepart(p);
      else if (depart.x !== x || depart.y !== y || depart.z !== z) {
        setD((v) => ({ ...v, liens: [...(v.liens ?? []), { a: depart, b: p }] }));
        setDepart(undefined);
      }
    }
  };
  const liensIci = pointee ? (d.liens ?? []).filter((l) => [l.a, l.b].some((q) => q.x === pointee.x && q.y === pointee.y && q.z === z)) : [];
  const postesIci = pointee ? (d.postes ?? []).filter((q) => q.x === pointee.x && q.y === pointee.y && q.z === z) : [];
  const ici = pointee ? decls.filter((dc) => dc.x === pointee.x && dc.y === pointee.y && dc.z === z) : [];
  const ranger = (dc: Declencheur) => setD((v) => ({ ...v, declencheurs: [...(v.declencheurs ?? []).filter((x) => x.id !== dc.id), dc] }));
  const enlever = (id: string) => setD((v) => ({ ...v, declencheurs: (v.declencheurs ?? []).filter((x) => x.id !== id) }));

  if (edite)
    return (
      <FormDeclencheur
        d={d}
        initial={edite}
        onFini={(dc) => {
          if (dc) ranger(dc);
          setEdite(undefined);
        }}
        onEffacer={() => {
          enlever(edite.id);
          setEdite(undefined);
        }}
      />
    );

  return (
    <section class="ecran donjon">
      <h1>{t('editeur.titre')}</h1>
      <input class="saisie" value={d.nom} aria-label={t('editeur.nomAria')} onInput={(e) => setD({ ...d, nom: (e.target as HTMLInputElement).value })} />
      {/* 6.8 : les murs de ce donjon. */}
      <ChoixSet
        valeur={d.setId}
        onChange={(id) => {
          const { setId: _, ...reste } = d;
          setD(id ? { ...reste, setId: id } : reste);
        }}
      />
      {initial.peuplement && <p class="contexte">{t('editeur.dejaPeuple', { p: textePeuplement(initial.peuplement) })}</p>}
      <ChoixPeuplement
        valeur={d.peuplement}
        onChange={(p) => {
          const { peuplement: _, ...reste } = d;
          setD(p ? { ...reste, peuplement: p } : reste);
        }}
      />
      {lieux.length > 0 && (
        <div class="bloc">
          {portes.map((p) => (
            <label key={p.i} class="champ">
              {portes.length > 1 ? t('editeur.entreeMene', { n: p.n, ou: ou(p.i) }) : t('editeur.sousQuelLieu')}
              <select class="saisie" value={p.lieuId ?? ''} onChange={(e) => lierPorte(p.i, (e.target as HTMLSelectElement).value)}>
                <option value="">{portes.length > 1 ? t('editeur.aucunLieu') : t('editeur.aucunListe')}</option>
                {lieux.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nom}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {!ville && (
      <div class="univers-filtre niveaux-editeur">
        {Array.from({ length: n }, (_, k) => (
          <button key={k} class={z === k ? 'puce actif' : 'puce'} onClick={() => setZ(k)}>
            {t('editeur.niveau', { n: k + 1 })}
          </button>
        ))}
        {n < MAX_NIVEAUX && (
          <button
            class="puce"
            onClick={() => {
              setD({ ...d, cases: ajouterNiveau(d) });
              setZ(n);
            }}
          >
            {t('editeur.plusNiveau')}
          </button>
        )}
        {n > 1 && (
          <button
            class="puce"
            onClick={() => {
              if (!confirm(t('editeur.retirerNiveauQ', { n }))) return;
              setD({
                ...d,
                cases: retirerNiveau(d),
                declencheurs: decls.filter((dc) => dc.z < n - 1),
                liens: (d.liens ?? []).filter((l) => l.a.z < n - 1 && l.b.z < n - 1),
                postes: (d.postes ?? []).filter((q) => q.z < n - 1),
              });
              setZ(Math.min(z, n - 2));
            }}
          >
            {t('editeur.moinsNiveau', { n })}
          </button>
        )}
      </div>
      )}
      {ville && (
        <fieldset class="tarifs-ville">
          <legend>{t('ville.tarifs')}</legend>
          {(['taxi', 'bus'] as Transport[]).map((m) => {
            const tf = tarifDe(d, m);
            const changer = (p: Partial<Tarif>) => setD((v) => ({ ...v, trajets: { ...v.trajets, [m]: { ...tarifDe(v, m), ...p } } }));
            return (
              <div key={m} class="tarif-ville">
                <span>{t(`ville.nomTransport.${m}`)}</span>
                <label>
                  {t('ville.prix')}
                  <input class="saisie" type="number" min={0} inputMode="numeric" value={tf.prix} onInput={(e) => changer({ prix: Math.max(0, Math.round(Number((e.target as HTMLInputElement).value) || 0)) })} />
                </label>
                <label>
                  {t('ville.minutes')}
                  <input class="saisie" type="number" min={0} step={15} inputMode="numeric" value={tf.minutes} onInput={(e) => changer({ minutes: Math.max(0, Math.round(Number((e.target as HTMLInputElement).value) || 0)) })} />
                </label>
              </div>
            );
          })}
        </fieldset>
      )}
      <div class="univers-filtre">
        {(ville ? PINCEAUX_VILLE : PINCEAUX).map((p) => (
          <button key={p.c} class={pinceau === p.c ? 'puce actif' : 'puce'} onClick={() => setPinceau(p.c)}>
            {SIGNES_CASES[p.c] ? `${SIGNES_CASES[p.c]} ` : ''}
            {p.nom}
          </button>
        ))}
        <button class={pinceau === 'declencheur' ? 'puce actif' : 'puce'} onClick={() => setPinceau('declencheur')}>
          {t('editeur.declencheur')}
        </button>
        {!ville && (
          <>
            <button
              class={pinceau === 'lien' ? 'puce actif' : 'puce'}
              onClick={() => {
                setPinceau('lien');
                setDepart(undefined);
              }}
            >
              {t('editeur.lien')}
            </button>
            <button class={pinceau === 'poste' ? 'puce actif' : 'puce'} onClick={() => setPinceau('poste')}>
              {t('editeur.poste')}
            </button>
          </>
        )}
      </div>
      <p class="contexte">
        {pinceau === 'declencheur'
          ? t('editeur.toucheCase')
          : pinceau === 'lien'
            ? depart
              ? t('editeur.lienArrivee', { x: deux(depart.x), y: deux(depart.y), n: depart.z + 1 })
              : t('editeur.lienAide')
            : pinceau === 'poste'
              ? t('editeur.posteAide')
              : ville
            ? t('ville.editeurAide')
            : t('editeur.aide')}
      </p>
      {(d.largeur > F || d.hauteur > F) && (
        <div class="loupe-editeur">
          <button class="choix mini" aria-label={t('editeur.loupe.gauche')} disabled={ox === 0} onClick={() => glisser(-7, 0)}>
            ◀
          </button>
          <button class="choix mini" aria-label={t('editeur.loupe.haut')} disabled={oy === 0} onClick={() => glisser(0, -7)}>
            ▲
          </button>
          <span>{t('editeur.loupe', { x1: deux(ox), x2: deux(ox + fw - 1), y1: deux(oy), y2: deux(oy + fh - 1) })}</span>
          <button class="choix mini" aria-label={t('editeur.loupe.bas')} disabled={oy + fh >= d.hauteur} onClick={() => glisser(0, 7)}>
            ▼
          </button>
          <button class="choix mini" aria-label={t('editeur.loupe.droite')} disabled={ox + fw >= d.largeur} onClick={() => glisser(7, 0)}>
            ▶
          </button>
        </div>
      )}
      <svg
        class="editeur-donjon"
        viewBox={`0 0 ${fw * c} ${fh * c}`}
        onPointerDown={(e) => {
          peint.current = !outil;
          (e.currentTarget as SVGSVGElement).setPointerCapture?.(e.pointerId);
          sous(e);
        }}
        onPointerMove={(e) => peint.current && sous(e)}
        onPointerUp={() => (peint.current = false)}
      >
        {[...d.cases.slice(z * plan, (z + 1) * plan)].map((k, i) => {
          const x = i % d.largeur;
          const y = Math.floor(i / d.largeur);
          // 6.50 : seule la fenêtre de la loupe se peint ; les cases y sont placées depuis son coin.
          if (x < ox || y < oy || x >= ox + fw || y >= oy + fh) return null;
          // Ce qui est au-dessus ou dessous, à la même place : pour aligner échelles et escaliers.
          const voisin = [z - 1, z + 1].some((zz) => zz >= 0 && zz < n && ['E', 'S', 'K'].includes(d.cases[zz * plan + i]!));
          const marque = decls.some((dc) => dc.x === x && dc.y === y && dc.z === z);
          const lie = (d.liens ?? []).some((l) => [l.a, l.b].some((q) => q.x === x && q.y === y && q.z === z)) || (depart?.x === x && depart.y === y && depart.z === z);
          const poste = (d.postes ?? []).some((q) => q.x === x && q.y === y && q.z === z);
          return (
            <g key={i}>
              <rect x={(x - ox) * c} y={(y - oy) * c} width={c} height={c} class={`ed-${CLASSES_CASES[k as Case]}${pointee?.x === x && pointee.y === y ? ' ed-pointee' : ''}`} />
              {SIGNES_CASES[k as Case] ? (
                <text x={(x - ox) * c + c / 2} y={(y - oy) * c + c * 0.72} font-size={c * 0.6} text-anchor="middle">
                  {SIGNES_CASES[k as Case]}
                </text>
              ) : (
                voisin && (
                  <text x={(x - ox) * c + c / 2} y={(y - oy) * c + c * 0.72} font-size={c * 0.6} text-anchor="middle" class="ed-fantome">
                    ⇅
                  </text>
                )
              )}
              {marque && (
                <text x={(x - ox) * c + c * 0.82} y={(y - oy) * c + c * 0.38} font-size={c * 0.42} text-anchor="middle" class="ed-declencheur">
                  !
                </text>
              )}
              {lie && (
                <text x={(x - ox) * c + c * 0.2} y={(y - oy) * c + c * 0.38} font-size={c * 0.42} text-anchor="middle" class="ed-lien">
                  ⇵
                </text>
              )}
              {poste && (
                <text x={(x - ox) * c + c * 0.8} y={(y - oy) * c + c * 0.95} font-size={c * 0.42} text-anchor="middle" class="ed-poste">
                  ☠
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {pointee && (
        <p class="hud-editeur">
          {t('editeur.pos', { x: deux(pointee.x), y: deux(pointee.y) })}
          {n > 1 ? t('editeur.niv', { n: z + 1 }) : ''}
        </p>
      )}

      {/* 6.50 : la porte touchée : son nom et ce qu'on y fait. */}
      {ville && pointee && caseBrute(d, pointee.x, pointee.y, 0) === 'Q' && !outil && (() => {
        const i = indice(d, pointee.x, pointee.y, 0);
        const bat = batimentEn(d, i);
        const changer = (b: Partial<Batiment>) => setD((v) => ({ ...v, batiments: { ...v.batiments, [i]: { ...batimentEn(v, i), ...b } } }));
        return (
          <div class="carte batiment-editeur">
            <p class="meteo-titre">
              ⌂ {t('ville.porteIci')} · {t('editeur.pos', { x: deux(pointee.x), y: deux(pointee.y) })}
            </p>
            <label class="champ">
              {t('ville.nomBatiment')}
              <input class="saisie" value={bat.nom} placeholder={t('ville.sansNom')} onInput={(e) => changer({ nom: (e.target as HTMLInputElement).value })} />
            </label>
            <p class="champ-titre">{t('ville.onYFait')}</p>
            {CHOIX_BATIMENT.map((ch) => (
              <label key={ch} class="case-a-cocher">
                <input
                  type="checkbox"
                  checked={bat.choix.includes(ch)}
                  onChange={(e) => changer({ choix: CHOIX_BATIMENT.filter((x) => (x === ch ? (e.target as HTMLInputElement).checked : bat.choix.includes(x))) })}
                />{' '}
                {t(`ville.choix.${ch}`)}
              </label>
            ))}
          </div>
        );
      })()}
      {ville && pinceau === 'Q' && !(pointee && caseBrute(d, pointee.x, pointee.y, 0) === 'Q') && <p class="contexte">{t('ville.toucherPorte')}</p>}
      {/* 6.73 : les liens de cette case : où ils mènent, et les retirer. */}
      {pinceau === 'lien' && pointee && liensIci.length > 0 && (
        <div class="carte">
          {liensIci.map((l, k) => {
            const autre = l.a.x === pointee.x && l.a.y === pointee.y && l.a.z === z ? l.b : l.a;
            return (
              <div key={k} class="rangee">
                <span>{t('editeur.lienVers', { x: deux(autre.x), y: deux(autre.y), n: autre.z + 1 })}</span>
                <Bouton discret icone="effacer" onClick={() => setD((v) => ({ ...v, liens: (v.liens ?? []).filter((x) => x !== l) }))}>
                  {t('editeur.retirer')}
                </Bouton>
              </div>
            );
          })}
        </div>
      )}
      {/* 6.73 : les monstres postés sur cette case. */}
      {pinceau === 'poste' && pointee && (
        <div class="carte">
          <p class="meteo-titre">
            {t('editeur.postesEn', { x: deux(pointee.x), y: deux(pointee.y) })}
            {n > 1 ? t('editeur.virguleNiveau', { n: z + 1 }) : ''}
          </p>
          {postesIci.map((q) => (
            <div key={q.id} class="rangee">
              <span>
                {q.nombre > 1 ? `${q.nombre} × ` : ''}
                {q.creature}
              </span>
              <Bouton discret icone="effacer" onClick={() => setD((v) => ({ ...v, postes: (v.postes ?? []).filter((x) => x.id !== q.id) }))}>
                {t('editeur.retirer')}
              </Bouton>
            </div>
          ))}
          <label class="champ">
            {t('editeur.posteQui')}
            <input class="saisie" list="noms-postes" value={posteNom} onInput={(e) => setPosteNom((e.target as HTMLInputElement).value)} />
          </label>
          <datalist id="noms-postes">
            {noms.map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
          <label class="champ">
            {t('editeur.posteCombien')}
            <input class="saisie" type="number" min={1} max={20} inputMode="numeric" value={posteNombre} onInput={(e) => setPosteNombre(Math.max(1, Math.min(20, Math.round(Number((e.target as HTMLInputElement).value) || 1))))} />
          </label>
          <Bouton
            desactive={!posteNom.trim()}
            onClick={() => {
              const q: Poste = { id: crypto.randomUUID(), x: pointee.x, y: pointee.y, z, creature: posteNom.trim(), nombre: posteNombre };
              setD((v) => ({ ...v, postes: [...(v.postes ?? []), q] }));
            }}
          >
            {t('editeur.posterIci')}
          </Bouton>
        </div>
      )}
      {pinceau === 'declencheur' && pointee && (
        <div class="carte">
          <p class="meteo-titre">
            {t('editeur.declencheursEn', { x: deux(pointee.x), y: deux(pointee.y) })}
            {n > 1 ? t('editeur.virguleNiveau', { n: z + 1 }) : ''}
          </p>
          {ici.length ? (
            <div class="bloc">
              {ici.map((dc) => (
                <button key={dc.id} class="ligne" onClick={() => setEdite(dc)}>
                  <span class="ligne-texte">
                    <span class="ligne-resume">{resumeDeclencheur(dc, { caps: NOMS_CAPS })}</span>
                    {dc.reussite.texte && <span class="ligne-joueur">{t('editeur.guillemets', { texte: dc.reussite.texte })}</span>}
                  </span>
                  <span class="ligne-heure">✎</span>
                </button>
              ))}
            </div>
          ) : (
            <p class="contexte">{t('editeur.aucunIci')}</p>
          )}
          <Bouton icone="ajouter" onClick={() => setEdite(nouveauDeclencheur(pointee.x, pointee.y, z))}>
            {t('editeur.nouveauDecl')}
          </Bouton>
        </div>
      )}
      {decls.length > 0 && !outil && (
        <p class="contexte">
          {tp('editeur.nDecl', decls.length)}
        </p>
      )}

      <div class="rangee">
        <Bouton
          onClick={() => {
            if (!/[.DVXUG]/.test(d.cases)) return;
            const grille = { largeur: d.largeur, hauteur: d.hauteur, cases: d.cases };
            const x = nouveauDonjon(grille, d.nom.trim() || t('editeur.sansNom'), d.origine === 'csv' ? 'csv' : 'dessin', {
              ...(d.universId ? { universId: d.universId } : {}),
              portes: Object.fromEntries(portes.flatMap((p) => (p.lieuId ? [[p.i, p.lieuId]] : []))),
              ...(decls.length ? { declencheurs: decls } : {}),
            });
            // 6.50 : les bâtiments des portes qui existent encore, les tarifs, et la ville reste une ville.
            const batiments = Object.fromEntries(Object.entries(d.batiments ?? {}).filter(([i]) => d.cases[Number(i)] === 'Q'));
            onFini({
              ...x,
              id: initial.id,
              creeLe: initial.creeLe,
              ...(d.peuplement ? { peuplement: d.peuplement } : {}),
              ...(d.setId ? { setId: d.setId } : {}),
              ...(ville ? { ville: true, origine: d.origine } : {}),
              ...(Object.keys(batiments).length ? { batiments } : {}),
              ...(d.trajets ? { trajets: d.trajets } : {}),
            });
          }}
        >
          {t('editeur.enregistrer')}
        </Bouton>
        <Bouton discret onClick={() => onFini()}>
          {t('commun.annuler')}
        </Bouton>
      </div>
    </section>
  );
}

/** Une issue (réussite ou échec) : le texte, puis l'effet et son détail. */
function ChampIssue({ d, titre, issue, onChange }: { d: Donjon; titre: string; issue: Issue; onChange: (i: Issue) => void }) {
  const e = issue.effet;
  const secrets = passagesSecrets(d);
  const effet = (k: Effet['type']): Effet => (k === 'objet' ? { type: 'objet', nom: '' } : ({ type: k } as Effet));
  return (
    <fieldset class="issue-declencheur">
      <legend>{titre}</legend>
      <label class="champ-titre" for={`effet-${titre}`}>
        {t('issue.ceQuiArrive')}
      </label>
      <select id={`effet-${titre}`} class="saisie" value={e.type} onChange={(ev) => onChange({ ...issue, effet: effet((ev.target as HTMLSelectElement).value as Effet['type']) })}>
        {(Object.keys(NOMS_EFFETS) as Effet['type'][]).map((k) => (
          <option key={k} value={k}>
            {NOMS_EFFETS[k]}
          </option>
        ))}
      </select>
      {e.type === 'ouvrir' && (
        <select
          class="saisie"
          aria-label={t('issue.quelPassage')}
          value={e.cible === undefined ? '' : String(e.cible)}
          onChange={(ev) => {
            const v = (ev.target as HTMLSelectElement).value;
            onChange({ ...issue, effet: v ? { type: 'ouvrir', cible: Number(v) } : { type: 'ouvrir' } });
          }}
        >
          <option value="">{t('issue.plusProche')}</option>
          {secrets.map((p) => (
            <option key={p.i} value={p.i}>
              {t('issue.passageEn', { x: deux(p.x), y: deux(p.y) })}
              {nbNiveaux(d) > 1 ? t('editeur.virguleNiveau', { n: p.z + 1 }) : ''}
            </option>
          ))}
        </select>
      )}
      {e.type === 'ouvrir' && !secrets.length && <p class="contexte">{t('issue.poseDabord')}</p>}
      {e.type === 'objet' && (
        <input class="saisie" placeholder={t('issue.objet')} value={e.nom} onInput={(ev) => onChange({ ...issue, effet: { type: 'objet', nom: (ev.target as HTMLInputElement).value } })} />
      )}
      {e.type === 'rencontre' && (
        <input
          class="saisie"
          placeholder={t('issue.creature')}
          value={e.creature ?? ''}
          onInput={(ev) => {
            const v = (ev.target as HTMLInputElement).value;
            onChange({ ...issue, effet: v ? { type: 'rencontre', creature: v } : { type: 'rencontre' } });
          }}
        />
      )}
      <label class="champ-titre" for={`texte-${titre}`}>
        {t('issue.texte')}
      </label>
      <textarea
        id={`texte-${titre}`}
        class="saisie"
        rows={3}
        placeholder={t('issue.texteAide')}
        value={issue.texte ?? ''}
        onInput={(ev) => {
          const v = (ev.target as HTMLTextAreaElement).value;
          const { texte: _, ...reste } = issue;
          onChange(v ? { ...reste, texte: v } : reste);
        }}
      />
    </fieldset>
  );
}

function FormDeclencheur({ d, initial, onFini, onEffacer }: { d: Donjon; initial: Declencheur; onFini: (t?: Declencheur) => void; onEffacer: () => void }) {
  const [x, setT] = useState(initial);
  const neuf = !(d.declencheurs ?? []).some((x) => x.id === initial.id);
  const set = (m: Partial<Declencheur>) => setT((v) => ({ ...v, ...m }));
  return (
    <section class="ecran donjon form-declencheur">
      <h1>{t('decl.titre')}</h1>
      <p class="contexte">
        {t('decl.en', { x: deux(x.x), y: deux(x.y), niv: nbNiveaux(d) > 1 ? t('editeur.virguleNiveau', { n: x.z + 1 }) : '' })}
      </p>

      <p class="champ-titre">{t('decl.faceA')}</p>
      <div class="univers-filtre">
        <button class={x.cap === undefined ? 'puce actif' : 'puce'} onClick={() => setT(({ cap: _, ...v }) => v)}>
          {t('decl.nimporte')}
        </button>
        {NOMS_CAPS.map((nom, k) => (
          <button key={nom} class={x.cap === k ? 'puce actif' : 'puce'} onClick={() => set({ cap: k as 0 | 1 | 2 | 3 })}>
            {nom}
          </button>
        ))}
      </div>

      <p class="champ-titre">{t('decl.verbe')}</p>
      <div class="univers-filtre">
        {VERBES.map((v) => (
          <button
            key={v.v}
            class={x.verbe === v.v ? 'puce actif' : 'puce'}
            // Un jet suit la compétence du verbe (on peut la changer ensuite).
            onClick={() => set({ verbe: v.v, ...(x.test.type === 'jet' ? { test: { ...x.test, quoi: COMPETENCE_VERBE[v.v] } } : {}) })}
          >
            {v.nom}
          </button>
        ))}
      </div>

      <label class="champ-titre" for="complement">
        {t('decl.complement')}
      </label>
      <select id="complement" class="saisie" value={x.complement} onChange={(e) => set({ complement: (e.target as HTMLSelectElement).value as Complement })}>
        {(Object.keys(NOMS_COMPLEMENTS) as Complement[]).map((k) => (
          <option key={k} value={k}>
            {NOMS_COMPLEMENTS[k]}
          </option>
        ))}
      </select>
      {x.complement === 'objet' && (
        <input class="saisie" placeholder={t('decl.lequel')} value={x.objet ?? ''} onInput={(e) => {
          const v = (e.target as HTMLInputElement).value;
          setT(({ objet: _, ...x }) => (v ? { ...x, objet: v } : x));
        }} />
      )}
      <p class="recit-phrase">
        &gt; {NOMS_VERBES[x.verbe].toUpperCase()} {(x.complement === 'objet' ? x.objet || NOMS_COMPLEMENTS.objet : NOMS_COMPLEMENTS[x.complement]).toUpperCase()}
      </p>

      <p class="champ-titre">{t('decl.test')}</p>
      <div class="univers-filtre">
        {(
          [
            ['aucun', t('decl.test.aucun')],
            ['jet', t('decl.test.jet')],
            ['objet', t('decl.test.objet')],
          ] as const
        ).map(([k, nom]) => (
          <button
            key={k}
            class={x.test.type === k ? 'puce actif' : 'puce'}
            onClick={() => set({ test: k === 'aucun' ? { type: 'aucun' } : k === 'jet' ? { type: 'jet', quoi: COMPETENCE_VERBE[x.verbe], dd: 13 } : { type: 'objet', nom: '' } })}
          >
            {nom}
          </button>
        ))}
      </div>
      {x.test.type === 'jet' && (
        <div class="rangee">
          <select class="saisie" aria-label={t('decl.leJet')} value={x.test.quoi} onChange={(e) => x.test.type === 'jet' && set({ test: { ...x.test, quoi: (e.target as HTMLSelectElement).value } })}>
            {QUOI_JETS.map((q) => (
              <option key={q.quoi} value={q.quoi}>
                {q.nom}
              </option>
            ))}
          </select>
          <label class="dd-declencheur">
            {t('decl.dd')}
            <input
              class="saisie"
              type="number"
              min={5}
              max={30}
              value={x.test.dd}
              onInput={(e) => x.test.type === 'jet' && set({ test: { ...x.test, dd: Math.max(1, Math.min(40, Number((e.target as HTMLInputElement).value) || 10)) } })}
            />
          </label>
        </div>
      )}
      {x.test.type === 'objet' && (
        <input class="saisie" placeholder={t('decl.objetSac')} value={x.test.nom} onInput={(e) => set({ test: { type: 'objet', nom: (e.target as HTMLInputElement).value } })} />
      )}

      <ChampIssue d={d} titre={x.test.type === 'aucun' ? t('decl.alors') : t('decl.reussi')} issue={x.reussite} onChange={(i) => set({ reussite: i })} />
      {x.test.type !== 'aucun' && (
        <ChampIssue d={d} titre={t('decl.rate')} issue={x.echec ?? { effet: { type: 'rien' } }} onChange={(i) => set({ echec: i })} />
      )}

      <label class="case">
        <input type="checkbox" checked={x.unique} onChange={(e) => set({ unique: (e.target as HTMLInputElement).checked })} />
        {t('decl.uneFois')}
      </label>

      <div class="rangee">
        <Bouton onClick={() => onFini(x.test.type === 'aucun' ? (({ echec: _, ...y }) => y)(x) : x)}>{t('decl.valider')}</Bouton>
        <Bouton discret onClick={() => onFini()}>
          {t('commun.annuler')}
        </Bouton>
        {!neuf && (
          <Bouton discret icone="effacer" onClick={onEffacer}>
            {t('decl.effacer')}
          </Bouton>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- la liste

type Vue = { type: 'liste' } | { type: 'jeu'; d: Donjon; message?: string; envol?: boolean; atterrir?: boolean; cle?: number; espace?: 'arrivee' | 'retour' } | { type: 'editeur'; d: Donjon } | { type: 'sous-lieu'; libres: ChoixEntree[] } | { type: 'sets' } | { type: 'duel' } | { type: 'parachute' };

export function EcranDonjons({ onTermine, lieu, ouvrir, onFinVoyage }: { onTermine: () => void; lieu?: { id: string; nom: string }; ouvrir?: string; onFinVoyage?: () => void }) {
  const [vue, setVue] = useState<Vue>({ type: 'liste' });
  // 6.50 : le retour en ville, après un badge, un film ou des photos : devant la porte d'où l'on était parti.
  useEffect(() => {
    if (!ouvrir) return;
    oublierRetourVille();
    void base.donjons.get(ouvrir).then((d) => d && setVue({ type: 'jeu', d }));
  }, [ouvrir]);
  const [tous, setListe] = useState<Donjon[]>();
  // 6.56 : la ville est en Bêta : sans elle, ni ses donjons ni sa création.
  const beta = useReglages().beta;
  // 6.111 : les supports des vrais voyages ne sont pas des donjons : on les reprend depuis le Garage.
  const liste = tous?.filter((d) => !d.voyage && (beta || (!d.ville && !d.nature && !d.mer)));
  /** 6.57 : la taille d'une mer (65 ou 129). */
  const [tailleMer, setTailleMer] = useState(0);
  /** 6.60 : le nombre d'étages de la mer (1 à 4). */
  const [etagesMer, setEtagesMer] = useState(4);
  /** 6.57 : la taille d'une nature au hasard (65 ou 129 cases de côté). */
  const [tailleNature, setTailleNature] = useState(0);
  /** 6.61 : le nombre d'étages de la Nature (d'un seul tenant). */
  const [etagesNature, setEtagesNature] = useState(1);
  /** 6.96 : le désert : petit ou moyen. */
  const [tailleDesert, setTailleDesert] = useState(0);
  // 6.103 : le donjon Espace : le vaisseau choisi (un style d'origine, ou l'id du sien).
  const [vaisseauEspace, setVaisseauEspace] = useState<{ style: string; perso?: string }>({ style: 'questerprise' });
  // 6.121 : le donjon Montagne : la durée de la montée, et le mode (Enchanteresse ou Aventure).
  const [dureeMontagne, setDureeMontagne] = useState<DureeMontagne>(3);
  const [modeMontagne, setModeMontagne] = useState<ModeMontagne>('enchanteresse');
  const [heureMontagne, setHeureMontagne] = useState<number | undefined>(undefined);
  const fichierRelief = useRef<HTMLInputElement>(null);
  const [univers, setUnivers] = useState<Univers[]>([SRD]);
  const [choixUnivers, setChoixUnivers] = useState(SRD.id);
  const [taille, setTaille] = useState(1);
  /** 6.50 : la taille d'une ville (21, 31, 41). */
  const [tailleVille, setTailleVille] = useState(0);
  /** 6.3 : sous terre, en forêt, en labyrinthe de haies, ou des ruines dans les bois. */
  const [style, setStyle] = useState<StyleDonjon>('interieur');
  /** 6.8 : les murs du donjon tiré au hasard (sinon, le set par défaut). */
  const [setHasard, setSetHasard] = useState<string>();
  const [plus, setPlus] = useState(false);
  const [erreur, setErreur] = useState<string>();
  const fichier = useRef<HTMLInputElement>(null);

  const [lieux, setLieux] = useState<Lieu[]>([]);
  /** 5.9 : le donjon qu'on peuple. */
  const [peupler, setPeupler] = useState<string>();
  const recharger = async () => {
    setListe(await listerDonjons(base));
    setLieux(await listerLieux(base));
  };
  useEffect(() => {
    void recharger();
    void chargerBestiaireComplet(base).then((b) => setUnivers([SRD, ...b.univers.filter((u) => u.id !== SRD.id)]));
  }, []);
  // Arrivé par le badge Lieu : le donjon lié à ce lieu ; sinon (5.6) un des donjons libres, ou un neuf au hasard.
  const sousLeLieu = async (l: { id: string; nom: string }, choisi?: ChoixEntree) => {
    if (choisi) {
      await lierDonjon(base, choisi.d.id, l.id, choisi.porte.i);
      const lie = await donjonDuLieu(base, l.id);
      if (!lie) return;
      const d = await enregistrerDonjon(base, entrerPar(lie, l.id));
      await noterDonjon(base, t('liste.onDescend', { nom: d.nom }), 'lieu');
      setVue({ type: 'jeu', d });
      return;
    }
    const d = nouveauDonjon(avecCaveau(genererDonjon(1, Math.random), Math.random), t('liste.sous', { lieu: l.nom }), 'hasard', { lieuId: l.id });
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('liste.onDescend', { nom: d.nom }), 'lieu');
    setVue({ type: 'jeu', d });
  };
  useEffect(() => {
    if (!lieu) return;
    void (async () => {
      const deja = await donjonDuLieu(base, lieu.id);
      // 5.7 : on entre par la porte de ce lieu.
      if (deja) return setVue({ type: 'jeu', d: await enregistrerDonjon(base, entrerPar(deja, lieu.id)) });
      const libres = await donjonsLiables(base);
      if (libres.length) setVue({ type: 'sous-lieu', libres });
      else await sousLeLieu(lieu);
    })();
  }, [lieu?.id]);

  // 6.111 : pendant un vrai voyage, le temps qui passe sous la vue (et le rappel à la fin) ; au sortir, le Garage.
  const voyageEnCours = vue.type === 'jeu' ? vue.d.voyage && vue.d : undefined;
  // 6.126.2 : le bandeau de l'accueil suivra ce voyage-là, jusqu'à ce qu'on le termine.
  useEffect(() => {
    if (voyageEnCours) marquerVoyageCourant(voyageEnCours.id);
  }, [voyageEnCours?.id]);
  const sortirDuJeu = () => {
    if (voyageEnCours && onFinVoyage) return onFinVoyage();
    void recharger();
    setVue({ type: 'liste' });
  };
  const enVoyage = (el: VNode) =>
    voyageEnCours ? (
      <>
        {el}
        <BandeauVoyage key={`voyage-${voyageEnCours.id}`} d={voyageEnCours} onTerminer={sortirDuJeu} />
      </>
    ) : (
      el
    );
  // 6.57 : un donjon Mer, un donjon Nature : chacun sa vue.
  // 6.59 : à la surface, à la barre du galion ; plongé, sur le fond.
  // 6.89 : en vol au-dessus de la mer, c'est la vue du zeppelin (plus bas).
  const enVolMer = vue.type === 'jeu' && !!vue.d.nature?.merVol && !!(vue.d.nature.aBord || vue.d.nature.aBordAvion);
  if (vue.type === 'jeu' && vue.d.mer && !vue.d.mer.nav?.plongee && !enVolMer)
    return enVoyage(
      <PartieMarine
        key={`${vue.d.id}-barre`}
        initial={vue.d}
        onPlonger={(d) => setVue({ type: 'jeu', d })}
        onEnvol={(d) => setVue({ type: 'jeu', d, envol: true })}
        onSortir={sortirDuJeu}
      />
    );
  if (vue.type === 'jeu' && vue.d.mer && !enVolMer)
    return enVoyage(
      <PartieMer
        key={`${vue.d.id}-fond`}
        initial={vue.d}
        onSortir={(d) => {
          // Remonter : on retrouve le navire à l'ancre.
          if (d?.mer?.nav) return setVue({ type: 'jeu', d });
          void recharger();
          setVue({ type: 'liste' });
        }}
      />
    );
  // 6.61 : à bord du zeppelin, on survole la Nature ; à pied, on la parcourt.
  // 6.70 : ou de l'avion.
  // 6.84 : dans l'espace, autour de notre planète.
  // 6.121 : le donjon Montagne.
  if (vue.type === 'jeu' && vue.d.montagne)
    return enVoyage(<PartieMontagne key={`${vue.d.id}-montagne`} initial={vue.d} onDonjon={(d) => setVue({ type: 'jeu', d })} onSortir={sortirDuJeu} />);
  if (vue.type === 'jeu' && vue.d.nature?.espace?.actif)
    return enVoyage(
      <PartieEspace
        key={`${vue.d.id}-espace-${vue.cle ?? 0}`}
        initial={vue.d}
        {...(vue.espace === 'arrivee' ? { arrivee: true } : {})}
        onChangerCarte={(d, mode) => setVue({ type: 'jeu', d, cle: Date.now(), ...(mode === 'atterrir' ? { atterrir: true } : { espace: 'retour' as const }) })}
        onSortir={sortirDuJeu}
      />
    );
  // 6.110 : au volant d'un véhicule terrestre du Garage.
  if (vue.type === 'jeu' && vue.d.nature?.auVolant)
    return enVoyage(
      <PartieConduite
        key={`${vue.d.id}-volant-${vue.cle ?? 0}`}
        initial={vue.d}
        onDescendre={(d) => setVue({ type: 'jeu', d, cle: Date.now() })}
        onSortir={sortirDuJeu}
      />
    );
  if (vue.type === 'jeu' && (vue.d.nature?.aBord || vue.d.nature?.aBordAvion))
    return enVoyage(
      <PartieZeppelin
        key={`${vue.d.id}-${vue.d.nature.aBordAvion ? 'avion' : 'zep'}-${vue.cle ?? 0}`}
        appareil={vue.d.nature.aBordAvion ? 'avion' : 'zep'}
        initial={vue.d}
        {...(vue.envol ? { envol: true } : {})}
        {...(vue.atterrir ? { atterrir: true } : {})}
        {...(vue.espace === 'retour' ? { depuisEspace: true } : {})}
        // 6.82 : vers une plateforme de montagne (un massif régénéré), ou de retour au pays.
        onChangerCarte={(d, mode) => setVue({ type: 'jeu', d, cle: Date.now(), ...(mode === 'atterrir' ? { atterrir: true } : mode === 'espace' ? { espace: 'arrivee' as const } : {}) })}
        // (6.89 : mode « navire » : on a rejoint le bord, la Nature de vol n'est plus : la vue de la barre revient.)
        onDebarquer={(d) => setVue({ type: 'jeu', d })}
        onSortir={sortirDuJeu}
      />
    );
  if (vue.type === 'jeu' && vue.d.nature)
    return enVoyage(
      <PartieNature
        key={`${vue.d.id}-pied`}
        initial={vue.d}
        onEmbarquer={(d) => setVue({ type: 'jeu', d, envol: true })}
        onDonjon={(d) => setVue({ type: 'jeu', d })}
        onSortir={sortirDuJeu}
      />
    );
  if (vue.type === 'jeu')
    return (
      <Partie
        key={vue.d.id}
        initial={vue.d}
        {...(vue.message ? { accueil: vue.message } : {})}
        onAller={(d, message) => setVue({ type: 'jeu', d, ...(message ? { message } : {}) })}
        onSortir={() => {
          void recharger();
          setVue({ type: 'liste' });
        }}
      />
    );
  if (vue.type === 'sous-lieu' && lieu)
    return (
      <section class="ecran donjon">
        <h1>
          <Ico n="donjon" /> {t('liste.sous', { lieu: lieu.nom })}
        </h1>
        <p class="contexte">{t('liste.pasEncore', { lieu: lieu.nom })}</p>
        <div class="bloc">
          {vue.libres.map((c) => (
            <button key={`${c.d.id}|${c.porte.i}`} class="ligne" onClick={() => void sousLeLieu(lieu, c)}>
              <span class="ligne-texte">
                <span class="ligne-resume">{nomChoixEntree(c)}</span>
                <span class="ligne-joueur">
                  {t('liste.detail', { origine: NOMS_ORIGINES[c.d.origine], l: c.d.largeur, h: c.d.hauteur, etage: c.d.etage })}
                </span>
              </span>
              <span class="ligne-heure">▶</span>
            </button>
          ))}
        </div>
        <Bouton icone="donjon" onClick={() => void sousLeLieu(lieu)}>
          {t('liste.auHasard')}
        </Bouton>
        <Bouton discret icone="retour" onClick={onTermine}>
          {t('liste.retour')}
        </Bouton>
      </section>
    );
  if (vue.type === 'sets') return <EcranSets onFini={() => setVue({ type: 'liste' })} />;
  // 6.105 : le duel spatial.
  if (vue.type === 'duel') return <DuelSpatial onSortir={() => setVue({ type: 'liste' })} />;
  // 6.130 : le saut en parachute.
  if (vue.type === 'parachute') return <SautParachute onSortir={() => setVue({ type: 'liste' })} />;
  if (vue.type === 'editeur')
    return (
      <Editeur
        initial={vue.d}
        onFini={async (d) => {
          if (d) {
            await enregistrerDonjon(base, d);
            // 5.7 : les lieux choisis pour ses entrées quittent les autres donjons.
            await reserverLieux(base, d);
          }
          await recharger();
          setVue({ type: 'liste' });
        }}
      />
    );

  const creer = async () => {
    const st = beta || !STYLES_BETA.includes(style) ? style : 'interieur';
    const tl = taillesPermises(st).includes(taille) ? taille : Math.max(...taillesPermises(st));
    const d = nouveauDonjon(avecCaveau(genererDonjon(1, Math.random, [15, 23, 31][tl], st), Math.random), choisir(nomsDonjons(st), Math.random), 'hasard', { universId: choixUnivers });
    if (setHasard) d.setId = setHasard;
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('liste.onDescend', { nom: d.nom }), 'lieu');
    setVue({ type: 'jeu', d });
  };
  // 6.50 : une ville au hasard : ses rues, ses bâtiments nommés ; ou une ville à dessiner.
  const creerVille = async () => {
    const q = genererQuartier(TAILLES_VILLE[tailleVille]!, Math.random);
    const d = nouveauDonjon(q, choisir(t('ville.quartiers').split('|'), Math.random), 'hasard', {
      universId: choixUnivers,
      ville: true,
      batiments: nommerBatiments(q.portes, t('ville.batiments').split('|'), Math.random),
    });
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('liste.onDescend', { nom: d.nom }), 'lieu');
    setVue({ type: 'jeu', d });
  };
  // 6.57 : une nature au hasard, ou d'après un relief en CSV : on part de A, le feu de B brûle au loin.
  const partirNature = async (n: number, hm?: number[], nom?: string) => {
    const nat = nouvelleNature(Math.random, n, hm, hm ? 1 : etagesNature);
    if (!nat) return setErreur(t('nature.pasDeChemin'));
    const d: Donjon = { ...nouveauDonjon({ largeur: nat.n, hauteur: nat.nh ?? nat.n, cases: 'O'.repeat(nat.n * (nat.nh ?? nat.n)) }, nom ?? choisir(t('nature.noms').split('|'), Math.random), hm ? 'csv' : 'hasard', { universId: choixUnivers }), nature: nat };
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('nature.journalDepart', { nom: d.nom }), 'lieu');
    setErreur(undefined);
    setVue({ type: 'jeu', d });
  };
  // 6.96 : un désert au hasard : de grandes dunes, la caravane sur un reg, le feu de B au loin.
  const partirDesert = async (n: number) => {
    const nat = nouvelleNature(Math.random, n, undefined, 1, true);
    if (!nat) return setErreur(t('nature.pasDeChemin'));
    const d: Donjon = { ...nouveauDonjon({ largeur: nat.n, hauteur: nat.n, cases: 'O'.repeat(nat.n * nat.n) }, choisir(t('desert.noms').split('|'), Math.random), 'hasard', { universId: choixUnivers }), nature: nat };
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('desert.journalDepart', { nom: d.nom }), 'lieu');
    setErreur(undefined);
    setVue({ type: 'jeu', d });
  };
  // 6.103 : un donjon Espace : l'espace infini, au départ amarré à une station d'un premier système.
  const partirEspace = async () => {
    const nat = nouvelleNature(Math.random, 17, undefined, 1);
    if (!nat) return setErreur(t('nature.pasDeChemin'));
    const graine = Math.floor(Math.random() * 4294967295) >>> 0;
    const espace = departInfini(graine, vaisseauEspace.style, genererMonde);
    const d: Donjon = {
      ...nouveauDonjon({ largeur: nat.n, hauteur: nat.n, cases: 'O'.repeat(nat.n * nat.n) }, choisir(t('infini.noms').split('|'), Math.random), 'hasard', { universId: choixUnivers }),
      nature: { ...nat, espaceInfini: true, espace, ...(vaisseauEspace.perso ? { vaisseauPerso: vaisseauEspace.perso } : {}) },
    };
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('infini.journalDepart', { nom: d.nom }), 'lieu');
    setErreur(undefined);
    setVue({ type: 'jeu', d });
  };
  // 6.121 : un donjon Montagne : au pied de la montagne, dans la plaine, le sentier qui monte.
  const partirMontagne = async () => {
    const graine = Math.floor(Math.random() * 4294967295) >>> 0;
    const d: Donjon = {
      ...nouveauDonjon({ largeur: 1, hauteur: 1, cases: 'O' }, choisir(t('montagne.noms').split('|'), Math.random), 'hasard', { universId: choixUnivers }),
      montagne: nouvelleMontagne(graine, dureeMontagne, modeMontagne, new Date(), heureMontagne),
    };
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('montagne.journal.depart', { nom: d.nom }), 'lieu');
    setErreur(undefined);
    setVue({ type: 'jeu', d });
  };
  const plonger = async (n: number) => {
    const d: Donjon = { ...nouveauDonjon({ largeur: n, hauteur: n, cases: 'O'.repeat(n * n) }, choisir(t('mer.noms').split('|'), Math.random), 'hasard', { universId: choixUnivers }), mer: { ...nouvelleMer(Math.random, n), nav: nouvelleNavigation(Math.random, 'flibustier', new Date(), etagesMer) } };
    await enregistrerDonjon(base, d);
    await noterDonjon(base, t('mer.journalPlonge', { nom: d.nom }), 'lieu');
    setErreur(undefined);
    setVue({ type: 'jeu', d });
  };
  const importerRelief = async (f: File) => {
    try {
      const { n, hm } = lireHauteurs(await f.text());
      await partirNature(n, hm, f.name.replace(/\.[^.]+$/, ''));
    } catch {
      setErreur(t('nature.reliefIllisible'));
    }
  };
  const importer = async (f: File) => {
    try {
      const texte = await f.text();
      const g = lireCsv(texte);
      const d = nouveauDonjon(g, f.name.replace(/\.[^.]+$/, ''), 'csv', { universId: choixUnivers });
      // 6.73 : les escaliers liés et les monstres postés, sur des lignes de commentaire.
      const ex = extrasCsv(texte);
      if (ex.liens.length) d.liens = ex.liens;
      if (ex.postes.length) d.postes = ex.postes;
      // 6.8 : le set de murs voyage avec le donjon, sur une ligne de commentaire.
      const set = setDepuisCsv(texte);
      if (set) {
        await enregistrerSet(base, set);
        d.setId = set.id;
      }
      await enregistrerDonjon(base, d);
      setErreur(undefined);
      await recharger();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    }
  };
  const exporter = async (d: Donjon) => {
    const relief = d.nature ?? d.mer;
    if (relief) {
      const url = URL.createObjectURL(new Blob([hauteursVersCsv(relief)], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${d.nom}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    const set = d.setId && d.setId !== 'classique' ? await base.setsMurs.get(d.setId) : undefined;
    const extras = extrasVersCsv(d);
    const csv = (set ? `${versCsv(d)}\n${setVersLigneCsv(set)}\n` : versCsv(d)) + (extras ? `${extras}\n` : '');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${d.nom}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const nomUnivers = (id?: string) => univers.find((u) => u.id === (id ?? SRD.id));

  return (
    <section class="ecran donjon">
      <h1>
        <Ico n="donjon" /> {t('liste.titre')}
      </h1>
      <p class="contexte">{t('liste.intro')}</p>

      <p class="champ-titre">{t('liste.monstres')}</p>
      <div class="univers-filtre">
        {univers.map((u) => (
          <button key={u.id} class={choixUnivers === u.id ? 'puce actif' : 'puce'} onClick={() => setChoixUnivers(u.id)}>
            <Pastille couleur={u.couleur} /> {u.id === SRD.id ? t('liste.souterrains') : u.nom}
          </button>
        ))}
      </div>

      <div class="rangee">
        <Bouton discret icone="modifier" onClick={() => setVue({ type: 'sets' })}>
          {t('liste.sets')}
        </Bouton>
      </div>
      <div class="compte-creatures">
        <span>{tp('liste.compte', liste?.length ?? 0)}</span>
        <button class={plus ? 'bouton discret actif' : 'bouton'} aria-label={t('liste.nouveau')} onClick={() => setPlus(!plus)}>
          {plus ? '×' : '+'}
        </button>
      </div>
      {plus && (
        <div class="propositions">
          <div class="proposition">
            <span class="proposition-titre">{t('liste.hasard')}</span>
            <span class="proposition-texte">{t('liste.hasardAide')}</span>
            <div class="univers-filtre">
              {t('liste.tailles')
                .split('|')
                .map((nom, i) => (
                <button key={nom} class={taille === i ? 'puce actif' : 'puce'} disabled={!taillesPermises(style).includes(i)} onClick={() => setTaille(i)}>
                  {nom}
                </button>
              ))}
            </div>
            <div class="univers-filtre" role="group" aria-label={t('liste.style')}>
              {STYLES_DONJON.filter((s) => beta || !STYLES_BETA.includes(s)).map((s) => (
                <button
                  key={s}
                  class={style === s ? 'puce actif' : 'puce'}
                  onClick={() => {
                    setStyle(s);
                    // 6.56 : le marais s'arrête au moyen terrain.
                    if (!taillesPermises(s).includes(taille)) setTaille(Math.max(...taillesPermises(s)));
                  }}
                >
                  {t(`liste.style.${s}`)}
                </button>
              ))}
            </div>
            <ChoixSet valeur={setHasard} onChange={setSetHasard} />
            <Bouton onClick={() => void creer()}>{t('liste.descendre')}</Bouton>
          </div>
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">{t('ville.titre')}</span>
              <span class="proposition-texte">{t('ville.aide')}</span>
              <div class="univers-filtre">
                {t('ville.tailles')
                  .split('|')
                  .map((nom, i) => (
                    <button key={nom} class={tailleVille === i ? 'puce actif' : 'puce'} onClick={() => setTailleVille(i)}>
                      {nom}
                    </button>
                  ))}
              </div>
              <div class="rangee">
                <Bouton onClick={() => void creerVille()}>{t('ville.hasard')}</Bouton>
                <Bouton
                  discret
                  icone="modifier"
                  onClick={() =>
                    setVue({ type: 'editeur', d: { ...nouveauDonjon(grilleVilleVide(TAILLES_VILLE[tailleVille]!), t('ville.titre'), 'dessin', { ville: true }), universId: choixUnivers } })
                  }
                >
                  {t('ville.dessiner')}
                </Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">🏔 {t('nature.titre')}</span>
              <span class="proposition-texte">{t('nature.aide')}</span>
              <div class="univers-filtre">
                {TAILLES_NATURE.map((n, i) => (
                  <button key={n} class={tailleNature === i ? 'puce actif' : 'puce'} onClick={() => setTailleNature(i)}>
                    {t(i ? 'nature.grande' : 'nature.petite')}
                  </button>
                ))}
              </div>
              <div class="univers-filtre" role="group" aria-label={t('mer.etagesAria')}>
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} class={etagesNature === n ? 'puce actif' : 'puce'} onClick={() => setEtagesNature(n)}>
                    {tp('mer.etages', n, { n })}
                  </button>
                ))}
              </div>
              <div class="rangee">
                <Bouton onClick={() => void partirNature(TAILLES_NATURE[tailleNature]!)}>{t('nature.partir')}</Bouton>
                <Bouton discret icone="partager" onClick={() => fichierRelief.current?.click()}>
                  {t('nature.importer')}
                </Bouton>
              </div>
              <input
                ref={fichierRelief}
                type="file"
                accept=".csv,.txt,text/csv,text/plain"
                hidden
                onChange={(e) => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  if (f) void importerRelief(f);
                  (e.target as HTMLInputElement).value = '';
                }}
              />
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">🏜 {t('desert.titre')}</span>
              <span class="proposition-texte">{t('desert.aide')}</span>
              <div class="univers-filtre">
                {TAILLES_DESERT.map((n, i) => (
                  <button key={n} class={tailleDesert === i ? 'puce actif' : 'puce'} onClick={() => setTailleDesert(i)}>
                    {t(i ? 'desert.moyen' : 'desert.petit')}
                  </button>
                ))}
              </div>
              <div class="rangee">
                <Bouton onClick={() => void partirDesert(TAILLES_DESERT[tailleDesert]!)}>{t('desert.partir')}</Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">⛰ {t('montagne.titre')}</span>
              <span class="proposition-texte">{t('montagne.aide')}</span>
              <div class="univers-filtre" role="group" aria-label={t('montagne.dureeAria')}>
                {DUREES_MONTAGNE.map((n) => (
                  <button key={n} class={dureeMontagne === n ? 'puce actif' : 'puce'} onClick={() => setDureeMontagne(n)}>
                    {t('montagne.duree', { n })}
                  </button>
                ))}
              </div>
              <div class="univers-filtre" role="group" aria-label={t('montagne.modeAria')}>
                {MODES_MONTAGNE.map((m) => (
                  <button key={m} class={modeMontagne === m ? 'puce actif' : 'puce'} onClick={() => setModeMontagne(m)}>
                    {t(m === 'aventure' ? 'montagne.aventure' : 'montagne.enchanteresse')}
                  </button>
                ))}
              </div>
              <span class="proposition-texte">{t(modeMontagne === 'aventure' ? 'montagne.aventureAide' : 'montagne.enchanteresseAide')}</span>
              <div class="univers-filtre" role="group" aria-label={t('montagne.heureDepartAria')}>
                {[undefined, ...HEURES_MONTAGNE].map((h) => (
                  <button key={h ?? 'reel'} class={heureMontagne === h ? 'puce actif' : 'puce'} onClick={() => setHeureMontagne(h)}>
                    {h === undefined ? t('montagne.heureTempsReel') : t('montagne.heureChip', { h })}
                  </button>
                ))}
              </div>
              <div class="rangee">
                <Bouton onClick={() => void partirMontagne()}>🥾 {t('montagne.partir')}</Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">🌌 {t('infini.titre')}</span>
              <span class="proposition-texte">{t('infini.aide')}</span>
              <ListeVaisseaux actuel={vaisseauEspace.perso ?? vaisseauEspace.style} onChoisir={(style, perso) => setVaisseauEspace({ style, ...(perso ? { perso } : {}) })} />
              <div class="rangee">
                <Bouton onClick={() => void partirEspace()}>🚀 {t('infini.partir')}</Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">⚔️ {t('duel.titreCarte')}</span>
              <span class="proposition-texte">{t('duel.aide')}</span>
              <div class="rangee">
                <Bouton onClick={() => setVue({ type: 'duel' })}>⚔️ {t('duel.entrer')}</Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">🪂 {t('parachute.titre')}</span>
              <span class="proposition-texte">{t('parachute.carte')}</span>
              <div class="rangee">
                <Bouton onClick={() => setVue({ type: 'parachute' })}>🪂 {t('parachute.entrer')}</Bouton>
              </div>
            </div>
          )}
          {beta && (
            <div class="proposition">
              <span class="proposition-titre">🌊 {t('mer.titre')}</span>
              <span class="proposition-texte">{t('mer.aide')}</span>
              <div class="univers-filtre">
                {TAILLES_MER.map((n, i) => (
                  <button key={n} class={tailleMer === i ? 'puce actif' : 'puce'} onClick={() => setTailleMer(i)}>
                    {t(i ? 'mer.moyenne' : 'mer.petite')}
                  </button>
                ))}
              </div>
              <div class="univers-filtre" role="group" aria-label={t('mer.etagesAria')}>
                {[1, 2, 3, 4].map((n) => (
                  <button key={n} class={etagesMer === n ? 'puce actif' : 'puce'} onClick={() => setEtagesMer(n)}>
                    {tp('mer.etages', n, { n })}
                  </button>
                ))}
              </div>
              <Bouton onClick={() => void plonger(TAILLES_MER[tailleMer]!)}>{t('mer.plonger')}</Bouton>
            </div>
          )}
          <button class="proposition" onClick={() => fichier.current?.click()}>
            <span class="proposition-titre">{t('liste.csv')}</span>
            <span class="proposition-texte">{t('liste.csvAide')}</span>
          </button>
          <button class="proposition" onClick={() => setVue({ type: 'editeur', d: { ...nouveauDonjon(grilleVide(15, 15), t('liste.monDonjon'), 'dessin'), universId: choixUnivers } })}>
            <span class="proposition-titre">{t('liste.dessiner')}</span>
            <span class="proposition-texte">{t('liste.dessinerAide')}</span>
          </button>
          <input ref={fichier} type="file" accept=".csv,.txt,text/csv,text/plain" hidden onChange={(e) => {
            const f = (e.target as HTMLInputElement).files?.[0];
            if (f) void importer(f);
            (e.target as HTMLInputElement).value = '';
          }} />
        </div>
      )}
      {erreur && <p class="carte info">{erreur}</p>}

      <div class="bloc">
        {liste?.map((d) => (
          <div key={d.id} class="ligne-donjon">
            <span class="ligne-photo">
              <PortraitDe famille="donjon" cibleId={d.id} nom={d.nom} petit />
            </span>
            <button class="ligne" onClick={() => setVue({ type: 'jeu', d })}>
              <Pastille couleur={nomUnivers(d.universId)?.couleur ?? SRD.couleur} />
              <span class="ligne-texte">
                <span class="ligne-resume">{d.nom}</span>
                <span class="ligne-joueur">
                  {d.montagne ? `⛰ ${t('montagne.titre')} · ` : d.nature?.espaceInfini ? `🌌 ${t('infini.titre')} · ` : d.nature?.desert ? `🏜 ${t('desert.titre')} · ` : d.nature ? `🏔 ${t('nature.titre')} · ` : d.mer ? `🌊 ${t('mer.titre')} · ` : ''}
                  {NOMS_ORIGINES[d.origine]} · {d.largeur} × {d.hauteur}
                  {nbNiveaux(d) > 1 && d.origine !== 'hasard' ? t('liste.niveaux', { n: nbNiveaux(d) }) : ''}
                  {t('liste.etage', { n: d.etage })}
                  {d.declencheurs?.length ? tp('liste.declencheurs', d.declencheurs.length) : ''}
                  {d.peuplement ? t('liste.peuple', { p: textePeuplement(d.peuplement) }) : ''}
                  {lieuxDuDonjon(d).length
                    ? t('liste.sousLieux', { lieux: lieuxDuDonjon(d).map((id) => lieux.find((l) => l.id === id)?.nom ?? t('donjon.unLieu')).join(', ') })
                    : ''}
                </span>
              </span>
              <span class="ligne-heure">▶</span>
            </button>
            <div class="rangee">
              {(d.origine !== 'hasard' || d.ville) && !d.nature && !d.mer && (
                <Bouton discret icone="modifier" onClick={() => setVue({ type: 'editeur', d })}>
                  {t('liste.modifier')}
                </Bouton>
              )}
              <Bouton discret icone="partager" onClick={() => void exporter(d)}>
                CSV
              </Bouton>
              <Bouton discret icone="combat" onClick={() => setPeupler(peupler === d.id ? undefined : d.id)}>
                {t('liste.peupler')}
              </Bouton>
              <Bouton
                discret
                icone="effacer"
                onClick={async () => {
                  if (!confirm(t('liste.effacerQ', { nom: d.nom }))) return;
                  await effacerDonjon(base, d.id);
                  await recharger();
                }}
              >
                {t('liste.effacer')}
              </Bouton>
            </div>
            {peupler === d.id && (
              <Peupler
                d={d}
                univers={univers}
                onFini={() => {
                  setPeupler(undefined);
                  void recharger();
                }}
              />
            )}
          </div>
        ))}
      </div>
      {liste?.length === 0 && <p class="contexte">{t('liste.aucun')}</p>}
      <Bouton discret icone="retour" onClick={onTermine}>
        {t('liste.retour')}
      </Bouton>
    </section>
  );
}

/** Pour le badge Lieu : ce lieu a-t-il un dessous à explorer ? */
export const aUnDessous = (type: string) => (LIEUX_DONJON as readonly string[]).includes(type);
