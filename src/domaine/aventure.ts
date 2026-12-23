// Les Aventures (2.0) : des quêtes écrites à l'avance, à jouer seul ou à mener en MJ, et à partager.
//
// Une aventure, ce sont des chapitres (avec leurs suites : embranchements, déclencheurs) et des
// carnets préparés : lieux, PNJ, fils, indices, trésors, rencontres. Rien n'est montré d'avance :
// un élément n'existe pour le joueur qu'à partir de son chapitre, et son texte se révèle quand on
// le badge (arriver dans le lieu, rencontrer le PNJ, trouver l'indice…).
import type { VoyagePrepare } from './voyagesEtoiles';
import type { BaseQuete } from '../donnees/base';
import type { Position } from './cartes';
import type { NatureFil } from './fils';
import type { Heros } from './heros';
import { normaliserHeros } from './heros';
import type { TypeLieu } from './lieux';
import { cleNom } from './lieux';
import type { Attitude, Genre, Peuple } from './pnj';
import type { Bourse, SorteObjet } from './trouvailles';
import { libelleBourse } from './trouvailles';
import type { Id, Quete, QueteAventure } from './types';
import type { SaisieCreature, Univers } from './univers';
import { t, table } from '../i18n';

// ---------------------------------------------------------------- le modèle

export type SorteDeclencheur = 'lieu' | 'pnj' | 'indice' | 'tresor' | 'rencontre';

export const NOMS_DECLENCHEURS = table<SorteDeclencheur>({
  lieu: 'decl.aventure.lieu',
  pnj: 'decl.aventure.pnj',
  indice: 'decl.aventure.indice',
  tresor: 'decl.aventure.tresor',
  rencontre: 'decl.aventure.rencontre',
});

export interface Declencheur {
  sorte: SorteDeclencheur;
  id: string;
}

/** Une suite possible d'un chapitre : vers quel chapitre, à quelle condition. */
export interface Suite {
  id: string;
  vers: string;
  /** Ce qui mène là, en mots : « S'il sauve le passeur ». */
  libelle: string;
  /** Facultatif : l'événement qui ouvre cette suite tout seul. */
  declencheur?: Declencheur;
}

export interface Chapitre {
  id: string;
  titre: string;
  /** Ce qui se passe, lu à l'ouverture du chapitre. */
  texte: string;
  /** Ce que le joueur doit accomplir (montré pendant le chapitre). */
  objectif: string;
  /** Pour le MJ seulement : secrets, conseils. */
  notesMj?: string;
  /** Sans suite : le chapitre est une fin de l'aventure. */
  suites: Suite[];
  /** Donnée quand on quitte le chapitre (ou à la fin de l'aventure). */
  recompense?: { xp?: number; po?: number };
  /** 6.42 : le voyage du chapitre, tiré d'un voyage étoilé : la Route le propose tout prêt. */
  voyage?: VoyagePrepare;
}

/** Tout élément préparé : disponible dès le début, ou à partir d'un chapitre. */
interface Prepare {
  id: string;
  chapitreId?: string;
}

export interface LieuPrepare extends Prepare {
  nom: string;
  type: TypeLieu;
  eau: boolean;
  /** Lu à la première arrivée. */
  description: string;
}

export interface PnjPrepare extends Prepare {
  nom: string;
  genre?: Genre;
  peuple?: Peuple;
  role?: string;
  trait?: string;
  envie?: string;
  attitude?: Attitude;
  /** Lu à la première rencontre. */
  description: string;
  /** Le lieu préparé où on le croise (sinon : n'importe où). */
  lieuId?: string;
}

export interface FilPrepare extends Prepare {
  titre: string;
  nature: NatureFil;
  description?: string;
  horloge?: number;
}

export interface IndicePrepare extends Prepare {
  texte: string;
  /** Ce qu'il révèle, lu quand on le trouve. */
  description?: string;
  lieuId?: string;
}

export interface TresorPrepare extends Prepare {
  /** Vide : seulement des pièces. */
  nom: string;
  sorte: SorteObjet;
  quantite: number;
  valeurPo?: number;
  pieces?: Bourse;
  description?: string;
  lieuId?: string;
}

export interface AdversairePrepare {
  creatureId: string;
  nom: string;
  nombre: number;
}

export interface RencontrePreparee extends Prepare {
  nom: string;
  description: string;
  adversaires: AdversairePrepare[];
  lieuId?: string;
}

export interface CartePreparee {
  id: string;
  nom: string;
  type: string;
  /** L'image, en base64 (le fichier d'aventure voyage seul). */
  base64: string;
  largeur: number;
  hauteur: number;
  /** L'épingle de chaque lieu préparé. */
  epingles: Record<string, Position>;
}

export interface Aventure {
  id: Id;
  titre: string;
  auteur: string;
  /** Visible avant de jouer : l'accroche, sans rien dévoiler. */
  accroche: string;
  niveau?: string;
  groupe?: string;
  /** Lue au départ. */
  introduction: string;
  /** L'objectif de la quête. */
  objectif: string;
  /** Le premier est le chapitre de départ. */
  chapitres: Chapitre[];
  lieux: LieuPrepare[];
  pnjs: PnjPrepare[];
  fils: FilPrepare[];
  indices: IndicePrepare[];
  tresors: TresorPrepare[];
  rencontres: RencontrePreparee[];
  /** Les créatures maison utilisées, et leurs univers. */
  creatures: { id: string; saisie: SaisieCreature }[];
  univers: Univers[];
  cartes: CartePreparee[];
  /** Héros prêts à jouer, fournis par l'auteur. */
  pretires: Heros[];
  creeLe: string;
  modifieLe: string;
  /** Reçue par fichier (et quand). */
  importeeLe?: string;
}

export type SorteElement = 'lieux' | 'pnjs' | 'fils' | 'indices' | 'tresors' | 'rencontres';

export const nouvelIdCourt = () => crypto.randomUUID().slice(0, 8);

export function nouvelleAventure(maintenant = new Date()): Aventure {
  const le = maintenant.toISOString();
  return {
    id: crypto.randomUUID(),
    titre: '',
    auteur: '',
    accroche: '',
    introduction: '',
    objectif: '',
    chapitres: [{ id: nouvelIdCourt(), titre: t('aventure.commencement'), texte: '', objectif: '', suites: [] }],
    lieux: [],
    pnjs: [],
    fils: [],
    indices: [],
    tresors: [],
    rencontres: [],
    creatures: [],
    univers: [],
    cartes: [],
    pretires: [],
    creeLe: le,
    modifieLe: le,
  };
}

/** Le nom d'un élément préparé, pour les listes. */
export function nomElement(a: Aventure, d: Declencheur): string {
  const el = elementPar(a, d.sorte, d.id);
  if (!el) return t('aventure.elementEfface');
  if (d.sorte === 'tresor') return nomTresor(el as TresorPrepare);
  if (d.sorte === 'indice') return (el as IndicePrepare).texte;
  return (el as LieuPrepare | PnjPrepare | RencontrePreparee).nom || t('aventure.sansNom');
}

const TABLE: Record<SorteDeclencheur, SorteElement> = {
  lieu: 'lieux',
  pnj: 'pnjs',
  indice: 'indices',
  tresor: 'tresors',
  rencontre: 'rencontres',
};

export function elementPar(a: Aventure, sorte: SorteDeclencheur, id: string) {
  return (a[TABLE[sorte]] as Prepare[]).find((e) => e.id === id) as
    | LieuPrepare
    | PnjPrepare
    | IndicePrepare
    | TresorPrepare
    | RencontrePreparee
    | undefined;
}

export const nomTresor = (x: TresorPrepare) =>
  [x.nom.trim() && (x.quantite > 1 ? `${x.quantite} × ${x.nom.trim()}` : x.nom.trim()), x.pieces && libelleBourse(x.pieces)]
    .filter(Boolean)
    .join(t('gu.et')) || t('aventure.tresor');

// ---------------------------------------------------------------- vérifier une aventure (l'atelier)

/** Les oublis d'écriture : chapitre inatteignable, suite sans but, déclencheur orphelin… */
export function verifierAventure(a: Aventure): string[] {
  const avis: string[] = [];
  if (!a.titre.trim()) avis.push(t('aventure.pasDeTitre'));
  if (!a.chapitres.length) return [...avis, t('aventure.unChapitre')];
  const ids = new Set(a.chapitres.map((c) => c.id));
  const atteints = new Set<string>([a.chapitres[0]!.id]);
  const file = [a.chapitres[0]!.id];
  while (file.length) {
    const id = file.shift();
    const c = a.chapitres.find((x) => x.id === id);
    for (const s of c?.suites ?? []) if (ids.has(s.vers) && !atteints.has(s.vers)) (atteints.add(s.vers), file.push(s.vers));
  }
  for (const c of a.chapitres) {
    const nom = t('aventure.nomChapitre', { titre: c.titre || t('aventure.sansTitre') });
    if (!atteints.has(c.id)) avis.push(t('aventure.nonAtteint', { nom }));
    for (const s of c.suites) {
      if (!ids.has(s.vers)) avis.push(t('aventure.suiteEffacee', { nom }));
      if (s.declencheur && !elementPar(a, s.declencheur.sorte, s.declencheur.id)) avis.push(t('aventure.suiteElement', { nom }));
    }
  }
  if (!a.chapitres.some((c) => c.suites.length === 0)) avis.push(t('aventure.pasDeFin'));
  for (const r of a.rencontres) if (!r.adversaires.length) avis.push(t('aventure.sansAdversaires', { nom: r.nom || t('aventure.sansNom') }));
  return avis;
}

// ---------------------------------------------------------------- la bibliothèque

export async function listerAventures(db: BaseQuete): Promise<Aventure[]> {
  return (await db.aventures.toArray()).sort((a, b) => b.modifieLe.localeCompare(a.modifieLe));
}

export async function enregistrerAventure(db: BaseQuete, a: Aventure, maintenant = new Date()): Promise<Aventure> {
  const pret = { ...a, modifieLe: maintenant.toISOString() };
  await db.aventures.put(pret);
  return pret;
}

/** Les quêtes qui jouent cette aventure. */
export async function quetesDeLAventure(db: BaseQuete, id: Id): Promise<Quete[]> {
  return (await db.quetes.toArray()).filter((q) => q.aventure?.aventureId === id);
}

export async function effacerAventure(db: BaseQuete, id: Id): Promise<void> {
  await db.aventures.delete(id);
}

// ---------------------------------------------------------------- en jeu : où en est-on ?

export interface EnCours {
  quete: Quete;
  qa: QueteAventure;
  aventure: Aventure;
  chapitre: Chapitre;
}

/** L'aventure de la quête suivie, s'il y en a une. */
export async function aventureEnCours(db: BaseQuete): Promise<EnCours | undefined> {
  const quete = await db.quetes.where('statut').equals('active').first();
  const qa = quete?.aventure;
  if (!quete || !qa) return undefined;
  const aventure = await db.aventures.get(qa.aventureId);
  const chapitre = aventure?.chapitres.find((c) => c.id === qa.chapitreId);
  if (!aventure || !chapitre) return undefined;
  return { quete, qa, aventure, chapitre };
}

/** Un élément est là pour le joueur si son chapitre est atteint. */
export const disponible = (el: { chapitreId?: string }, qa: QueteAventure) => !el.chapitreId || qa.parcours.includes(el.chapitreId);

/** L'élément préparé du lieu où l'on est (ou rien). */
async function lieuPrepareActuel(db: BaseQuete): Promise<string | undefined> {
  const quete = await db.quetes.where('statut').equals('active').first();
  if (!quete) return undefined;
  const journee = (await db.journees.where('queteId').equals(quete.id).toArray()).sort((a, b) => b.numero - a.numero)[0];
  const lieu = journee?.lieuId ? await db.lieux.get(journee.lieuId) : undefined;
  return lieu?.prepare;
}

/** Là où l'on est, ou nulle part en particulier. */
const ici = (el: { lieuId?: string }, lieuPrepare: string | undefined) => !el.lieuId || el.lieuId === lieuPrepare;

// ---------------------------------------------------------------- les annonces (révélations, chapitres)

export interface Annonce {
  sorte: 'introduction' | 'chapitre' | 'fin' | 'lieu' | 'pnj' | 'indice' | 'tresor' | 'fil';
  titre: string;
  texte: string;
  objectif?: string;
}

export async function lireAnnonces(db: BaseQuete): Promise<Annonce[]> {
  return ((await db.meta.get('annoncesAventure'))?.valeur as Annonce[] | undefined) ?? [];
}

async function annoncer(db: BaseQuete, a: Annonce): Promise<void> {
  await db.meta.put({ cle: 'annoncesAventure', valeur: [...(await lireAnnonces(db)), a] });
}

/** Le joueur a lu la première annonce. */
export async function retirerAnnonce(db: BaseQuete): Promise<void> {
  const reste = (await lireAnnonces(db)).slice(1);
  if (reste.length) await db.meta.put({ cle: 'annoncesAventure', valeur: reste });
  else await db.meta.delete('annoncesAventure');
}

// Les écrans s'abonnent pour montrer les annonces dès qu'elles arrivent.
const abonnes = new Set<() => void>();
export function surAnnonce(f: () => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}
export function signalerAventure() {
  for (const f of abonnes) f();
}

async function majQa(db: BaseQuete, queteId: Id, f: (qa: QueteAventure) => void) {
  await db.quetes
    .where('id')
    .equals(queteId)
    .modify((q) => {
      if (q.aventure) f(q.aventure);
    });
}

/** Révèle le texte d'un élément, la première fois. */
async function reveler(db: BaseQuete, e: EnCours, id: string, annonce: Annonce | undefined) {
  if (e.qa.reveles.includes(id)) return;
  e.qa.reveles.push(id);
  await majQa(db, e.quete.id, (qa) => {
    if (!qa.reveles.includes(id)) qa.reveles.push(id);
  });
  if (annonce && annonce.texte.trim()) await annoncer(db, annonce);
}

// ---------------------------------------------------------------- les chapitres

const AVENTURE_TABLES = (db: BaseQuete) => [db.quetes, db.journees, db.entrees, db.meta, db.fils, db.xpBonus, db.combats, db.aventures];

/** Une ligne dans le journal, à la date du jour de quête. */
async function noter(db: BaseQuete, quete: Quete, resume: string, maintenant: Date) {
  const { ajouterEntree } = await import('./jeu');
  const journee = (await db.journees.where('queteId').equals(quete.id).toArray()).sort((a, b) => b.numero - a.numero)[0];
  await ajouterEntree(db, {
    queteId: quete.id,
    ...(journee ? { journeeId: journee.id } : {}),
    badge: 'note',
    contexte: { jour: journee?.numero ?? quete.jourCourant, moment: journee?.moment ?? 'matin', mode: journee?.mode ?? 'indetermine' },
    resume,
    creeLe: maintenant.toISOString(),
  });
}

/** La récompense d'un chapitre : XP (partagé par la Compagnie) et pièces d'or. */
async function recompenser(db: BaseQuete, quete: Quete, c: Chapitre, maintenant: Date) {
  const { accorderXpBonus, ajusterBourse } = await import('./jeu');
  if (c.recompense?.xp) await accorderXpBonus(db, c.recompense.xp, t('aventure.motifChapitre', { titre: c.titre }), maintenant, quete.herosIds);
  if (c.recompense?.po) {
    await ajusterBourse(db, { po: c.recompense.po, pa: 0, pc: 0 });
    await noter(db, quete, t('aventure.recompensePo', { po: t('piece.po', { n: c.recompense.po }), titre: c.titre }), maintenant);
  }
}

/** Les fils préparés pour ce chapitre s'ouvrent. */
async function ouvrirFilsDuChapitre(db: BaseQuete, e: EnCours, chapitreId: string | undefined, maintenant: Date) {
  const deja = new Set((await db.fils.toArray()).filter((f) => f.queteId === e.quete.id && f.prepare).map((f) => f.prepare));
  for (const f of e.aventure.fils) {
    if ((f.chapitreId ?? undefined) !== chapitreId || deja.has(f.id)) continue;
    await db.fils.add({
      id: crypto.randomUUID(),
      titre: f.titre.trim() || t('aventure.filSansNom'),
      nature: f.nature,
      statut: 'ouvert',
      pnjIds: [],
      lieuIds: [],
      indiceIds: [],
      evolutions: [{ sorte: 'ouverture', le: maintenant.toISOString(), queteId: e.quete.id, jour: e.quete.jourCourant }],
      creeLe: maintenant.toISOString(),
      queteId: e.quete.id,
      prepare: f.id,
      ...(f.horloge ? { horloge: { segments: f.horloge, remplis: 0 } } : {}),
    });
    await noter(db, e.quete, t('aventure.filOuvert', { titre: f.titre }), maintenant);
    await annoncer(db, { sorte: 'fil', titre: t('aventure.filSOuvre', { titre: f.titre }), texte: f.description?.trim() || t('aventure.filSuivra') });
  }
}

const annonceChapitre = (c: Chapitre, numero: number): Annonce => ({
  sorte: c.suites.length ? 'chapitre' : 'fin',
  titre: `Chapitre ${numero} : ${c.titre}`,
  texte: c.texte,
  ...(c.objectif.trim() ? { objectif: c.objectif } : {}),
});

/** Passer au chapitre suivant : la récompense de celui qu'on quitte, puis le nouveau. */
async function allerAuChapitre(db: BaseQuete, e: EnCours, versId: string, maintenant: Date) {
  const vers = e.aventure.chapitres.find((c) => c.id === versId);
  if (!vers || vers.id === e.chapitre.id) return;
  await recompenser(db, e.quete, e.chapitre, maintenant);
  const numero = e.qa.parcours.length + 1;
  e.qa.chapitreId = vers.id;
  e.qa.parcours.push(vers.id);
  await majQa(db, e.quete.id, (qa) => {
    qa.chapitreId = vers.id;
    qa.parcours.push(vers.id);
  });
  await noter(db, e.quete, `Chapitre ${numero} : ${vers.titre}`, maintenant);
  await annoncer(db, annonceChapitre(vers, numero));
  await ouvrirFilsDuChapitre(db, { ...e, chapitre: vers }, vers.id, maintenant);
}

/** Le joueur a atteint l'objectif : il choisit la suite (ou il n'y en a qu'une). */
export async function objectifAtteint(db: BaseQuete, suiteId: string, maintenant = new Date()): Promise<void> {
  const e = await aventureEnCours(db);
  const s = e?.chapitre.suites.find((x) => x.id === suiteId);
  if (!e || !s) return;
  await allerAuChapitre(db, e, s.vers, maintenant);
  signalerAventure();
}

/** La fin : la récompense du dernier chapitre, puis la quête se clôt. */
export async function terminerAventure(db: BaseQuete, maintenant = new Date()): Promise<void> {
  const e = await aventureEnCours(db);
  if (!e) return;
  await recompenser(db, e.quete, e.chapitre, maintenant);
  await majQa(db, e.quete.id, (qa) => {
    qa.finie = true;
  });
  const { cloreQuete } = await import('./jeu');
  await cloreQuete(db, 'accomplie', new Date(maintenant.getTime() + 1));
}

/** Un événement de jeu : révèle l'élément, et ouvre la suite qu'il déclenche. */
export async function surEvenement(db: BaseQuete, d: Declencheur, maintenant = new Date()): Promise<void> {
  const e = await aventureEnCours(db);
  if (!e) return;
  const el = elementPar(e.aventure, d.sorte, d.id);
  if (el && d.sorte !== 'rencontre') {
    const titre = 'nom' in el && el.nom ? el.nom : d.sorte === 'tresor' ? nomTresor(el as TresorPrepare) : 'texte' in el ? el.texte : '';
    const texte = 'description' in el ? (el.description ?? '') : '';
    await reveler(db, e, d.id, { sorte: d.sorte, titre, texte });
  }
  const suite = e.chapitre.suites.find((s) => s.declencheur?.sorte === d.sorte && s.declencheur.id === d.id);
  if (suite) await allerAuChapitre(db, e, suite.vers, maintenant);
  signalerAventure();
}

// ---------------------------------------------------------------- jouer une aventure

export interface DepartAventure {
  /** Les héros de la Compagnie qui partent… */
  herosIds?: string[];
  /** …ou les prétirés de l'auteur, qui rejoignent la Compagnie. */
  pretires?: boolean;
}

/** Les créatures maison de l'aventure entrent dans le Bestiaire (sans rien écraser). */
async function accueillirCreatures(db: BaseQuete, a: Aventure) {
  const { fabriquerCreature, normaliserSaisie } = await import('./univers');
  for (const u of a.univers) if (!(await db.univers.get(u.id))) await db.univers.put(u);
  for (const c of a.creatures) {
    if (await db.creatures.get(c.id)) continue;
    const universId = c.saisie.universId;
    await db.creatures.put(fabriquerCreature(c.id, { ...normaliserSaisie(universId, c.saisie), universId }));
  }
}

/** Départ : une nouvelle quête, son premier chapitre, ses cartes, ses fils. */
export async function demarrerAventure(db: BaseQuete, aventureId: Id, depart: DepartAventure, maintenant = new Date()) {
  const a = await db.aventures.get(aventureId);
  if (!a?.chapitres.length) throw new Error(t('aventure.introuvable'));
  const { declarerQuete } = await import('./jeu');
  await accueillirCreatures(db, a);

  let herosIds = depart.herosIds;
  if (depart.pretires) {
    herosIds = [];
    for (const p of a.pretires) {
      const h = normaliserHeros({ ...p, id: crypto.randomUUID() });
      await db.heros.put({ ...h, actif: true });
      herosIds.push(h.id);
    }
  }
  const r = await declarerQuete(db, a.titre, a.objectif, maintenant, herosIds?.length ? { herosIds } : {});
  const quete = (await db.quetes.where('statut').equals('active').first())!;

  // Les cartes de l'aventure deviennent des cartes du monde ; la première est celle de la quête.
  const cartes: Record<string, Id> = {};
  if (a.cartes.length) {
    const { ajouterCarte } = await import('./cartes');
    for (const c of a.cartes) {
      const donnees = Uint8Array.from(atob(c.base64), (x) => x.charCodeAt(0)).buffer;
      const carte = await ajouterCarte(db, c.nom, a.univers[0]?.id ?? 'srd', { type: c.type, donnees, largeur: c.largeur, hauteur: c.hauteur }, maintenant);
      cartes[c.id] = carte.id;
    }
  }
  const premier = a.chapitres[0]!;
  const qa: QueteAventure = { aventureId: a.id, chapitreId: premier.id, parcours: [premier.id], reveles: [], ...(a.cartes.length ? { cartes } : {}) };
  const carteId = a.cartes[0] ? cartes[a.cartes[0].id] : undefined;
  await db.quetes.update(quete.id, { aventure: qa, ...(carteId ? { carteId } : {}) });

  await db.meta.delete('annoncesAventure');
  if (a.introduction.trim()) await annoncer(db, { sorte: 'introduction', titre: a.titre, texte: a.introduction });
  await annoncer(db, annonceChapitre(premier, 1));
  const e: EnCours = { quete: { ...quete, aventure: qa }, qa, aventure: a, chapitre: premier };
  await noter(db, e.quete, `Chapitre 1 : ${premier.titre}`, maintenant);
  await ouvrirFilsDuChapitre(db, e, undefined, maintenant);
  await ouvrirFilsDuChapitre(db, e, premier.id, maintenant);
  signalerAventure();
  return r;
}

// ---------------------------------------------------------------- ce que proposent les badges

/** Lieu : les lieux de l'aventure où l'on peut se rendre. */
export async function lieuxPrepares(db: BaseQuete): Promise<{ el: LieuPrepare; lieuId?: Id }[]> {
  const e = await aventureEnCours(db);
  if (!e) return [];
  const carnet = await db.lieux.toArray();
  return e.aventure.lieux
    .filter((l) => disponible(l, e.qa))
    .map((el) => {
      const l = carnet.find((x) => x.prepare === el.id);
      return l ? { el, lieuId: l.id } : { el };
    });
}

/** Le lieu préparé, mis au carnet s'il n'y est pas encore (avec son épingle). Rend son id de carnet. */
export async function lieuAuCarnet(db: BaseQuete, elId: string, maintenant = new Date()): Promise<Id | undefined> {
  const e = await aventureEnCours(db);
  const el = e?.aventure.lieux.find((l) => l.id === elId);
  if (!e || !el) return undefined;
  const tous = await db.lieux.toArray();
  let lieu = tous.find((l) => l.prepare === el.id) ?? tous.find((l) => cleNom(l.nom) === cleNom(el.nom));
  const positions: Record<string, Position> = { ...(lieu?.positions ?? {}) };
  for (const c of e.aventure.cartes) {
    const reel = e.qa.cartes?.[c.id];
    const p = c.epingles[el.id];
    if (reel && p) positions[reel] = p;
  }
  if (!lieu) {
    lieu = { id: crypto.randomUUID(), nom: el.nom.trim() || t('aventure.lieuSansNom'), type: el.type, eau: el.eau, visites: [], creeLe: maintenant.toISOString() };
  }
  await db.lieux.put({ ...lieu, prepare: el.id, ...(Object.keys(positions).length ? { positions } : {}) });
  return lieu.id;
}

/** Rencontre : les PNJ de l'aventure qu'on peut croiser ici. */
export async function pnjsPrepares(db: BaseQuete): Promise<{ el: PnjPrepare; pnjId?: Id }[]> {
  const e = await aventureEnCours(db);
  if (!e) return [];
  const lieu = await lieuPrepareActuel(db);
  const carnet = await db.pnjs.toArray();
  return e.aventure.pnjs
    .filter((p) => disponible(p, e.qa) && ici(p, lieu))
    .map((el) => {
      const p = carnet.find((x) => x.prepare === el.id);
      return p ? { el, pnjId: p.id } : { el };
    });
}

/** Le PNJ préparé, mis au carnet s'il n'y est pas encore. Rend son id de carnet. */
export async function pnjAuCarnet(db: BaseQuete, elId: string, maintenant = new Date()): Promise<Id | undefined> {
  const e = await aventureEnCours(db);
  const el = e?.aventure.pnjs.find((p) => p.id === elId);
  if (!e || !el) return undefined;
  const deja = (await db.pnjs.toArray()).find((p) => p.prepare === el.id);
  if (deja) return deja.id;
  const lieuId = el.lieuId ? (await db.lieux.toArray()).find((l) => l.prepare === el.lieuId)?.id : undefined;
  const { description: _, lieuId: __, chapitreId: ___, id: ____, ...fiche } = el;
  const pnj = {
    ...Object.fromEntries(Object.entries(fiche).filter(([, v]) => v !== undefined && v !== '')),
    nom: el.nom.trim() || t('jeu.inconnu'),
    id: crypto.randomUUID(),
    rencontres: [],
    creeLe: maintenant.toISOString(),
    prepare: el.id,
    ...(lieuId ? { lieuId } : {}),
  };
  await db.pnjs.put(pnj as never);
  return pnj.id;
}

export type TrouvaillePreparee = { sorte: 'indice'; el: IndicePrepare } | { sorte: 'tresor'; el: TresorPrepare };

/** Trouvaille : les indices et trésors de l'aventure à trouver ici. */
export async function trouvaillesPreparees(db: BaseQuete): Promise<TrouvaillePreparee[]> {
  const e = await aventureEnCours(db);
  if (!e) return [];
  const lieu = await lieuPrepareActuel(db);
  const trouves = new Set(e.qa.reveles);
  return [
    ...e.aventure.indices.filter((i) => disponible(i, e.qa) && ici(i, lieu) && !trouves.has(i.id)).map((el) => ({ sorte: 'indice' as const, el })),
    ...e.aventure.tresors.filter((t) => disponible(t, e.qa) && ici(t, lieu) && !trouves.has(t.id)).map((el) => ({ sorte: 'tresor' as const, el })),
  ];
}

/** Trouver un indice ou un trésor préparé : il entre au carnet (ou dans la bourse), et se révèle. */
export async function trouverPrepare(db: BaseQuete, entreeId: Id, t: TrouvaillePreparee, maintenant = new Date()): Promise<void> {
  const { ajouterTrouvaille } = await import('./jeu');
  if (t.sorte === 'indice') {
    await ajouterTrouvaille(db, entreeId, { type: 'indice', texte: t.el.texte }, maintenant);
    const dernier = (await db.indices.toArray()).filter((i) => i.texte === t.el.texte.trim() && !i.prepare).at(-1);
    if (dernier) await db.indices.update(dernier.id, { prepare: t.el.id });
  } else {
    if (t.el.nom.trim()) {
      await ajouterTrouvaille(
        db,
        entreeId,
        { type: 'objet', nom: t.el.nom, quantite: Math.max(1, t.el.quantite), sorte: t.el.sorte, ...(t.el.valeurPo ? { valeurPo: t.el.valeurPo } : {}) },
        maintenant,
      );
    }
    if (t.el.pieces && (t.el.pieces.po || t.el.pieces.pa || t.el.pieces.pc)) {
      await ajouterTrouvaille(db, entreeId, { type: 'pieces', pieces: t.el.pieces }, maintenant);
    }
  }
  await surEvenement(db, { sorte: t.sorte, id: t.el.id }, maintenant);
}

/** Les rencontres de l'aventure qui attendent ici. */
export async function rencontresPreparees(db: BaseQuete): Promise<RencontrePreparee[]> {
  const e = await aventureEnCours(db);
  if (!e) return [];
  const lieu = await lieuPrepareActuel(db);
  const vaincues = new Set(e.qa.reveles);
  return e.aventure.rencontres.filter((r) => disponible(r, e.qa) && ici(r, lieu) && !vaincues.has(r.id));
}

/** La rencontre engagée : sa victoire, notée au journal, compte pour l'aventure. */
export async function engagerRencontre(db: BaseQuete, id: string): Promise<void> {
  await db.meta.put({ cle: 'rencontreAventure', valeur: id });
}

/** Appelé quand un combat est noté (badge Combat, fin de mêlée). */
export async function apresCombat(db: BaseQuete, issue: string, maintenant = new Date()): Promise<void> {
  const id = (await db.meta.get('rencontreAventure'))?.valeur as string | undefined;
  if (!id) return;
  await db.meta.delete('rencontreAventure');
  if (issue !== 'victoire') return;
  const e = await aventureEnCours(db);
  if (!e) return;
  await reveler(db, e, id, undefined);
  await surEvenement(db, { sorte: 'rencontre', id }, maintenant);
}

export { AVENTURE_TABLES };
