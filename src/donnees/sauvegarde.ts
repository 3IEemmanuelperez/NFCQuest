// Sauvegarde et restauration (voir « Spécification technique → Sauvegarde »).
// Un seul fichier JSON lisible contient toute la partie. L'import remplace tout.
import type { Vehicule } from '../domaine/vehicules';
import type { Carte } from '../domaine/cartes';
import { photoDepuisSauvegarde, photoVersSauvegarde, type PhotoSauvegardee } from '../domaine/photos';
import type { Lieu } from '../domaine/lieux';
import type { Pnj } from '../domaine/pnj';
import type { Combat, XpBonus } from '../domaine/combat';
import type { Bourse, Indice, Objet } from '../domaine/trouvailles';
import type { Fil } from '../domaine/fils';
import type { Heros } from '../domaine/heros';
import type { CreaturePerso, Univers } from '../domaine/univers';
import type { ObjetPerso } from '../domaine/objetsPerso';
import type { SortPerso } from '../domaine/sortsPerso';
import type { Donjon } from '../domaine/donjon';
import type { SetMurs } from '../domaine/setsMurs';
import type { NotePerso } from '../domaine/notes';
import type { ActionRecit } from '../domaine/actionRecit';
import { ecrireLexique, lireLexique, type Corrections } from '../domaine/lexique';
import type { Songe } from '../domaine/songe';
import { imageDepuisSauvegarde, imageVersSauvegarde, type ImageSauvegarde } from '../domaine/images';
import { portraitDepuisSauvegarde, portraitVersSauvegarde, type PortraitSauvegarde } from '../domaine/portraits';
import type { Entree, Journee, Quete } from '../domaine/types';
import type { BaseQuete } from './base';
import { normaliserQuete } from './normaliser';
import type { Aventure } from '../domaine/aventure';
import { t } from '../i18n';
import { videoDepuisSauvegarde, videoVersSauvegarde, type VideoSauvegarde } from '../domaine/videos';
import { montageDepuisSauvegarde, montageVersSauvegarde, type MontageSauvegarde } from '../domaine/montage';
import { fondDepuisSauvegarde, fondVersSauvegarde, type FondSauvegarde } from '../domaine/fonds';
import { mediaNoteDepuisSauvegarde, mediaNoteVersSauvegarde, type MediaNoteSauvegarde } from '../domaine/mediasNotes';
import type { CombatVivant } from '../domaine/combatVivant';
import { voyageDepuisSauvegarde, voyageVersSauvegarde, type VoyageEtoileSauvegarde } from '../domaine/voyagesEtoiles';

export const FORMAT = 'nfcquest-sauvegarde';
/** Version du format de fichier. À augmenter si sa structure change. */
export const VERSION_FORMAT = 1;
/** Au-delà, l'app propose de sauvegarder au Crépuscule. */
export const JOURS_AVANT_RAPPEL = 3;

export interface Sauvegarde {
  format: typeof FORMAT;
  version: number;
  schema: number; // version de la base Dexie au moment de l'export
  app: string; // version de l'app, pour information
  creeLe: string;
  quetes: Quete[];
  journees: Journee[];
  entrees: Entree[];
  lieux?: Lieu[]; // absent des sauvegardes d'avant le carnet de lieux
  pnjs?: Pnj[]; // absent des sauvegardes d'avant le carnet de PNJ
  combats?: Combat[];
  xpBonus?: XpBonus[];
  objets?: Objet[];
  indices?: Indice[];
  bourse?: Bourse;
  /** 6.127 : la galaxie des voyages dans l'espace (sa carte, ses découvertes). */
  galaxie?: unknown;
  fils?: Fil[];
  heros?: Heros[];
  univers?: Univers[];
  creatures?: CreaturePerso[];
  /** Depuis la 6.69 : les véhicules du Garage créés par le joueur. */
  vehicules?: Vehicule[];
  /** Depuis la 2.5 : les sorts du joueur. */
  sorts?: SortPerso[];
  /** Depuis la 5.5 : les objets magiques des univers du joueur. */
  objetsMagiques?: ObjetPerso[];
  /** Depuis la 2.6 : les portraits des créatures, en base64. */
  portraits?: PortraitSauvegarde[];
  /** Depuis la 3.0 : les donjons et la partie en cours dans chacun. */
  donjons?: Donjon[];
  /** Depuis la 6.8 : les sets de murs dessinés. */
  setsMurs?: SetMurs[];
  /** Depuis la 6.11 : les notes personnelles sur les fiches. */
  notes?: NotePerso[];
  /** Depuis la 6.19 : les Actions (récits joués en étapes). */
  actionsRecit?: ActionRecit[];
  /** Depuis la 6.13 : les corrections du relecteur (rangées dans l'appareil, hors de la base). */
  lexique?: Corrections;
  /** Depuis la 3.4 : les songes (réglages de l'économiseur d'écran). */
  songes?: Songe[];
  /** Depuis la 4.0 : les photos des autres familles (héros, PNJ, lieux…), en base64. */
  images?: ImageSauvegarde[];
  /** Depuis la 6.31 : les courtes vidéos des fiches, image par image, en base64. */
  videos?: VideoSauvegarde[];
  /** Depuis la 6.32 : les montages du banc de montage. */
  montages?: MontageSauvegarde[];
  /** Depuis la 6.36 : les fonds d'écran. */
  fonds?: FondSauvegarde[];
  /** Depuis la 6.38 : les photos et vidéos des notes. */
  mediasNotes?: MediaNoteSauvegarde[];
  /** Depuis la 6.42 : les voyages étoilés. */
  voyagesEtoiles?: VoyageEtoileSauvegarde[];
  /** Depuis la 6.53 : les combats vivants. */
  combatsVivants?: CombatVivant[];
  /** Depuis la 1.2 : les cartes du monde, sans leurs images. */
  cartes?: Carte[];
  /** Depuis la 1.3 : les photos du jour, réduites, en base64. */
  photos?: PhotoSauvegardee[];
  /** Depuis la 2.0 : les aventures écrites ou reçues (cartes comprises). */
  aventures?: Aventure[];
}

export interface ResumeSauvegarde {
  creeLe: string;
  quetes: number;
  journees: number;
  entrees: number;
}

// ---------------------------------------------------------------- export

export async function exporterSauvegarde(
  db: BaseQuete,
  versionApp: string,
  maintenant = new Date(),
): Promise<Sauvegarde> {
  return db.transaction('r', [db.quetes, db.journees, db.entrees, db.lieux, db.pnjs, db.combats, db.xpBonus, db.objets, db.indices, db.fils, db.heros, db.univers, db.creatures, db.cartes, db.photos, db.meta, db.aventures, db.sorts, db.objetsMagiques, db.portraits, db.donjons, db.songes, db.images, db.videos, db.montages, db.fonds, db.mediasNotes, db.voyagesEtoiles, db.combatsVivants, db.setsMurs, db.notes, db.actionsRecit, db.vehicules], async () => ({
    format: FORMAT,
    version: VERSION_FORMAT,
    schema: db.verno,
    app: versionApp,
    creeLe: maintenant.toISOString(),
    quetes: await db.quetes.toArray(),
    journees: await db.journees.toArray(),
    entrees: await db.entrees.orderBy('creeLe').toArray(),
    lieux: await db.lieux.toArray(),
    pnjs: await db.pnjs.toArray(),
    combats: await db.combats.toArray(),
    xpBonus: await db.xpBonus.toArray(),
    objets: await db.objets.toArray(),
    indices: await db.indices.toArray(),
    fils: await db.fils.toArray(),
    heros: await db.heros.toArray(),
    univers: await db.univers.toArray(),
    creatures: await db.creatures.toArray(),
    sorts: await db.sorts.toArray(),
    objetsMagiques: await db.objetsMagiques.toArray(),
    cartes: await db.cartes.toArray(),
    photos: (await db.photos.toArray()).map(photoVersSauvegarde),
    portraits: (await db.portraits.toArray()).map(portraitVersSauvegarde),
    donjons: await db.donjons.toArray(),
    setsMurs: await db.setsMurs.toArray(),
    notes: await db.notes.toArray(),
    actionsRecit: await db.actionsRecit.toArray(),
    vehicules: await db.vehicules.toArray(),
    ...(Object.keys(lireLexique()).length ? { lexique: lireLexique() } : {}),
    songes: await db.songes.toArray(),
    images: (await db.images.toArray()).map(imageVersSauvegarde),
    videos: (await db.videos.toArray()).map(videoVersSauvegarde),
    montages: (await db.montages.toArray()).map(montageVersSauvegarde),
    fonds: (await db.fonds.toArray()).map(fondVersSauvegarde),
    mediasNotes: (await db.mediasNotes.toArray()).map(mediaNoteVersSauvegarde),
    voyagesEtoiles: (await db.voyagesEtoiles.toArray()).map(voyageVersSauvegarde),
    combatsVivants: await db.combatsVivants.toArray(),
    aventures: await db.aventures.toArray(),
    bourse: ((await db.meta.get('bourse'))?.valeur as Bourse | undefined) ?? { po: 0, pa: 0, pc: 0 },
    ...((await db.meta.get('galaxie')) ? { galaxie: (await db.meta.get('galaxie'))!.valeur } : {}),
  }));
}

/** « questaria-2026-12-01-1015.json », triable par date dans Fichiers. */
export function nomFichier(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `questaria-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

export function enTexte(s: Sauvegarde): string {
  return JSON.stringify(s, null, 2);
}

// ---------------------------------------------------------------- lecture et vérification

export class SauvegardeInvalide extends Error {}

/** Lit le texte d'un fichier et vérifie qu'il s'agit bien d'une sauvegarde utilisable. */
export function lireSauvegarde(texte: string, schemaActuel: number): Sauvegarde {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    throw new SauvegardeInvalide(t('sauvegarde.pasJson'));
  }
  if (!estObjet(brut) || brut.format !== FORMAT) {
    throw new SauvegardeInvalide(t('sauvegarde.pasFormat'));
  }
  if (typeof brut.version !== 'number' || brut.version > VERSION_FORMAT) {
    throw new SauvegardeInvalide(
      t('sauvegarde.tropRecente'),
    );
  }
  if (typeof brut.schema !== 'number' || brut.schema > schemaActuel) {
    throw new SauvegardeInvalide(
      t('sauvegarde.tropRecente'),
    );
  }
  for (const table of ['quetes', 'journees', 'entrees'] as const) {
    const liste = brut[table];
    if (!Array.isArray(liste) || !liste.every((x) => estObjet(x) && typeof x.id === 'string')) {
      throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: table }));
    }
  }
  for (const table of ['lieux', 'pnjs', 'combats', 'xpBonus', 'objets', 'indices', 'fils', 'heros', 'univers', 'creatures', 'sorts', 'donjons', 'songes', 'setsMurs', 'notes', 'actionsRecit', 'combatsVivants', 'vehicules'] as const) {
    const liste = brut[table];
    if (liste !== undefined && (!Array.isArray(liste) || !liste.every((x) => estObjet(x) && typeof x.id === 'string'))) {
      throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: table }));
    }
  }
  const portraits = brut.portraits;
  if (
    portraits !== undefined &&
    (!Array.isArray(portraits) || !portraits.every((x) => estObjet(x) && typeof x.creatureId === 'string' && typeof x.base64 === 'string'))
  ) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'portraits' }));
  }
  const images = brut.images;
  if (
    images !== undefined &&
    (!Array.isArray(images) || !images.every((x) => estObjet(x) && typeof x.id === 'string' && typeof x.famille === 'string' && typeof x.base64 === 'string'))
  ) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'images' }));
  }
  const videos = brut.videos;
  if (
    videos !== undefined &&
    (!Array.isArray(videos) || !videos.every((x) => estObjet(x) && typeof x.id === 'string' && Array.isArray(x.images64) && x.images64.every((i: unknown) => typeof i === 'string')))
  ) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'videos' }));
  }
  const fonds = brut.fonds;
  if (fonds !== undefined && (!Array.isArray(fonds) || !fonds.every((x) => estObjet(x) && typeof x.id === 'string' && typeof x.base64 === 'string'))) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'fonds' }));
  }
  const mediasNotes = brut.mediasNotes;
  if (
    mediasNotes !== undefined &&
    (!Array.isArray(mediasNotes) ||
      !mediasNotes.every((x) => estObjet(x) && typeof x.id === 'string' && typeof x.noteId === 'string' && (typeof x.base64 === 'string' || (Array.isArray(x.images64) && x.images64.every((i: unknown) => typeof i === 'string')))))
  ) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'mediasNotes' }));
  }
  const voyagesEtoiles = brut.voyagesEtoiles;
  if (voyagesEtoiles !== undefined && (!Array.isArray(voyagesEtoiles) || !voyagesEtoiles.every((x) => estObjet(x) && typeof x.id === 'string' && typeof x.destination === 'string'))) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'voyagesEtoiles' }));
  }
  const photos = brut.photos;
  if (
    photos !== undefined &&
    (!Array.isArray(photos) || !photos.every((x) => estObjet(x) && typeof x.journeeId === 'string' && typeof x.base64 === 'string'))
  ) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'photos' }));
  }
  const aventures = brut.aventures;
  if (aventures !== undefined && (!Array.isArray(aventures) || !aventures.every((x) => estObjet(x) && typeof x.id === 'string' && Array.isArray(x.chapitres)))) {
    throw new SauvegardeInvalide(t('sauvegarde.abimee', { partie: 'aventures' }));
  }
  if (typeof brut.creeLe !== 'string') {
    throw new SauvegardeInvalide(t('sauvegarde.dateIllisible'));
  }
  const actives = (brut.quetes as Quete[]).filter((q) => q.statut === 'active');
  if (actives.length > 1) {
    throw new SauvegardeInvalide(t('sauvegarde.plusieursQuetes'));
  }
  return brut as unknown as Sauvegarde;
}

export function resumer(s: Sauvegarde): ResumeSauvegarde {
  return {
    creeLe: s.creeLe,
    quetes: s.quetes.length,
    journees: s.journees.length,
    entrees: s.entrees.length,
  };
}

// ---------------------------------------------------------------- import

/** Remplace toutes les données de l'app par celles de la sauvegarde. */
export async function importerSauvegarde(db: BaseQuete, s: Sauvegarde): Promise<void> {
  await db.transaction('rw', [db.quetes, db.journees, db.entrees, db.meta, db.lieux, db.pnjs, db.combats, db.xpBonus, db.objets, db.indices, db.fils, db.heros, db.univers, db.creatures, db.cartes, db.photos, db.aventures, db.imagesCartes, db.sorts, db.objetsMagiques, db.portraits, db.donjons, db.songes, db.images, db.videos, db.montages, db.fonds, db.mediasNotes, db.voyagesEtoiles, db.combatsVivants, db.setsMurs, db.notes, db.actionsRecit, db.vehicules], async () => {
    await Promise.all([
      db.quetes.clear(),
      db.journees.clear(),
      db.entrees.clear(),
      db.meta.clear(),
      db.lieux.clear(),
      db.pnjs.clear(),
      db.combats.clear(),
      db.xpBonus.clear(),
      db.objets.clear(),
      db.indices.clear(),
      db.fils.clear(),
      db.heros.clear(),
      db.univers.clear(),
      db.creatures.clear(),
      db.sorts.clear(),
      db.objetsMagiques.clear(),
      db.cartes.clear(),
      db.photos.clear(),
      db.portraits.clear(),
      db.donjons.clear(),
      db.setsMurs.clear(),
      db.notes.clear(),
      db.actionsRecit.clear(),
      db.songes.clear(),
      db.images.clear(),
      db.videos.clear(),
      db.montages.clear(),
      db.fonds.clear(),
      db.mediasNotes.clear(),
      db.voyagesEtoiles.clear(),
      db.combatsVivants.clear(),
      db.vehicules.clear(),
    ]);
    // Une sauvegarde d'une version précédente est mise à niveau au passage.
    await db.quetes.bulkAdd(s.quetes.map((q) => normaliserQuete({ ...q })));
    await db.journees.bulkAdd(s.journees);
    await db.entrees.bulkAdd(s.entrees);
    await db.lieux.bulkAdd(s.lieux ?? []);
    await db.pnjs.bulkAdd(s.pnjs ?? []);
    await db.combats.bulkAdd(s.combats ?? []);
    await db.xpBonus.bulkAdd(s.xpBonus ?? []);
    await db.objets.bulkAdd(s.objets ?? []);
    await db.indices.bulkAdd(s.indices ?? []);
    await db.fils.bulkAdd(s.fils ?? []);
    await db.heros.bulkAdd(s.heros ?? []);
    await db.univers.bulkAdd(s.univers ?? []);
    await db.creatures.bulkAdd(s.creatures ?? []);
    await db.sorts.bulkAdd(s.sorts ?? []);
    await db.objetsMagiques.bulkAdd(s.objetsMagiques ?? []);
    // Les images des cartes restent dans le téléphone : celles qui manquent se rechargent depuis Fichiers.
    await db.cartes.bulkAdd(s.cartes ?? []);
    await db.photos.bulkAdd((s.photos ?? []).map(photoDepuisSauvegarde));
    await db.portraits.bulkAdd((s.portraits ?? []).map(portraitDepuisSauvegarde));
    await db.donjons.bulkAdd(s.donjons ?? []);
    await db.setsMurs.bulkAdd(s.setsMurs ?? []);
    await db.notes.bulkAdd(s.notes ?? []);
    await db.vehicules.bulkAdd(s.vehicules ?? []);
    await db.actionsRecit.bulkAdd(s.actionsRecit ?? []);
    await db.songes.bulkAdd(s.songes ?? []);
    await db.images.bulkAdd((s.images ?? []).map(imageDepuisSauvegarde));
    await db.videos.bulkAdd((s.videos ?? []).map(videoDepuisSauvegarde));
    await db.montages.bulkAdd((s.montages ?? []).map(montageDepuisSauvegarde));
    await db.fonds.bulkAdd((s.fonds ?? []).map(fondDepuisSauvegarde));
    await db.mediasNotes.bulkAdd((s.mediasNotes ?? []).map(mediaNoteDepuisSauvegarde));
    await db.voyagesEtoiles.bulkAdd((s.voyagesEtoiles ?? []).map(voyageDepuisSauvegarde));
    await db.combatsVivants.bulkAdd(s.combatsVivants ?? []);
    // Une sauvegarde d'avant la 2.0 ne touche pas aux aventures.
    if (s.aventures) {
      await db.aventures.clear();
      await db.aventures.bulkAdd(s.aventures);
      // Les cartes nées d'une aventure retrouvent leur image dans l'aventure.
      for (const q of s.quetes) {
        const a = s.aventures.find((x) => x.id === q.aventure?.aventureId);
        for (const c of a?.cartes ?? []) {
          const id = q.aventure?.cartes?.[c.id];
          if (id && !(await db.imagesCartes.get(id))) {
            await db.imagesCartes.put({ id, type: c.type, donnees: Uint8Array.from(atob(c.base64), (x) => x.charCodeAt(0)).buffer });
          }
        }
      }
    }
    if (s.bourse) await db.meta.put({ cle: 'bourse', valeur: s.bourse });
    if (s.galaxie) await db.meta.put({ cle: 'galaxie', valeur: s.galaxie });
    // Les données restaurées sont, par définition, déjà sauvegardées à cette date.
    await db.meta.put({ cle: 'derniereSauvegarde', valeur: s.creeLe });
  });
  // 6.13 : les corrections du lexique reviennent avec la sauvegarde ; une sauvegarde plus ancienne les laisse.
  if (s.lexique) ecrireLexique(s.lexique);
}

// ---------------------------------------------------------------- rappel

export async function marquerSauvegarde(db: BaseQuete, maintenant = new Date()): Promise<void> {
  await db.meta.put({ cle: 'derniereSauvegarde', valeur: maintenant.toISOString() });
}

export async function derniereSauvegarde(db: BaseQuete): Promise<Date | undefined> {
  const v = (await db.meta.get('derniereSauvegarde'))?.valeur;
  return typeof v === 'string' ? new Date(v) : undefined;
}

/** Vrai s'il y a quelque chose à protéger et que la dernière sauvegarde a plus de 3 jours. */
export async function sauvegardeConseillee(db: BaseQuete, maintenant = new Date()): Promise<boolean> {
  if ((await db.entrees.count()) === 0) return false;
  const derniere = await derniereSauvegarde(db);
  if (!derniere) return true;
  return maintenant.getTime() - derniere.getTime() > JOURS_AVANT_RAPPEL * 86_400_000;
}

function estObjet(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
