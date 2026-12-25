// 6.86 : Orbites, un jeu de plateau holographique (sur des règles de jeu de bêtes en cercle) : deux joueurs,
// quatre créatures chacun, un plateau rond de trois « orbites » : le cœur (une case), puis deux anneaux de douze
// cases. À son tour, deux actions obligatoires (se déplacer de tout son mouvement, ou attaquer une voisine) ;
// l'attaque se règle aux dés (autant de d6 que l'attaque contre autant que la défense) : mise à mort, poussée,
// contre-poussée, contre-mise à mort. Quand il ne reste qu'une créature de chaque côté : jusqu'à la mort.
// Ici, la mécanique (sans dessin), et l'adversaire de l'ordinateur.

export type Espece = 'behemoth' | 'wyverne' | 'troll' | 'golem' | 'cerf' | 'tortue' | 'scorpion' | 'basilic';

export interface Caracs {
  att: number;
  def: number;
  mvt: number;
  icone: string;
}

/** Les huit créatures : deux puissantes, deux équilibrées, deux défensives, deux d'attaque. */
export const ESPECES: Record<Espece, Caracs> = {
  behemoth: { att: 6, def: 6, mvt: 2, icone: '🦏' },
  wyverne: { att: 6, def: 5, mvt: 3, icone: '🐉' },
  troll: { att: 4, def: 3, mvt: 2, icone: '🧌' },
  golem: { att: 4, def: 4, mvt: 1, icone: '🗿' },
  cerf: { att: 2, def: 7, mvt: 3, icone: '🦌' },
  tortue: { att: 3, def: 8, mvt: 1, icone: '🐢' },
  scorpion: { att: 7, def: 3, mvt: 2, icone: '🦂' },
  basilic: { att: 8, def: 2, mvt: 2, icone: '🐍' },
};
export const TOUTES = Object.keys(ESPECES) as Espece[];

/** Les cases : 0 le cœur ; 1 à 12 l'anneau intérieur ; 13 à 24 l'anneau extérieur (rayon r = case − 1 ou − 13). */
export const NB_CASES = 25;
export const anneau = (c: number) => (c === 0 ? 0 : c <= 12 ? 1 : 2);
export const rayon = (c: number) => (c === 0 ? -1 : c <= 12 ? c - 1 : c - 13);
export const caseDe = (an: 1 | 2, r: number) => (an === 1 ? 1 : 13) + (((r % 12) + 12) % 12);

/** Les voisines d'une case : sur son anneau (d'un rayon à l'autre), ou d'une orbite à l'autre ; jamais en diagonale. */
export function voisines(c: number): number[] {
  if (c === 0) return Array.from({ length: 12 }, (_, i) => 1 + i);
  const an = anneau(c) as 1 | 2;
  const r = rayon(c);
  const v = [caseDe(an, r - 1), caseDe(an, r + 1)];
  if (an === 1) v.push(0, caseDe(2, r));
  else v.push(caseDe(1, r));
  return v;
}

export type Camp = 0 | 1;
export interface Piece {
  id: number;
  espece: Espece;
  camp: Camp;
  case: number;
}

export type Issue = 'miseAMort' | 'poussee' | 'contrePoussee' | 'contreMiseAMort';
export interface Combat {
  attaquant: number;
  defenseur: number;
  desA: number[];
  desD: number[];
  issue: Issue;
}

export interface Partie {
  pieces: Piece[];
  trait: Camp;
  /** Actions qui restent au joueur dont c'est le tour (2, puis 1). */
  actions: number;
  /** Une poussée à placer : qui pousse (son camp choisit), la créature poussée, les cases possibles. */
  poussee?: { camp: Camp; piece: number; cases: number[] };
  dernier?: Combat;
  /** Le duel final, s'il a eu lieu (les jets successifs). */
  duel?: Combat[];
  gagnant?: Camp | 'nulle';
  tour: number;
  /** Les actions jouées depuis la dernière mise à mort (au bout de TOURS_NULLE tours sans, la partie est nulle). */
  calme: number;
}

export type Hasard = () => number;
const d6 = (h: Hasard) => 1 + Math.floor(h() * 6);
const jet = (n: number, h: Hasard) => Array.from({ length: n }, () => d6(h));
const somme = (t: number[]) => t.reduce((a, b) => a + b, 0);

/** L'issue d'un écart (attaque − défense). */
export function issueDe(ecart: number): Issue {
  if (ecart >= 7) return 'miseAMort';
  if (ecart >= 1) return 'poussee';
  if (ecart > -7) return 'contrePoussee';
  return 'contreMiseAMort';
}

/** Une nouvelle partie : les huit créatures mélangées, quatre chacun, sur les quatre cases extérieures de son côté. */
export function nouvellePartie(h: Hasard): Partie {
  const t = [...TOUTES];
  for (let i = t.length - 1; i > 0; i--) {
    const j = Math.floor(h() * (i + 1));
    [t[i], t[j]] = [t[j]!, t[i]!];
  }
  const nous = [4, 5, 6, 7];
  const eux = [10, 11, 0, 1];
  const pieces: Piece[] = t.map((espece, i) => ({ id: i, espece, camp: (i < 4 ? 0 : 1) as Camp, case: caseDe(2, i < 4 ? nous[i]! : eux[i - 4]!) }));
  return { pieces, trait: h() < 0.5 ? 0 : 1, actions: 2, tour: 1, calme: 0 };
}

const occupee = (p: Partie, c: number) => p.pieces.find((x) => x.case === c);

/** Les cases où une créature peut aller : tout son mouvement, de case en case libre, sans repasser par la même. */
export function deplacements(p: Partie, id: number): number[] {
  const pc = p.pieces.find((x) => x.id === id)!;
  const n = ESPECES[pc.espece].mvt;
  const fin = new Set<number>();
  const vu = new Set<number>([pc.case]);
  const aller = (c: number, reste: number) => {
    if (reste === 0) {
      fin.add(c);
      return;
    }
    for (const v of voisines(c)) {
      if (vu.has(v) || occupee(p, v)) continue;
      vu.add(v);
      aller(v, reste - 1);
      vu.delete(v);
    }
  };
  aller(pc.case, n);
  return [...fin];
}

/** Les adversaires qu'une créature peut attaquer : ses voisins. */
export function cibles(p: Partie, id: number): number[] {
  const pc = p.pieces.find((x) => x.id === id)!;
  const v = voisines(pc.case);
  return p.pieces.filter((x) => x.camp !== pc.camp && v.includes(x.case)).map((x) => x.id);
}

/** Les cases libres autour d'une créature (pour la pousser). */
export const casesLibresAutour = (p: Partie, id: number) => voisines(p.pieces.find((x) => x.id === id)!.case).filter((c) => !occupee(p, c));

export type Action = { type: 'deplacer'; piece: number; vers: number } | { type: 'attaquer'; piece: number; cible: number };

/** Toutes les actions possibles pour le joueur au trait. */
export function actionsPossibles(p: Partie): Action[] {
  if (p.gagnant !== undefined || p.poussee) return [];
  const a: Action[] = [];
  for (const pc of p.pieces.filter((x) => x.camp === p.trait)) {
    for (const vers of deplacements(p, pc.id)) a.push({ type: 'deplacer', piece: pc.id, vers });
    for (const cible of cibles(p, pc.id)) a.push({ type: 'attaquer', piece: pc.id, cible });
  }
  return a;
}

/** Après une action : l'action suivante, ou le tour de l'autre (qui passe son tour s'il ne peut rien faire). */
/** Une règle de Questaria : vingt tours (de chaque côté) sans une mise à mort, et la partie est nulle (une créature
 * qui fuit sans fin ne la ferait jamais finir). */
export const TOURS_NULLE = 20;

function suite(p0: Partie): Partie {
  if (p0.gagnant !== undefined || p0.poussee) return p0;
  const p = { ...p0, calme: p0.calme + 1 };
  if (p.calme >= TOURS_NULLE * 4) return { ...p, gagnant: 'nulle' };
  let q = p.actions > 1 ? { ...p, actions: p.actions - 1 } : { ...p, trait: (1 - p.trait) as Camp, actions: 2, tour: p.trait === 1 ? p.tour + 1 : p.tour };
  if (actionsPossibles(q).length === 0) {
    // Rien à faire (tout bloqué) : la main passe.
    q = { ...q, trait: (1 - q.trait) as Camp, actions: 2 };
  }
  return q;
}

const sansPoussee = (p: Partie): Partie => {
  const { poussee: _, ...reste } = p;
  return reste;
};

/** Plus qu'une créature de chaque côté : elles vont au cœur, et se battent jusqu'à la mort (la plus forte valeur de chacune). */
function finDePartie(p: Partie, h: Hasard): Partie {
  const a = p.pieces.filter((x) => x.camp === 0);
  const b = p.pieces.filter((x) => x.camp === 1);
  if (a.length === 0) return { ...sansPoussee(p), gagnant: 1 };
  if (b.length === 0) return { ...sansPoussee(p), gagnant: 0 };
  if (a.length > 1 || b.length > 1) return p;
  const x = a[0]!;
  const y = b[0]!;
  const fx = Math.max(ESPECES[x.espece].att, ESPECES[x.espece].def);
  const fy = Math.max(ESPECES[y.espece].att, ESPECES[y.espece].def);
  const duel: Combat[] = [];
  for (let i = 0; i < 200; i++) {
    const dx = jet(fx, h);
    const dy = jet(fy, h);
    const e = somme(dx) - somme(dy);
    const issue = issueDe(e);
    duel.push({ attaquant: x.id, defenseur: y.id, desA: dx, desD: dy, issue });
    if (issue === 'miseAMort') return { ...p, duel, pieces: p.pieces.filter((z) => z.id !== y.id).map((z) => ({ ...z, case: 0 })), gagnant: 0 };
    if (issue === 'contreMiseAMort') return { ...p, duel, pieces: p.pieces.filter((z) => z.id !== x.id).map((z) => ({ ...z, case: 0 })), gagnant: 1 };
  }
  return { ...p, duel, gagnant: fx >= fy ? 0 : 1 };
}


/** Joue une action du joueur au trait. */
export function jouer(p0: Partie, a: Action, h: Hasard): Partie {
  let p: Partie = { ...p0, pieces: p0.pieces.map((x) => ({ ...x })) };
  if (a.type === 'deplacer') {
    p.pieces.find((x) => x.id === a.piece)!.case = a.vers;
    const { dernier: _, ...q } = p;
    return suite(q);
  }
  const at = p.pieces.find((x) => x.id === a.piece)!;
  const df = p.pieces.find((x) => x.id === a.cible)!;
  const desA = jet(ESPECES[at.espece].att, h);
  const desD = jet(ESPECES[df.espece].def, h);
  const issue = issueDe(somme(desA) - somme(desD));
  p.dernier = { attaquant: at.id, defenseur: df.id, desA, desD, issue };
  if (issue === 'miseAMort') (p.pieces = p.pieces.filter((x) => x.id !== df.id)), (p.calme = -1);
  else if (issue === 'contreMiseAMort') (p.pieces = p.pieces.filter((x) => x.id !== at.id)), (p.calme = -1);
  else {
    // La poussée : le vainqueur choisit où envoyer l'autre, sur une case voisine libre (s'il n'y en a pas, rien ne bouge).
    const pousse = issue === 'poussee' ? df : at;
    const cases = casesLibresAutour(p, pousse.id);
    if (cases.length) {
      p.poussee = { camp: issue === 'poussee' ? at.camp : df.camp, piece: pousse.id, cases };
      return p;
    }
  }
  p = finDePartie(p, h);
  return suite(p);
}

/** Place la créature poussée. */
export function pousser(p0: Partie, c: number, h: Hasard): Partie {
  const po = p0.poussee;
  if (!po || !po.cases.includes(c)) return p0;
  let p: Partie = sansPoussee({ ...p0, pieces: p0.pieces.map((x) => (x.id === po.piece ? { ...x, case: c } : { ...x })) });
  p = finDePartie(p, h);
  return suite(p);
}

// ——— L'adversaire de l'ordinateur ———

/** La loi de la somme de n d6. */
const LOIS: number[][] = [[1]];
for (let n = 1; n <= 8; n++) {
  const avant = LOIS[n - 1]!;
  const l = new Array(avant.length + 6).fill(0);
  avant.forEach((pr, s) => {
    for (let f = 1; f <= 6; f++) l[s + f] += pr / 6;
  });
  LOIS.push(l);
}
/** Les chances de chaque issue, attaque contre défense. */
export function chances(att: number, def: number): Record<Issue, number> {
  const r: Record<Issue, number> = { miseAMort: 0, poussee: 0, contrePoussee: 0, contreMiseAMort: 0 };
  LOIS[att]!.forEach((pa, sa) => {
    if (!pa) return;
    LOIS[def]!.forEach((pd, sd) => {
      if (pd) r[issueDe(sa - sd)] += pa * pd;
    });
  });
  return r;
}

/** Les distances entre cases (en pas, sans compter les créatures). */
const DIST: number[][] = Array.from({ length: NB_CASES }, (_, a) => {
  const d = new Array<number>(NB_CASES).fill(99);
  d[a] = 0;
  const file = [a];
  while (file.length) {
    const c = file.shift()!;
    for (const v of voisines(c)) if (d[v]! > d[c]! + 1) (d[v] = d[c]! + 1), file.push(v);
  }
  return d;
});

const valeur = (e: Espece) => ESPECES[e].att + ESPECES[e].def + ESPECES[e].mvt * 0.7;

/** Ce que vaut une position pour un camp : ses créatures, moins le danger qu'elles courent au prochain tour adverse. */
function evaluer(p: Partie, camp: Camp): number {
  if (p.gagnant !== undefined) return p.gagnant === 'nulle' ? 0 : p.gagnant === camp ? 1000 : -1000;
  let v = 0;
  for (const x of p.pieces) v += (x.camp === camp ? 1 : -1) * valeur(x.espece);
  // Le danger : chaque adversaire qui peut venir au contact de l'une des nôtres (ou y est déjà).
  const adv = p.pieces.filter((x) => x.camp !== camp);
  const nous = p.pieces.filter((x) => x.camp === camp);
  for (const a of adv) {
    const portee = new Set([a.case, ...deplacements(p, a.id)]);
    let pire = 0;
    for (const n of nous) {
      if (!voisines(n.case).some((c) => portee.has(c))) continue;
      const ch = chances(ESPECES[a.espece].att, ESPECES[n.espece].def);
      pire = Math.max(pire, ch.miseAMort * valeur(n.espece) - ch.contreMiseAMort * valeur(a.espece));
    }
    v -= pire * 0.5;
  }
  // Aller au-devant : les nôtres se rapprochent de l'adversaire (sinon, on tournerait en rond indéfiniment).
  for (const n of nous) v -= 0.25 * Math.min(...adv.map((a) => DIST[n.case]![a.case]!));
  // Nos menaces : une créature au contact d'un adversaire qu'elle bat souvent.
  for (const n of nous)
    for (const a of adv)
      if (voisines(n.case).includes(a.case)) {
        const ch = chances(ESPECES[n.espece].att, ESPECES[a.espece].def);
        v += (ch.miseAMort * valeur(a.espece) - ch.contreMiseAMort * valeur(n.espece)) * 0.5;
      }
  return v;
}

/** Ce que vaut une action en espérance (une attaque : ses issues pondérées ; un déplacement : la position). */
function esperance(p: Partie, a: Action, camp: Camp, profondeur: number): number {
  if (a.type === 'deplacer') {
    const q = suiteSimulee(p, a);
    return profondeur > 0 && q.trait === camp ? meilleure(q, camp, profondeur - 1).v : evaluer(q, camp);
  }
  const at = p.pieces.find((x) => x.id === a.piece)!;
  const df = p.pieces.find((x) => x.id === a.cible)!;
  const ch = chances(ESPECES[at.espece].att, ESPECES[df.espece].def);
  const tue = (id: number) => {
    const q = { ...p, pieces: p.pieces.filter((x) => x.id !== id) };
    return evaluer(q, camp);
  };
  const reste = evaluer(p, camp);
  return ch.miseAMort * tue(df.id) + ch.contreMiseAMort * tue(at.id) + (ch.poussee + ch.contrePoussee) * reste + ch.poussee * 0.4 - ch.contrePoussee * 0.4;
}

function suiteSimulee(p: Partie, a: Action & { type: 'deplacer' }): Partie {
  const q: Partie = { ...p, pieces: p.pieces.map((x) => (x.id === a.piece ? { ...x, case: a.vers } : x)) };
  return q.actions > 1 ? { ...q, actions: q.actions - 1 } : { ...q, trait: (1 - q.trait) as Camp, actions: 2 };
}

function meilleure(p: Partie, camp: Camp, profondeur: number): { a?: Action; v: number } {
  let best: { a?: Action; v: number } = { v: -Infinity };
  for (const a of actionsPossibles(p)) {
    const v = esperance(p, a, camp, profondeur);
    if (v > best.v) best = { a, v };
  }
  return best.a ? best : { v: evaluer(p, camp) };
}

/** L'action choisie par l'ordinateur (il regarde ses deux actions d'avance). */
export function choixOrdinateur(p: Partie, h: Hasard): Action | undefined {
  const toutes = actionsPossibles(p);
  if (!toutes.length) return undefined;
  const scores = toutes.map((a) => ({ a, v: esperance(p, a, p.trait, p.actions > 1 ? 1 : 0) + h() * 0.05 }));
  scores.sort((x, y) => y.v - x.v);
  return scores[0]!.a;
}

/** Où l'ordinateur pousse : le plus loin possible des siens (ou, contre-poussé, au plus près d'une proie). */
export function pousseeOrdinateur(p: Partie): number {
  const po = p.poussee!;
  let best = po.cases[0]!;
  let bv = -Infinity;
  for (const c of po.cases) {
    const q = { ...p, pieces: p.pieces.map((x) => (x.id === po.piece ? { ...x, case: c } : x)) };
    const v = evaluer(sansPoussee(q), po.camp);
    if (v > bv) {
      bv = v;
      best = c;
    }
  }
  return best;
}
