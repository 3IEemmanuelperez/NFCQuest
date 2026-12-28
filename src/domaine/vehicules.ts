// 6.69 : le Garage. Les véhicules qui ne sont pas du médiéval : la Questaberge, le zeppelin, l'avion, et
// tous ceux qu'on crée, pas à pas, comme une créature. Une fiche au profil du SRD 5.2.1 (vitesse, équipage,
// passagers, cargaison, CA, PV, seuil de dégâts, coût), une part « moderne » (époque, motorisation,
// carburant, autonomie, plafond), un armement, et une famille qui lui donne son allure en voyage.
import type { BaseQuete } from '../donnees/base';
import { locale, t } from '../i18n';
import type { Moyen } from './voyage';
import type { Interieur3D, Modele3D } from './modele3d';

export const FAMILLES_VEHICULE = ['spatial', 'avion', 'dirigeable', 'navire', 'terrestre'] as const;
export type FamilleVehicule = (typeof FAMILLES_VEHICULE)[number];

export const EPOQUES = ['medievale', 'vapeur', 'moderne', 'futuriste'] as const;
export type Epoque = (typeof EPOQUES)[number];

export interface ArmeVehicule {
  nom: string;
  /** Le bonus au jet d'attaque. */
  attaque: number;
  /** Les dégâts, en formule (« 3d10 + 4 »). */
  degats: string;
  typeDegats: string;
  portee: string;
}

/** 6.107 : la propulsion d'un avion : l'hélice, la réaction, le supersonique. */
export type Propulsion = 'helice' | 'reaction' | 'supersonique';
export const PROPULSIONS: Propulsion[] = ['helice', 'reaction', 'supersonique'];

export interface Vehicule {
  id: string;
  nom: string;
  famille: FamilleVehicule;
  epoque: Epoque;
  description: string;
  /** Vitesse de croisière, en km/h. */
  vitesse: number;
  equipage: number;
  passagers: number;
  /** En tonnes. */
  cargaison: number;
  ca: number;
  pv: number;
  /** Seuil de dégâts : en dessous, un coup ne l'entame pas (SRD). 0 : aucun. */
  seuil: number;
  cout: string;
  motorisation: string;
  carburant: string;
  /** En km ; 0 : sans limite (ou sans objet). */
  autonomie: number;
  /** Altitude maximale, en mètres ; 0 : sans objet. */
  plafond: number;
  armes: ArmeVehicule[];
  /** 6.80 : son modèle 3D, importé (fait dans Blender ou ailleurs). */
  modele3d?: Modele3D;
  /** 6.98 : son intérieur, importé à part (un autre fichier 3D, avec ses points de vue). */
  interieur3d?: Interieur3D;
  /** 6.102 : un vaisseau autonome : on le croise dans l'espace, il vit sa vie (aucun combat). */
  autonome?: true;
  /** 6.107 : la propulsion d'un avion (pour ses bruits) ; rien : l'hélice. */
  propulsion?: Propulsion;
  /** Ceux du Garage d'origine (on ne les efface pas ; on en part pour créer le sien). */
  integre?: true;
  creeLe: string;
}

/** Le moyen de voyage d'une famille de véhicules : sa vitesse sur la route, sa façon d'aller. */
export const MOYEN_DE_FAMILLE: Record<FamilleVehicule, Moyen> = {
  spatial: 'questaberge',
  avion: 'avion',
  dirigeable: 'dirigeable',
  navire: 'bateau',
  terrestre: 'voiture',
};

/** Les époques où le moteur compte : la part « moderne » de la fiche. */
export const aUnMoteur = (e: Epoque) => e !== 'medievale';

const ORIGINE = '2026-12-24T00:00:00.000Z';

/** Le Garage d'origine. Leurs textes suivent la langue de l'app. */
export function vehiculesIntegres(): Vehicule[] {
  return [
    {
      id: 'questaberge',
      nom: 'Questaberge',
      famille: 'spatial',
      epoque: 'futuriste',
      description: t('vehicule.questaberge.description'),
      vitesse: 30000,
      equipage: 12,
      passagers: 40,
      cargaison: 200,
      ca: 18,
      pv: 900,
      seuil: 25,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.questaberge.moteur'),
      carburant: t('vehicule.questaberge.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.74 : l'USS Questerprise, le vaisseau du frère : une soucoupe, et nos quatre réacteurs.
    {
      id: 'questerprise',
      nom: 'USS Questerprise',
      famille: 'spatial',
      epoque: 'futuriste',
      description: t('vehicule.questerprise.description'),
      vitesse: 40000,
      equipage: 30,
      passagers: 120,
      cargaison: 150,
      ca: 19,
      pv: 850,
      seuil: 25,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.questerprise.moteur'),
      carburant: t('vehicule.questerprise.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.78 : deux corsaires de l'espace, en hommage au grand mangaka des pirates des étoiles (des dessins à nous).
    {
      id: 'quest-of-the-stars',
      nom: 'Quest of the Stars',
      famille: 'spatial',
      epoque: 'futuriste',
      description: t('vehicule.etoiles.description'),
      vitesse: 40000,
      equipage: 40,
      passagers: 20,
      cargaison: 200,
      ca: 20,
      pv: 900,
      seuil: 25,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.corsaire.moteur'),
      carburant: t('vehicule.corsaire.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [{ nom: t('vehicule.corsaire.canons'), attaque: 10, degats: '10d10', typeDegats: t('vehicule.corsaire.energie'), portee: t('vehicule.corsaire.portee') }],
      integre: true,
      creeLe: ORIGINE,
    },
    {
      id: 'quest-of-shadows',
      nom: 'Quest of Shadows',
      famille: 'spatial',
      epoque: 'futuriste',
      description: t('vehicule.ombres.description'),
      vitesse: 40000,
      equipage: 60,
      passagers: 10,
      cargaison: 300,
      ca: 21,
      pv: 1100,
      seuil: 25,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.corsaire.moteur'),
      carburant: t('vehicule.corsaire.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [{ nom: t('vehicule.corsaire.canons'), attaque: 10, degats: '12d10', typeDegats: t('vehicule.corsaire.energie'), portee: t('vehicule.corsaire.portee') }],
      integre: true,
      creeLe: ORIGINE,
    },
    {
      id: 'zeppelin',
      nom: t('vehicule.zeppelin.nom'),
      famille: 'dirigeable',
      epoque: 'moderne',
      description: t('vehicule.zeppelin.description'),
      vitesse: 40,
      equipage: 8,
      passagers: 20,
      cargaison: 10,
      ca: 13,
      pv: 300,
      seuil: 10,
      cout: t('vehicule.po', { n: '40 000' }),
      motorisation: t('vehicule.zeppelin.moteur'),
      carburant: t('vehicule.zeppelin.carburant'),
      autonomie: 6000,
      plafond: 2000,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.71 : le même, version steampunk, pour les mondes de fantasy ; 6.74 : le Questafière, et son anneau.
    {
      id: 'zeppelin-vapeur',
      nom: 'Questafière',
      famille: 'dirigeable',
      epoque: 'vapeur',
      description: t('vehicule.zeppelinVapeur.description'),
      vitesse: 30,
      equipage: 10,
      passagers: 16,
      cargaison: 12,
      ca: 13,
      pv: 320,
      seuil: 10,
      cout: t('vehicule.po', { n: '30 000' }),
      motorisation: t('vehicule.zeppelinVapeur.moteur'),
      carburant: t('vehicule.zeppelinVapeur.carburant'),
      autonomie: 3000,
      plafond: 1500,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    {
      id: 'avion',
      nom: t('vehicule.avion.nom'),
      famille: 'avion',
      epoque: 'moderne',
      description: t('vehicule.avion.description'),
      vitesse: 260,
      equipage: 3,
      passagers: 21,
      cargaison: 2.7,
      ca: 14,
      pv: 200,
      seuil: 10,
      cout: t('vehicule.po', { n: '60 000' }),
      motorisation: t('vehicule.avion.moteur'),
      carburant: t('vehicule.avion.carburant'),
      autonomie: 2400,
      plafond: 7000,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.78 : la Questagolfière, la montgolfière, menée par le vent.
    {
      id: 'questagolfiere',
      nom: 'Questagolfière',
      famille: 'dirigeable',
      epoque: 'vapeur',
      description: t('vehicule.montgolfiere.description'),
      vitesse: 15,
      equipage: 1,
      passagers: 4,
      cargaison: 0.3,
      ca: 10,
      pv: 60,
      seuil: 0,
      cout: t('vehicule.po', { n: '5 000' }),
      motorisation: t('vehicule.montgolfiere.moteur'),
      carburant: t('vehicule.montgolfiere.carburant'),
      autonomie: 60,
      plafond: 3000,
      armes: [],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.74 : le Questanilus, sous-marin d'après le Nautilus de Jules Verne, son anneau-soleil autour de la coque.
    {
      id: 'questanilus',
      nom: 'Questanilus',
      famille: 'navire',
      epoque: 'vapeur',
      description: t('vehicule.questanilus.description'),
      vitesse: 90,
      equipage: 20,
      passagers: 12,
      cargaison: 40,
      ca: 17,
      pv: 600,
      seuil: 20,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.questanilus.moteur'),
      carburant: t('vehicule.questanilus.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [{ nom: t('vehicule.questanilus.eperon'), attaque: 9, degats: '6d10 + 6', typeDegats: t('vehicule.questanilus.perforant'), portee: t('vehicule.questanilus.contact') }],
      integre: true,
      creeLe: ORIGINE,
    },
    // 6.77 : le Quest of the Seas, le navire pirate noir, voiles noires et pavillon noir.
    {
      id: 'questacorsaire',
      nom: 'Quest of the Seas',
      famille: 'navire',
      epoque: 'medievale',
      description: t('vehicule.questacorsaire.description'),
      vitesse: 15,
      equipage: 40,
      passagers: 20,
      cargaison: 100,
      ca: 15,
      pv: 500,
      seuil: 15,
      cout: t('vehicule.horsDePrix'),
      motorisation: t('vehicule.questacorsaire.moteur'),
      carburant: t('vehicule.questacorsaire.carburant'),
      autonomie: 0,
      plafond: 0,
      armes: [{ nom: t('vehicule.questacorsaire.canons'), attaque: 6, degats: '8d10', typeDegats: t('vehicule.questacorsaire.contondant'), portee: t('vehicule.questacorsaire.portee') }],
      integre: true,
      creeLe: ORIGINE,
    },
  ];
}

/** Une fiche neuve, pour la création pas à pas (ou à partir d'un modèle). */
export function nouveauVehicule(modele?: Vehicule): Vehicule {
  const base: Vehicule = modele
    ? { ...modele, armes: modele.armes.map((a) => ({ ...a })), nom: t('vehicule.copie', { nom: modele.nom }) }
    : {
        id: '',
        nom: '',
        famille: 'avion',
        epoque: 'moderne',
        description: '',
        vitesse: 200,
        equipage: 2,
        passagers: 4,
        cargaison: 1,
        ca: 13,
        pv: 100,
        seuil: 5,
        cout: '',
        motorisation: '',
        carburant: '',
        autonomie: 1000,
        plafond: 0,
        armes: [],
        creeLe: '',
      };
  const { integre: _integre, ...reste } = base;
  return { ...reste, id: `vehicule-${crypto.randomUUID()}`, creeLe: new Date().toISOString() };
}

const nombre = (x: unknown, defaut: number, min = 0) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(min, x) : defaut);

/** Une fiche propre : nom tenu, nombres positifs, armes complètes. */
export function nettoyerVehicule(v: Vehicule): Vehicule {
  return nettoyerPropulsion({
    ...v,
    nom: v.nom.trim(),
    description: v.description.trim(),
    vitesse: nombre(v.vitesse, 0),
    equipage: Math.round(nombre(v.equipage, 0)),
    passagers: Math.round(nombre(v.passagers, 0)),
    cargaison: nombre(v.cargaison, 0),
    ca: Math.round(nombre(v.ca, 10, 1)),
    pv: Math.round(nombre(v.pv, 1, 1)),
    seuil: Math.round(nombre(v.seuil, 0)),
    cout: v.cout.trim(),
    motorisation: v.motorisation.trim(),
    carburant: v.carburant.trim(),
    autonomie: nombre(v.autonomie, 0),
    plafond: nombre(v.plafond, 0),
    armes: v.armes.filter((a) => a.nom.trim()).map((a) => ({ ...a, nom: a.nom.trim(), degats: a.degats.trim(), typeDegats: a.typeDegats.trim(), portee: a.portee.trim() })),
  });
}

/** 6.107 : un avion n'a de propulsion que s'il est un avion, et une connue. */
export function nettoyerPropulsion(v: Vehicule): Vehicule {
  if (v.famille === 'avion' && v.propulsion && PROPULSIONS.includes(v.propulsion)) return v;
  const { propulsion: _p, ...reste } = v;
  return reste;
}

/** Tout le Garage : ceux d'origine, puis les siens, par ordre de création. */
export async function listerVehicules(db: BaseQuete): Promise<Vehicule[]> {
  const siens = (await db.vehicules.toArray()).sort((a, b) => a.creeLe.localeCompare(b.creeLe));
  return [...vehiculesIntegres(), ...siens];
}

export async function lireVehicule(db: BaseQuete, id: string): Promise<Vehicule | undefined> {
  return vehiculesIntegres().find((v) => v.id === id) ?? (await db.vehicules.get(id));
}

export async function enregistrerVehicule(db: BaseQuete, v: Vehicule): Promise<Vehicule> {
  if (v.integre) throw new Error(t('vehicule.integreIntouchable'));
  const propre = nettoyerVehicule(v);
  if (!propre.nom) throw new Error(t('vehicule.ilFautNom'));
  await db.vehicules.put(propre);
  return propre;
}

export async function supprimerVehicule(db: BaseQuete, id: string): Promise<void> {
  if (vehiculesIntegres().some((v) => v.id === id)) return;
  await db.vehicules.delete(id);
}

/** Le véhicule d'un voyage, tel que le trajet le garde. */
export interface VehiculeDuTrajet {
  id: string;
  nom: string;
  famille: FamilleVehicule;
}
export const vehiculeDuTrajet = (v: Vehicule): VehiculeDuTrajet => ({ id: v.id, nom: v.nom, famille: v.famille });

/** Un trajet en vaisseau spatial (la Questaberge, ou un vaisseau à soi, ou un trajet d'avant le Garage). */
export const trajetSpatial = (tr: { moyen?: Moyen; vehicule?: VehiculeDuTrajet } | undefined): boolean =>
  !!tr && (tr.vehicule ? tr.vehicule.famille === 'spatial' : tr.moyen === 'questaberge');

// ------------------------------------------------------------------ du Garage au badge Route

/**
 * Le véhicule choisi dans le Garage (« Voyager avec »), gardé le temps d'arriver au départ de la Route.
 * La Route le prend une fois, puis l'oublie.
 */
let voulu: string | undefined;
export function vouloirVehicule(id: string | undefined) {
  voulu = id;
}
export function prendreVehiculeVoulu(): string | undefined {
  const v = voulu;
  voulu = undefined;
  return v;
}

/** Une ligne de la fiche : « 260 km/h », « 2,7 t »… dans la langue de l'app. */
export function chiffre(n: number): string {
  return n.toLocaleString(locale(), { maximumFractionDigits: 2 });
}
