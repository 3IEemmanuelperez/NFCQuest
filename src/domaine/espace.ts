// 6.84 : l'espace, en hommage à Elite Dangerous. Depuis la Nature, un vaisseau monte à travers nos nuages et se
// retrouve en orbite. Autour de notre étoile, un système de cinq à neuf planètes (avec ou sans anneaux, avec ou
// sans astéroïdes, des lunes pour certaines), toujours le même pour une Nature donnée. On les découvre en s'en
// approchant : chacune devient un Lieu de type planète. On se pose sur une plateforme, comme en haute montagne,
// sur un terrain à la couleur de la planète. Ici, les données et la mécanique (sans dessin).
import type { AspectPlanete, MondePlanete, PalettePlanete } from './lieux';
import type { ClasseAltitude } from './nature';

export type V3 = [number, number, number];
export type Rgb = [number, number, number];

/** Ce qu'est un astre : un aspect de planète (6.68), ou une lune rocheuse sans atmosphère. */
export type SorteCorps = AspectPlanete | 'lune';

export interface Corps {
  id: string;
  nom: string;
  sorte: SorteCorps;
  /** Rayon et position (en kilomètres, l'étoile au centre). */
  rayon: number;
  pos: V3;
  /** Ses couleurs (le générateur de planètes de la 6.79). */
  monde: MondePlanete;
  anneaux?: { interieur: number; exterieur: number; couleur: Rgb };
  /** Une ceinture d'astéroïdes autour de lui. */
  asteroides?: boolean;
  /** Une lune : son astre. */
  parent?: string;
  /** Notre planète, celle de la Nature d'où l'on est parti. */
  maison?: boolean;
  /** Une géante gazeuse : on ne s'y pose pas. */
  posable: boolean;
}

export interface Systeme {
  graine: number;
  etoile: { rayon: number; couleur: Rgb };
  corps: Corps[];
  /** 6.87 : le ciel de sa galaxie (l'écharpe, son cœur, son axe ; au loin, la nôtre). */
  ciel?: CielGalaxie;
  /** 6.91 : les stations, en orbite près des planètes : on peut s'y amarrer (6.95 : une par planète). */
  stations: Station[];
}

export interface Station {
  id: string;
  nom: string;
  /** 6.95 : la planète qu'elle garde. */
  autour: string;
  /** Sa position (km), et son port d'amarrage (km), au bout de son mât. */
  pos: V3;
  port: V3;
}

/** 6.91 : la longueur du mât d'amarrage d'une station (km) : le port est au bout. */
export const MAT_STATION = 1.15;
/** 6.91 : à moins de tant de kilomètres d'une station, on propose de s'amarrer. */
export const PORTEE_AMARRAGE = 60;
const NOMS_STATIONS = ['Pénélope', 'Ithaque', 'Télémaque', 'Nausicaa', 'Calypso', 'Argos', 'Circé', 'Éole', 'Mentor', 'Euryclée'];

export interface CielGalaxie {
  voie: Rgb;
  coeur: Rgb;
  axe: V3;
  /** Une autre galaxie, petite tache au loin (direction, éclat). */
  lointaine?: { dir: V3; eclat: number };
}

/** Où l'on en est dans l'espace (gardé dans la Nature d'où l'on est parti). */
export interface EtatEspace {
  /** On est dans l'espace (sinon, l'espace attend notre prochain départ). */
  actif: boolean;
  graine: number;
  pos: V3;
  /** Le cap (autour de la verticale) et le site (cabré, piqué). */
  cap: number;
  site: number;
  /** Les gaz, de 0 à 10 (dixièmes). */
  gaz: number;
  /** La durée d'un voyage d'une planète à sa voisine, en minutes (1 à 20) : l'humeur du moment. */
  duree: number;
  /** Les astres découverts, et les Lieux qui en sont nés. */
  decouvertes: string[];
  lieux: Record<string, string>;
  /** Le style du vaisseau. */
  style: string;
  /** 6.91 : amarrés à une station (son identifiant) : le vaisseau est au port, la station sert de camp. */
  amarre?: string;
  /** 6.87 : la galaxie où l'on est (absente : la nôtre), celles déjà visitées, un saut en cours, et la sortie
   * d'hyperespace toute fraîche (pour l'annoncer). */
  galaxie?: string;
  visitees?: string[];
  saut?: { vers: string; debut: number; fin: number };
  sortie?: boolean;
  /** 6.103 : l'espace infini d'un donjon Espace : la carte des systèmes visités, celui où l'on est. */
  infini?: Infini;
  /** 6.114 : l'astre (ou la station) visé par le pilote automatique : on y va encore pendant qu'on n'est pas là. */
  vise?: string;
  /** 6.115 : arrivé à l'astre visé, le vaisseau l'attend en orbite. */
  orbite?: Orbite;
}

/** 6.115 : une orbite autour d'un astre : son rayon et sa hauteur (dans le plan de l'astre), l'angle au départ, et
 * l'instant du départ (en millisecondes) ; le vaisseau en fait le tour en TOUR_ORBITE secondes. */
export interface Orbite {
  autour: string;
  r: number;
  h: number;
  a0: number;
  t0: number;
}
export const TOUR_ORBITE = 120;

/** 6.115 : se mettre en orbite autour d'un astre, là où l'on est (à une distance où l'on peut encore s'y poser). */
export function entrerEnOrbite(c: Pick<Corps, 'id' | 'pos' | 'rayon'>, pos: V3, maintenant: number): Orbite {
  const dx = pos[0] - c.pos[0];
  const dz = pos[2] - c.pos[2];
  const d = Math.hypot(dx, pos[1] - c.pos[1], dz);
  const r0 = Math.max(c.rayon * 1.3, Math.min(c.rayon * RAYONS_POSER * 0.85, d));
  const h = Math.max(-0.3 * r0, Math.min(0.3 * r0, pos[1] - c.pos[1]));
  return { autour: c.id, r: Math.sqrt(Math.max(0, r0 * r0 - h * h)), h, a0: Math.atan2(dz, dx), t0: maintenant };
}

/** 6.115 : où l'on est sur son orbite à cet instant, et le cap (le long de l'orbite). */
export function surOrbite(o: Orbite, c: Pick<Corps, 'pos'>, maintenant: number): { pos: V3; cap: number } {
  const a = o.a0 + ((2 * Math.PI) / TOUR_ORBITE) * ((maintenant - o.t0) / 1000);
  return { pos: [c.pos[0] + Math.cos(a) * o.r, c.pos[1] + o.h, c.pos[2] + Math.sin(a) * o.r], cap: a + Math.PI / 2 };
}

/** 6.103 : un système sur la carte de l'espace infini. */
export interface SystemeCarte {
  id: string;
  graine: number;
  nom: string;
  /** Sa place sur la carte (unités libres), et le système d'où l'on y a sauté la première fois. */
  x: number;
  y: number;
  depuis?: string;
  /** Sa couleur d'étoile. */
  etoile: Rgb;
}

/** 6.103 : l'espace infini : les systèmes de la carte, le système courant, les astres où l'on s'est posé. */
export interface Infini {
  systemes: SystemeCarte[];
  courant: string;
  posees: string[];
}

/** L'écart moyen entre deux planètes voisines (km). */
export const ECART = 4000;
export const DUREE_MIN = 1;
/** 6.115 : jusqu'à 8 h d'une planète à sa voisine (le temps réel, même app fermée). */
export const DUREE_MAX = 480;
/** 6.115 : les durées proposées (en minutes) : de minute en minute jusqu'à 30, puis d'heure en heure jusqu'à 8 h. */
export const DUREES_ESPACE: readonly number[] = [...Array.from({ length: 30 }, (_, i) => i + 1), 60, 120, 180, 240, 300, 360, 420, 480];
/** 6.115 : la durée proposée juste avant (sens -1) ou juste après (sens 1) ; une durée d'avant se range à sa place. */
export function dureeVoisine(duree: number, sens: 1 | -1): number {
  const L = DUREES_ESPACE;
  if (sens > 0) return L.find((x) => x > duree) ?? L[L.length - 1]!;
  return [...L].reverse().find((x) => x < duree) ?? L[0]!;
}
/** On découvre un astre à tant de ses rayons ; on peut s'y poser à tant. */
export const RAYONS_DECOUVERTE = 14;
export const RAYONS_POSER = 2.6;

function graine(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Une graine tirée d'un texte (l'id de la Nature). */
export function graineDe(texte: string): number {
  let h = 2166136261;
  for (const c of texte) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

const SYLLABES = ['ka', 'ri', 'on', 'vel', 'dra', 'mor', 'ia', 'thal', 'ys', 'ner', 'eth', 'zor', 'al', 'ce', 'ton', 'lu', 'mi', 'or', 'bis', 'sa', 'rak', 'ty', 'phon', 'el', 'dor', 'qua', 'ren', 'vo', 'nix', 'ae'];
export function nomAuHasard(h: () => number): string {
  const n = 2 + Math.floor(h() * 2);
  let s = '';
  for (let i = 0; i < n; i++) s += SYLLABES[Math.floor(h() * SYLLABES.length)]!;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
const ROMAINS = ['I', 'II', 'III'];

/** Les couleurs d'une lune grise, sans air. */
const LUNE: PalettePlanete = {
  creux: [
    [70, 70, 74],
    [98, 96, 100],
  ],
  terres: [
    [128, 126, 128],
    [178, 176, 176],
  ],
  niveau: 0.45,
  nuages: 0,
  nuage: [255, 255, 255],
  brume: [24, 24, 28],
};

/** Un monde aux couleurs d'un aspect, sans dépendre du dessin (la palette 6.79 varie un peu). */
type FabriqueMonde = (h: () => number, base: AspectPlanete) => MondePlanete;

/**
 * Le système d'une Nature : toujours le même pour la même graine. Notre planète (tellurique, avec le nom de la
 * Nature), et ses voisines ; les géantes plutôt au loin, avec anneaux souvent ; des lunes ; des ceintures.
 */
export function genererSysteme(g: number, nomMaison: string | undefined, monde: FabriqueMonde, options: { prefixe?: string; etoile?: Rgb; ciel?: CielGalaxie; /** 6.103 : le nombre de planètes, de min à max. */ planetes?: [number, number] } = {}): Systeme {
  const pre = options.prefixe ?? '';
  const h = graine(g);
  const n0 = 5 + Math.floor(h() * 5);
  const n = options.planetes ? options.planetes[0] + (n0 % (options.planetes[1] - options.planetes[0] + 1)) : n0;
  const maison = 1 + Math.floor(h() * 2);
  const corps: Corps[] = [];
  let r = 9000;
  for (let i = 0; i < n; i++) {
    r += ECART * (0.75 + h() * 0.5);
    const loin = i >= n / 2;
    const geante = i !== maison && h() < (loin ? 0.55 : 0.12);
    const sortes: AspectPlanete[] = ['tellurique', 'oceane', 'glacee', 'desertique', 'volcanique', 'luxuriante'];
    const sorte: AspectPlanete = i === maison ? 'tellurique' : geante ? 'gazeuse' : sortes[Math.floor(h() * sortes.length)]!;
    const a = h() * Math.PI * 2;
    const rayon = geante ? 380 + h() * 260 : 90 + h() * 110;
    const pos: V3 = [Math.cos(a) * r, (h() - 0.5) * r * 0.06, Math.sin(a) * r];
    const m = monde(h, sorte);
    const avecAnneaux = geante ? h() < 0.7 : h() < 0.15;
    const p: Corps = {
      id: `${pre}c${i}`,
      nom: i === maison && nomMaison ? nomMaison : nomAuHasard(h),
      sorte,
      rayon,
      pos,
      monde: m,
      posable: !geante,
      ...(avecAnneaux ? { anneaux: { interieur: rayon * (1.35 + h() * 0.2), exterieur: rayon * (2.0 + h() * 0.6), couleur: (m.palette.anneaux ?? [222, 200, 168]) as Rgb } } : {}),
      ...(h() < 0.3 ? { asteroides: true } : {}),
      ...(i === maison && nomMaison ? { maison: true } : {}),
    };
    corps.push(p);
    // Les lunes : une à trois pour une géante, parfois une pour une planète rocheuse.
    const nl = geante ? 1 + Math.floor(h() * 3) : h() < 0.35 ? 1 : 0;
    for (let k = 0; k < nl; k++) {
      const d = rayon * (p.anneaux ? 3.2 : 2.6) + rayon * (1.6 + h() * 1.4) * (k + 1);
      const b = h() * Math.PI * 2;
      corps.push({
        id: `${pre}c${i}l${k}`,
        nom: `${p.nom} ${ROMAINS[k]}`,
        sorte: 'lune',
        rayon: 28 + h() * 34,
        pos: [pos[0] + Math.cos(b) * d, pos[1] + (h() - 0.5) * d * 0.15, pos[2] + Math.sin(b) * d],
        monde: { base: 'desertique', palette: LUNE, graine: Math.floor(h() * 4294967295) >>> 0 },
        parent: p.id,
        posable: true,
      });
    }
  }
  // 6.91 : la station, en orbite haute près d'une planète où l'on peut se poser (la nôtre, chez nous).
  const autour = corps.find((c) => c.maison) ?? corps.find((c) => c.posable && !c.parent) ?? corps[0]!;
  const a = h() * Math.PI * 2;
  const dist = autour.rayon * 5 + 300;
  const posS: V3 = [autour.pos[0] + Math.cos(a) * dist, autour.pos[1] + autour.rayon * 0.6, autour.pos[2] + Math.sin(a) * dist];
  const station: Station = { id: `${pre}station`, nom: NOMS_STATIONS[Math.floor(h() * NOMS_STATIONS.length)]!, autour: autour.id, pos: posS, port: [posS[0] + MAT_STATION, posS[1], posS[2]] };
  // 6.95 : et une station près de chaque autre planète (pas les lunes), avec son propre hasard : les planètes et la
  // première station restent exactement les mêmes qu'avant.
  const stations: Station[] = [station];
  const hs = graine((g ^ 0x51a7) >>> 0);
  const libres = NOMS_STATIONS.filter((n) => n !== station.nom);
  for (const c of corps) {
    if (c.parent || c.id === autour.id) continue;
    const b = hs() * Math.PI * 2;
    const d = c.rayon * (c.anneaux ? 3.4 : 5) + 300;
    const p: V3 = [c.pos[0] + Math.cos(b) * d, c.pos[1] + c.rayon * 0.6, c.pos[2] + Math.sin(b) * d];
    const nom = libres.length ? libres.splice(Math.floor(hs() * libres.length), 1)[0]! : `${station.nom} ${ROMAINS[stations.length] ?? stations.length + 1}`;
    stations.push({ id: `${pre}station-${c.id}`, nom, autour: c.id, pos: p, port: [p[0] + MAT_STATION, p[1], p[2]] });
  }
  return { graine: g, etoile: { rayon: 2600, couleur: options.etoile ?? [255, 236, 200] }, corps, stations, ...(options.ciel ? { ciel: options.ciel } : {}) };
}

export const maisonDe = (s: Systeme) => s.corps.find((c) => c.maison)!;

/** Le départ : en orbite haute au-dessus de notre planète, le dos tourné vers elle. */
export function etatDeDepart(s: Systeme, style: string, avant?: EtatEspace): EtatEspace {
  return etatPres(s, maisonDe(s), style, avant);
}

/** En orbite haute près d'un astre, côté jour, lui sur le côté (le départ, ou la sortie d'un saut). */
export function etatPres(s: Systeme, m: Corps, style: string, avant?: EtatEspace): EtatEspace {
  const dir = norm([m.pos[0], 0, m.pos[2]]);
  // Côté jour, entre notre monde et l'étoile : en sortant des nuages, on le voit, éclairé, sur le côté.
  const pos: V3 = [m.pos[0] - dir[0] * m.rayon * 3.4, m.pos[1] + m.rayon * 0.5, m.pos[2] - dir[2] * m.rayon * 3.4];
  return {
    actif: true,
    // (La graine reste celle de notre système : c'est d'elle que naissent les galaxies voisines.)
    graine: avant?.graine ?? s.graine,
    pos,
    cap: Math.atan2(dir[2], dir[0]) + 0.42,
    site: -0.1,
    gaz: 0,
    duree: avant?.duree ?? 5,
    decouvertes: avant ? (avant.decouvertes.includes(m.id) ? avant.decouvertes : [...avant.decouvertes, m.id]) : [m.id],
    lieux: avant?.lieux ?? {},
    style,
    ...(avant?.galaxie ? { galaxie: avant.galaxie } : {}),
    ...(avant?.visitees ? { visitees: avant.visitees } : {}),
  };
}

const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** L'avant du vaisseau (unitaire), pour un cap et un site. */
export const avantDe = (cap: number, site: number): V3 => [Math.cos(site) * Math.cos(cap), Math.sin(site), Math.cos(site) * Math.sin(cap)];

/** La vitesse de croisière (km/s) pour la durée choisie (d'une planète à sa voisine). */
export const vitesseMax = (duree: number) => ECART / (Math.max(DUREE_MIN, Math.min(DUREE_MAX, duree)) * 60);

/**
 * La vitesse réelle : les gaz, mais près d'un astre on ralentit d'autant qu'on en est près (comme la
 * supercroisière d'Elite) ; jamais tout à fait l'arrêt si les gaz sont ouverts.
 */
export function vitesse(gaz: number, duree: number, distSurface: number): number {
  if (gaz <= 0) return 0;
  return Math.min((gaz / 10) * vitesseMax(duree), Math.max(0.03, distSurface * 0.25));
}

/** L'astre le plus proche (par sa surface), et la distance qui nous en sépare. */
export function plusProche(s: Systeme, pos: V3): { corps: Corps; surface: number } {
  let best = s.corps[0]!;
  let d = Infinity;
  for (const c of s.corps) {
    const x = Math.hypot(pos[0] - c.pos[0], pos[1] - c.pos[1], pos[2] - c.pos[2]) - c.rayon;
    if (x < d) {
      d = x;
      best = c;
    }
  }
  // L'étoile aussi : on ne la traverse pas.
  const e = Math.hypot(pos[0], pos[1], pos[2]) - s.etoile.rayon;
  return { corps: best, surface: Math.min(d, e) };
}

/** Les astres qu'on découvre en passant (à quelques rayons d'eux). */
export function aDecouvrir(s: Systeme, e: Pick<EtatEspace, 'pos' | 'decouvertes'>): Corps[] {
  return s.corps.filter((c) => !e.decouvertes.includes(c.id) && Math.hypot(e.pos[0] - c.pos[0], e.pos[1] - c.pos[1], e.pos[2] - c.pos[2]) < c.rayon * RAYONS_DECOUVERTE);
}

/** Peut-on se poser sur cet astre (on en est assez près, et ce n'est pas une géante) ? */
export function peutSePoserSur(c: Corps, pos: V3): boolean {
  return c.posable && Math.hypot(pos[0] - c.pos[0], pos[1] - c.pos[1], pos[2] - c.pos[2]) < c.rayon * RAYONS_POSER;
}

/** Un pas de vol : on avance, en tournant doucement vers où l'on veut (l'avant suit les commandes). */
export function voler(e: EtatEspace, s: Systeme, dt: number, tourne: { cap: number; site: number }, vise?: V3): EtatEspace {
  let { cap, site } = e;
  const k = 0.55 * dt;
  if (vise) {
    // Le pilote automatique : on vise un astre.
    const d = norm([vise[0] - e.pos[0], vise[1] - e.pos[1], vise[2] - e.pos[2]]);
    const capV = Math.atan2(d[2], d[0]);
    const siteV = Math.asin(Math.max(-1, Math.min(1, d[1])));
    const dc = Math.atan2(Math.sin(capV - cap), Math.cos(capV - cap));
    cap += Math.max(-k, Math.min(k, dc));
    site += Math.max(-k, Math.min(k, siteV - site));
  } else {
    cap += tourne.cap * k;
    site += tourne.site * k;
  }
  site = Math.max(-1.45, Math.min(1.45, site));
  const p = plusProche(s, e.pos);
  const v = vitesse(e.gaz, e.duree, p.surface);
  const a = avantDe(cap, site);
  let pos: V3 = [e.pos[0] + a[0] * v * dt, e.pos[1] + a[1] * v * dt, e.pos[2] + a[2] * v * dt];
  // On ne s'enfonce jamais dans un astre : on glisse à sa surface (à un dixième de rayon au-dessus).
  const q = plusProche(s, pos);
  if (q.surface < q.corps.rayon * 0.1) {
    const c = q.corps;
    const d = norm([pos[0] - c.pos[0], pos[1] - c.pos[1], pos[2] - c.pos[2]]);
    pos = [c.pos[0] + d[0] * c.rayon * 1.1, c.pos[1] + d[1] * c.rayon * 1.1, c.pos[2] + d[2] * c.rayon * 1.1];
  }
  return { ...e, cap, site, pos };
}

// ---------------------------------------------------------------- se poser : le terrain d'une planète

/** Le relief d'un astre : la classe de son massif (sa hauteur) et ses couleurs. */
export function classeDuCorps(c: Corps): Exclude<ClasseAltitude, 'sol'> {
  const t: Record<SorteCorps, Exclude<ClasseAltitude, 'sol'>> = {
    tellurique: 'moyen',
    oceane: 'bas',
    glacee: 'haut',
    desertique: 'bas',
    volcanique: 'haut',
    luxuriante: 'moyen',
    gazeuse: 'moyen',
    lune: 'moyen',
  };
  return t[c.sorte];
}

/** Les couleurs du terrain (0 à 1) : les basses terres, les hautes, la roche, la neige s'il y en a. */
export interface Teinte {
  bas: V3;
  haut: V3;
  roche: V3;
  neige?: V3;
}
/** Le ciel de l'astre, vu du sol : le zénith, l'horizon ; sans air, un ciel noir et étoilé. */
export interface Ciel {
  zenith: V3;
  horizon: V3;
  sansAir?: boolean;
}

const c01 = (c: Rgb): V3 => [c[0] / 255, c[1] / 255, c[2] / 255];
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function teinteDe(c: Corps): Teinte {
  const P = c.monde.palette;
  const bas = c01(P.terres[0]);
  const haut = c01(P.terres[1]);
  const roche = mix(mix(bas, haut, 0.5), [0.35, 0.33, 0.32], 0.5);
  const neige = c.sorte === 'glacee' || (P.calottes && c.sorte !== 'desertique') ? ([0.94, 0.96, 1] as V3) : undefined;
  return { bas, haut, roche, ...(neige ? { neige } : {}) };
}

export function cielDe(c: Corps): Ciel {
  if (c.sorte === 'lune') return { zenith: [0.005, 0.005, 0.012], horizon: [0.04, 0.04, 0.05], sansAir: true };
  const b = c01(c.monde.palette.brume);
  return { zenith: mix(b, [0.05, 0.08, 0.2], 0.55), horizon: mix(b, [1, 1, 1], 0.25) };
}

/** 6.95 : la station la plus proche (et sa distance, en km). */
export function stationProche(sys: Pick<Systeme, 'stations'>, pos: V3): { station: Station; dist: number } | undefined {
  let mieux: { station: Station; dist: number } | undefined;
  for (const st of sys.stations) {
    const d = Math.hypot(pos[0] - st.pos[0], pos[1] - st.pos[1], pos[2] - st.pos[2]);
    if (!mieux || d < mieux.dist) mieux = { station: st, dist: d };
  }
  return mieux;
}

// ---------------------------------------------------------------- 6.102 : les vaisseaux autonomes qu'on croise

/** 6.102 : un vaisseau autonome du Garage, croisé dans ce système : il tourne lentement autour d'une station. */
export interface Croisiere {
  id: string;
  /** La station autour de laquelle il croise (km). */
  centre: V3;
  /** Le rayon de sa boucle (km). */
  rayon: number;
  /** Deux axes de son plan (unitaires), et sa vitesse angulaire (rad/s), et sa phase au temps 0. */
  u: V3;
  w: V3;
  omega: number;
  phase: number;
}

/** Les vaisseaux autonomes présents dans un système (le même système en a toujours les mêmes) : trois sur quatre. */
export function croisieres(sys: Pick<Systeme, 'graine' | 'stations'>, autonomes: { id: string; longueur: number }[]): Croisiere[] {
  if (!sys.stations.length) return [];
  const liste: Croisiere[] = [];
  for (const a of autonomes) {
    const h = graine(sys.graine ^ graineDe(a.id));
    if (h() >= 0.75) continue;
    const st = sys.stations[Math.floor(h() * sys.stations.length)]!;
    const taille = a.longueur / 1000;
    // Une boucle bien au large de la station et de sa planète proche, assez grande pour le vaisseau.
    const rayon = 12 + h() * 40 + taille * 6;
    const incl = (h() - 0.5) * 0.9;
    const az = h() * Math.PI * 2;
    const u: V3 = [Math.cos(az), 0, Math.sin(az)];
    const w: V3 = [-Math.sin(az) * Math.cos(incl), Math.sin(incl), Math.cos(az) * Math.cos(incl)];
    // Lentement : de 20 à 90 m/s, comme une dérive (un tour prend des heures).
    const vitesse = 0.02 + h() * 0.07;
    liste.push({ id: a.id, centre: st.pos, rayon, u, w, omega: (vitesse / rayon) * (h() < 0.5 ? 1 : -1), phase: h() * Math.PI * 2 });
  }
  return liste;
}

/** Où est le vaisseau autonome à l'instant t (secondes, l'horloge réelle), et vers où il va. */
export function positionCroisiere(c: Croisiere, t: number): { pos: V3; avant: V3; haut: V3 } {
  const a = c.phase + c.omega * t;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const pos: V3 = [0, 1, 2].map((k) => c.centre[k]! + c.rayon * (ca * c.u[k]! + sa * c.w[k]!)) as V3;
  const s = Math.sign(c.omega) || 1;
  const avant: V3 = [0, 1, 2].map((k) => s * (-sa * c.u[k]! + ca * c.w[k]!)) as V3;
  // Le haut : la normale de son plan.
  const n: V3 = [c.u[1] * c.w[2] - c.u[2] * c.w[1], c.u[2] * c.w[0] - c.u[0] * c.w[2], c.u[0] * c.w[1] - c.u[1] * c.w[0]];
  const haut: V3 = n[1] < 0 ? [-n[0], -n[1], -n[2]] : n;
  return { pos, avant, haut };
}
