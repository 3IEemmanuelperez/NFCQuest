// Base locale IndexedDB (via Dexie). Chaque version du schéma est numérotée ;
// une nouvelle version = un nouveau bloc this.version(n) avec sa migration testée.
import type { Vehicule } from '../domaine/vehicules';
import Dexie, { type Table } from 'dexie';
import type { Lieu } from '../domaine/lieux';
import type { SortPerso } from '../domaine/sortsPerso';
import type { ObjetPerso } from '../domaine/objetsPerso';
import type { Portrait } from '../domaine/portraits';
import type { Donjon } from '../domaine/donjon';
import type { SetMurs } from '../domaine/setsMurs';
import type { NotePerso } from '../domaine/notes';
import type { ActionRecit } from '../domaine/actionRecit';
import type { Songe } from '../domaine/songe';
import type { ImageFiche } from '../domaine/images';
import type { VideoFiche } from '../domaine/videos';
import type { Montage } from '../domaine/montage';
import type { FondEcran } from '../domaine/fonds';
import type { MediaNote } from '../domaine/mediasNotes';
import type { VoyageEtoile } from '../domaine/voyagesEtoiles';
import type { CombatVivant } from '../domaine/combatVivant';
import type { Pnj } from '../domaine/pnj';
import type { Combat, XpBonus } from '../domaine/combat';
import type { Indice, Objet } from '../domaine/trouvailles';
import type { Fil } from '../domaine/fils';
import type { Heros } from '../domaine/heros';
import type { CreaturePerso, Univers } from '../domaine/univers';
import type { Carte, ImageCarte } from '../domaine/cartes';
import type { PhotoJour } from '../domaine/photos';
import type { Entree, Journee, Quete } from '../domaine/types';
import { normaliserQuete } from './normaliser';
import type { Aventure } from '../domaine/aventure';

export interface Meta {
  cle: string;
  valeur: unknown;
}

export class BaseQuete extends Dexie {
  declare quetes: Table<Quete, string>;
  declare journees: Table<Journee, string>;
  declare entrees: Table<Entree, string>;
  declare meta: Table<Meta, string>;
  declare lieux: Table<Lieu, string>;
  declare vehicules: Table<Vehicule, string>;
  declare pnjs: Table<Pnj, string>;
  declare combats: Table<Combat, string>;
  declare xpBonus: Table<XpBonus, string>;
  declare objets: Table<Objet, string>;
  declare indices: Table<Indice, string>;
  declare fils: Table<Fil, string>;
  declare heros: Table<Heros, string>;
  declare univers: Table<Univers, string>;
  declare creatures: Table<CreaturePerso, string>;
  declare cartes: Table<Carte, string>;
  declare donjons: Table<Donjon, string>;
  declare songes: Table<Songe, string>;
  declare images: Table<ImageFiche, string>;
  declare videos: Table<VideoFiche, string>;
  declare montages: Table<Montage, string>;
  declare fonds: Table<FondEcran, string>;
  declare mediasNotes: Table<MediaNote, string>;
  declare voyagesEtoiles: Table<VoyageEtoile, string>;
  declare combatsVivants: Table<CombatVivant, string>;
  declare imagesCartes: Table<ImageCarte, string>;
  declare photos: Table<PhotoJour, string>;
  declare aventures: Table<Aventure, string>;
  declare sorts: Table<SortPerso, string>;
  declare objetsMagiques: Table<ObjetPerso, string>;
  declare setsMurs: Table<SetMurs, string>;
  declare notes: Table<NotePerso, string>;
  declare actionsRecit: Table<ActionRecit, string>;
  declare portraits: Table<Portrait, string>;

  constructor(nom = 'nfcquest') {
    super(nom);
    this.version(1).stores({
      quetes: 'id, statut',
      journees: 'id, queteId, [queteId+numero]',
      entrees: 'id, queteId, journeeId, creeLe',
      meta: 'cle',
    });
    // V1 : chaque quête reçoit une saison et un climat ; les journées gagnent
    // une météo facultative (pas d'index nouveau, donc rien à déclarer).
    this.version(2)
      .stores({})
      .upgrade((tx) =>
        tx
          .table<Quete, string>('quetes')
          .toCollection()
          .modify((q) => {
            normaliserQuete(q);
          }),
      );
    // V1 (Lieu) : le carnet des lieux visités, commun à toutes les quêtes.
    this.version(3).stores({ lieux: 'id' });
    // V1 (Rencontre) : le carnet des PNJ, commun à toutes les quêtes.
    this.version(4).stores({ pnjs: 'id, lieuId' });
    // V1 (Combat) : le journal des combats et les XP bonus.
    this.version(5).stores({ combats: 'id, queteId, entreeId', xpBonus: 'id' });
    // V1 (Trouvaille) : inventaire et indices (la bourse vit dans meta).
    this.version(6).stores({ objets: 'id, nom', indices: 'id, filId' });
    // V1 (Fil) : les fils narratifs, qui survivent aux quêtes.
    this.version(7).stores({ fils: 'id, statut' });
    // V1 (Compagnie) : les fiches de personnage, communes à toutes les quêtes.
    this.version(8).stores({ heros: 'id' });
    // V1 (Bestiaire perso) : les univers du joueur et ses créatures.
    this.version(9).stores({ univers: 'id', creatures: 'id, universId' });
    // 1.2 (cartes du monde) : les cartes, et leurs images à part (hors sauvegarde).
    this.version(10).stores({ cartes: 'id, universId', imagesCartes: 'id' });
    // 1.3 (photo du jour) : une photo par journée, clé = id de la journée.
    this.version(11).stores({ photos: 'journeeId' });
    // 2.0 (Aventures) : les aventures écrites ou reçues.
    this.version(12).stores({ aventures: 'id' });
    // 2.5 (sorts perso) : les sorts du joueur, rangés dans ses univers.
    this.version(13).stores({ sorts: 'id, universId' });
    // 2.6 (portraits) : la photo carrée d'une créature, clé = id de la créature.
    this.version(14).stores({ portraits: 'creatureId' });
    // 3.0 (le Donjon) : les donjons en fil de fer et la partie en cours dans chacun.
    this.version(15).stores({ donjons: 'id, lieuId' });
    // V3.4 (Songe) : les réglages de l'économiseur d'écran.
    this.version(16).stores({ songes: 'id' });
    // V4.0 (Questadex) : les photos des héros, PNJ, lieux, objets, haltes, donjons, aventures et quêtes.
    this.version(17).stores({ images: 'id, famille' });
    // 5.5 (objets magiques par univers) : les objets magiques des livres ajoutés.
    this.version(18).stores({ objetsMagiques: 'id, universId' });
    // 6.8 (sets de murs) : les murs, sols et plafonds dessinés par le joueur pour le Donjon.
    this.version(19).stores({ setsMurs: 'id' });
    // 6.11 (notes personnelles) : une note par fiche de créature, de sort ou d'objet magique.
    this.version(20).stores({ notes: 'id, famille' });
    // 6.19 (l'Action) : les morceaux de récit joués en étapes, une par entrée du journal.
    this.version(21).stores({ actionsRecit: 'id, queteId' });
    // 6.31 (les vidéos) : une courte vidéo par fiche, qui anime son cadre.
    this.version(22).stores({ videos: 'id, famille' });
    // 6.32 (le banc de montage) : les montages de photos et de vidéos.
    this.version(23).stores({ montages: 'id' });
    // 6.36 (les fonds d'écran) : une photo par écran essentiel.
    this.version(24).stores({ fonds: 'id' });
    // 6.38 (l'album des notes) : les photos et vidéos ajoutées aux notes.
    this.version(25).stores({ mediasNotes: 'id, noteId' });
    // 6.42 (les voyages étoilés) : les trajets gardés avec leur paysage.
    this.version(26).stores({ voyagesEtoiles: 'id, cle' });
    // 6.53 (les combats vivants) : les combats joués pas à pas, avec leurs séquences et leurs photos.
    this.version(27).stores({ combatsVivants: 'id' });
    // 6.69 (le Garage) : les véhicules qu'on crée.
    this.version(28).stores({ vehicules: 'id' });
  }
}

/** La base de l'app (les tests créent leurs propres bases). */
export const base = new BaseQuete();

/**
 * 5.5.2 : Safari (iPhone, iPad) perd parfois sa connexion à la base quand l'app dort en arrière-plan.
 * La lecture suivante échoue alors (« Attempt to get records from database without an in-progress transaction »,
 * « Connection to Indexed Database server lost »…). Les données ne sont pas touchées : il suffit de rouvrir.
 */
export function connexionPerdue(e: unknown, profondeur = 0): boolean {
  if (!e || typeof e !== 'object' || profondeur > 3) return false;
  const x = e as { name?: string; message?: string; inner?: unknown };
  const m = `${x.name ?? ''} ${x.message ?? ''}`;
  if (/in-progress transaction|Indexed Database server lost|connection is closing|DatabaseClosedError/i.test(m)) return true;
  return connexionPerdue(x.inner, profondeur + 1);
}

/** Ferme puis rouvre la base : la connexion repart neuve, les lectures suivantes passent. */
export async function reouvrirBase(db: BaseQuete = base): Promise<void> {
  db.close({ disableAutoOpen: false });
  await db.open();
}
