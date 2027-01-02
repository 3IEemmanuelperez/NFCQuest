// 6.105 : le duel spatial, dans l'esprit des livres-jeux de duel aérien des années 1980 : deux chasseurs, et à
// chaque tour chaque pilote choisit en secret une manœuvre. Les deux manœuvres se jouent en même temps, et l'on
// découvre la nouvelle position, en plan fixe, depuis son cockpit. Ici, pas de pages à feuilleter : les deux
// vaisseaux volent vraiment dans un espace en trois dimensions, et le plan fixe se calcule.
// Le principe vient de là ; les manœuvres, leurs effets, les portées, les profils et les règles sont à nous.
// Tout est déterministe (aucun hasard dans la résolution), pour que deux téléphones qui reçoivent les mêmes lettres
// voient exactement le même combat.

export type V3 = [number, number, number];

/** Un vaisseau dans l'espace : sa position (m), son avant et son haut (unitaires). Sa droite = avant × haut. */
export interface Repere {
  pos: V3;
  av: V3;
  haut: V3;
}

/** 6.129 : 3, la postcombustion (les avions à réaction seulement). */
export type Vitesse = 0 | 1 | 2 | 3;
export type Direction = 'gauche' | 'droite' | 'droit' | 'haut' | 'bas';
export type Famille = 'frein' | 'glisse' | 'volte' | 'virage' | 'renversement' | 'droit' | 'boucle' | 'tangage' | 'tonneau';

/** Un morceau de manœuvre : pendant `part` du tour, on tourne (degrés) et l'on avance (fois le pas), on glisse. */
export interface Segment {
  part: number;
  lacet?: number;
  tangage?: number;
  roulis?: number;
  avance?: number;
  /** Une glissade sur le côté (fois le pas), vers la droite (+) ou la gauche (-), dans le repère du départ. */
  cote?: number;
  /** Une glissade vers le haut (+) ou le bas (-), fois le pas. */
  monte?: number;
}

export interface Manoeuvre {
  /** Sa lettre (A à Z), celle qu'on s'annonce. */
  lettre: string;
  /** Sa clé de nom (duel.m.<cle>). */
  cle: string;
  vitesse: Vitesse;
  direction: Direction;
  famille: Famille;
  segments: Segment[];
  /** Son pictogramme. */
  picto: string;
  /** 6.129 : réservée aux avions à réaction. */
  jet?: boolean;
}

/** La distance parcourue en un tour, selon la vitesse (m). */
export const PAS: Record<Vitesse, number> = { 0: 55, 1: 95, 2: 140, 3: 190 };

const m = (lettre: string, cle: string, vitesse: Vitesse, direction: Direction, famille: Famille, picto: string, segments: Segment[]): Manoeuvre => ({ lettre, cle, vitesse, direction, famille, picto, segments });

/** Les vingt-six manœuvres : lentes (A à I), de croisière (J à T), rapides (U à Z). */
export const MANOEUVRES: Manoeuvre[] = [
  m('A', 'freinGauche', 0, 'gauche', 'frein', '↰', [{ part: 1, lacet: -40, avance: 0.6 }]),
  m('B', 'glisseGauche', 0, 'gauche', 'glisse', '⇠', [{ part: 1, avance: 0.45, cote: -0.9 }]),
  m('C', 'volteGauche', 0, 'gauche', 'volte', '↺', [{ part: 1, lacet: -180, avance: 1 }]),
  m('D', 'frein', 0, 'droit', 'frein', '↥', [{ part: 1, avance: 0.45 }]),
  m('E', 'cabreLent', 0, 'haut', 'tangage', '⤒', [{ part: 1, tangage: 45, avance: 0.6 }]),
  m('F', 'piqueLent', 0, 'bas', 'tangage', '⤓', [{ part: 1, tangage: -45, avance: 0.6 }]),
  m('G', 'freinDroite', 0, 'droite', 'frein', '↱', [{ part: 1, lacet: 40, avance: 0.6 }]),
  m('H', 'glisseDroite', 0, 'droite', 'glisse', '⇢', [{ part: 1, avance: 0.45, cote: 0.9 }]),
  m('I', 'volteDroite', 0, 'droite', 'volte', '↻', [{ part: 1, lacet: 180, avance: 1 }]),
  m('J', 'virageGauche', 1, 'gauche', 'virage', '↖', [{ part: 1, lacet: -60, avance: 1 }]),
  m('K', 'renversementGauche', 1, 'gauche', 'renversement', '⮌', [{ part: 1, lacet: -120, avance: 0.7, monte: 0.2 }]),
  m('L', 'glissadeGauche', 1, 'gauche', 'glisse', '⬉', [{ part: 1, avance: 0.85, cote: -0.6 }]),
  m('M', 'toutDroit', 1, 'droit', 'droit', '↑', [{ part: 1, avance: 1 }]),
  m('N', 'immelmann', 1, 'haut', 'boucle', '⤴', [
    { part: 0.7, tangage: 180, avance: 1 },
    { part: 0.3, roulis: 180, avance: 0.25 },
  ]),
  m('O', 'plongeeRetournee', 1, 'bas', 'boucle', '⤵', [
    { part: 0.3, roulis: 180, avance: 0.25 },
    { part: 0.7, tangage: 180, avance: 1 },
  ]),
  m('P', 'cabre', 1, 'haut', 'tangage', '⬆', [{ part: 1, tangage: 60, avance: 1 }]),
  m('Q', 'pique', 1, 'bas', 'tangage', '⬇', [{ part: 1, tangage: -60, avance: 1 }]),
  m('R', 'glissadeDroite', 1, 'droite', 'glisse', '⬈', [{ part: 1, avance: 0.85, cote: 0.6 }]),
  m('S', 'virageDroite', 1, 'droite', 'virage', '↗', [{ part: 1, lacet: 60, avance: 1 }]),
  m('T', 'renversementDroite', 1, 'droite', 'renversement', '⮎', [{ part: 1, lacet: 120, avance: 0.7, monte: 0.2 }]),
  m('U', 'virageSerreGauche', 2, 'gauche', 'virage', '⇖', [{ part: 1, lacet: -95, avance: 1 }]),
  m('V', 'tonneauGauche', 2, 'gauche', 'tonneau', '⟲', [{ part: 1, roulis: -360, avance: 0.9, cote: -0.45 }]),
  m('W', 'pleinGaz', 2, 'droit', 'droit', '⇑', [{ part: 1, avance: 1.15 }]),
  m('X', 'looping', 2, 'haut', 'boucle', '➰', [{ part: 1, tangage: 360, avance: 1 }]),
  m('Y', 'tonneauDroite', 2, 'droite', 'tonneau', '⟳', [{ part: 1, roulis: 360, avance: 0.9, cote: 0.45 }]),
  m('Z', 'virageSerreDroite', 2, 'droite', 'virage', '⇗', [{ part: 1, lacet: 95, avance: 1 }]),
  // 6.129 : la postcombustion, pour les avions à réaction : plus vite, plus loin, plus dur à toucher ; mais le
  // kérosène s'épuise, on tire moins juste et on ne retombe pas d'un coup au ralenti.
  m('1', 'pcLigne', 3, 'droit', 'droit', '🔥', [{ part: 1, avance: 1.2 }]),
  m('2', 'pcChandelle', 3, 'haut', 'tangage', '⏶', [{ part: 1, tangage: 75, avance: 1 }]),
  m('3', 'pcVirageGauche', 3, 'gauche', 'virage', '⏴', [{ part: 1, lacet: -80, avance: 1 }]),
  m('4', 'pcVirageDroite', 3, 'droite', 'virage', '⏵', [{ part: 1, lacet: 80, avance: 1 }]),
  m('5', 'pcPique', 3, 'bas', 'tangage', '⏷', [{ part: 1, tangage: -70, avance: 1 }]),
  // 6.129.1 : les aérofreins, le coup de frein brutal : on cabre un peu, on s'arrête presque, et celui qui nous
  // collait passe au-dessous, devant nous. Il faut de l'audace : on y perd toute sa vitesse.
  { ...m('6', 'aerofreins', 0, 'haut', 'frein', '🪂', [{ part: 1, avance: 0.12, monte: 0.15 }]), jet: true },
];
/** 6.129 : les tours de postcombustion qu'un réservoir permet, et combien de suite. */
export const KEROSENE_PC = 6;
export const PC_DE_SUITE = 2;
/** 6.129.1 : les coups d'aérofreins par duel. */
export const AEROFREINS = 2;
/** Une manœuvre d'avion à réaction (la postcombustion, les aérofreins). */
export const estJet = (mn: Manoeuvre) => mn.vitesse === 3 || !!mn.jet;
// Les manœuvres de postcombustion sont, elles aussi, des manœuvres d'avion à réaction.
for (const mn of MANOEUVRES) if (mn.vitesse === 3) mn.jet = true;

export const manoeuvre = (lettre: string): Manoeuvre | undefined => MANOEUVRES.find((x) => x.lettre === lettre);

// ------------------------------------------------------------------ les profils de chasseur

export type SorteProfil = 'boucliers' | 'intercepteur';

export interface Profil {
  sorte: SorteProfil;
  /** La coque : à zéro, le vaisseau est détruit. */
  coque: number;
  /** Les boucliers : ils prennent les coups d'abord, et se rechargent d'un point par tour sans coup reçu. */
  boucliers: number;
  /** Le nombre de manœuvres rapides de suite permises. */
  rapidesMax: number;
  /** Son allure : la distance qu'il couvre, fois celle d'un chasseur ordinaire. */
  allure: number;
  /** Ce que sa propre manœuvre ajoute à ses tirs (par famille). */
  tir: Partial<Record<Famille, number>>;
  /** Ce que sa manœuvre retire aux tirs qu'il reçoit (par famille). */
  esquive: Partial<Record<Famille, number>>;
}

export const PROFILS: Record<SorteProfil, Profil> = {
  // Ses boucliers le gardent (ils se rechargent quand il ne tire pas et n'est pas touché) ; mais l'inertie le tient :
  // ni de lent à rapide, ni de rapide à lent, ni deux boucles de suite. Il tire bien en ligne droite.
  boucliers: { sorte: 'boucliers', coque: 7, boucliers: 2, rapidesMax: 2, allure: 1, tir: { droit: 1, tonneau: -1, boucle: -1 }, esquive: { tonneau: 1 } },
  // Vif et sans bouclier, mais une coque plus épaisse : il passe de lent à rapide, enchaîne trois rapides, esquive
  // mieux et tire bien en virage.
  intercepteur: { sorte: 'intercepteur', coque: 10, boucliers: 0, rapidesMax: 3, allure: 1, tir: { droit: 1, virage: 1, tonneau: -1 }, esquive: { tonneau: 2, virage: 1, volte: 1, renversement: 1, boucle: 1 } },
};

// ------------------------------------------------------------------ la géométrie

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const longueur = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unite = (a: V3): V3 => mul(a, 1 / (longueur(a) || 1));
export const droiteDe = (r: Repere): V3 => cross(r.av, r.haut);

/** Fait tourner v autour de l'axe unitaire k, d'un angle a (radians). */
function tourner(v: V3, k: V3, a: number): V3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c)));
}

const PAS_INTEGRATION = 48;
const RAD = Math.PI / 180;

/** Où en est le vaisseau à la fraction f (0 à 1) de sa manœuvre. */
export function positionEn(r: Repere, mn: Manoeuvre, f: number, allure = 1): Repere {
  const pas = PAS[mn.vitesse] * allure;
  const droite0 = droiteDe(r);
  const haut0 = r.haut;
  let pos = r.pos;
  let av = r.av;
  let haut = r.haut;
  let deb = 0;
  for (const s of mn.segments) {
    const fin = deb + s.part;
    if (f <= deb) break;
    const jusque = Math.min(f, fin);
    const n = Math.max(1, Math.round(((jusque - deb) / s.part) * PAS_INTEGRATION * s.part));
    const portion = (jusque - deb) / s.part;
    for (let i = 0; i < n; i++) {
      const k = portion / n;
      // On avance d'un demi-pas, on tourne, on avance l'autre demi-pas : des arcs bien ronds.
      const d = (s.avance ?? 0) * pas * k;
      pos = add(pos, mul(av, d / 2));
      if (s.lacet) {
        const a = s.lacet * RAD * k;
        av = tourner(av, haut, -a);
      }
      if (s.tangage) {
        const dr = cross(av, haut);
        const a = s.tangage * RAD * k;
        av = tourner(av, dr, a);
        haut = tourner(haut, dr, a);
      }
      if (s.roulis) haut = tourner(haut, av, s.roulis * RAD * k);
      pos = add(pos, mul(av, d / 2));
      if (s.cote) pos = add(pos, mul(droite0, s.cote * pas * k));
      if (s.monte) pos = add(pos, mul(haut0, s.monte * pas * k));
    }
    deb = fin;
  }
  // On garde un repère bien droit.
  av = unite(av);
  haut = unite(sub(haut, mul(av, dot(haut, av))));
  return { pos, av, haut };
}

const arrondir = (v: V3, p: number): V3 => [Math.round(v[0] * p) / p, Math.round(v[1] * p) / p, Math.round(v[2] * p) / p];

/** Le repère à la fin de la manœuvre, arrondi (deux téléphones tombent juste). */
export function appliquer(r: Repere, mn: Manoeuvre, allure = 1): Repere {
  const f = positionEn(r, mn, 1, allure);
  const av = unite(arrondir(f.av, 1e6));
  const haut = unite(sub(arrondir(f.haut, 1e6), mul(av, dot(arrondir(f.haut, 1e6), av))));
  return { pos: arrondir(f.pos, 1e3), av, haut };
}

// ------------------------------------------------------------------ portées, vues, tir

export type Portee = 'courte' | 'moyenne' | 'longue' | 'hors' | 'perdu';
export const PORTEES = { courte: 120, moyenne: 260, longue: 450, perdu: 760 };
const DEGATS: Record<'courte' | 'moyenne' | 'longue', number> = { courte: 4, moyenne: 2, longue: 1 };

export function portee(d: number): Portee {
  return d <= PORTEES.courte ? 'courte' : d <= PORTEES.moyenne ? 'moyenne' : d <= PORTEES.longue ? 'longue' : d <= PORTEES.perdu ? 'hors' : 'perdu';
}

/** L'angle (degrés) entre l'avant de a et la direction de b. */
export function angleVers(a: Repere, b: Repere): number {
  const v = sub(b.pos, a.pos);
  const l = longueur(v);
  if (l < 1e-6) return 0;
  return Math.acos(Math.max(-1, Math.min(1, dot(a.av, v) / l))) / RAD;
}

/** Le cône de visée (degrés) : plus large de près. */
export const coneTir = (d: number) => 12 + Math.atan(40 / Math.max(d, 1)) / RAD;

/** Où l'on voit l'autre depuis son cockpit : devant, derrière, à gauche, en haut… */
export type Vue = 'avant' | 'avantGauche' | 'avantDroite' | 'gauche' | 'droite' | 'arriereGauche' | 'arriereDroite' | 'arriere' | 'haut' | 'bas';

export function vueVers(a: Repere, b: Repere): Vue {
  const v = unite(sub(b.pos, a.pos));
  const x = dot(v, droiteDe(a));
  const y = dot(v, a.haut);
  const z = dot(v, a.av);
  if (Math.abs(y) > 0.8) return y > 0 ? 'haut' : 'bas';
  const cap = Math.atan2(x, z) / RAD;
  const c = Math.abs(cap);
  if (c <= 25) return 'avant';
  if (c >= 155) return 'arriere';
  const g = cap < 0;
  if (c <= 70) return g ? 'avantGauche' : 'avantDroite';
  if (c <= 115) return g ? 'gauche' : 'droite';
  return g ? 'arriereGauche' : 'arriereDroite';
}

/** Ce qu'on voit de l'autre (sa surface exposée) : de face, de dos, de flanc, de dessus, de dessous. */
export type Aspect = 'face' | 'dos' | 'flancGauche' | 'flancDroit' | 'dessus' | 'dessous';

export function aspectDe(a: Repere, b: Repere): Aspect {
  // La direction depuis b vers nous, dans le repère de b.
  const v = unite(sub(a.pos, b.pos));
  const x = dot(v, droiteDe(b));
  const y = dot(v, b.haut);
  const z = dot(v, b.av);
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  const az = Math.abs(z);
  if (az >= ax && az >= ay) return z > 0 ? 'face' : 'dos';
  if (ay >= ax) return y > 0 ? 'dessus' : 'dessous';
  return x > 0 ? 'flancDroit' : 'flancGauche';
}

/** a est-il dans la queue de b (derrière lui, le nez sur lui, pas trop loin) ? */
export function dansLaQueue(a: Repere, b: Repere): boolean {
  const d = longueur(sub(a.pos, b.pos));
  if (d > PORTEES.longue) return false;
  return angleVers(b, a) >= 120 && angleVers(a, b) <= 45;
}

// ------------------------------------------------------------------ les pilotes et la partie

export interface Pilote {
  profil: SorteProfil;
  repere: Repere;
  coque: number;
  boucliers: number;
  /** Sa dernière manœuvre (lettre). */
  derniere?: string;
  /** Combien de manœuvres rapides de suite. */
  rapides: number;
  /** S'il est poursuivi : la direction qu'il a annoncée pour ce tour. */
  annonce?: Direction;
  /** 6.129 : un avion à réaction (la postcombustion lui est ouverte), et ce qu'il lui en reste. */
  reacteur?: boolean;
  pc?: number;
  /** Combien de tours de postcombustion de suite. */
  pcSuite?: number;
  /** 6.129.1 : les coups d'aérofreins qui restent. */
  af?: number;
}

export interface Tir {
  /** Qui tire (0 ou 1). */
  de: 0 | 1;
  portee: 'courte' | 'moyenne' | 'longue';
  /** Les dégâts infligés (après modifications). */
  degats: number;
  /** Ce qu'en ont pris les boucliers. */
  surBoucliers: number;
}

export interface Tour {
  lettres: [string, string];
  /** Les repères au départ du tour (pour rejouer l'animation). */
  avant: [Repere, Repere];
  tirs: Tir[];
}

export type Fin = 'victoire0' | 'victoire1' | 'nul' | 'fuite0' | 'fuite1' | 'separes';

export interface Duel {
  pilotes: [Pilote, Pilote];
  tour: number;
  historique: Tour[];
  /** Les deux pilotes se sont perdus de vue : chacun choisit de chercher ou de fuir. */
  perdus?: boolean;
  fin?: Fin;
}

/** Le départ : face à face, à longue portée, chacun fonçant vers l'autre (un peu décalés). */
export function departs(): [Repere, Repere] {
  return [
    { pos: [-205, 0, -12], av: [1, 0, 0], haut: [0, 1, 0] },
    { pos: [205, 0, 12], av: [-1, 0, 0], haut: [0, 1, 0] },
  ];
}

const nouveauPilote = (profil: SorteProfil, repere: Repere, reacteur = false): Pilote => ({
  profil,
  repere,
  coque: PROFILS[profil].coque,
  boucliers: PROFILS[profil].boucliers,
  rapides: 0,
  ...(reacteur ? { reacteur: true, pc: KEROSENE_PC, pcSuite: 0, af: AEROFREINS } : {}),
});

/** 6.129 : `reacteurs` : lesquels sont des avions à réaction (la postcombustion). */
export function nouveauDuel(p0: SorteProfil, p1: SorteProfil, reacteurs: [boolean, boolean] = [false, false]): Duel {
  const [r0, r1] = departs();
  return { pilotes: [nouveauPilote(p0, r0, reacteurs[0]), nouveauPilote(p1, r1, reacteurs[1])], tour: 1, historique: [] };
}

/** Pourquoi une manœuvre est interdite à ce pilote, ce tour-ci (ou rien si elle est permise). */
export type Interdit = 'rapides' | 'inertieLent' | 'inertieRapide' | 'tonneau' | 'boucle' | 'volte' | 'annonce' | 'reacteur' | 'kerosene' | 'pcSuite' | 'inertiePc' | 'aerofreins' | 'elan';

export function interdit(p: Pilote, mn: Manoeuvre): Interdit | undefined {
  if (estJet(mn) && !p.reacteur) return 'reacteur';
  if (p.annonce && mn.direction !== p.annonce) return 'annonce';
  const der = p.derniere ? manoeuvre(p.derniere) : undefined;
  // 6.129.1 : les aérofreins : deux fois par duel ; ils se moquent de l'inertie (c'est leur raison d'être) ;
  // mais après, toute la vitesse est perdue : ni rapide, ni postcombustion au tour suivant.
  if (mn.jet && mn.vitesse === 0) return (p.af ?? 0) <= 0 ? 'aerofreins' : der?.jet && der.vitesse === 0 ? 'aerofreins' : undefined;
  if (der?.jet && der.vitesse === 0 && mn.vitesse >= 2) return 'elan';
  // 6.129 : la postcombustion : tant qu'il reste du kérosène, deux tours de suite au plus ; et au sortir d'une
  // postcombustion, on ne tombe pas d'un coup au ralenti.
  if (mn.vitesse === 3) {
    if ((p.pc ?? 0) <= 0) return 'kerosene';
    if ((p.pcSuite ?? 0) >= PC_DE_SUITE) return 'pcSuite';
  }
  if (der?.vitesse === 3 && mn.vitesse === 0) return 'inertiePc';
  if (mn.vitesse === 2 && p.rapides >= PROFILS[p.profil].rapidesMax) return 'rapides';
  if (!der) return undefined;
  if (der.famille === 'tonneau' && mn.famille === 'tonneau') return 'tonneau';
  if (der.famille === 'volte' && mn.famille === 'volte') return 'volte';
  if (p.profil === 'boucliers') {
    if (der.vitesse === 2 && mn.vitesse === 0) return 'inertieLent';
    if (der.vitesse === 0 && mn.vitesse === 2) return 'inertieRapide';
    if (der.famille === 'boucle' && mn.famille === 'boucle') return 'boucle';
  } else if (der.vitesse === 2 && mn.famille === 'volte') return 'inertieLent';
  return undefined;
}

export const permises = (p: Pilote): Manoeuvre[] => {
  if (!p.reacteur) {
    const sans = MANOEUVRES.filter((mn) => !estJet(mn));
    const l = sans.filter((mn) => !interdit(p, mn));
    return l.length ? l : sans.filter((mn) => !interdit({ ...p, annonce: undefined } as Pilote, mn));
  }
  const l = MANOEUVRES.filter((mn) => !interdit(p, mn));
  // Jamais sans issue : si l'annonce et les limites se contredisent, l'annonce cède.
  return l.length ? l : MANOEUVRES.filter((mn) => !interdit({ ...p, annonce: undefined } as Pilote, mn));
};

export const allureDe = (p: Pilote) => PROFILS[p.profil].allure;

/** Le tir de a sur b, s'il l'a dans son viseur à la fin du tour (dégâts avant boucliers), ou rien. */
export function tirPossible(a: Repere, b: Repere): 'courte' | 'moyenne' | 'longue' | undefined {
  const d = longueur(sub(a.pos, b.pos));
  if (d < 8) return undefined; // trop près : on se frôle, personne ne tire
  const p = portee(d);
  if (p === 'hors' || p === 'perdu') return undefined;
  return angleVers(a, b) <= coneTir(d) ? p : undefined;
}

export function degatsDe(tireur: Pilote, mnT: Manoeuvre, cible: Pilote, mnC: Manoeuvre, p: 'courte' | 'moyenne' | 'longue'): number {
  const pt = PROFILS[tireur.profil];
  const pc = PROFILS[cible.profil];
  // 6.129 : en postcombustion, on tire moins juste (les vibrations, la vitesse) et l'on est plus dur à toucher.
  const pcT = mnT.vitesse === 3 ? -1 : 0;
  // Les aérofreins surprennent : celui qui tire dessus le fait mal (un point d'esquive).
  const pcC = mnC.vitesse === 3 || (mnC.jet && mnC.vitesse === 0) ? 1 : 0;
  return Math.max(0, DEGATS[p] + (pt.tir[mnT.famille] ?? 0) + pcT - (pc.esquive[mnC.famille] ?? 0) - pcC);
}

/** Joue un tour : les deux manœuvres en même temps, puis les tirs. Rend un nouveau duel. */
export function jouerTour(duel: Duel, l0: string, l1: string): Duel {
  const mns = [manoeuvre(l0), manoeuvre(l1)] as const;
  if (!mns[0] || !mns[1]) throw new Error('manœuvre inconnue');
  const avant: [Repere, Repere] = [duel.pilotes[0].repere, duel.pilotes[1].repere];
  const reps: [Repere, Repere] = [appliquer(avant[0], mns[0], allureDe(duel.pilotes[0])), appliquer(avant[1], mns[1], allureDe(duel.pilotes[1]))];
  const tirs: Tir[] = [];
  const pil: [Pilote, Pilote] = duel.pilotes.map((p, i) => ({
    ...p,
    repere: reps[i]!,
    derniere: [l0, l1][i]!,
    rapides: mns[i]!.vitesse === 2 ? p.rapides + 1 : 0,
    annonce: undefined,
    ...(p.reacteur
      ? {
          pc: (p.pc ?? 0) - (mns[i]!.vitesse === 3 ? 1 : 0),
          pcSuite: mns[i]!.vitesse === 3 ? (p.pcSuite ?? 0) + 1 : 0,
          af: (p.af ?? 0) - (mns[i]!.jet && mns[i]!.vitesse === 0 ? 1 : 0),
        }
      : {}),
  })) as [Pilote, Pilote];
  // Les tirs sont simultanés : on les calcule tous avant d'en appliquer les dégâts.
  for (const i of [0, 1] as const) {
    const j = (1 - i) as 0 | 1;
    const p = tirPossible(reps[i], reps[j]);
    if (!p) continue;
    tirs.push({ de: i, portee: p, degats: degatsDe(duel.pilotes[i], mns[i]!, duel.pilotes[j], mns[j]!, p), surBoucliers: 0 });
  }
  // 6.105 : quand les deux tirent, le plus précis (l'autre au plus près du centre de son viseur) tire le premier ;
  // s'il détruit l'autre, celui-ci ne tire pas.
  if (tirs.length === 2) {
    const a0 = angleVers(reps[0], reps[1]);
    const a1 = angleVers(reps[1], reps[0]);
    if (a1 < a0) tirs.reverse();
  }
  for (const t of [...tirs]) {
    if (pil[t.de]!.coque <= 0) {
      tirs.splice(tirs.indexOf(t), 1);
      continue;
    }
    const c = pil[1 - t.de]!;
    const b = Math.min(c.boucliers, t.degats);
    t.surBoucliers = b;
    c.boucliers -= b;
    c.coque = Math.max(0, c.coque - (t.degats - b));
  }
  // Les boucliers se rechargent d'un point quand on n'a ni été touché, ni tiré (l'énergie va aux boucliers).
  for (const i of [0, 1] as const) {
    const touche = tirs.some((t) => t.de !== i && t.degats > 0);
    const tire = tirs.some((t) => t.de === i);
    const max = PROFILS[pil[i].profil].boucliers;
    if (!touche && !tire && pil[i].boucliers < max) pil[i].boucliers += 1;
  }
  const morts = [pil[0].coque <= 0, pil[1].coque <= 0];
  const d = longueur(sub(reps[0].pos, reps[1].pos));
  const suite: Duel = { pilotes: pil, tour: duel.tour + 1, historique: [...duel.historique, { lettres: [l0, l1], avant, tirs }] };
  if (morts[0] || morts[1]) suite.fin = morts[0] && morts[1] ? 'nul' : morts[0] ? 'victoire1' : 'victoire0';
  else if (portee(d) === 'perdu') suite.perdus = true;
  return suite;
}

/** Qui poursuit qui (l'indice du poursuivi), à la fin d'un tour. */
export function poursuivi(duel: Duel): 0 | 1 | undefined {
  const [a, b] = [duel.pilotes[0].repere, duel.pilotes[1].repere];
  if (dansLaQueue(a, b) && !dansLaQueue(b, a)) return 1;
  if (dansLaQueue(b, a) && !dansLaQueue(a, b)) return 0;
  return undefined;
}

/** Le poursuivi annonce sa direction pour le tour qui vient. */
export function annoncer(duel: Duel, qui: 0 | 1, dir: Direction): Duel {
  const pil = duel.pilotes.map((p, i) => (i === qui ? { ...p, annonce: dir } : p)) as [Pilote, Pilote];
  return { ...duel, pilotes: pil };
}

/** Perdus de vue : chacun cherche ou fuit. Deux chercheurs se retrouvent, face à face, avec leurs dégâts. */
export function apresPerdus(duel: Duel, choix: ['cherche' | 'fuit', 'cherche' | 'fuit']): Duel {
  if (choix[0] === 'fuit' && choix[1] === 'fuit') return { ...duel, perdus: false, fin: 'separes' };
  if (choix[0] === 'fuit') return { ...duel, perdus: false, fin: 'fuite0' };
  if (choix[1] === 'fuit') return { ...duel, perdus: false, fin: 'fuite1' };
  const [r0, r1] = departs();
  const pil = duel.pilotes.map((p, i) => ({ ...p, repere: i ? r1 : r0, derniere: undefined, rapides: 0, annonce: undefined })) as [Pilote, Pilote];
  return { ...duel, pilotes: pil, perdus: false };
}

export const distance = (duel: Duel) => longueur(sub(duel.pilotes[0].repere.pos, duel.pilotes[1].repere.pos));

// ------------------------------------------------------------------ l'adversaire de l'ordinateur

/** Un hasard qui se répète, tiré d'une graine. */
export function hasardDuel(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ce que vaut une position pour le pilote i : être derrière l'autre, l'avoir dans le nez, à bonne distance. */
function valeurPosition(a: Repere, b: Repere): number {
  const d = longueur(sub(a.pos, b.pos));
  const nez = angleVers(a, b); // 0 : il est devant moi
  const dos = angleVers(b, a); // 180 : je suis dans son dos
  let v = (90 - nez) / 90 - (90 - dos) / 90;
  if (d > PORTEES.longue) v -= (d - PORTEES.longue) / 200;
  if (d < 40) v -= 0.5;
  return v;
}

export type Niveau = 'cadet' | 'as';

/** 6.132 : ce que vaut chaque manœuvre permise du pilote i, pesée contre toutes celles de l'autre (la moyenne,
 * et un peu le pire), de la meilleure à la moins bonne. C'est ainsi que pense l'ordinateur, et que juge l'école. */
export function notesManoeuvres(duel: Duel, i: 0 | 1): { mn: Manoeuvre; note: number }[] {
  const j = (1 - i) as 0 | 1;
  const moi = duel.pilotes[i];
  const lui = duel.pilotes[j];
  const miennes = permises(moi);
  const siennes = permises(lui);
  const leurs = siennes.map((sn) => ({ sn, rb: appliquer(lui.repere, sn, allureDe(lui)) }));
  const notes = miennes.map((mn) => {
    const ra = appliquer(moi.repere, mn, allureDe(moi));
    let somme = 0;
    let pire = Infinity;
    for (const { sn, rb } of leurs) {
      let v = valeurPosition(ra, rb) * 1.2;
      const pa = tirPossible(ra, rb);
      const pb = tirPossible(rb, ra);
      if (pa) {
        const g = degatsDe(moi, mn, lui, sn, pa);
        v += g + (g >= lui.coque + lui.boucliers ? 3 : 0);
      }
      if (pb) {
        const g = degatsDe(lui, sn, moi, mn, pb);
        v -= g * 1.05 + (g >= moi.coque + moi.boucliers ? 4 : 0);
      }
      somme += v;
      pire = Math.min(pire, v);
    }
    const moyenne = somme / siennes.length;
    return { mn, note: moyenne * 0.75 + pire * 0.25 };
  });
  notes.sort((a, b) => b.note - a.note);
  return notes;
}

/** La manœuvre de l'ordinateur (pilote i) : il pèse chacune de ses manœuvres contre toutes celles de l'autre. */
export function choixOrdinateur(duel: Duel, i: 0 | 1, niveau: Niveau, alea: () => number): string {
  const miennes = permises(duel.pilotes[i]);
  const notes = notesManoeuvres(duel, i);
  if (niveau === 'as') {
    // Un as hésite un peu entre ses deux ou trois meilleures options : on ne le lit pas à l'avance.
    const top = notes.filter((n) => n.note >= notes[0]!.note - 0.15).slice(0, 3);
    return top[Math.floor(alea() * top.length)]!.mn.lettre;
  }
  // Un cadet choisit souvent bien, parfois au hasard.
  if (alea() < 0.35) return miennes[Math.floor(alea() * miennes.length)]!.lettre;
  const top = notes.slice(0, Math.min(5, notes.length));
  return top[Math.floor(alea() * top.length)]!.mn.lettre;
}

/** La direction qu'annonce l'ordinateur poursuivi : celle de la manœuvre qu'il compte faire. */
export function annonceOrdinateur(duel: Duel, i: 0 | 1, niveau: Niveau, alea: () => number): Direction {
  const l = choixOrdinateur(duel, i, niveau, alea);
  return manoeuvre(l)!.direction;
}

/** L'ordinateur perdu de vue : il cherche s'il n'est pas plus abîmé que l'autre. */
export function perduOrdinateur(duel: Duel, i: 0 | 1): 'cherche' | 'fuit' {
  const moi = duel.pilotes[i];
  const lui = duel.pilotes[1 - i]!;
  return moi.coque + moi.boucliers >= lui.coque + lui.boucliers - 2 ? 'cherche' : 'fuit';
}
