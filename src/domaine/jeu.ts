// Service de jeu : applique les décisions de la machine à états à la base locale.
// Règle d'or : un tap enregistre son jalon AVANT que l'écran ne s'affiche.
import type { VehiculeDuTrajet } from './vehicules';
import { reglages } from './reglages';
import { NOMS_BADGES, type BadgeId } from '../badges';
import type { BaseQuete } from '../donnees/base';
import type { Hasard } from './hasard';
import { decider, type Action, type EtatGlobal } from './machine';
import { saisonDuJour, saisonReelle, tirerMeteo, type Climat, type Meteo, type Saison } from './meteo';
import {
  allureEffective,
  HEURE_AUBE,
  marcheForcee,
  dureeFloue,
  dureeTotale,
  marcher,
  momentDeLHeure,
  resteKm,
  nomAllure,
  nomMoyen,
  nomTerrain,
  terrainImpose,
  peutEtreEnneige,
  type Trajet,
} from './voyage';
import { cleNom, nomTypeLieu, type AspectPlanete, type Lieu, type MondePlanete, type TypeLieu } from './lieux';
import type { TailleIle } from './navigation';
import {
  formatXp,
  libelleAdversaires,
  nomIssue,
  progression,
  xpCalcules,
  type Combat,
  type GroupeAdversaires,
  type Issue,
  type Progression,
} from './combat';
import type { BilanCombat, Chronique } from './chronique';
import {
  ajouterPieces,
  BOURSE_VIDE,
  libelleTrouvaille,
  type Bourse,
  type Objet,
  type Trouvaille,
} from './trouvailles';
import {
  horlogePleine,
  nomNature,
  nomSorteEvolution,
  type Fil,
  type NatureFil,
  type SorteEvolution,
} from './fils';
import { descriptionPnj, nomAttitude, type Attitude, type ContexteRencontre, type Pnj } from './pnj';
import {
  climatDe,
  NOMS_ISSUES,
  NOMS_MODES,
  type Entree,
  type Id,
  type IssueQuete,
  type Journee,
  type Mode,
  type Moment,
  type Quete, estOuverte, type NatureLien, type Trace, type Ambiance } from './types';
import { dansToutes, t, tp } from '../i18n';

export const DELAI_DOUBLON_MS = 10_000;

export interface EtatJeu {
  etat: EtatGlobal;
  quete?: Quete;
  journee?: Journee;
}

export interface ResultatTap {
  action: Action;
  /** Entrée de journal créée par le tap, s'il en a créé une. */
  entreeId?: Id;
  /** Vrai si le même badge a déjà été touché il y a moins de 10 secondes. */
  doublon: boolean;
  /** Badge Route : départ (on se met en route) ou halte (on était déjà en route). */
  etape?: 'depart' | 'halte';
  /** Badge Lieu : arrivée quelque part, ou on y est déjà. */
  etapeLieu?: 'arrivee' | 'present';
}

interface DernierTap {
  badge: BadgeId;
  at: number;
  resultat: ResultatTap;
}

// ---------------------------------------------------------------- lecture

export async function lireEtat(db: BaseQuete): Promise<EtatJeu> {
  const quete = await db.quetes.where('statut').equals('active').first();
  if (!quete) return { etat: 'E0' };
  const journee = await db.journees
    .where('[queteId+numero]')
    .equals([quete.id, quete.jourCourant])
    .first();
  return journee?.ouverte ? { etat: 'E2', quete, journee } : { etat: 'E1', quete, journee };
}

/** Toutes les entrées, de la plus récente à la plus ancienne. */
export function toutesLesEntrees(db: BaseQuete): Promise<Entree[]> {
  return db.entrees.orderBy('creeLe').reverse().toArray();
}

export async function dernieresEntrees(db: BaseQuete, queteId: Id, n = 3): Promise<Entree[]> {
  const entrees = await db.entrees.where('queteId').equals(queteId).sortBy('creeLe');
  return entrees.slice(-n).reverse();
}

/** Les entrées de la veille, pour le résumé « Précédemment… » de l'Aube. */
export async function precedemment(db: BaseQuete): Promise<Entree[]> {
  const { quete } = await lireEtat(db);
  if (!quete || quete.jourCourant < 2) return [];
  const veille = await db.journees
    .where('[queteId+numero]')
    .equals([quete.id, quete.jourCourant - 1])
    .first();
  if (!veille) return [];
  return db.entrees.where('journeeId').equals(veille.id).sortBy('creeLe');
}

export async function derniereQueteClose(db: BaseQuete): Promise<Quete | undefined> {
  const closes = await db.quetes.filter((q) => !estOuverte(q)).toArray();
  return closes.sort((a, b) => (a.fin ?? '').localeCompare(b.fin ?? '')).at(-1);
}

// ---------------------------------------------------------------- le tap

export async function traiterTap(
  db: BaseQuete,
  badge: BadgeId,
  maintenant = new Date(),
  h: Hasard = Math.random,
): Promise<ResultatTap> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.meta, db.lieux, db.pnjs], async () => {
    const dernier = (await db.meta.get('dernierTap'))?.valeur as DernierTap | undefined;
    if (dernier && dernier.badge === badge && maintenant.getTime() - dernier.at < DELAI_DOUBLON_MS) {
      return { ...dernier.resultat, doublon: true };
    }

    const { etat, quete, journee } = await lireEtat(db);
    const action = decider(etat, badge);
    let entreeId: Id | undefined;
    // Route touchée alors qu'on marche déjà vers une destination : c'est une halte.
    const etape =
      badge === 'route' && action.type === 'jalon'
        ? journee?.mode === 'en-route' && quete?.trajet && resteKm(quete.trajet) > 0
          ? ('halte' as const)
          : ('depart' as const)
        : undefined;
    const etapeLieu =
      badge === 'lieu' && action.type === 'jalon'
        ? journee?.mode === 'sur-place' && journee.lieuId
          ? ('present' as const)
          : ('arrivee' as const)
        : undefined;

    // Aube avec d'autres quêtes en pause : on demande d'abord laquelle vivre aujourd'hui.
    const autresEnPause =
      (action.type === 'ouvrir-journee' || (action.type === 'declarer-quete' && badge === 'aube')) &&
      (await db.quetes.where('statut').equals('pause').count()) > 0;
    if (!autresEnPause) switch (action.type) {
      case 'ouvrir-journee':
        entreeId = await ouvrirJourneeInterne(db, maintenant, h);
        break;
      case 'fermer-journee':
        entreeId = await fermerJourneeInterne(db, maintenant);
        break;
      case 'jalon':
        entreeId = await jalonInterne(db, action.badge, maintenant, action.mode);
        if (badge === 'lieu' && journee?.mode === 'sur-place' && journee.lieuId) {
          const lieu = await db.lieux.get(journee.lieuId);
          if (lieu) await db.entrees.update(entreeId, { resume: t('jeu.toujoursA', { nom: lieu.nom }) });
        }
        break;
      case 'declarer-quete':
      case 'proposer-quete':
      case 'proposer-journee':
        // Aucun tap n'est perdu : le badge attend, il sera rejoué juste après.
        await db.meta.put({ cle: 'enAttente', valeur: badge });
        break;
    }

    const resultat: ResultatTap = {
      action: autresEnPause ? { type: 'choisir-matin' } : action,
      doublon: false,
      ...(entreeId ? { entreeId } : {}),
      ...(etape ? { etape } : {}),
      ...(etapeLieu ? { etapeLieu } : {}),
    };
    const souvenir: DernierTap = { badge, at: maintenant.getTime(), resultat };
    await db.meta.put({ cle: 'dernierTap', valeur: souvenir });
    return resultat;
  });
}

// ---------------------------------------------------------------- actions du joueur

export interface ResultatOuverture {
  /** L'entrée de l'Aube. */
  entreeId: Id;
  /** L'entrée du badge mis en attente puis rejoué, s'il y en avait un. */
  rejoueeId?: Id;
}

export interface OptionsQuete {
  saison?: Saison;
  climat?: Climat;
  hasard?: Hasard;
  lien?: { queteId: Id; nature: NatureLien };
  herosIds?: string[];
  /** 6.52 : médiéval fantastique (par défaut) ou urbain. */
  ambiance?: Ambiance;
}

export async function declarerQuete(
  db: BaseQuete,
  titre: string,
  objectif = '',
  maintenant = new Date(),
  options: OptionsQuete = {},
): Promise<ResultatOuverture> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.meta, db.heros], async () => {
    const avant = await lireEtat(db);
    if (avant.etat === 'E2') throw new Error(t('jeu.closDabord'));
    // Une quête en cours (journée fermée) passe en pause : on y reviendra.
    if (avant.quete) await db.quetes.update(avant.quete.id, { statut: 'pause' });
    const titreNet = titre.trim() || t('jeu.queteSansNom');
    const quete: Quete = {
      id: nouvelId(),
      titre: titreNet,
      objectif: objectif.trim(),
      statut: 'active',
      debut: maintenant.toISOString(),
      jourCourant: 0,
      saison: options.saison ?? saisonReelle(maintenant),
      climat: options.climat ?? 'tempere',
      ...(options.lien ? { lien: options.lien } : {}),
      ...(options.herosIds ? { herosIds: options.herosIds } : {}),
      ...(options.ambiance === 'urbain' ? { ambiance: 'urbain' as const } : {}),
    };
    await db.quetes.add(quete);
    // Un héros ne vit qu'une quête à la fois : ceux qui partent quittent les autres.
    if (options.herosIds) await retirerDesAutres(db, quete.id, options.herosIds);
    const entreeId = await ouvrirJourneeInterne(
      db,
      maintenant,
      options.hasard ?? Math.random,
      t('jeu.debutQuete', { titre: titreNet }),
    );
    const rejoueeId = await rejouerAttente(db, maintenant);
    return rejoueeId ? { entreeId, rejoueeId } : { entreeId };
  });
}

export async function ouvrirJournee(
  db: BaseQuete,
  maintenant = new Date(),
  h: Hasard = Math.random,
): Promise<ResultatOuverture> {
  return db.transaction('rw', db.quetes, db.journees, db.entrees, db.meta, async () => {
    if ((await lireEtat(db)).etat !== 'E1') throw new Error(t('jeu.aucuneJourneeAOuvrir'));
    const entreeId = await ouvrirJourneeInterne(db, maintenant, h);
    const rejoueeId = await rejouerAttente(db, maintenant);
    return rejoueeId ? { entreeId, rejoueeId } : { entreeId };
  });
}

/** Clôt la quête (et la journée si elle est encore ouverte). Retour en E0. */
export async function cloreQuete(db: BaseQuete, issue: IssueQuete, maintenant = new Date()): Promise<Id> {
  return db.transaction('rw', db.quetes, db.journees, db.entrees, db.meta, async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete) throw new Error(t('jeu.aucuneQuete'));
    if (journee?.ouverte) await fermerJourneeInterne(db, maintenant);
    // Une milliseconde après la fin de journée, pour garder l'ordre du journal.
    const fin = new Date(maintenant.getTime() + 1).toISOString();
    const entreeId = await ajouterEntree(db, {
      queteId: quete.id,
      ...(journee ? { journeeId: journee.id } : {}),
      badge: 'crepuscule',
      contexte: { jour: quete.jourCourant, moment: 'soir', mode: journee?.mode ?? 'indetermine' },
      resume: t('jeu.queteClose', { issue: NOMS_ISSUES[issue] }),
      creeLe: fin,
    });
    await db.quetes.update(quete.id, { statut: issue, fin });
    await db.meta.delete('enAttente');
    return entreeId;
  });
}

// ---------------------------------------------------------------- plusieurs quêtes (0.19)

/** Les quêtes ouvertes : la quête suivie d'abord, puis celles en pause (la plus récente d'abord). */
export async function quetesOuvertes(db: BaseQuete): Promise<Quete[]> {
  const q = await db.quetes.filter(estOuverte).toArray();
  return q.sort((a, b) => Number(b.statut === 'active') - Number(a.statut === 'active') || b.debut.localeCompare(a.debut));
}

export async function toutesLesQuetes(db: BaseQuete): Promise<Quete[]> {
  return (await db.quetes.toArray()).sort((a, b) => a.debut.localeCompare(b.debut));
}

/** Mettre la quête suivie en pause (au Crépuscule, journée fermée) : demain, l'Aube proposera le choix. */
export async function mettreEnPause(db: BaseQuete): Promise<void> {
  await db.transaction('rw', db.quetes, db.journees, async () => {
    const { etat, quete } = await lireEtat(db);
    if (!quete) return;
    if (etat === 'E2') throw new Error(t('jeu.closDabord'));
    await db.quetes.update(quete.id, { statut: 'pause' });
  });
}

/** Suivre une autre quête : la quête suivie passe en pause. Jamais au milieu d'une journée. */
export async function reprendreQuete(db: BaseQuete, queteId: Id): Promise<void> {
  await db.transaction('rw', db.quetes, db.journees, async () => {
    const { etat, quete } = await lireEtat(db);
    if (etat === 'E2') throw new Error(t('jeu.closDabord'));
    const cible = await db.quetes.get(queteId);
    if (!cible || cible.statut !== 'pause') throw new Error(t('jeu.pasEnPause'));
    if (quete) await db.quetes.update(quete.id, { statut: 'pause' });
    await db.quetes.update(queteId, { statut: 'active' });
  });
}

/** La quête à reprendre en priorité après une clôture : celle d'où elle venait, sinon la dernière en pause. */
export async function queteAReprendre(db: BaseQuete, close: Quete): Promise<Quete | undefined> {
  const pauses = (await quetesOuvertes(db)).filter((q) => q.statut === 'pause');
  return pauses.find((q) => q.id === close.lien?.queteId) ?? pauses[0];
}

/** Qui accompagne la quête : ces héros la rejoignent, et quittent toute autre quête ouverte. */
export async function assignerHeros(db: BaseQuete, queteId: Id, herosIds: string[]): Promise<void> {
  await db.transaction('rw', db.quetes, db.heros, async () => {
    await db.quetes.update(queteId, { herosIds });
    await retirerDesAutres(db, queteId, herosIds);
  });
}

async function retirerDesAutres(db: BaseQuete, queteId: Id, herosIds: string[]) {
  for (const q of await db.quetes.filter(estOuverte).toArray()) {
    if (q.id === queteId) continue;
    // Une ancienne quête sans liste est la Compagnie entière : on la fige d'abord, puis on retire.
    const avant = q.herosIds ?? (await db.heros.toArray()).filter((h) => h.actif && !h.antagoniste).map((h) => h.id);
    const apres = avant.filter((id) => !herosIds.includes(id));
    if (apres.length !== avant.length || !q.herosIds) await db.quetes.update(q.id, { herosIds: apres });
  }
}

/** Note un fait hors de toute quête (badge de fait touché en E0). */
export async function noterHorsQuete(db: BaseQuete, badge: BadgeId, maintenant = new Date()): Promise<Id> {
  return db.transaction('rw', db.entrees, db.meta, async () => {
    await db.meta.delete('enAttente');
    return ajouterEntree(db, {
      badge,
      contexte: { jour: 0, moment: momentReel(maintenant), mode: 'indetermine' },
      resume: t('jeu.horsQuete', { badge: NOMS_BADGES[badge] }),
      creeLe: maintenant.toISOString(),
    });
  });
}

export async function annulerAttente(db: BaseQuete): Promise<void> {
  await db.meta.delete('enAttente');
}

/** Ajoute ou modifie le texte du joueur : toujours la même entrée, jamais une nouvelle. */
export async function completerEntree(db: BaseQuete, id: Id, texte: string): Promise<void> {
  const net = texte.trim();
  await db.entrees.where('id').equals(id).modify((e) => {
    if (net) e.texteJoueur = net;
    else delete e.texteJoueur;
  });
}

/** Le joueur fixe lui-même la météo du jour, ou garde une proposition. */
export async function changerMeteo(db: BaseQuete, meteo: Meteo): Promise<void> {
  const { journee } = await lireEtat(db);
  if (!journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
  await db.journees.update(journee.id, { meteo });
}

// ---------------------------------------------------------------- voyage (badge Route)

export interface ChoixTrajet {
  destination: string;
  distanceKm: number;
  terrain: Trajet['terrain'];
  allure: Trajet['allure'];
  eau: boolean;
  moyen: NonNullable<Trajet['moyen']>;
  /** 6.10 : le terrain est enneigé. */
  enneige?: boolean;
  /** 6.69 : le véhicule du Garage. */
  vehicule?: VehiculeDuTrajet;
  /** 6.101 : la durée réelle du voyage, en minutes (le voyage en temps réel). */
  dureeReelleMin?: number;
}

/** Départ : fixe (ou reprend) le trajet et décrit le départ dans l'entrée de journal. */
export async function partir(db: BaseQuete, entreeId: Id, choix: ChoixTrajet): Promise<Trajet> {
  return db.transaction('rw', db.quetes, db.journees, db.entrees, async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete || !journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
    const destination = choix.destination.trim() || t('jeu.destinationInconnue');
    const ancien = quete.trajet;
    const memeVoyage = ancien && ancien.destination === destination;
    const trajet: Trajet = {
      destination,
      distanceKm: Math.max(0, choix.distanceKm),
      parcouruKm: memeVoyage ? ancien.parcouruKm : 0,
      terrain: terrainImpose(choix.moyen) ?? choix.terrain,
      allure: choix.allure,
      eau: choix.eau || choix.moyen === 'bateau',
      depuisJour: memeVoyage ? ancien.depuisJour : journee.numero,
      moyen: choix.moyen,
      ...(choix.enneige && peutEtreEnneige(terrainImpose(choix.moyen) ?? choix.terrain) ? { enneige: true } : {}),
      ...(choix.vehicule ? { vehicule: choix.vehicule } : {}),
      // 6.101 : un voyage repris garde son horloge réelle, sauf si l'on en donne une nouvelle durée.
      ...(choix.dureeReelleMin && choix.dureeReelleMin > 0
        ? { reel: memeVoyage && ancien.reel && ancien.reel.dureeMin === choix.dureeReelleMin ? ancien.reel : { debut: Date.now(), dureeMin: Math.round(choix.dureeReelleMin) } }
        : {}),
    };
    await db.quetes.update(quete.id, { trajet, dernierTerrain: trajet.terrain });
    await db.journees.where('id').equals(journee.id).modify((j) => {
      j.mode = 'en-route';
      delete j.lieuId; // on quitte le lieu
    });
    const allure = nomAllure(allureEffective(trajet.allure, trajet.terrain, trajet.moyen, trajet.enneige));
    const duree = memeVoyage
      ? dureeFloue(trajet.distanceKm - trajet.parcouruKm, trajet.moyen)
      : dureeTotale(trajet.distanceKm, trajet.moyen);
    await db.entrees.update(entreeId, {
      resume: t(memeVoyage ? 'jeu.routeReprise' : 'jeu.routeDepart', { destination, moyen: trajet.vehicule ? t('vehicule.aBord', { nom: trajet.vehicule.nom }) : nomMoyen(trajet.moyen ?? 'pied'), terrain: nomTerrain(trajet.terrain), allure, duree }),
    });
    return trajet;
  });
}

export interface ResultatHalte {
  heures: number;
  km: number;
  reste: number;
  arrive: boolean;
  heure: number;
  /** DD des jets de marche forcée à faire (vide si moins de 8 h de marche). */
  marcheForcee: number[];
  trajet: Trajet;
}

/** Halte : le temps et la distance avancent, le moment de la journée suit. */
export async function faireHalte(db: BaseQuete, entreeId: Id, heures: number, avecMarcheForcee = reglages().marcheForcee): Promise<ResultatHalte> {
  return db.transaction('rw', db.quetes, db.journees, db.entrees, async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete?.trajet || !journee?.ouverte) throw new Error(t('jeu.aucunVoyage'));
    const avant = journee.heuresMarche ?? 0;
    const heure = (journee.heure ?? HEURE_AUBE) + heures;
    const moment = momentDeLHeure(heure);
    const m = marcher(quete.trajet, heures);
    await db.quetes.update(quete.id, { trajet: m.trajet });
    await db.journees.update(journee.id, { heure, heuresMarche: avant + heures, moment });
    const resume = m.arrive
      ? t('jeu.halteArrivee', { h: heures, destination: m.trajet.destination })
      : t('jeu.halte', { h: heures, reste: dureeFloue(m.reste, m.trajet.moyen), destination: m.trajet.destination });
    await db.entrees.where('id').equals(entreeId).modify((e) => {
      e.resume = resume;
      e.contexte.moment = moment;
    });
    return {
      heures,
      km: m.km,
      reste: m.reste,
      arrive: m.arrive,
      heure,
      // 5.8 : la marche forcée se règle (Réglages, Voyage).
      marcheForcee: avecMarcheForcee ? marcheForcee(avant, heures, quete.trajet.moyen, quete.trajet.terrain) : [],
      trajet: m.trajet,
    };
  });
}

// ---------------------------------------------------------------- lieux (badge Lieu)

export interface NouveauLieu {
  nom: string;
  type: TypeLieu;
  eau: boolean;
  climat?: Climat;
  /** 6.60 : la taille d'une île. */
  taille?: TailleIle;
  /** 6.66 : le lieu peut s'acheter. */
  achetable?: boolean;
  /** 6.68 : l'aspect d'une planète. */
  planete?: AspectPlanete;
  monde?: MondePlanete;
}

/** Les lieux du carnet, le plus récemment visité en premier. */
export async function listerLieux(db: BaseQuete): Promise<Lieu[]> {
  const lieux = await db.lieux.toArray();
  const derniere = (l: Lieu) => l.visites.at(-1)?.le ?? l.creeLe;
  return lieux.sort((a, b) => derniere(b).localeCompare(derniere(a)));
}

/**
 * 6.65 : préparer un lieu à l'avance, depuis le Carnet de lieux, sans y être allé.
 * Il attend, jamais visité, dans les destinations de la route ; un nom déjà connu (aux accents près) le désigne.
 */
export async function preparerLieu(db: BaseQuete, nouveau: NouveauLieu, maintenant = new Date()): Promise<Lieu> {
  const nom = nouveau.nom.trim();
  if (!nom) throw new Error(t('lieu.donneNom'));
  const cle = cleNom(nom);
  const deja = (await db.lieux.toArray()).find((l) => cleNom(l.nom) === cle);
  if (deja) return deja;
  const lieu: Lieu = {
    id: crypto.randomUUID(),
    nom,
    type: nouveau.type,
    eau: nouveau.eau,
    ...(nouveau.climat ? { climat: nouveau.climat } : {}),
    ...(nouveau.type === 'ile' ? { taille: nouveau.taille ?? 'moyenne' } : {}),
    ...(nouveau.achetable ? { achetable: true } : {}),
    ...(nouveau.type === 'planete' ? { planete: nouveau.planete ?? 'tellurique', ...(nouveau.monde ? { monde: nouveau.monde } : {}) } : {}),
    visites: [],
    creeLe: maintenant.toISOString(),
  };
  await db.lieux.add(lieu);
  return lieu;
}

/** 6.65 : les lieux proposés comme destination (ceux dont le nom contient ce qu'on tape), hors celui qu'on quitte. */
export function destinationsProposees(lieux: Lieu[], saisie: string, ici?: Id, max = 8): Lieu[] {
  const cle = cleNom(saisie);
  return lieux.filter((l) => l.id !== ici && (!cle || cleNom(l.nom).includes(cle)) && cleNom(l.nom) !== cle).slice(0, max);
}

export async function lieuActuel(db: BaseQuete): Promise<Lieu | undefined> {
  const { journee } = await lireEtat(db);
  return journee?.lieuId ? db.lieux.get(journee.lieuId) : undefined;
}

/**
 * Arrivée dans un lieu (connu ou nouveau). Si c'est la destination du voyage,
 * le voyage se termine ; sinon c'est une étape et le voyage reprendra.
 */
export async function arriver(
  db: BaseQuete,
  entreeId: Id,
  choix: { lieuId: Id } | { nouveau: NouveauLieu },
  finDuVoyage: boolean,
  maintenant = new Date(),
): Promise<Lieu> {
  const lieu = await db.transaction('rw', db.quetes, db.journees, db.entrees, db.lieux, async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete || !journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));

    let lieu: Lieu | undefined;
    let cree = false;
    if ('lieuId' in choix) {
      lieu = await db.lieux.get(choix.lieuId);
    } else {
      const cle = cleNom(choix.nouveau.nom);
      // Un nom déjà connu (aux accents près) désigne le même lieu : pas de doublon.
      lieu = cle ? (await db.lieux.toArray()).find((l) => cleNom(l.nom) === cle) : undefined;
      if (!lieu) {
        cree = true;
        lieu = {
          id: crypto.randomUUID(),
          nom: choix.nouveau.nom.trim() || t('jeu.lieuSansNom'),
          type: choix.nouveau.type,
          eau: choix.nouveau.eau,
          ...(choix.nouveau.climat ? { climat: choix.nouveau.climat } : {}),
          ...(choix.nouveau.type === 'ile' ? { taille: choix.nouveau.taille ?? 'moyenne' } : {}),
          ...(choix.nouveau.achetable ? { achetable: true } : {}),
          ...(choix.nouveau.type === 'planete' ? { planete: choix.nouveau.planete ?? 'tellurique', ...(choix.nouveau.monde ? { monde: choix.nouveau.monde } : {}) } : {}),
          visites: [],
          creeLe: maintenant.toISOString(),
        };
      }
    }
    if (!lieu) throw new Error(t('jeu.lieuIntrouvable'));

    const dejaVenu = lieu.visites.length > 0;
    const memeJour = lieu.visites.some((v) => v.queteId === quete.id && v.jour === journee.numero);
    if (!memeJour) lieu.visites.push({ queteId: quete.id, jour: journee.numero, le: maintenant.toISOString() });
    await db.lieux.put(lieu);
    await tracer(db, entreeId, { sorte: 'lieu', id: lieu.id, cree, ...(memeJour ? {} : { le: maintenant.toISOString() }) });

    await db.journees.update(journee.id, { mode: 'sur-place', lieuId: lieu.id });
    const trajet = quete.trajet;
    await db.quetes.where('id').equals(quete.id).modify((q) => {
      q.climatActuel = lieu.climat ?? q.climat;
      if (finDuVoyage) delete q.trajet;
    });

    const quoi = `${lieu.nom} (${nomTypeLieu(lieu.type)})`;
    const resume =
      finDuVoyage && trajet
        ? t('jeu.lieuArrivee', { quoi })
        : trajet
          ? t('jeu.lieuEtape', { quoi, destination: trajet.destination })
          : dejaVenu
            ? t('jeu.lieuRetour', { quoi })
            : t('jeu.lieu', { quoi });
    await db.entrees.update(entreeId, { resume });
    return lieu;
  });
  // Aventure : un lieu préparé se révèle, et peut ouvrir la suite.
  if (lieu.prepare) await (await import('./aventure')).surEvenement(db, { sorte: 'lieu', id: lieu.prepare }, maintenant);
  return lieu;
}

/** Sur place, le temps passe : l'heure et le moment avancent (pas les heures de marche). */
export async function laisserPasserTemps(db: BaseQuete, heures: number): Promise<number> {
  const { journee } = await lireEtat(db);
  if (!journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
  const heure = (journee.heure ?? HEURE_AUBE) + heures;
  await db.journees.update(journee.id, { heure, moment: momentDeLHeure(heure) });
  return heure;
}

export async function modifierLieu(db: BaseQuete, id: Id, modif: Partial<Omit<Lieu, 'id'>>): Promise<void> {
  await db.lieux.where('id').equals(id).modify((l) => {
    Object.assign(l, modif);
    if (modif.climat === undefined && 'climat' in modif) delete l.climat;
    if (modif.notes !== undefined && !modif.notes.trim()) delete l.notes;
    if (modif.taille === undefined && 'taille' in modif) delete l.taille;
    if ('achetable' in modif && !modif.achetable) delete l.achetable;
    if ('planete' in modif && !modif.planete) delete l.planete;
    if ('monde' in modif && !modif.monde) delete l.monde;
  });
}

/** 6.66 : la Compagnie achète un lieu achetable ; il est à elle, il n'est plus à vendre. */
export async function acheterLieu(db: BaseQuete, id: Id): Promise<void> {
  await db.lieux.where('id').equals(id).modify((l) => {
    if (!l.achetable) return;
    l.proprietaire = 'compagnie';
    delete l.achetable;
  });
}

// ---------------------------------------------------------------- PNJ (badge Rencontre)

/** Où se passe la rencontre : le type du lieu, ou le terrain du voyage. */
export async function contexteRencontre(db: BaseQuete): Promise<ContexteRencontre & { lieu?: Lieu }> {
  const { quete, journee } = await lireEtat(db);
  const lieu = journee?.lieuId ? await db.lieux.get(journee.lieuId) : undefined;
  if (lieu) return { typeLieu: lieu.type, lieu };
  if (quete?.trajet && journee?.mode === 'en-route') return { terrain: quete.trajet.terrain };
  return {};
}

/** Les PNJ du carnet, le plus récemment rencontré en premier. */
export async function listerPnjs(db: BaseQuete): Promise<Pnj[]> {
  const pnjs = await db.pnjs.toArray();
  const derniere = (p: Pnj) => p.rencontres.at(-1)?.le ?? p.creeLe;
  return pnjs.sort((a, b) => derniere(b).localeCompare(derniere(a)));
}

export type NouveauPnj = Omit<Pnj, 'id' | 'rencontres' | 'creeLe' | 'lieuId'>;

function resumeRencontre(p: Pnj, retour: boolean): string {
  const qui = descriptionPnj(p);
  const attitude = p.attitude ? t('jeu.attitude', { attitude: nomAttitude(p.attitude) }) : '';
  return t('jeu.rencontre', { qui: `${retour ? t('jeu.retrouvailles') : ''}${p.nom}${qui ? ` (${qui})` : ''}${attitude}` });
}

/** Note la rencontre d'un PNJ connu ou nouveau ; un nouveau PNJ rencontré dans un lieu y habite. */
export async function rencontrer(
  db: BaseQuete,
  entreeId: Id,
  choix: { pnjId: Id } | { nouveau: NouveauPnj },
  maintenant = new Date(),
): Promise<Pnj> {
  const rencontre = await db.transaction('rw', db.quetes, db.journees, db.entrees, db.pnjs, async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete || !journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
    let pnj: Pnj | undefined;
    let retour = false;
    let cree = false;
    if ('pnjId' in choix) {
      pnj = await db.pnjs.get(choix.pnjId);
      retour = true;
    } else {
      const cle = cleNom(choix.nouveau.nom);
      pnj = cle ? (await db.pnjs.toArray()).find((p) => cleNom(p.nom) === cle) : undefined;
      retour = !!pnj;
      if (!pnj) {
        cree = true;
        const nom = choix.nouveau.nom.trim() || t('jeu.inconnu');
        pnj = {
          ...Object.fromEntries(Object.entries(choix.nouveau).filter(([, v]) => v !== undefined && v !== '')),
          nom,
          id: crypto.randomUUID(),
          rencontres: [],
          creeLe: maintenant.toISOString(),
          ...(journee.lieuId ? { lieuId: journee.lieuId } : {}),
        } as Pnj;
      }
    }
    if (!pnj) throw new Error(t('jeu.pnjIntrouvable'));
    pnj.rencontres.push({
      queteId: quete.id,
      jour: journee.numero,
      le: maintenant.toISOString(),
      ...(journee.lieuId ? { lieuId: journee.lieuId } : {}),
    });
    await db.pnjs.put(pnj);
    await db.entrees.update(entreeId, { resume: resumeRencontre(pnj, retour) });
    await tracer(db, entreeId, { sorte: 'pnj', id: pnj.id, cree, le: maintenant.toISOString() });
    return pnj;
  });
  if (rencontre.prepare) await (await import('./aventure')).surEvenement(db, { sorte: 'pnj', id: rencontre.prepare }, maintenant);
  return rencontre;
}

/** L'attitude change (le joueur la fixe) : la fiche et l'entrée de journal suivent. */
export async function changerAttitude(db: BaseQuete, pnjId: Id, attitude: Attitude, entreeId?: Id): Promise<Pnj> {
  return db.transaction('rw', db.pnjs, db.entrees, async () => {
    const pnj = await db.pnjs.get(pnjId);
    if (!pnj) throw new Error(t('jeu.pnjIntrouvable'));
    pnj.attitude = attitude;
    await db.pnjs.put(pnj);
    if (entreeId) {
      const e = await db.entrees.get(entreeId);
      const retour = dansToutes('jeu.retrouvailles').some((x) => e?.resume.includes(x));
      await db.entrees.update(entreeId, { resume: resumeRencontre(pnj, retour) });
    }
    return pnj;
  });
}

export async function modifierPnj(db: BaseQuete, id: Id, modif: Partial<Omit<Pnj, 'id' | 'rencontres'>>): Promise<void> {
  await db.pnjs.where('id').equals(id).modify((p) => {
    for (const [k, v] of Object.entries(modif)) {
      if (v === undefined || v === '') delete (p as unknown as Record<string, unknown>)[k];
      else (p as unknown as Record<string, unknown>)[k] = v;
    }
  });
}

// ---------------------------------------------------------------- combat (journal) et XP

export interface SaisieCombat {
  adversaires: GroupeAdversaires[];
  issue: Issue;
  xp: number;
  pvPerdus?: number;
  ressources?: string;
  herosIds?: string[];
  /** Le nombre de rounds, compté dans la mêlée (2.3). */
  rounds?: number;
  /** 6.28 : le bilan de la chronique de la mêlée. */
  bilan?: BilanCombat;
  /** 6.63 : la chronique elle-même, pas à pas. */
  chronique?: Chronique;
}

export async function xpTotal(db: BaseQuete): Promise<number> {
  const combats = await db.combats.toArray();
  const bonus = await db.xpBonus.toArray();
  return combats.reduce((s, c) => s + c.xp, 0) + bonus.reduce((s, b) => s + b.montant, 0);
}

export async function progressionHeros(db: BaseQuete): Promise<Progression> {
  return progression(await xpTotal(db));
}

export interface ResultatCombat {
  combat: Combat;
  avant: Progression;
  apres: Progression;
}

/** Note (ou corrige) le combat d'une entrée de journal : un seul combat par tap. */
export async function noterCombat(
  db: BaseQuete,
  entreeId: Id,
  saisie: SaisieCombat,
  maintenant = new Date(),
): Promise<ResultatCombat> {
  const r = await db.transaction('rw', [db.quetes, db.journees, db.entrees, db.combats, db.xpBonus], async () => {
    const { quete, journee } = await lireEtat(db);
    if (!quete || !journee) throw new Error(t('jeu.aucuneQuete'));
    const avant = await progressionHeros(db);
    const existant = await db.combats.where('entreeId').equals(entreeId).first();
    const adversaires = saisie.adversaires.filter((g) => g.nombre > 0 && g.nom.trim());
    const combat: Combat = {
      id: existant?.id ?? crypto.randomUUID(),
      entreeId,
      queteId: quete.id,
      jour: journee.numero,
      adversaires,
      issue: saisie.issue,
      xp: Math.max(0, Math.round(saisie.xp)),
      le: existant?.le ?? maintenant.toISOString(),
      ...(journee.lieuId ? { lieuId: journee.lieuId } : {}),
      ...(saisie.pvPerdus ? { pvPerdus: Math.max(0, Math.round(saisie.pvPerdus)) } : {}),
      ...(saisie.ressources?.trim() ? { ressources: saisie.ressources.trim() } : {}),
      ...((saisie.rounds ?? existant?.rounds) ? { rounds: saisie.rounds ?? existant!.rounds! } : {}),
      // Une correction sans liste de héros garde ceux du combat d'origine.
      ...((saisie.herosIds ?? existant?.herosIds) ? { herosIds: saisie.herosIds ?? existant!.herosIds! } : {}),
      // 6.28 : une correction garde le bilan de la mêlée.
      ...((saisie.bilan ?? existant?.bilan) ? { bilan: saisie.bilan ?? existant!.bilan! } : {}),
      // 6.63 : la chronique et le combat vivant restent à travers les corrections.
      ...((saisie.chronique ?? existant?.chronique) ? { chronique: saisie.chronique ?? existant!.chronique! } : {}),
      ...(existant?.vivantId ? { vivantId: existant.vivantId } : {}),
    };
    await db.combats.put(combat);
    const qui = libelleAdversaires(adversaires) || t('jeu.adversairesInconnus');
    const morceaux = [t('jeu.combat', { qui }), nomIssue(combat.issue)];
    if (combat.rounds) morceaux.push(tp('jeu.rounds', combat.rounds));
    if (combat.xp > 0) morceaux.push(t('jeu.xp', { xp: formatXp(combat.xp) }));
    if (combat.pvPerdus) morceaux.push(t('jeu.pvPerdus', { n: combat.pvPerdus }));
    await db.entrees.update(entreeId, { resume: morceaux.join(t('jeu.separateur')) });
    return { combat, avant, apres: await progressionHeros(db) };
  });
  // Aventure : la victoire sur une rencontre préparée compte.
  await (await import('./aventure')).apresCombat(db, r.combat.issue, maintenant);
  return r;
}

export async function combatDeLEntree(db: BaseQuete, entreeId: Id): Promise<Combat | undefined> {
  return db.combats.where('entreeId').equals(entreeId).first();
}

/** XP bonus accordés par le joueur, notés au journal. */
export async function accorderXpBonus(
  db: BaseQuete,
  montant: number,
  raison: string,
  maintenant = new Date(),
  herosIds?: string[],
): Promise<ResultatCombat['apres']> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.xpBonus, db.combats], async () => {
    const { quete, journee } = await lireEtat(db);
    const m = Math.max(0, Math.round(montant));
    await db.xpBonus.add({
      id: crypto.randomUUID(),
      montant: m,
      le: maintenant.toISOString(),
      ...(raison.trim() ? { raison: raison.trim() } : {}),
      ...(herosIds?.length ? { herosIds } : {}),
      ...(quete ? { queteId: quete.id } : {}),
      ...(journee ? { jour: journee.numero } : {}),
    });
    await ajouterEntree(db, {
      badge: 'note',
      contexte: {
        jour: journee?.numero ?? 0,
        moment: journee?.moment ?? momentReel(maintenant),
        mode: journee?.mode ?? 'indetermine',
      },
      resume: t('jeu.xpBonus', { xp: `${formatXp(m)}${raison.trim() ? ` (${raison.trim()})` : ''}` }),
      creeLe: maintenant.toISOString(),
      ...(quete ? { queteId: quete.id } : {}),
      ...(journee ? { journeeId: journee.id } : {}),
    });
    return progressionHeros(db);
  });
}

// ---------------------------------------------------------------- trouvailles, inventaire, bourse

export async function lireBourse(db: BaseQuete): Promise<Bourse> {
  return ((await db.meta.get('bourse'))?.valeur as Bourse | undefined) ?? { ...BOURSE_VIDE };
}

export async function ajusterBourse(db: BaseQuete, delta: Bourse): Promise<Bourse> {
  return db.transaction('rw', db.meta, async () => {
    const b = ajouterPieces(await lireBourse(db), delta);
    await db.meta.put({ cle: 'bourse', valeur: b });
    return b;
  });
}

/** Ajoute une trouvaille (objet, pièces ou indice) ; plusieurs trouvailles peuvent suivre un même tap. */
export async function ajouterTrouvaille(
  db: BaseQuete,
  entreeId: Id,
  tr: Trouvaille,
  maintenant = new Date(),
): Promise<void> {
  await db.transaction('rw', [db.quetes, db.journees, db.entrees, db.objets, db.indices, db.meta], async () => {
    const { quete, journee } = await lireEtat(db);
    const origine = {
      ...(quete ? { queteId: quete.id } : {}),
      ...(journee ? { jour: journee.numero } : {}),
      ...(journee?.lieuId ? { lieuId: journee.lieuId } : {}),
    };
    if (tr.type === 'objet') {
      const nom = tr.nom.trim() || t('jeu.objetSansNom');
      // Même nom, encore dans l'inventaire : on empile.
      const deja = (await db.objets.where('nom').equals(nom).toArray()).find((o) => !o.epuise);
      if (deja) {
        await db.objets.update(deja.id, { quantite: deja.quantite + Math.max(1, tr.quantite) });
        await tracer(db, entreeId, { sorte: 'objet', id: deja.id, cree: false, quantite: Math.max(1, tr.quantite) });
      } else {
        const id = crypto.randomUUID();
        await tracer(db, entreeId, { sorte: 'objet', id, cree: true, quantite: Math.max(1, tr.quantite) });
        await db.objets.add({
          id,
          nom,
          quantite: Math.max(1, tr.quantite),
          sorte: tr.sorte,
          origine,
          creeLe: maintenant.toISOString(),
          ...(tr.valeurPo ? { valeurPo: tr.valeurPo } : {}),
        });
      }
    } else if (tr.type === 'pieces') {
      const b = ajouterPieces(await lireBourse(db), tr.pieces);
      await db.meta.put({ cle: 'bourse', valeur: b });
      await tracer(db, entreeId, { sorte: 'pieces', ...tr.pieces });
    } else {
      const id = crypto.randomUUID();
      await db.indices.add({ id, texte: tr.texte.trim(), origine, creeLe: maintenant.toISOString() });
      await tracer(db, entreeId, { sorte: 'indice', id });
    }
    const e = await db.entrees.get(entreeId);
    if (e) {
      const ajout = libelleTrouvaille(tr);
      const deja = dansToutes('jeu.trouvaille').some((x) => e.resume.startsWith(x.split('{')[0]!));
      const resume = deja ? `${e.resume}, ${ajout}` : t('jeu.trouvaille', { quoi: ajout });
      await db.entrees.update(entreeId, { resume });
    }
  });
}

/** Objets encore portés, par sorte puis par nom. */
export async function listerObjets(db: BaseQuete): Promise<Objet[]> {
  const o = await db.objets.toArray();
  return o.filter((x) => !x.epuise).sort((a, b) => a.sorte.localeCompare(b.sorte) || a.nom.localeCompare(b.nom));
}

/** + ou − : à zéro, l'objet quitte l'inventaire (il reste dans l'historique). */
export async function changerQuantite(db: BaseQuete, id: Id, delta: number): Promise<void> {
  await db.objets.where('id').equals(id).modify((o) => {
    o.quantite = Math.max(0, o.quantite + delta);
    if (o.quantite === 0) o.epuise = true;
    else delete o.epuise;
  });
}

// ---------------------------------------------------------------- fils narratifs (badge Fil)

/** Fils ouverts d'abord (le plus récemment touché en premier), puis les autres. */
export async function listerFils(db: BaseQuete): Promise<Fil[]> {
  const fils = await db.fils.toArray();
  const derniere = (f: Fil) => f.evolutions.at(-1)?.le ?? f.creeLe;
  return fils.sort(
    (a, b) => Number(b.statut === 'ouvert') - Number(a.statut === 'ouvert') || derniere(b).localeCompare(derniere(a)),
  );
}

/**
 * La saga d'une quête : elle-même et toutes celles qui lui sont liées (suite, séparation…),
 * de proche en proche, dans les deux sens.
 */
export async function quetesDeLaSaga(db: BaseQuete, queteId: Id): Promise<Set<Id>> {
  const quetes = await db.quetes.toArray();
  const saga = new Set<Id>([queteId]);
  let grandit = true;
  while (grandit) {
    grandit = false;
    for (const q of quetes) {
      const lie = q.lien?.queteId;
      if (!lie) continue;
      if (saga.has(q.id) && !saga.has(lie)) (saga.add(lie), (grandit = true));
      if (saga.has(lie) && !saga.has(q.id)) (saga.add(q.id), (grandit = true));
    }
  }
  return saga;
}

/**
 * Les fils ouverts de la quête suivie et des quêtes qui lui sont liées (depuis la 2.2.1).
 * Sans quête suivie : tous les fils ouverts.
 */
export async function filsOuverts(db: BaseQuete): Promise<Fil[]> {
  const ouverts = (await listerFils(db)).filter((f) => f.statut === 'ouvert');
  const active = await db.quetes.where('statut').equals('active').first();
  if (!active) return ouverts;
  const saga = await quetesDeLaSaga(db, active.id);
  return ouverts.filter((f) => !f.queteId || saga.has(f.queteId));
}

/** Les noms des PNJ et des lieux liés à un fil (pour les propositions). */
export async function nomsDuFil(db: BaseQuete, f: Fil): Promise<{ pnjs: string[]; lieux: string[] }> {
  const pnjs = (await db.pnjs.bulkGet(f.pnjIds)).flatMap((p) => (p ? [p.nom] : []));
  const lieux = (await db.lieux.bulkGet(f.lieuIds)).flatMap((l) => (l ? [l.nom] : []));
  return { pnjs, lieux };
}

export interface NouveauFil {
  titre: string;
  nature: NatureFil;
  pnjIds: Id[];
  lieuIds: Id[];
  indiceIds: Id[];
  horloge?: number; // nombre de segments ; absent = pas d'horloge
}

async function contexteEvolution(db: BaseQuete) {
  const { quete, journee } = await lireEtat(db);
  return { ...(quete ? { queteId: quete.id } : {}), ...(journee ? { jour: journee.numero } : {}) };
}

export async function ouvrirFil(db: BaseQuete, entreeId: Id, n: NouveauFil, maintenant = new Date()): Promise<Fil> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.fils, db.indices], async () => {
    const ctx = await contexteEvolution(db);
    const fil: Fil = {
      id: crypto.randomUUID(),
      titre: n.titre.trim() || t('jeu.filSansNom'),
      nature: n.nature,
      statut: 'ouvert',
      pnjIds: n.pnjIds,
      lieuIds: n.lieuIds,
      indiceIds: n.indiceIds,
      evolutions: [{ sorte: 'ouverture', le: maintenant.toISOString(), ...ctx }],
      creeLe: maintenant.toISOString(),
      ...(n.horloge ? { horloge: { segments: n.horloge, remplis: 0 } } : {}),
      ...(ctx.queteId ? { queteId: ctx.queteId } : {}),
    };
    await db.fils.add(fil);
    for (const id of n.indiceIds) await db.indices.update(id, { filId: fil.id });
    await db.entrees.update(entreeId, { resume: t('jeu.filOuvert', { titre: fil.titre, nature: nomNature(fil.nature) }) });
    await tracer(db, entreeId, { sorte: 'fil', id: fil.id });
    return fil;
  });
}

/** Une évolution du fil ; une complication fait avancer l'horloge d'un segment. */
export async function evoluerFil(
  db: BaseQuete,
  entreeId: Id | undefined,
  filId: Id,
  sorte: SorteEvolution,
  texte: string,
  maintenant = new Date(),
): Promise<{ fil: Fil; eclate: boolean }> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.fils], async () => {
    const fil = await db.fils.get(filId);
    if (!fil) throw new Error(t('jeu.filIntrouvable'));
    const etaitPleine = horlogePleine(fil);
    fil.evolutions.push({
      sorte,
      le: maintenant.toISOString(),
      ...(texte.trim() ? { texte: texte.trim() } : {}),
      ...(await contexteEvolution(db)),
    });
    if (sorte === 'complication' && fil.horloge && fil.horloge.remplis < fil.horloge.segments) fil.horloge.remplis++;
    if (sorte === 'resolution') fil.statut = 'resolu';
    if (sorte === 'abandon') fil.statut = 'abandonne';
    await db.fils.put(fil);
    const eclate = !etaitPleine && horlogePleine(fil);
    const quoi =
      sorte === 'resolution'
        ? t('jeu.filResolu', { titre: fil.titre })
        : sorte === 'abandon'
          ? t('jeu.filAbandonne', { titre: fil.titre })
          : t('jeu.filEvolution', { titre: fil.titre, sorte: `${nomSorteEvolution(sorte)}${texte.trim() ? ` — ${texte.trim()}` : ''}` });
    if (entreeId) await db.entrees.update(entreeId, { resume: quoi });
    await tracer(db, entreeId, { sorte: 'evolution', filId, le: maintenant.toISOString() });
    return { fil, eclate };
  });
}

// ---------------------------------------------------------------- nuit (Crépuscule V1)

/** La dernière journée de la quête en cours (fermée au Crépuscule). */
async function derniereJournee(db: BaseQuete) {
  const quete = await db.quetes.where('statut').equals('active').first();
  if (!quete) return { quete: undefined, journee: undefined };
  const journee = await db.journees.where('[queteId+numero]').equals([quete.id, quete.jourCourant]).first();
  return { quete, journee };
}

export interface ResultatCouchage {
  ration?: { reste: number } | 'aucune'; // au camp seulement
  lieu?: string;
}

/**
 * Où dort le héros. Au camp, une ration est retirée de l'inventaire.
 * Choisir à nouveau (camp ↔ abri) rend la ration prise par erreur.
 */
export async function dormir(db: BaseQuete, entreeId: Id, couchage: 'camp' | 'abri', avecRations = reglages().rations): Promise<ResultatCouchage> {
  return db.transaction('rw', [db.quetes, db.journees, db.entrees, db.objets, db.lieux], async () => {
    const { journee } = await derniereJournee(db);
    if (!journee) throw new Error(t('jeu.aucuneJourneeCourt'));
    const rations = (await db.objets.toArray()).filter((o) => cleNom(o.nom).includes('ration'));
    // Annule l'effet d'un choix précédent sur la même nuit.
    if (journee.couchage === 'camp' && couchage !== 'camp' && (journee.rationId || avecRations)) {
      const r = rations.find((o) => o.id === journee.rationId) ?? rations[0];
      if (r) {
        await db.objets.where('id').equals(r.id).modify((o) => {
          o.quantite += 1;
          delete o.epuise;
        });
      }
    }
    const resultat: ResultatCouchage = {};
    let rationId: string | undefined;
    // 5.8 : les rations se règlent (Réglages, Voyage) ; sans elles, le camp ne coûte rien.
    if (avecRations && couchage === 'camp' && journee.couchage !== 'camp') {
      const r = rations.find((o) => !o.epuise && o.quantite > 0);
      if (r) {
        const reste = r.quantite - 1;
        await db.objets.update(r.id, reste === 0 ? { quantite: 0, epuise: true } : { quantite: reste });
        resultat.ration = { reste };
        rationId = r.id;
      } else resultat.ration = 'aucune';
    }
    await db.journees.where('id').equals(journee.id).modify((j) => {
      j.couchage = couchage;
      if (rationId) j.rationId = rationId;
      else if (couchage !== 'camp') delete j.rationId;
    });
    const lieu = journee.lieuId ? await db.lieux.get(journee.lieuId) : undefined;
    if (lieu) resultat.lieu = lieu.nom;
    const ou = couchage === 'camp' ? t('jeu.auCamp') : lieu ? t('jeu.alAbriA', { lieu: lieu.nom }) : t('jeu.alAbri');
    const debut = journee.sortieDeNuit ? t('jeu.finSortie', { n: journee.numero }) : t('jeu.finJour', { n: journee.numero });
    await db.entrees.update(entreeId, { resume: t('jeu.crepusculeNuit', { debut, ou }) });
    return resultat;
  });
}

export async function marquerReposInterrompu(db: BaseQuete, interrompu: boolean): Promise<void> {
  const { journee } = await derniereJournee(db);
  if (journee) await db.journees.update(journee.id, { reposInterrompu: interrompu });
}

/** Une entrée de journal pour la nuit (combat nocturne), journée déjà fermée. */
export async function entreeDeNuit(db: BaseQuete, badge: 'combat', maintenant = new Date()): Promise<Id> {
  const { quete, journee } = await derniereJournee(db);
  if (!quete || !journee) throw new Error(t('jeu.aucuneJourneeCourt'));
  return ajouterEntree(db, {
    queteId: quete.id,
    journeeId: journee.id,
    badge,
    contexte: { jour: journee.numero, moment: 'nuit', mode: journee.mode },
    resume: t('jeu.combatNuit'),
    creeLe: maintenant.toISOString(),
  });
}

// ---------------------------------------------------------------- Bestiaire → Combat

/**
 * Fin d'un combat mené depuis le Bestiaire : une entrée Combat est créée (de jour, ou de nuit si la
 * journée est fermée), pré-remplie avec les adversaires, l'issue « victoire » et les XP calculés.
 * Hors quête, rien n'est noté (undefined).
 */
export async function combatDepuisBestiaire(
  db: BaseQuete,
  adversaires: GroupeAdversaires[],
  maintenant = new Date(),
  extra: Pick<SaisieCombat, 'pvPerdus' | 'ressources' | 'herosIds' | 'rounds' | 'bilan' | 'chronique'> = {},
): Promise<Id | undefined> {
  const { etat } = await lireEtat(db);
  if (etat === 'E0') return undefined;
  const entreeId =
    etat === 'E2'
      ? await db.transaction('rw', db.quetes, db.journees, db.entrees, () => jalonInterne(db, 'combat', maintenant))
      : await entreeDeNuit(db, 'combat', maintenant);
  // Jouer l'initiative la nuit interrompt le repos long (SRD 5.2.1).
  if (etat !== 'E2') await marquerReposInterrompu(db, true);
  await noterCombat(db, entreeId, { adversaires, issue: 'victoire', xp: xpCalcules(adversaires, 'victoire'), ...extra }, maintenant);
  return entreeId;
}

/** Les créatures du Bestiaire déjà affrontées (journal des combats). */
export async function creaturesAffrontees(db: BaseQuete): Promise<Set<string>> {
  const ids = (await db.combats.toArray()).flatMap((c) => c.adversaires.flatMap((g) => (g.creatureId ? [g.creatureId] : [])));
  return new Set(ids);
}

/** La météo de la veille de la journée en cours (base des propositions). */
export async function meteoVeille(db: BaseQuete): Promise<Meteo | undefined> {
  const { quete } = await lireEtat(db);
  if (!quete || quete.jourCourant < 2) return undefined;
  const veille = await db.journees
    .where('[queteId+numero]')
    .equals([quete.id, quete.jourCourant - 1])
    .first();
  return veille?.meteo;
}

// ---------------------------------------------------------------- interne

async function ouvrirJourneeInterne(
  db: BaseQuete,
  maintenant: Date,
  h: Hasard,
  precision?: string,
): Promise<Id> {
  const quete = await db.quetes.where('statut').equals('active').first();
  if (!quete) throw new Error(t('jeu.aucuneQuete'));
  const numero = quete.jourCourant + 1;
  // La météo évolue depuis celle de la veille, selon le climat et la saison du jour.
  const veille = await db.journees.where('[queteId+numero]').equals([quete.id, quete.jourCourant]).first();
  const meteo = tirerMeteo(climatDe(quete), saisonDuJour(quete.saison, numero), veille?.meteo, h);
  // On se réveille là où l'on a dormi : un lieu de la veille reste le lieu du matin.
  const lieuId = veille?.mode === 'sur-place' ? veille.lieuId : undefined;
  const journee: Journee = {
    id: nouvelId(),
    queteId: quete.id,
    numero,
    ouverte: true,
    moment: 'matin',
    mode: lieuId ? 'sur-place' : 'indetermine',
    ouverteLe: maintenant.toISOString(),
    meteo,
    heure: HEURE_AUBE,
    heuresMarche: 0,
    ...(lieuId ? { lieuId } : {}),
  };
  await db.journees.add(journee);
  await db.quetes.update(quete.id, { jourCourant: numero });
  return ajouterEntree(db, {
    queteId: quete.id,
    journeeId: journee.id,
    badge: 'aube',
    contexte: { jour: numero, moment: 'matin', mode: 'indetermine' },
    resume: precision ? t('jeu.aubePrecision', { n: numero, precision }) : t('jeu.aube', { n: numero }),
    creeLe: maintenant.toISOString(),
  });
}

async function fermerJourneeInterne(db: BaseQuete, maintenant: Date): Promise<Id> {
  const { quete, journee } = await lireEtat(db);
  if (!quete || !journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
  // Une sortie de nuit se termine en pleine nuit, pas au soir.
  const moment = journee.sortieDeNuit ? 'nuit' : 'soir';
  await db.journees.update(journee.id, { ouverte: false, moment, fermeeLe: maintenant.toISOString() });
  return ajouterEntree(db, {
    queteId: quete.id,
    journeeId: journee.id,
    badge: 'crepuscule',
    contexte: { jour: journee.numero, moment, mode: journee.mode },
    resume: journee.sortieDeNuit
      ? t('jeu.crepuscule', { debut: t('jeu.finSortie', { n: journee.numero }) })
      : t('jeu.crepuscule', { debut: t('jeu.finJour', { n: journee.numero }) }),
    creeLe: maintenant.toISOString(),
  });
}

/** L'heure de jeu d'un départ en pleine nuit. */
export const HEURE_NUIT = 22;

/** Une journée fermée peut-elle repartir de nuit ? (quête suivie, dernière journée fermée) */
export async function peutRepartirDeNuit(db: BaseQuete): Promise<boolean> {
  const { etat, journee } = await lireEtat(db);
  return etat === 'E1' && Boolean(journee) && !journee!.ouverte;
}

/**
 * Crépuscule touché une seconde fois : on repart en pleine nuit, sur la même journée.
 * Le repos long est perdu (une activité de plus d'une heure l'interrompt, SRD 5.2.1) ;
 * le Crépuscule suivant clôt la sortie et propose de nouveau le camp et la garde.
 */
export async function repartirDeNuit(db: BaseQuete, maintenant = new Date()): Promise<Id> {
  return db.transaction('rw', db.quetes, db.journees, db.entrees, async () => {
    const { etat, quete, journee } = await lireEtat(db);
    if (etat !== 'E1' || !quete || !journee) throw new Error(t('jeu.aucuneFermee'));
    const heure = Math.max(journee.heure ?? HEURE_NUIT, HEURE_NUIT);
    await db.journees.update(journee.id, {
      ouverte: true,
      moment: 'nuit',
      heure,
      sortieDeNuit: true,
      reposInterrompu: true,
      fermeeLe: undefined,
    });
    return ajouterEntree(db, {
      queteId: quete.id,
      journeeId: journee.id,
      badge: 'crepuscule',
      contexte: { jour: journee.numero, moment: 'nuit', mode: journee.mode },
      resume: t('jeu.repartNuit', { n: journee.numero }),
      creeLe: maintenant.toISOString(),
    });
  });
}

async function jalonInterne(db: BaseQuete, badge: BadgeId, maintenant: Date, mode?: Mode): Promise<Id> {
  const { quete, journee } = await lireEtat(db);
  if (!quete || !journee?.ouverte) throw new Error(t('jeu.aucuneJournee'));
  const modeFinal = mode ?? journee.mode;
  if (mode && mode !== journee.mode) await db.journees.update(journee.id, { mode });
  return ajouterEntree(db, {
    queteId: quete.id,
    journeeId: journee.id,
    badge,
    contexte: { jour: journee.numero, moment: journee.moment, mode: modeFinal },
    resume: mode ? t('jeu.badgeMode', { badge: NOMS_BADGES[badge], mode: NOMS_MODES[mode] }) : NOMS_BADGES[badge],
    creeLe: maintenant.toISOString(),
    avant: { mode: journee.mode, ...(journee.lieuId ? { lieuId: journee.lieuId } : {}) },
  });
}

/** Rejoue le badge de fait mis en attente avant l'ouverture de la quête ou de la journée. */
async function rejouerAttente(db: BaseQuete, maintenant: Date): Promise<Id | undefined> {
  const attente = (await db.meta.get('enAttente'))?.valeur as BadgeId | undefined;
  await db.meta.delete('enAttente');
  if (!attente) return undefined;
  const action = decider('E2', attente);
  if (action.type !== 'jalon') return undefined; // Aube, Crépuscule, Mémoire : rien à rejouer
  // Une milliseconde plus tard, pour que l'ordre du journal reste celui des gestes.
  return jalonInterne(db, attente, new Date(maintenant.getTime() + 1), action.mode);
}

/** Retient ce que l'entrée a créé (2.2), pour pouvoir l'effacer proprement. */
async function tracer(db: BaseQuete, entreeId: Id | undefined, t: Trace): Promise<void> {
  if (!entreeId) return;
  await db.entrees
    .where('id')
    .equals(entreeId)
    .modify((e) => {
      (e.traces ??= []).push(t);
    });
}

export async function ajouterEntree(db: BaseQuete, e: Omit<Entree, 'id' | 'source'>): Promise<Id> {
  const id = nouvelId();
  await db.entrees.add({ ...e, id, source: 'moi-meme' });
  return id;
}

function nouvelId(): Id {
  return crypto.randomUUID();
}

function momentReel(d: Date): Moment {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'matin';
  if (h >= 12 && h < 18) return 'apres-midi';
  if (h >= 18 && h < 22) return 'soir';
  return 'nuit';
}
