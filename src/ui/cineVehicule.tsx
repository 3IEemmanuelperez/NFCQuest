// 6.74 : la cinématique d'un véhicule du Garage, quel qu'il soit : le vaisseau spatial (la Questaberge, ou l'USS
// Questerprise), l'avion, le dirigeable (le zeppelin, ou le Questafière et son anneau), le Questanilus.
import { useEffect, useState } from 'preact/hooks';
import { modeleQuestOfShadows, modeleQuestOfTheStars } from './corsairesEspace';
import { modeleImporte } from './modeles3d';
import type { ModeleVaisseau } from './nef';
import { base } from '../donnees/base';
import { CineCorsaire } from './voyageCorsaire';
import type { AspectPlanete, MondePlanete } from '../domaine/lieux';
import type { Scene } from '../domaine/paysage';
import { lireVehicule, type FamilleVehicule, type Vehicule } from '../domaine/vehicules';
import { modeleQuesterprise } from './questerprise';
import { CineAvion } from './voyageAvion';
import { CineDirigeable } from './voyageDirigeable';
import { CineQuestanilus } from './voyageQuestanilus';
import { CineSpatiale, type SonsVoyage } from './voyageSpatial';

export interface VehiculeCine {
  id: string;
  nom: string;
  famille: FamilleVehicule;
}

/** Ce véhicule a-t-il sa cinématique ? (Sans véhicule : la Questaberge, oui.) */
export function aUneCinematique(v: VehiculeCine | undefined): boolean {
  if (!v) return true;
  return v.famille === 'spatial' || v.famille === 'avion' || v.famille === 'dirigeable' || v.id === 'questanilus' || v.id === 'questacorsaire';
}

/** Le mot du bouton du Garage : on voit décoller un vaisseau, larguer un dirigeable, plonger le Questanilus. */
export const cleRevoir = (v: VehiculeCine) => (v.id === 'questanilus' ? 'garage.plongee' : v.id === 'questacorsaire' ? 'garage.appareillage' : v.famille === 'dirigeable' ? 'garage.envol' : 'garage.decollage');

export function CineVehicule({
  sens,
  vehicule,
  nom,
  scene,
  sons,
  aspect,
  monde,
  titre = true,
  onFin,
}: {
  sens: 'depart' | 'arrivee';
  vehicule: VehiculeCine | undefined;
  nom: string;
  scene: Scene;
  sons?: SonsVoyage;
  aspect?: AspectPlanete | undefined;
  /** 6.79 : la planète sur mesure du lieu, s'il en a une. */
  monde?: MondePlanete | undefined;
  /** Dire le nom du véhicule avec le titre (en voyage, oui). */
  titre?: boolean;
  onFin: () => void;
}) {
  const v = vehicule;
  // 6.80 : un vaisseau à soi qui a son modèle 3D importé : on le prend (la fiche entière, ou relue par son id).
  const direct = v && 'modele3d' in v ? modeleImporte(v as { modele3d?: Vehicule['modele3d'] }) : undefined;
  const aRelire = !!v && v.famille === 'spatial' && v.id.startsWith('vehicule-') && !direct;
  const [relu, setRelu] = useState<{ m?: ModeleVaisseau | undefined }>();
  useEffect(() => {
    if (!aRelire) return;
    void lireVehicule(base, v!.id).then((x) => setRelu({ m: x ? modeleImporte(x) : undefined }));
  }, []);
  const nomV = titre && v ? { vaisseau: v.nom } : {};
  const commun = { sens, nom, scene, ...(sons ? { sons } : {}), onFin, ...nomV };
  if (v?.famille === 'avion') return <CineAvion {...commun} />;
  if (v?.famille === 'dirigeable') return <CineDirigeable {...commun} style={v.id === 'zeppelin-vapeur' ? 'steampunk' : v.id === 'questagolfiere' ? 'montgolfiere' : 'moderne'} />;
  if (v?.id === 'questanilus') return <CineQuestanilus {...commun} />;
  if (v?.id === 'questacorsaire') return <CineCorsaire {...commun} />;
  if (aRelire && !relu) return <div class="cine" />;
  const importe = direct ?? relu?.m;
  const modele = importe ? importe : v?.id === 'questerprise' ? modeleQuesterprise() : v?.id === 'quest-of-the-stars' ? modeleQuestOfTheStars() : v?.id === 'quest-of-shadows' ? modeleQuestOfShadows() : undefined;
  return <CineSpatiale {...commun} aspect={aspect} monde={monde} {...(modele ? { modele } : {})} />;
}
