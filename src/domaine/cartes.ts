// Les cartes du monde (Toril, Faerûn, Icewind Dale…) : des images choisies dans le téléphone,
// jamais livrées avec l'app (droits d'auteur, dépôt public). Chaque carte va avec un univers ;
// les lieux du carnet s'y épinglent. La sauvegarde garde les cartes et les épingles, pas les images.
import type { BaseQuete } from '../donnees/base';
import type { Lieu } from './lieux';
import type { Id } from './types';
import { lireEtat } from './jeu';
import { t, type Cle, langue, locale, nommes } from '../i18n';

/** Les familles de l'Atlas (4.6) : chaque carte d'un univers se range dans l'une d'elles. */
export type FamilleCarte = 'monde' | 'region' | 'cite' | 'donjon' | 'plan' | 'autre';

export const FAMILLES_CARTES = nommes<{ id: FamilleCarte; cle: Cle; signe: string }>([
  { id: 'monde', cle: 'carte.famille.monde', signe: '◍' },
  { id: 'region', cle: 'carte.famille.region', signe: '▲' },
  { id: 'cite', cle: 'carte.famille.cite', signe: '♜' },
  { id: 'donjon', cle: 'carte.famille.donjon', signe: '▣' },
  { id: 'plan', cle: 'carte.famille.plan', signe: '✶' },
  { id: 'autre', cle: 'carte.famille.autre', signe: '◇' },
]);

/**
 * Les battlemaps (5.4.0) : des cartes tactiques, rangées à part des univers derrière leur propre porte
 * de l'Atlas. On y pose des pions qu'on déplace au fil du combat ; rien n'y est relié au combat de l'app.
 */
export const BATAILLE = {
  id: 'battlemaps',
  get nom(): string {
    return t('carte.bataille');
  },
  couleur: '#8a5a44',
} as const;

export const estBataille = (c: Pick<Carte, 'universId'>) => c.universId === BATAILLE.id;

/** Les terrains des battlemaps, comme les familles des cartes d'un univers. */
export type Terrain = 'neige' | 'foret' | 'plaine' | 'desert' | 'montagne' | 'marais' | 'mer' | 'ville' | 'donjon' | 'souterrain' | 'autre';

export const TERRAINS = nommes<{ id: Terrain; cle: Cle; signe: string }>([
  { id: 'neige', cle: 'carte.terrain.neige', signe: '❄' },
  { id: 'foret', cle: 'carte.terrain.foret', signe: '♣' },
  { id: 'plaine', cle: 'carte.terrain.plaine', signe: '≋' },
  { id: 'desert', cle: 'carte.terrain.desert', signe: '☀' },
  { id: 'montagne', cle: 'carte.terrain.montagne', signe: '▲' },
  { id: 'marais', cle: 'carte.terrain.marais', signe: '≈' },
  { id: 'mer', cle: 'carte.terrain.mer', signe: '⚓' },
  { id: 'ville', cle: 'carte.terrain.ville', signe: '♜' },
  { id: 'donjon', cle: 'carte.terrain.donjon', signe: '▣' },
  { id: 'souterrain', cle: 'carte.terrain.souterrain', signe: '◒' },
  { id: 'autre', cle: 'carte.terrain.autre', signe: '◇' },
]);

export const terrainDe = (c: Pick<Carte, 'terrain'>): Terrain => (c.terrain && TERRAINS.some((t) => t.id === c.terrain) ? c.terrain : 'autre');

/** Les battlemaps rangées par terrain, dans l'ordre de l'Atlas (terrains vides omis). */
export function parTerrain(cartes: Carte[]): { terrain: (typeof TERRAINS)[number]; cartes: Carte[] }[] {
  return TERRAINS.map((t) => ({
    terrain: t,
    cartes: cartes.filter((c) => terrainDe(c) === t.id).sort((a, b) => a.nom.localeCompare(b.nom, locale(), { numeric: true })),
  })).filter((g) => g.cartes.length > 0);
}

export type Camp = 'heros' | 'allie' | 'ennemi' | 'neutre';

export const CAMPS = nommes<{ id: Camp; cle: Cle }>([
  { id: 'heros', cle: 'carte.camp.heros' },
  { id: 'allie', cle: 'carte.camp.allie' },
  { id: 'ennemi', cle: 'carte.camp.ennemi' },
  { id: 'neutre', cle: 'carte.camp.neutre' },
]);

/** Les tailles de créature, et les cases qu'elles occupent de côté. */
export type TaillePion = 'P' | 'M' | 'G' | 'TG' | 'Gig';

export const TAILLES_PION = nommes<{ id: TaillePion; cle: Cle; cases: number }>([
  { id: 'P', cle: 'carte.taille.P', cases: 1 },
  { id: 'M', cle: 'carte.taille.M', cases: 1 },
  { id: 'G', cle: 'carte.taille.G', cases: 2 },
  { id: 'TG', cle: 'carte.taille.TG', cases: 3 },
  { id: 'Gig', cle: 'carte.taille.Gig', cases: 4 },
]);

/** Un pion sur une battlemap : son centre, en fraction de la carte. */
export interface Pion {
  id: Id;
  nom: string;
  /** Ce qui s'écrit dans la pastille : « G2 » pour Gobelin 2. */
  initiale: string;
  camp: Camp;
  taille: TaillePion;
  x: number;
  y: number;
  /** Tombé : un ennemi vaincu, un héros à 0 PV. */
  aTerre?: boolean;
  /** 6.21 : le combattant qu'il représente (sa clé dans le combat), posé depuis le combat en cours. */
  combattant?: string;
}

/** L'initiale d'un pion d'après son nom : « Gobelin 2 » → « G2 », « Loup géant » → « LG ». */
export function initialeDe(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter(Boolean);
  const nombre = mots.find((m) => /^\d+$/.test(m)) ?? '';
  const lettres = mots
    .filter((m) => !/^\d+$/.test(m) && !/^(de|du|des|la|le|les|l’|l'|d’|d')$/i.test(m))
    .map((m) => m.replace(/^[ldLD][’']/, '').charAt(0).toUpperCase())
    .join('');
  return ((nombre ? lettres.slice(0, 1) : lettres.slice(0, 2)) + nombre).slice(0, 3) || '?';
}

/** Le côté d'un pion, en fraction de la largeur de la carte (si l'on connaît le nombre de cases). */
export function cotePion(taille: TaillePion, casesEnLargeur: number | undefined): number | undefined {
  if (!casesEnLargeur || casesEnLargeur <= 0) return undefined;
  return (TAILLES_PION.find((t) => t.id === taille)?.cases ?? 1) / casesEnLargeur;
}

/** Le nom du prochain pion d'une même créature : « Gobelin » déjà posé → « Gobelin 2 ». */
export function nomSuivant(nom: string, pions: Pick<Pion, 'nom'>[]): string {
  const base = nom.trim().replace(/\s+\d+$/, '');
  const pris = pions.filter((p) => p.nom === base || p.nom.startsWith(`${base} `));
  if (!pris.length) return base;
  const n = Math.max(1, ...pris.map((p) => Number(/\s(\d+)$/.exec(p.nom)?.[1] ?? 1))) + 1;
  return `${base} ${n}`;
}

export interface Carte {
  id: Id;
  nom: string;
  universId: string;
  largeur: number;
  hauteur: number;
  creeLe: string;
  /** Depuis la 4.6 (Atlas) : la famille ; absente, c'est une carte du monde (les cartes d'avant l'Atlas). */
  famille?: FamilleCarte;
  /** Les notes de la fiche. */
  notes?: string;
  /** Une petite image (data URL JPEG) pour l'Atlas : légère, elle entre dans la sauvegarde. */
  vignette?: string;
  /** Depuis la 4.7 : la largeur réelle de la carte, en kilomètres (pour l'échelle). */
  echelleKm?: number;
  /** Depuis la 4.7 : les repères, des lieux pas encore dans le carnet, à découvrir. */
  reperes?: Repere[];
  /** Depuis la 5.0 : les terres inconnues (un brouillard levé là où la Compagnie est passée). Coupé par défaut. */
  brouillard?: boolean;
  /** Depuis la 5.4 (battlemaps) : le terrain, les pions, le nombre de cases en largeur, le round. */
  terrain?: Terrain;
  pions?: Pion[];
  cases?: number;
  round?: number;
  /** 6.60 : la carte d'une mer (l'id de son donjon) : le navire et les îles aperçues s'y dessinent par-dessus. */
  mer?: Id;
  /** 6.61 : la carte d'une Nature (l'id de son donjon) : le héros et le zeppelin s'y dessinent par-dessus. */
  nature?: Id;
  /** 6.133 : la météo d'une battlemap, un voile animé par-dessus l'image (absente : aucune). */
  meteo?: MeteoCarte;
}

/** 6.133 : les météos d'une battlemap. */
export type MeteoCarte = 'pluie' | 'orage' | 'neige' | 'blizzard' | 'sable' | 'brouillard' | 'cendres' | 'feuilles' | 'canicule';
export const METEOS_CARTE: { id: MeteoCarte; signe: string }[] = [
  { id: 'pluie', signe: '🌧️' },
  { id: 'orage', signe: '⛈️' },
  { id: 'neige', signe: '🌨️' },
  { id: 'blizzard', signe: '❄️' },
  { id: 'sable', signe: '🏜️' },
  { id: 'brouillard', signe: '🌫️' },
  { id: 'cendres', signe: '🌋' },
  { id: 'feuilles', signe: '🍂' },
  { id: 'canicule', signe: '🔥' },
];

/**
 * Le tracé des voyages sur une carte : les lieux épinglés, dans l'ordre des visites (d'une quête,
 * ou de toutes), sans répéter un lieu où l'on reste plusieurs jours.
 */
export function trajet(carteId: Id, lieux: Pick<Lieu, 'id' | 'positions' | 'visites'>[], queteId?: Id): (Position & { lieuId: Id })[] {
  const etapes = lieux
    .filter((l) => l.positions?.[carteId])
    .flatMap((l) => l.visites.filter((v) => !queteId || v.queteId === queteId).map((v) => ({ l, v })))
    .sort((a, b) => a.v.le.localeCompare(b.v.le) || a.v.jour - b.v.jour);
  const out: (Position & { lieuId: Id })[] = [];
  for (const { l } of etapes) {
    if (out.at(-1)?.lieuId === l.id) continue;
    const p = l.positions![carteId]!;
    out.push({ x: p.x, y: p.y, lieuId: l.id });
  }
  return out;
}

/** Les endroits où le brouillard se lève : lieux visités, repères découverts, et le lieu où l'on est. */
export function devoiles(c: Pick<Carte, 'id' | 'reperes'>, lieux: Pick<Lieu, 'id' | 'positions' | 'visites'>[], ici?: Id): Position[] {
  return [
    ...lieux.filter((l) => l.positions?.[c.id] && (l.visites.length > 0 || l.id === ici)).map((l) => l.positions![c.id]!),
    ...(c.reperes ?? []).filter((r) => r.decouvert).map((r) => ({ x: r.x, y: r.y })),
  ];
}

/** Un repère posé sur une carte : un endroit dont on a entendu parler, à découvrir. */
export interface Repere {
  id: Id;
  nom: string;
  x: number;
  y: number;
  decouvert: boolean;
}

/** L'exploration d'une carte : les lieux visités et les repères découverts, sur tout ce qui y est posé. */
export function exploration(c: Pick<Carte, 'id' | 'reperes'>, lieux: Pick<Lieu, 'positions' | 'visites'>[]): { decouverts: number; total: number } {
  const poses = lieux.filter((l) => l.positions?.[c.id]);
  const reperes = c.reperes ?? [];
  return {
    decouverts: poses.filter((l) => l.visites.length > 0).length + reperes.filter((r) => r.decouvert).length,
    total: poses.length + reperes.length,
  };
}

/** 5.33 : en anglais, les cartes se mesurent en miles (la largeur saisie, la barre d'échelle). */
export const KM_PAR_MILE = 1.609344;
export const enMiles = () => langue() === 'en';

/**
 * Une longueur ronde pour la barre d'échelle (1, 2 ou 5 × 10ⁿ) et sa taille à l'écran :
 * en km et en m ; en anglais (5.33), en miles et en pieds.
 */
export function barreEchelle(kmParPixel: number, cible = 90): { km: number; pixels: number; texte: string } {
  const miles = enMiles();
  // L'unité de la barre : km (ou mile) au-dessus de 1, m (ou pied) en dessous.
  const parUnite = miles ? KM_PAR_MILE : 1;
  const brut = (kmParPixel * cible) / parUnite;
  const rond = (x: number) => {
    const p = 10 ** Math.floor(Math.log10(x));
    return [5, 2, 1].map((k) => k * p).find((v) => v <= x * 1.25) ?? p;
  };
  if (brut >= 1) {
    const n = rond(brut);
    return { km: n * parUnite, pixels: (n * parUnite) / kmParPixel, texte: `${n.toLocaleString(locale())} ${miles ? 'mi' : 'km'}` };
  }
  // En dessous d'une unité : des mètres, ou des pieds (5 280 au mile).
  const petit = miles ? 5280 : 1000;
  const n = rond(brut * petit);
  const km = (n / petit) * parUnite;
  return { km, pixels: km / kmParPixel, texte: `${n.toLocaleString(locale())} ${miles ? 'ft.' : 'm'}` };
}

/** La famille d'une carte (les cartes d'avant l'Atlas sont des cartes du monde). */
/**
 * Le nom d'une carte importée en lot (5.2.0), tiré de son fichier :
 * « 03_la-tour_du-mage.jpg » → « 03 la tour du mage ».
 */
export function nomDepuisFichier(fichier: string): string {
  const sans = fichier.replace(/\.[a-z0-9]{2,5}$/i, '');
  const nom = sans.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return nom || 'Carte';
}

export function familleDe(c: Carte): FamilleCarte {
  return c.famille && FAMILLES_CARTES.some((f) => f.id === c.famille) ? c.famille : 'monde';
}

/** Les cartes d'un univers, rangées par famille dans l'ordre de l'Atlas (familles vides omises). */
export function parFamille(cartes: Carte[]): { famille: (typeof FAMILLES_CARTES)[number]; cartes: Carte[] }[] {
  return FAMILLES_CARTES.map((f) => ({
    famille: f,
    cartes: cartes.filter((c) => familleDe(c) === f.id).sort((a, b) => a.nom.localeCompare(b.nom, locale())),
  })).filter((g) => g.cartes.length > 0);
}

/** Combien de cartes par univers (les portes de l'Atlas). */
export function cartesParUnivers(cartes: Carte[]): Map<string, Carte[]> {
  const m = new Map<string, Carte[]>();
  for (const c of cartes) m.set(c.universId, [...(m.get(c.universId) ?? []), c]);
  return m;
}

/** L'image d'une carte, rangée à part : lourde, elle n'entre pas dans la sauvegarde. */
export interface ImageCarte {
  id: Id; // celui de la carte
  type: string; // image/jpeg…
  donnees: ArrayBuffer;
}

/** Une position sur la carte, en fraction de sa largeur et de sa hauteur (0 à 1). */
export interface Position {
  x: number;
  y: number;
}

export interface ImagePrete {
  type: string;
  donnees: ArrayBuffer;
  largeur: number;
  hauteur: number;
}

/** Côté le plus long d'une carte importée : au-delà, Safari sur iPhone peine à l'afficher. */
export const COTE_MAX = 4000;

/** Les dimensions réduites (proportions gardées) pour tenir dans COTE_MAX et 16 millions de pixels. */
export function dimensionsReduites(largeur: number, hauteur: number, cote = COTE_MAX): { largeur: number; hauteur: number } {
  const parCote = Math.min(1, cote / Math.max(largeur, hauteur));
  const parSurface = Math.min(1, Math.sqrt(16_000_000 / (largeur * hauteur)));
  const k = Math.min(parCote, parSurface);
  return { largeur: Math.max(1, Math.round(largeur * k)), hauteur: Math.max(1, Math.round(hauteur * k)) };
}

export async function listerCartes(db: BaseQuete): Promise<Carte[]> {
  return (await db.cartes.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
}

export async function ajouterCarte(
  db: BaseQuete,
  nom: string,
  universId: string,
  image: ImagePrete,
  maintenant = new Date(),
  options: { famille?: FamilleCarte; vignette?: string; terrain?: Terrain } = {},
): Promise<Carte> {
  const carte: Carte = {
    id: crypto.randomUUID(),
    nom: nom.trim() || 'Carte',
    universId,
    largeur: image.largeur,
    hauteur: image.hauteur,
    creeLe: maintenant.toISOString(),
    ...(options.famille ? { famille: options.famille } : {}),
    ...(options.terrain ? { terrain: options.terrain } : {}),
    ...(options.vignette ? { vignette: options.vignette } : {}),
  };
  await db.transaction('rw', db.cartes, db.imagesCartes, async () => {
    await db.cartes.add(carte);
    await db.imagesCartes.put({ id: carte.id, type: image.type, donnees: image.donnees });
  });
  return carte;
}

/** Une nouvelle image (après une restauration, ou une meilleure version) : les épingles restent. */
export async function remplacerImage(db: BaseQuete, id: Id, image: ImagePrete, vignette?: string): Promise<void> {
  await db.transaction('rw', db.cartes, db.imagesCartes, async () => {
    await db.cartes.update(id, { largeur: image.largeur, hauteur: image.hauteur, ...(vignette ? { vignette } : {}) });
    await db.imagesCartes.put({ id, type: image.type, donnees: image.donnees });
  });
}

export type ChampsCarte = Partial<
  Pick<Carte, 'nom' | 'universId' | 'famille' | 'notes' | 'vignette' | 'echelleKm' | 'brouillard' | 'terrain' | 'cases' | 'round' | 'meteo'>
>;

/** Poser un pion sur une battlemap. */
export async function ajouterPion(db: BaseQuete, carteId: Id, champs: Omit<Pion, 'id'>): Promise<Pion> {
  const p: Pion = { ...champs, id: crypto.randomUUID(), nom: champs.nom.trim() || 'Pion', x: borner(champs.x), y: borner(champs.y) };
  await db.cartes.where('id').equals(carteId).modify((c: Carte) => {
    c.pions = [...(c.pions ?? []), p];
  });
  return p;
}

/** Changer un pion (le déplacer, le renommer, le mettre à terre), ou le retirer (champs absents). */
export async function modifierPion(db: BaseQuete, carteId: Id, id: Id, champs?: Partial<Omit<Pion, 'id'>>): Promise<void> {
  await db.cartes.where('id').equals(carteId).modify((c: Carte) => {
    const ps = c.pions ?? [];
    c.pions = champs
      ? ps.map((p) => {
          if (p.id !== id) return p;
          const n: Pion = { ...p, ...champs };
          if (champs.x !== undefined) n.x = borner(champs.x);
          if (champs.y !== undefined) n.y = borner(champs.y);
          if (champs.aTerre === false) delete n.aTerre;
          return n;
        })
      : ps.filter((p) => p.id !== id);
  });
}

/** Remettre en place : la carte vidée de ses pions, prête pour un nouveau combat, au round 1. */
export async function remettreEnPlace(db: BaseQuete, carteId: Id): Promise<void> {
  await db.cartes.where('id').equals(carteId).modify((c: Carte) => {
    delete c.pions;
    delete c.round;
  });
}

/** Le round affiché sur une battlemap : 1 au départ, jamais en dessous. */
export const roundDe = (c: Pick<Carte, 'round'>) => Math.max(1, c.round ?? 1);

/** Poser un repère à découvrir. */
export async function ajouterRepere(db: BaseQuete, carteId: Id, nom: string, p: Position): Promise<Repere> {
  const r: Repere = { id: crypto.randomUUID(), nom: nom.trim() || t('carte.repereDefaut'), x: borner(p.x), y: borner(p.y), decouvert: false };
  await db.cartes.where('id').equals(carteId).modify((c: Carte) => {
    c.reperes = [...(c.reperes ?? []), r];
  });
  return r;
}

/** Changer un repère (le marquer découvert, le déplacer), ou le retirer (champs absents). */
export async function modifierRepere(db: BaseQuete, carteId: Id, id: Id, champs?: Partial<Omit<Repere, 'id'>>): Promise<void> {
  await db.cartes.where('id').equals(carteId).modify((c: Carte) => {
    const rs = c.reperes ?? [];
    c.reperes = champs
      ? rs.map((r) => (r.id === id ? { ...r, ...champs, ...(champs.x !== undefined ? { x: borner(champs.x) } : {}), ...(champs.y !== undefined ? { y: borner(champs.y) } : {}) } : r))
      : rs.filter((r) => r.id !== id);
  });
}

export async function modifierCarte(db: BaseQuete, id: Id, champs: ChampsCarte): Promise<void> {
  await db.cartes.update(id, champs);
}

/** Effacer une carte retire aussi ses épingles des lieux. */
export async function effacerCarte(db: BaseQuete, id: Id): Promise<void> {
  await db.transaction('rw', [db.cartes, db.imagesCartes, db.lieux, db.meta], async () => {
    await db.cartes.delete(id);
    await db.imagesCartes.delete(id);
    await db.lieux
      .filter((l) => Boolean(l.positions?.[id]))
      .modify((l) => {
        delete l.positions![id];
      });
    if ((await db.meta.get('carteCourante'))?.valeur === id) await db.meta.delete('carteCourante');
  });
}

export async function lireImage(db: BaseQuete, id: Id): Promise<ImageCarte | undefined> {
  return db.imagesCartes.get(id);
}

/** Épingler un lieu sur une carte, ou retirer son épingle (position absente). */
export async function placerLieu(db: BaseQuete, lieuId: Id, carteId: Id, position?: Position): Promise<void> {
  await db.lieux
    .where('id')
    .equals(lieuId)
    .modify((l: Lieu) => {
      const positions = { ...(l.positions ?? {}) };
      if (position) positions[carteId] = { x: borner(position.x), y: borner(position.y) };
      else delete positions[carteId];
      l.positions = positions;
    });
}

const borner = (v: number) => Math.min(1, Math.max(0, v));

/** Les lieux épinglés sur une carte. */
export async function lieuxDeLaCarte(db: BaseQuete, carteId: Id): Promise<(Lieu & { position: Position })[]> {
  return (await db.lieux.toArray()).flatMap((l) => {
    const p = l.positions?.[carteId];
    return p ? [{ ...l, position: p }] : [];
  });
}

/**
 * La carte à ouvrir : celle de la quête suivie, sinon la dernière regardée, sinon la première.
 */
export async function carteAOuvrir(db: BaseQuete): Promise<Id | undefined> {
  const cartes = await listerCartes(db);
  if (!cartes.length) return undefined;
  const existe = (id: unknown): id is Id => typeof id === 'string' && cartes.some((c) => c.id === id);
  const { quete } = await lireEtat(db);
  if (existe(quete?.carteId)) return quete!.carteId;
  const courante = (await db.meta.get('carteCourante'))?.valeur;
  if (existe(courante)) return courante;
  return cartes[0]!.id;
}

/**
 * Regarder une carte : elle devient celle de la quête suivie (et la dernière regardée).
 * Une battlemap (5.4) reste la dernière regardée, sans devenir la carte de la quête.
 */
export async function choisirCarte(db: BaseQuete, id: Id): Promise<void> {
  await db.transaction('rw', [db.cartes, db.quetes, db.journees, db.meta], async () => {
    await db.meta.put({ cle: 'carteCourante', valeur: id });
    const c = await db.cartes.get(id);
    if (c && estBataille(c)) return;
    const { quete } = await lireEtat(db);
    if (quete && quete.carteId !== id) await db.quetes.update(quete.id, { carteId: id });
  });
}

/** Où l'on est : le lieu de la journée en cours (ou de la dernière, la nuit). */
export async function lieuDuJour(db: BaseQuete): Promise<Id | undefined> {
  const { journee } = await lireEtat(db);
  return journee?.lieuId;
}

/** 6.126.1 : la carte d'Atlas d'un donjon (une Nature ou une mer), s'il en a une : une seule, la plus ancienne. */
export async function carteDuDonjon(db: BaseQuete, sorte: 'nature' | 'mer', donjonId: Id): Promise<Carte | undefined> {
  const toutes = await db.cartes.filter((c) => c[sorte] === donjonId).toArray();
  return toutes.sort((a, b) => a.creeLe.localeCompare(b.creeLe))[0];
}

/**
 * 6.126.1 : les copies en trop des cartes de donjons (elles naissaient seules, parfois à chaque ouverture de la
 * carte) : pour chaque donjon, on garde celle où quelque chose est posé (lieux, pions, repères, notes), sinon la
 * plus ancienne ; les autres, vides, sont effacées. Une copie où quelque chose est posé n'est jamais effacée.
 */
export async function nettoyerDoublonsDonjons(db: BaseQuete): Promise<number> {
  const cartes = await db.cartes.filter((c) => Boolean(c.mer || c.nature)).toArray();
  const groupes = new Map<string, Carte[]>();
  for (const c of cartes) {
    const k = c.mer ? `m:${c.mer}` : `n:${c.nature}`;
    groupes.set(k, [...(groupes.get(k) ?? []), c]);
  }
  const lieux = await db.lieux.toArray();
  const garnie = (c: Carte) => Boolean(c.pions?.length || c.reperes?.length || c.notes?.trim() || lieux.some((l) => l.positions?.[c.id]));
  let effacees = 0;
  for (const g of groupes.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.creeLe.localeCompare(b.creeLe));
    const gardee = g.find(garnie) ?? g[0]!;
    for (const c of g) {
      if (c.id === gardee.id || garnie(c)) continue;
      await effacerCarte(db, c.id);
      effacees++;
    }
  }
  return effacees;
}
