// 6.7 : l'état du voyage, en paysage. Le moteur d'horizon d'Emmanuel (HorizonEngine, MMBasic sur PicoCalc)
// donne le ciel (ses dégradés heure par heure, le soleil et la lune sur leur arc, les étoiles) ; son tracé
// fractal (déplacement du point milieu) donne les crêtes, posées en couches de plus en plus brumeuses.
// Tout ici est pur et reproductible : même journée, même halte, même paysage.
import { hasardAGraine, type Hasard } from './hasard';
import { saisonDuJour, type Climat, type Saison, type TypeMeteo } from './meteo';
import { METEOS_DONJON, type MeteoDonjon } from './reglages';
import type { TypeLieu } from './lieux';
import { HEURE_AUBE, TOUJOURS_ENNEIGES, type Terrain } from './voyage';
import type { Journee, Moment, Quete } from './types';

export type Rgb = [number, number, number];

/** Les bâtisses posées sur une crête, selon le lieu où l'on se trouve. */
export type Decor = 'village' | 'ville' | 'ferme' | 'auberge' | 'chateau' | 'ruines' | 'sanctuaire' | 'camp' | 'port' | 'grotte';

const DECORS: Partial<Record<TypeLieu, Decor>> = {
  village: 'village',
  ville: 'ville',
  ferme: 'ferme',
  auberge: 'auberge',
  forteresse: 'chateau',
  ruines: 'ruines',
  sanctuaire: 'sanctuaire',
  campement: 'camp',
  port: 'port',
  souterrain: 'grotte',
};

export interface Scene {
  graine: number;
  terrain: Terrain;
  climat: Climat;
  saison: Saison;
  /** Heure du ciel, de 0 à 24. */
  heure: number;
  meteo?: TypeMeteo;
  /** De l'eau dans le paysage : un lac, une rivière, la mer. */
  eau: boolean;
  decor?: Decor;
  /** La journée est close : la Compagnie dort au camp, un feu brille au premier plan. */
  camp: boolean;
  /** 6.10 : le pays est sous la neige (coché sur la Route, ou il neige). */
  enneige?: boolean;
  /**
   * 6.27 : la neige tombée ces derniers jours, de 0 à 1 : elle blanchit les montagnes depuis les pics,
   * d'heure en heure et de jour en jour, puis fond lentement. Absente : la neige habituelle du terrain.
   */
  neigeTombee?: number;
  /** 6.52 : une quête urbaine : la ville remplace les collines (la météo, elle, reste la même). */
  urbain?: boolean;
}

// ---------------------------------------------------------------- 6.27 : la neige qui tombe et qui fond

/** Ce qu'une journée entière de neige ajoute au manteau des montagnes. */
export const NEIGE_PAR_JOUR = 0.45;

/** Ce que fond le manteau en un jour sans neige : peu au grand froid, beaucoup en été. */
export function fonteParJour(saison: Saison, climat: Climat): number {
  if (climat === 'froid') return 0.07;
  if (saison === 'hiver') return 0.1;
  if (saison === 'ete' || climat === 'tropical' || climat === 'aride') return 0.35;
  return 0.18;
}

/** Le manteau au matin, d'après la météo des jours passés, du plus ancien au plus récent. */
export function neigeAccumulee(jours: (TypeMeteo | undefined)[], fonte: number): number {
  let d = 0;
  // 6.40 : une tempête de neige en dépose davantage.
  for (const m of jours) d = m === 'neige' ? Math.min(1, d + NEIGE_PAR_JOUR) : m === 'tempete' ? Math.min(1, d + NEIGE_PAR_JOUR * FACTEUR_TEMPETE) : Math.max(0, d - fonte);
  return d;
}

/** Le manteau à cette heure : il descend au fil de la journée de neige (de 6 h à 20 h), ou fond au fil d'un jour sec. */
export function neigeDuMoment(avant: number, neigeAujourdhui: boolean, heure: number, fonte: number, facteur = 1): number {
  const p = heure < 6 ? 1 : Math.min(1, Math.max(0, (heure - 6) / 14));
  // 6.42 : `facteur` : une tempête de neige blanchit les sommets plus vite, d'heure en heure aussi (× 1,5).
  return neigeAujourdhui ? Math.min(1, avant + NEIGE_PAR_JOUR * facteur * (0.12 + 0.88 * p)) : Math.max(0, avant - fonte * p);
}

/** 6.42 : ce que dépose une journée de cette météo, par rapport à une journée de neige. */
export const FACTEUR_TEMPETE = 1.5;

/**
 * La part de neige d'une couche du paysage : les montagnes du lointain (les plus hautes) blanchissent
 * d'abord, puis la limite descend vers le premier plan quand le manteau s'épaissit.
 */
export function neigeDeLaCouche(neigeDuProfil: number, proche: number): number {
  return Math.max(0, Math.min(1, (neigeDuProfil - proche * 0.5) / (1 - proche * 0.5)));
}

/** L'heure de chaque moment, quand la journée n'en dit pas plus. */
export const HEURE_DU_MOMENT: Record<Moment, number> = { matin: 9, 'apres-midi': 15, soir: 19.5, nuit: 23 };

/** Le terrain d'un lieu sans voyage : celui du dernier trajet, sinon celui qui va avec le climat. */
export function terrainParDefaut(climat: Climat): Terrain {
  return climat === 'froid' ? 'neige' : climat === 'tropical' ? 'foret' : climat === 'aride' ? 'plaine' : 'colline';
}

/** Une graine stable tirée d'un texte (FNV-1a). */
export function graineDe(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * La scène du bandeau, tirée de l'état de la quête. La graine change à chaque halte (les heures de marche)
 * et à chaque lieu atteint : l'horizon avance avec la Compagnie, et ne bouge pas tant qu'elle reste.
 * `heureReelle` : le ciel suit l'horloge du téléphone au lieu du moment de la quête.
 */
export function sceneDuVoyage(
  quete: Quete,
  journee: Journee | undefined,
  lieu: { type: TypeLieu; eau: boolean; climat?: Climat } | undefined,
  heureReelle?: Date,
  /** 6.27 : le manteau de neige au matin, tiré de la météo des jours passés (voir neigeAccumulee). */
  neigeAvant?: number,
): Scene {
  const climat = lieu?.climat ?? quete.climatActuel ?? quete.climat;
  const enRoute = journee?.mode === 'en-route' && quete.trajet;
  const terrain: Terrain = enRoute ? quete.trajet!.terrain : lieu?.type === 'port' ? 'colline' : (quete.dernierTerrain ?? terrainParDefaut(climat));
  const eau = enRoute ? quete.trajet!.eau || terrain === 'eau' : !!lieu && (lieu.eau || lieu.type === 'port');
  const camp = !!journee && !journee.ouverte;
  // 6.10 : la neige au sol : cochée sur la Route, toujours là en altitude et sur la glace, ou qui tombe.
  const neigeCochee = (enRoute && !!quete.trajet!.enneige) || TOUJOURS_ENNEIGES.includes(terrain);
  const ilNeige = journee?.meteo?.type === 'neige' || journee?.meteo?.type === 'tempete';
  const numero = journee?.numero ?? quete.jourCourant;
  let heure = camp ? 23 : (journee?.heure ?? (journee ? HEURE_DU_MOMENT[journee.moment] : HEURE_AUBE));
  if (heureReelle) heure = heureReelle.getHours() + heureReelle.getMinutes() / 60;
  const saison = saisonDuJour(quete.saison, numero);
  // 6.27 : la neige tombée, si l'on connaît les jours passés ; la neige cochée en garde toujours une bonne part.
  let neigeTombee: number | undefined;
  if (neigeAvant !== undefined) {
    neigeTombee = neigeDuMoment(neigeAvant, ilNeige, ((heure % 24) + 24) % 24, fonteParJour(saison, climat), journee?.meteo?.type === 'tempete' ? FACTEUR_TEMPETE : 1);
    if (neigeCochee) neigeTombee = Math.max(neigeTombee, 0.65);
  }
  // Le sol ne blanchit qu'après quelques heures de neige, et le reste tant que le manteau est épais.
  const enneige = neigeCochee || (neigeTombee === undefined ? ilNeige : (ilNeige && neigeTombee >= 0.3) || neigeTombee >= 0.5);
  const decor = lieu && !enRoute ? DECORS[lieu.type] : undefined;
  return {
    graine: graineDe(`${quete.id}|${numero}|${journee?.lieuId ?? ''}|${journee?.heuresMarche ?? 0}|${terrain}`),
    terrain,
    climat,
    saison,
    heure: ((heure % 24) + 24) % 24,
    ...(journee?.meteo ? { meteo: journee.meteo.type } : {}),
    eau,
    ...(decor ? { decor } : {}),
    camp,
    ...(enneige ? { enneige } : {}),
    ...(neigeTombee ? { neigeTombee } : {}),
    ...(quete.ambiance === 'urbain' ? { urbain: true } : {}),
  };
}

// ---------------------------------------------------------------- le ciel (HorizonEngine, CalcSkyColors)

/** Les clés du ciel d'HorizonEngine : [heure, haut, bas]. Entre deux clés, on glisse. */
const CLES_CIEL: [number, Rgb, Rgb][] = [
  [0, [3, 3, 20], [8, 8, 35]],
  [4, [5, 5, 25], [20, 8, 45]],
  [5.5, [35, 20, 70], [215, 95, 35]],
  [7, [65, 105, 185], [225, 155, 85]],
  [10, [38, 88, 198], [145, 188, 228]],
  [17, [32, 82, 192], [135, 182, 222]],
  [19, [65, 95, 170], [228, 145, 55]],
  [20.5, [25, 28, 95], [205, 75, 28]],
  [22, [6, 6, 42], [55, 22, 65]],
  [24, [3, 3, 20], [8, 8, 35]],
];

export const melanger = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

/** Le ciel couvert : plus ou moins voilé de gris selon le temps, comme le mode « overcast » du PicoCalc. */
export function voile(meteo: TypeMeteo | undefined): number {
  if (meteo === 'orage' || meteo === 'tempete') return 0.7;
  if (meteo === 'pluie' || meteo === 'neige' || meteo === 'brouillard') return 0.6;
  if (meteo === 'couvert') return 0.5;
  return 0;
}

/** Le haut et le bas du ciel à cette heure. */
export function couleursCiel(heure: number, meteo?: TypeMeteo): { haut: Rgb; bas: Rgb } {
  const h = ((heure % 24) + 24) % 24;
  let i = 0;
  while (i < CLES_CIEL.length - 2 && h >= CLES_CIEL[i + 1]![0]) i++;
  const [h0, haut0, bas0] = CLES_CIEL[i]!;
  const [h1, haut1, bas1] = CLES_CIEL[i + 1]!;
  const t = (h - h0) / (h1 - h0);
  let haut = melanger(haut0, haut1, t);
  let bas = melanger(bas0, bas1, t);
  const v = voile(meteo);
  if (v) {
    // Le gris des nuages prend la lumière du moment : clair à midi, sombre la nuit, plus sombre sous l'orage.
    const l = lumiere(h) * (meteo === 'orage' ? 0.55 : 1);
    const gris = (c: number) => Math.round(c * (0.25 + 0.75 * l));
    haut = melanger(haut, [gris(170), gris(170), gris(175)], v);
    bas = melanger(bas, [gris(200), gris(200), gris(205)], v);
  }
  return { haut, bas };
}

/** La lumière du jour, de 0,18 (nuit noire) à 1 (plein jour). */
export function lumiere(heure: number): number {
  const h = ((heure % 24) + 24) % 24;
  const pente = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  const jour = h < 12 ? pente(4.5, 8, h) : 1 - pente(18.5, 21.5, h);
  return 0.18 + 0.82 * jour;
}

export const LEVER = 5.5;
export const COUCHER = 20.5;

/**
 * Où est l'astre visible (CalcArcPosition) : le soleil de 5 h 30 à 20 h 30, la lune le reste de la nuit.
 * `x` va de 0 (lever, à gauche) à 1 (coucher) ; `hauteur` est le sinus de l'arc (0 à l'horizon, 1 au zénith).
 */
export function astre(heure: number): { sorte: 'soleil' | 'lune'; x: number; hauteur: number } {
  const h = ((heure % 24) + 24) % 24;
  if (h >= LEVER && h <= COUCHER) {
    const x = (h - LEVER) / (COUCHER - LEVER);
    return { sorte: 'soleil', x, hauteur: Math.sin(x * Math.PI) };
  }
  const nuit = 24 - (COUCHER - LEVER);
  const x = (h >= COUCHER ? h - COUCHER : 24 - COUCHER + h) / nuit;
  return { sorte: 'lune', x, hauteur: Math.sin(x * Math.PI) };
}

/** La teinte du soleil selon sa hauteur (DrawSun) : orange au ras de l'horizon, blanc-jaune au zénith. */
export function teinteSoleil(hauteur: number): { disque: Rgb; halo: Rgb; agrandi: number } {
  if (hauteur < 0.15) return { disque: [255, Math.min(255, Math.round(80 + hauteur * 400)), 10], halo: [255, 60, 0], agrandi: 4 };
  if (hauteur < 0.4) return { disque: [255, Math.min(255, Math.round(180 + hauteur * 150)), Math.round(hauteur * 120)], halo: [255, 180, 60], agrandi: 2 };
  return { disque: [255, 245, Math.min(255, Math.round(160 + hauteur * 80))], halo: [255, 240, 180], agrandi: 0 };
}

/** Les étoiles se voient par ciel dégagé, de plus en plus nombreuses au cœur de la nuit (DrawStars). */
export function densiteEtoiles(heure: number, meteo?: TypeMeteo): number {
  if (voile(meteo) > 0.55) return 0;
  const h = ((heure % 24) + 24) % 24;
  const d = h < 5 ? (5 - h) / 5 : h > 21 ? (h - 21) / 3 : 0;
  return d > 0 ? Math.min(1, 0.25 + d) * (voile(meteo) ? 0.4 : 1) : 0;
}

// ---------------------------------------------------------------- les crêtes (déplacement du point milieu)

/**
 * Une ligne de crête fractale, comme le GenerateFractal du PicoCalc : on part des deux bouts, on coupe
 * chaque segment en deux et l'on décale son milieu, d'un écart qui fond à chaque étage (la rugosité).
 * Renvoie `segments + 1` hauteurs relatives (0 = la base, positif = vers le ciel).
 */
export function crete(h: Hasard, segments: number, rugosite: number, amplitude: number): number[] {
  const p = new Array<number>(segments + 1).fill(0);
  p[0] = (h() - 0.5) * amplitude;
  p[segments] = (h() - 0.5) * amplitude;
  let ecart = amplitude;
  for (let pas = segments; pas > 1; pas >>= 1) {
    const demi = pas >> 1;
    for (let i = demi; i < segments; i += pas) p[i] = (p[i - demi]! + p[i + demi]!) / 2 + (h() - 0.5) * ecart * 2;
    ecart *= rugosite;
  }
  return p;
}

export type Arbre = 'conifere' | 'feuillu' | 'palmier' | 'mort' | 'roseau' | 'cactus';

/**
 * 6.22 : la neige sur les arbres, de 0 (aucune) à 1 (le pays sous la neige).
 * Un peu en hiver : la pointe des sapins. Plus au grand froid. Tout, quand le pays est enneigé.
 */
export function neigeSurArbres(scene: Pick<Scene, 'saison' | 'climat' | 'terrain' | 'enneige' | 'meteo'>): number {
  if (scene.enneige || scene.terrain === 'neige' || scene.meteo === 'neige' || scene.meteo === 'tempete') return 1;
  if (scene.climat === 'froid') return 0.65;
  if (scene.saison === 'hiver') return 0.35;
  return 0;
}

/**
 * 6.22 : le bord d'une couche de neige, par déplacement du point milieu (comme les crêtes) :
 * `segments + 1` valeurs entre −1 et 1, à multiplier par l'épaisseur voulue.
 */
export function bordDeNeige(h: Hasard, segments = 8, rugosite = 0.6): number[] {
  const p = crete(h, segments, rugosite, 1);
  const max = Math.max(1e-6, ...p.map(Math.abs));
  return p.map((v) => v / max);
}

export interface Couche {
  /** Hauteurs du sommet de la couche, en fraction du paysage (0 en haut, 1 en bas). */
  y: number[];
  /** La couleur, déjà noyée dans la brume du lointain. */
  couleur: Rgb;
  /** 0 au loin, 1 au premier plan. */
  proche: number;
  arbres?: { sorte: Arbre; densite: number; couleur: Rgb };
  /** Au-dessus de cette hauteur (fraction du paysage), les sommets sont blancs. */
  neige?: number;
  /** 6.10 : la couleur de la roche, vers les sommets (la couche passe du sol à la roche en montant). */
  roche?: Rgb;
  /** 6.10 : un relief ombré (le versant tourné loin du soleil). */
  relief?: boolean;
  /** 6.10 : des falaises en gradins, rayées de strates. */
  falaises?: boolean;
  /** 6.10 : une langue de glace, fendue de crevasses. */
  glace?: boolean;
  /** 6.10 : une mer de nuages s'étend juste devant cette couche (on est au-dessus des nuages). */
  nuages?: boolean;
  /** 6.10 : le creux d'un col (en part de la largeur), où passe le chemin. */
  col?: number;
  /** 6.52 : la ville : les immeubles de cette couche (leurs toits), et le pied où ils se posent. */
  blocs?: Bloc[];
  pied?: number;
  /** 6.52 : la rue du premier plan, et ses réverbères. */
  rue?: boolean;
}

/** 6.52 : un immeuble de la ville, de x0 à x1 (en part de la largeur), son toit à la hauteur y, et ce qu'il porte. */
export interface Bloc {
  x0: number;
  x1: number;
  y: number;
  toit: 'plat' | 'antenne' | 'citerne' | 'cheminees' | 'pignon';
  /** La graine de ses fenêtres (lesquelles s'allument la nuit). */
  graine: number;
}

/**
 * 6.52 : la ville en couches : trois rangs d'immeubles, du lointain (hauts, étroits, noyés de brume) au
 * proche (plus bas, plus larges), puis la rue du premier plan. Des toits plats, des antennes, des citernes,
 * des cheminées, quelques pignons. Les couleurs : l'ardoise, la brique éteinte, le béton ; rien de gai.
 */
function couchesUrbaines(scene: Scene, segments: number): Couche[] {
  const h = hasardAGraine(scene.graine ^ 0xc17e);
  const { bas } = couleursCiel(scene.heure, scene.meteo);
  const l = lumiere(scene.heure) * (scene.meteo === 'orage' ? 0.7 : 1);
  const nocturne = (c: Rgb): Rgb => melanger([c[0] * l, c[1] * l, c[2] * l].map(Math.round) as Rgb, [22, 26, 44], (1 - l) * 0.6);
  const rangs: { pied: number; haut: [number, number]; large: [number, number]; sol: Rgb }[] = [
    { pied: 0.66, haut: [0.2, 0.46], large: [0.035, 0.09], sol: [74, 78, 94] },
    { pied: 0.76, haut: [0.14, 0.34], large: [0.06, 0.13], sol: [78, 74, 82] },
    { pied: 0.84, haut: [0.1, 0.26], large: [0.09, 0.19], sol: [66, 58, 60] },
  ];
  const n = rangs.length + 1;
  const res: Couche[] = rangs.map((r, i) => {
    const proche = i / (n - 1);
    const blocs: Bloc[] = [];
    let x = -0.02 - h() * 0.05;
    while (x < 1.02) {
      const w = r.large[0] + h() * (r.large[1] - r.large[0]);
      const haut = r.haut[0] + h() ** 1.4 * (r.haut[1] - r.haut[0]);
      const t = h();
      const toit: Bloc['toit'] = t < 0.45 ? 'plat' : t < 0.62 ? 'antenne' : t < 0.76 ? 'citerne' : t < 0.9 ? 'cheminees' : 'pignon';
      blocs.push({ x0: x, x1: x + w, y: r.pied - haut, toit, graine: Math.floor(h() * 1e9) });
      // Parfois une ruelle entre deux immeubles.
      x += w + (h() < 0.18 ? 0.006 + h() * 0.02 : 0);
    }
    const y = Array.from({ length: segments + 1 }, (_, k) => {
      const u = k / segments;
      const b = blocs.find((q) => u >= q.x0 && u < q.x1);
      if (!b) return r.pied;
      if (b.toit !== 'pignon') return b.y;
      // Le pignon : un toit à deux pans.
      const m = (b.x0 + b.x1) / 2;
      return b.y + Math.abs(u - m) / ((b.x1 - b.x0) / 2) * (b.x1 - b.x0) * 0.5;
    });
    const brume = (1 - proche) * 0.55 + (scene.meteo === 'brouillard' ? 0.15 : 0);
    return { y, couleur: melanger(nocturne(r.sol), bas, Math.min(0.85, brume)), proche, blocs, pied: r.pied };
  });
  // La rue : le trottoir d'en face, à plat, et ses réverbères.
  const rue: Rgb = scene.enneige ? [200, 204, 212] : [58, 58, 64];
  res.push({ y: Array.from({ length: segments + 1 }, () => 0.9), couleur: nocturne(rue), proche: 1, rue: true });
  return res;
}

/** 6.10 : la forme des crêtes. */
type Forme = 'pics' | 'falaises' | 'col' | 'glacier';

interface Profil {
  couches: number;
  loin: number; // base de la couche la plus lointaine
  pres: number; // base de la plus proche
  amplitude: [number, number]; // au loin, au premier plan
  rugosite: number;
  sol: Rgb; // la couleur du premier plan, en plein jour
  arbres?: { sorte: Arbre; densite: number; couleur: Rgb };
  /** La part des sommets sous la neige (0 : aucune, 1 : tout). */
  neige?: number;
  /** 6.10 : la roche des hauteurs, le relief ombré, la forme des crêtes, la mer de nuages (après la couche n). */
  roche?: Rgb;
  relief?: boolean;
  forme?: Forme;
  nuagesApres?: number;
}

const PROFILS: Record<Terrain, Profil> = {
  plaine: { couches: 4, loin: 0.6, pres: 0.88, amplitude: [0.05, 0.025], rugosite: 0.45, sol: [92, 140, 60], arbres: { sorte: 'feuillu', densite: 0.04, couleur: [46, 90, 40] } },
  colline: { couches: 5, loin: 0.5, pres: 0.86, amplitude: [0.14, 0.06], rugosite: 0.48, sol: [70, 125, 55], arbres: { sorte: 'feuillu', densite: 0.08, couleur: [40, 84, 38] } },
  montagne: { couches: 5, loin: 0.46, pres: 0.88, amplitude: [0.3, 0.08], rugosite: 0.6, sol: [82, 108, 70], roche: [118, 116, 112], relief: true, forme: 'pics', arbres: { sorte: 'conifere', densite: 0.12, couleur: [34, 62, 40] }, neige: 0.3 },
  // 6.10 : l'altitude. Des pics au-dessus d'une mer de nuages, des falaises en gradins, un col, un glacier.
  hauteMontagne: { couches: 5, loin: 0.44, pres: 0.9, amplitude: [0.36, 0.09], rugosite: 0.62, sol: [116, 120, 128], roche: [138, 142, 152], relief: true, forme: 'pics', neige: 0.72, nuagesApres: 1 },
  escarpe: { couches: 5, loin: 0.46, pres: 0.9, amplitude: [0.26, 0.12], rugosite: 0.55, sol: [120, 104, 84], roche: [150, 128, 102], relief: true, forme: 'falaises', arbres: { sorte: 'conifere', densite: 0.07, couleur: [38, 62, 42] } },
  col: { couches: 5, loin: 0.42, pres: 0.9, amplitude: [0.36, 0.1], rugosite: 0.6, sol: [104, 108, 112], roche: [130, 134, 142], relief: true, forme: 'col', neige: 0.55, arbres: { sorte: 'conifere', densite: 0.05, couleur: [36, 58, 50] } },
  glacier: { couches: 5, loin: 0.44, pres: 0.9, amplitude: [0.34, 0.03], rugosite: 0.6, sol: [196, 222, 238], roche: [128, 134, 146], relief: true, forme: 'glacier', neige: 0.7 },
  foret: { couches: 5, loin: 0.52, pres: 0.88, amplitude: [0.1, 0.05], rugosite: 0.5, sol: [44, 92, 44], arbres: { sorte: 'conifere', densite: 0.9, couleur: [26, 66, 34] } },
  marais: { couches: 4, loin: 0.6, pres: 0.9, amplitude: [0.04, 0.025], rugosite: 0.5, sol: [74, 92, 52], arbres: { sorte: 'mort', densite: 0.12, couleur: [52, 46, 36] } },
  neige: { couches: 5, loin: 0.5, pres: 0.88, amplitude: [0.2, 0.06], rugosite: 0.55, sol: [222, 230, 238], arbres: { sorte: 'conifere', densite: 0.14, couleur: [40, 66, 58] }, neige: 1 },
  route: { couches: 4, loin: 0.56, pres: 0.88, amplitude: [0.09, 0.03], rugosite: 0.45, sol: [86, 134, 60], arbres: { sorte: 'feuillu', densite: 0.06, couleur: [44, 88, 40] } },
  chemin: { couches: 4, loin: 0.54, pres: 0.88, amplitude: [0.11, 0.04], rugosite: 0.5, sol: [78, 128, 56], arbres: { sorte: 'feuillu', densite: 0.1, couleur: [42, 86, 40] } },
  eau: { couches: 1, loin: 0.6, pres: 0.6, amplitude: [0.05, 0.05], rugosite: 0.5, sol: [70, 100, 80] },
};

/** Le climat et la saison repeignent le profil : désert, jungle, automne roux, hiver blanc. */
function ajuster(p: Profil, climat: Climat, saison: Saison, terrain: Terrain, enneige = false, tombee?: number): Profil {
  const q: Profil = { ...p, ...(p.arbres ? { arbres: { ...p.arbres } } : {}) };
  const altitude = ['hauteMontagne', 'col', 'glacier'].includes(terrain);
  if (enneige && !TOUJOURS_ENNEIGES.includes(terrain)) {
    // 6.10 : la neige recouvre tout : sol blanc, sommets blancs, arbres nus (les conifères gardent leur neige).
    q.sol = melanger(q.sol, [226, 232, 240], 0.82);
    // 6.27 : quand on connaît la neige tombée, c'est elle qui décide (plus bas) ; sinon, comme avant.
    q.neige = tombee === undefined ? Math.min(1, (q.neige ?? 0.3) + 0.45) : (q.neige ?? 0.3);
    if (q.arbres?.sorte === 'feuillu' || q.arbres?.sorte === 'palmier' || q.arbres?.sorte === 'cactus') q.arbres = { sorte: 'mort', densite: q.arbres.densite, couleur: [58, 50, 44] };
    if (q.arbres?.sorte === 'roseau') delete q.arbres;
    return q;
  }
  if (altitude) return q;
  if (climat === 'aride' && terrain !== 'neige') {
    // Le désert : des dunes douces couleur de sable, quelques cactus.
    q.sol = terrain === 'montagne' ? [150, 110, 76] : [206, 168, 104];
    q.rugosite = terrain === 'montagne' ? 0.55 : 0.36;
    q.arbres = { sorte: 'cactus', densite: 0.05, couleur: [70, 110, 60] };
    delete q.neige;
  } else if (climat === 'tropical') {
    q.sol = [40, 120, 52];
    q.arbres = terrain === 'marais' ? { sorte: 'roseau', densite: 0.3, couleur: [60, 110, 50] } : { sorte: 'palmier', densite: Math.max(0.15, p.arbres?.densite ?? 0), couleur: [30, 96, 42] };
    if (terrain === 'foret') q.arbres = { sorte: 'feuillu', densite: 1, couleur: [22, 92, 40] };
  } else if (saison === 'hiver' || climat === 'froid') {
    if (terrain !== 'neige') q.sol = melanger(q.sol, [214, 222, 232], climat === 'froid' ? 0.75 : 0.45);
    q.neige = Math.min(1, (q.neige ?? 0.2) + 0.25);
    if (q.arbres?.sorte === 'feuillu') q.arbres = { sorte: 'mort', densite: q.arbres.densite, couleur: [58, 50, 44] };
  } else if (saison === 'automne') {
    q.sol = melanger(q.sol, [150, 110, 50], 0.35);
    if (q.arbres?.sorte === 'feuillu') q.arbres.couleur = [168, 88, 34];
  } else if (saison === 'ete') {
    q.sol = melanger(q.sol, [170, 160, 70], 0.2);
  }
  if (terrain === 'marais' && climat !== 'aride') q.arbres = { sorte: 'roseau', densite: 0.35, couleur: [70, 96, 50] };
  return q;
}

/** Le paysage en couches, du lointain au premier plan, avec la brume qui prend la couleur du bas du ciel. */
export function couches(scene: Scene, segments = 128): Couche[] {
  if (scene.urbain) return couchesUrbaines(scene, 512);
  const h = hasardAGraine(scene.graine);
  const p = ajuster(PROFILS[scene.terrain], scene.climat, scene.saison, scene.terrain, scene.enneige, scene.neigeTombee);
  // 6.27 : la neige tombée s'ajoute au manteau habituel, depuis les pics.
  if (scene.neigeTombee) {
    const b = p.neige ?? 0;
    p.neige = Math.min(1, b + (1 - b) * scene.neigeTombee);
  }
  // La limite varie d'un jour à l'autre, sans toucher au tirage du relief.
  const hn = hasardAGraine((scene.graine ^ 0x5e1e) >>> 0);
  const { bas } = couleursCiel(scene.heure, scene.meteo);
  const l = lumiere(scene.heure) * (scene.meteo === 'orage' ? 0.7 : 1);
  const n = p.couches;
  const resultat: Couche[] = [];
  for (let i = 0; i < n; i++) {
    const proche = n === 1 ? 1 : i / (n - 1);
    // Le paysage remonte un peu : le bas du bandeau reste un sol tranquille, sous la légende.
    const brute = p.loin + (p.pres - p.loin) * proche;
    const base = brute - Math.max(0, brute - 0.45) * 0.25;
    const amp = p.amplitude[0] + (p.amplitude[1] - p.amplitude[0]) * proche;
    const brut = crete(h, segments, p.rugosite, amp);
    // Les crêtes montent vers le ciel ; on les décale pour que leur creux reste près de la base.
    // On ramène l'écart entre creux et sommets à l'amplitude voulue, la base restant au creux.
    const min = Math.min(...brut);
    const etendue = Math.max(1e-6, Math.max(...brut) - min);
    // 6.10 : la forme des crêtes : pics aiguisés, gradins de falaises, creux d'un col, langue de glace plate.
    const forme = (tt: number, k: number): number => {
      const x = k / segments;
      if (p.forme === 'pics' && proche < 0.8) return tt ** 1.5;
      if (p.forme === 'falaises' && proche > 0.2) {
        const g = tt * 3;
        const f = g - Math.floor(g);
        return (Math.floor(g) + (f < 0.78 ? f * 0.12 : 0.09 + ((f - 0.78) / 0.22) * 0.91)) / 3;
      }
      if (p.forme === 'col' && proche < 0.8) return (0.04 + 0.96 * Math.abs(2 * x - 1) ** 0.75) * tt ** 1.2;
      if (p.forme === 'glacier' && proche < 0.6) return tt ** 1.5;
      return tt;
    };
    const y = brut.map((v, k) => base - forme((v - min) / etendue, k) * amp);
    // TerrainRGB : la couleur du sol, éteinte par la nuit, puis noyée dans la brume du lointain (jusqu'à 85 %).
    // La nuit, le paysage garde une lueur bleutée de lune plutôt que de sombrer dans le noir.
    const nocturne = (c: Rgb): Rgb => melanger([c[0] * l, c[1] * l, c[2] * l].map(Math.round) as Rgb, [26, 34, 62], (1 - l) * 0.55);
    const eteint = nocturne(p.sol);
    const brume = (1 - proche) * 0.75 + (scene.meteo === 'brouillard' ? 0.15 : 0);
    const couleur = melanger(eteint, bas, Math.min(0.85, brume));
    const c: Couche = { y, couleur, proche };
    if (p.roche) c.roche = melanger(nocturne(p.roche), bas, Math.min(0.85, brume));
    if (p.relief && proche < 0.95) c.relief = true;
    if (p.forme === 'falaises' && proche >= 0.5) c.falaises = true;
    if (p.forme === 'glacier' && proche >= 0.6) {
      c.glace = true;
      c.couleur = melanger(nocturne([196, 222, 238]), bas, Math.min(0.85, brume));
    }
    if (p.nuagesApres === i) c.nuages = true;
    if (p.forme === 'col') {
      // Le creux du col : le point le plus bas de la couche, au milieu.
      let k = Math.round(segments / 2);
      for (let j = Math.round(segments * 0.35); j <= Math.round(segments * 0.65); j++) if (y[j]! > y[k]!) k = j;
      c.col = k / segments;
    }
    if (p.arbres && i > 0) {
      const a = p.arbres;
      c.arbres = { sorte: a.sorte, densite: a.densite, couleur: melanger(nocturne(a.couleur), bas, Math.min(0.85, brume)) };
    }
    // 6.27 : chaque couche a sa part de neige ; le lointain blanchit d'abord. La limite varie un peu.
    const part = p.neige === undefined ? 0 : p.neige >= 1 ? 1 : Math.min(1, neigeDeLaCouche(p.neige, proche) + (hn() - 0.5) * 0.08);
    if (part > 0.03) {
      const haut = Math.min(...y);
      const creux = Math.max(...y);
      c.neige = haut + (creux - haut) * part;
    }
    resultat.push(c);
  }
  return resultat;
}

// ---------------------------------------------------------------- les sons (6.7.1)

/** Ce qu'on entend dans le paysage : la météo, ou par beau temps les oiseaux, les grillons, le feu du camp. */
export type SonPaysage = MeteoDonjon | 'oiseaux' | 'grillons' | 'feu';

export function sonsDuPaysage(scene: Scene): SonPaysage[] {
  const sons: SonPaysage[] = [];
  // 6.52 : en ville, ni feu de camp, ni oiseaux, ni grillons : la météo seule.
  if (scene.urbain) return scene.meteo && (METEOS_DONJON as string[]).includes(scene.meteo) ? [scene.meteo as MeteoDonjon] : [];
  if (scene.camp) sons.push('feu');
  if (scene.meteo && (METEOS_DONJON as string[]).includes(scene.meteo)) return [scene.meteo as MeteoDonjon, ...sons];
  const froid = scene.saison === 'hiver' || scene.climat === 'froid' || scene.terrain === 'neige' || !!scene.enneige || ['hauteMontagne', 'col', 'glacier'].includes(scene.terrain);
  if (lumiere(scene.heure) < 0.5) {
    if (!froid) sons.push('grillons');
  } else sons.push('oiseaux');
  return sons;
}

/**
 * 6.7.2 : le volume selon ce qu'on voit du paysage en faisant défiler l'accueil. Bandeau entier à l'écran :
 * plein son ; on s'en éloigne, le son se fait discret sans jamais tout à fait se taire.
 */
export function volumeSelonVue(partVisible: number): number {
  const v = Math.min(1, Math.max(0, partVisible));
  return 0.12 + 0.88 * v * v;
}
