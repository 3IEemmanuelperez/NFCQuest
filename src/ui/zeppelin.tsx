// 6.61 : le zeppelin (en Bêta) : le voyage ultime des années folles, au-dessus de la Nature. Il vole lentement,
// vu de derrière : ↶ ↷ (le doigt gardé) le font virer, ▲ ▼ règlent les moteurs (jusqu'à 40 km/h, pas plus : on
// est là pour rêver). Il se pose où la terre le permet, et repart ; au décollage, la caméra le regarde de flanc
// monter dans le ciel, puis se glisse derrière lui. Glisser sur la vue la fait tourner ; « Vue arrière » la ramène.
import { CarteDuCiel } from './carteDuCiel';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { lireEtat } from '../domaine/jeu';
import { meteoDuDonjon } from '../domaine/intemperies';
import { hasardDeLaDemiJournee, nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { distanceAuFeu, etageNature, lignesDe, METRES_PAR_CASE, obstacleEn, peutSePoser, pisteEn, VAISSEAUX_PILOTES, type Nature, type PlaceEnvol } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { astres, astresMaintenant, EscaleDuCiel, peindreBoussole, tempsEnMer } from './aLaBarre';
import { doitRecentrer, ileSous, ilePlusProche, natureDeMer, versMer } from '../domaine/volMer';
import type { Navigation } from '../domaine/navigation';
import { cielActuel } from './cielVivant';
import { LAMPES_VAISSEAU, persoDeVisite } from './visiteInterieur3d';
import { chargerVaisseauxPerso, echelleCamera, vaisseauPerso, type VaisseauPerso } from './vaisseauxPerso';
import { creerSonMoteur, type SonMoteur } from './sonsMoteur';
import { CommandesInterieur, dessinerVisite, entrer, nouvelleVisite, ORIGINE_INTERIEUR, regardDe, ToileInterieure, tournerTete, versVehicule } from './vueInterieure';
import { interieurDe, versMonde } from '../domaine/interieurs';
import { planCinema, plansCinema } from '../domaine/cameraCinema';
import { nouvelleAscension } from '../domaine/bivouac';
import { etatDeDepart, genererSysteme, graineDe } from '../domaine/espace';
import { genererMonde } from './monde';
import { altitudeCran, classeAtterrissage, genererMassif, PLAFOND_DIRIGEABLE, type ClasseAltitude } from '../domaine/nature';
import { armerAerien, POSE_AVION, solEn, type MoteurAerien, type SceneAerienne, type StyleZep, type V3 } from './aerien';
import { CarteNaturePlein } from './carteNature';
import { COTES_AILERON, lireAileron } from '../domaine/aileron';
import { imageDe, PanneauAileron } from './aileron';
import { Bouton } from './commun';
import { Intemperies } from './intemperies';
import { useReglages } from './reglages';
import { usePleinEcran } from './pleinEcran';
import { Orbites } from './orbites';
import { canopeeDe } from './arbres';
import { placerArbres } from './aerien';
import { absenceDe, messageAbsence, messageNouveauPays, paysSuivant, rattraperVoyage, surRetour, tempsDeRoute } from './voyageLibre';
import { entreeDuPays, sortieDuPays } from '../domaine/voyageLibre';

/** Les régimes des moteurs, en km/h : le vol stationnaire, la flânerie, la croisière, et le grand large. */
export const ALLURES_ZEP = [0, 12, 24, 40] as const;
/** 6.74 : l'USS Questerprise se pilote comme le zeppelin, mais il file : jusqu'à 300 km/h. */
export const ALLURES_QUESTERPRISE = [0, 60, 150, 300] as const;
/** 6.78 : la Questagolfière va où le vent la porte : de l'immobilité au grand vent, en km/h. */
export const ALLURES_MONTGOLFIERE = [0, 8, 15, 25] as const;

/** 6.78 : le nom d'un vaisseau de l'espace, sous ses formes (en tête de phrase, dans la phrase, « du », le titre). */
export function nomsVaisseau(style: StyleZep, perso?: string): Record<'Vaisseau' | 'vaisseau' | 'duVaisseau' | 'titre', string> {
  // 6.99 : son propre vaisseau, par son nom.
  if (perso) return { Vaisseau: t('qst.perso.Le', { nom: perso }), vaisseau: t('qst.perso.le', { nom: perso }), duVaisseau: t('qst.perso.du', { nom: perso }), titre: perso };
  const st = style === 'etoiles' || style === 'ombres' ? style : 'questerprise';
  return {
    Vaisseau: t(`qst.nom.${st}.Le` as 'qst.titre'),
    vaisseau: t(`qst.nom.${st}.le` as 'qst.titre'),
    duVaisseau: t(`qst.nom.${st}.du` as 'qst.titre'),
    titre: t(`qst.nom.${st}.titre` as 'qst.titre'),
  };
}
/** 6.78 : les textes d'un dirigeable selon ce qu'on a pris : zeppelin, vaisseau de l'espace, montgolfière. */
export const prefixeDirigeable = (style: StyleZep | undefined): 'zep' | 'qst' | 'mgf' =>
  style && VAISSEAUX_PILOTES.includes(style) ? 'qst' : style === 'montgolfiere' ? 'mgf' : 'zep';
/** La ligne du journal quand la Compagnie embarque. */
export function journalEmbarque(appareil: 'zep' | 'avion', style: StyleZep | undefined, nom: string, perso?: string): string {
  if (appareil === 'avion') return t('avion.journalEmbarque', { nom });
  const pre = prefixeDirigeable(style);
  return t(`${pre}.journalEmbarque` as 'zep.journalEmbarque', { nom, ...(pre === 'qst' ? nomsVaisseau(style!, vaisseauPerso(perso)?.nom) : {}) } as never);
}
/** La hauteur de croisière au-dessus du relief, en mètres ; la nacelle touche le sol à 16 m sous le centre. */
export const CROISIERE = 170;
export const POSE = 16;
const VIRAGE = (3 * Math.PI) / 180;

type Phase = 'pose' | 'decollage' | 'vol' | 'atterrissage' | 'roulage';

/** 6.70 : l'avion. Ses régimes (km/h), sa hauteur de croisière, son virage, sa vitesse pour s'arracher du sol. */
export const ALLURES_AVION = [0, 180, 260, 320] as const;
const CROISIERE_AVION = 300;
/** 6.111 : le plus bas où l'on vole, au-dessus du sol ou de la cime des arbres : 15 m en avion, 20 m en dirigeable
 * (son ventre est à 16 m sous lui quand il est posé). */
export const PLANCHER_AVION = 15;
export const PLANCHER_DIRIGEABLE = 20;
/** 6.111 : en vrai voyage, ce que l'on garde en passant d'un pays à l'autre (l'allure, l'altitude réglée, la vue). */
let reprise: { allure: number; ajout: number; vitesse: number; message: string } | undefined;

/**
 * 6.76 : les angles de caméra autour de l'appareil. 0 : derrière (la vue de croisière). Puis, d'un côté (n > 0) comme
 * de l'autre (n < 0) : derrière et au-dessus, de flanc, devant et de loin, et tout bas, levée vers lui.
 */
export function angleCamera(n: number, repos: { haut: number; dist: number }): { yaw: number; haut: number; dist: number } {
  const c = Math.sign(n);
  const D = repos.dist;
  switch (Math.abs(n)) {
    case 1:
      return { yaw: 0.5 * c, haut: 0.78, dist: D * 1.15 };
    case 2:
      return { yaw: (Math.PI / 2) * c, haut: 0.12, dist: D * 0.85 };
    case 3:
      return { yaw: 2.6 * c, haut: 0.2, dist: D * 1.9 };
    case 4:
      return { yaw: 1.0 * c, haut: -0.28, dist: D * 0.7 };
    default:
      return { yaw: 0, haut: repos.haut, dist: D };
  }
}
const VIRAGE_AVION = (9 * Math.PI) / 180;
/** 6.81 : sur la carte, l'avion avance cinq fois moins vite que ne le dit son compteur (on a le temps de regarder). */
export const ECHELLE_AVION = 1 / 5;
const ROTATION = 40;
/** Au sol, l'avion à train classique repose queue basse. */
const ASSIETTE_SOL = 0.19;
const ROMAINS = ['I', 'II', 'III', 'IV'];

const virer = (a: number, b: number) => ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Où débarquer, près du zeppelin posé : une case praticable à son flanc. */
/**
 * 6.117 : une région d'une planète, toujours la même pour la même place : (0, 0), celle où l'on s'est posé (le
 * relief tiré de la graine de l'astre, comme à l'atterrissage) ; les autres, de cette graine et de leur place.
 */
export function regionDePlanete(graine: number, region: { x: number; y: number }, classe: Exclude<ClasseAltitude, 'sol'>): Nature {
  const g = region.x === 0 && region.y === 0 ? graine : Math.abs((graine * 31 + region.x * 7919 + region.y * 104729) % 2147483646) + 1;
  let n = (g % 2147483646) + 1;
  return genererMassif(() => ((n = (n * 16807) % 2147483647), n / 2147483647), classe, 700);
}

export function caseDeDebarquement(nat: Nature, x: number, y: number, cap: number): { x: number; y: number } {
  for (let r = 1.5; r < 8; r += 0.5)
    for (let k = 0; k < 12; k++) {
      const a = cap + Math.PI / 2 + (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (!obstacleEn(nat.hm, nat.n, px, py, lignesDe(nat))) return { x: px, y: py };
    }
  return { x, y };
}

export function PartieZeppelin({
  initial,
  envol,
  onDebarquer,
  onSortir,
  appareil = 'zep',
  atterrir,
  onChangerCarte,
  depuisEspace,
}: {
  initial: Donjon;
  /** 6.82 : on arrive au-dessus d'une plateforme de montagne (un massif régénéré) : on s'y pose aussitôt. */
  atterrir?: boolean;
  /** 6.82 : on change de carte (vers un massif, ou de retour au pays) : la partie se relance sur la nouvelle. */
  onChangerCarte?: (d: Donjon, mode: 'atterrir' | 'reprendre' | 'espace' | 'navire') => void;
  /** 6.84 : on revient de l'espace, au-dessus de notre planète. */
  depuisEspace?: boolean;
  /** 6.70 : le zeppelin, ou l'avion. */
  appareil?: 'zep' | 'avion';
  /** On vient d'embarquer : il décolle de lui-même. */
  envol?: boolean;
  onDebarquer: (d: Donjon) => void;
  onSortir: () => void;
}) {
  const reg = useReglages();
  const nat = initial.nature!;
  const toile = useRef<HTMLCanvasElement>(null);
  const boussole = useRef<HTMLCanvasElement>(null);
  const [erreur, setErreur] = useState(false);
  const [message, setMessage] = useState<string>();
  const [carte, setCarte] = useState(false);
  /** 6.88 : la carte du ciel (dans la fenêtre de la carte). */
  const [cielVu, setCielVu] = useState(false);
  const [aileron, setAileron] = useState(false);
  const moteurRef = useRef<MoteurAerien | undefined>(undefined);
  const sonAvion = useRef<SonMoteur | undefined>(undefined);
  // L'état du vol vit dans une ref (il change à chaque image) ; l'affichage se rafraîchit quatre fois par seconde.
  const A = appareil === 'avion';
  /** Les textes : ceux du zeppelin, ou ceux de l'avion. */
  /** 6.74 : l'USS Questerprise, piloté comme un dirigeable (ses textes à lui). */
  const Q = !A && VAISSEAUX_PILOTES.includes(nat.zepStyle ?? 'moderne');
  /** 6.78 : la Questagolfière (la montgolfière) : lente, menée par le vent, sans hélices. */
  const M = !A && nat.zepStyle === 'montgolfiere';
  const pre = A ? 'avion' : prefixeDirigeable(nat.zepStyle);
  const k = (cle: string) => `${pre}.${cle}` as 'zep.decollage';
  // 6.99 : son propre vaisseau (chargé du Garage, s'il ne l'est pas encore) ; 6.108 : ou son propre avion.
  const idPerso = A ? nat.avionPerso : nat.vaisseauPerso;
  const [, persoPret] = useState(0);
  useEffect(() => {
    if (idPerso && !vaisseauPerso(idPerso)) void chargerVaisseauxPerso(base).then(() => persoPret((x) => x + 1));
  }, []);
  const noms = Q ? nomsVaisseau(nat.zepStyle!, vaisseauPerso(nat.vaisseauPerso)?.nom) : {};
  /** Un texte de ce qu'on pilote, avec le nom du vaisseau s'il en faut un. */
  const tq = (cle: string, v: Record<string, string | number> = {}) => t(k(cle), { ...noms, ...v } as never);
  const z0: { x: number; y: number; cap: number; pose: boolean; alt?: number; allure?: number } = (A ? nat.av : nat.zep) ?? { x: nat.px, y: nat.py, cap: nat.dir, pose: true };
  const poseH = A ? POSE_AVION : POSE;
  /** 6.82 : le zeppelin et la montgolfière montent jusqu'à 3 000 m, et se posent sur les plateformes des montagnes. */
  const DIRIG = !A && !Q;
  const ajoutMax = A ? 1200 : DIRIG ? PLAFOND_DIRIGEABLE - CROISIERE : 630;
  /** 6.111 : l'altitude de croisière, et le plancher (au ras du sol ou des arbres). */
  const BASE_ALT = A ? CROISIERE_AVION : CROISIERE;
  const PLANCHER = A ? PLANCHER_AVION : PLANCHER_DIRIGEABLE;
  const sol0 = solEn(nat, z0.x * METRES_PAR_CASE, z0.y * METRES_PAR_CASE);
  /** 6.114 : les allures de cet appareil (km/h). */
  const ALLURES_ICI: readonly number[] = A ? ALLURES_AVION : Q ? ALLURES_QUESTERPRISE : M ? ALLURES_MONTGOLFIERE : ALLURES_ZEP;
  // 6.114 : en vrai voyage, on reprend en vol à l'allure où on l'avait laissé.
  const allureGardee = initial.voyage && !z0.pose && z0.allure ? z0.allure : undefined;
  const vol = useRef({
    x: z0.x * METRES_PAR_CASE,
    z: z0.y * METRES_PAR_CASE,
    y: z0.alt ?? sol0 + (z0.pose ? poseH : A ? CROISIERE_AVION : CROISIERE),
    cap: z0.cap,
    // 6.108 : un avion qui reprend en plein vol (on vient d'en changer) garde son allure de croisière.
    allure: reprise?.allure ?? allureGardee ?? (A && !z0.pose ? 1 : 0),
    vitesse: reprise?.vitesse ?? (allureGardee ? ALLURES_ICI[allureGardee]! / 3.6 : 0),
    phase: (z0.pose ? 'pose' : 'vol') as Phase,
    debutPhase: 0,
    /** L'altitude au sol, au moment du décollage (pour régler le travelling de la caméra). */
    yDepart: 0,
    /** 6.70 : l'avion penche dans les virages, et se cabre (au sol, il repose queue basse). */
    roulis: 0,
    tangage: A && z0.pose ? ASSIETTE_SOL : 0,
    /** 6.76 : ce qu'on ajoute (ou retire) à l'altitude de croisière, en mètres ; jamais sous le plancher. */
    ajout:
      reprise?.ajout ??
      (z0.alt && !z0.pose ? Math.max(PLANCHER - BASE_ALT, Math.min(ajoutMax, Math.round((z0.alt - sol0 - BASE_ALT) / (A ? 60 : 30)) * (A ? 60 : 30))) : 0),
  });
  const [hud, setHud] = useState({ phase: vol.current.phase, allure: 0, alt: 0, mer: 0, kmh: 0, cap: z0.cap, x: z0.x, y: z0.y });
  const barre = useRef(0);
  /** 6.81 : la visite de l'intérieur (steampunk), pendant que l'appareil continue sa route. */
  const visite = useRef(nouvelleVisite(interieurDe(A ? 'avion' : 'zep', nat.zepStyle)));
  const [dedans, setDedans] = useState(false);
  const [fondu, setFondu] = useState(0);
  const [, rafraichir] = useState(0);
  // La caméra au repos : derrière, un peu au-dessus (l'avion est plus petit, on s'en approche).
  const CAM = A ? { haut: 0.2, dist: 52 } : M ? { haut: 0.2, dist: 72 } : { haut: 0.32, dist: 150 };
  const camera = useRef({ yaw: 0, haut: CAM.haut, dist: CAM.dist, glisse: false, gx: 0, gy: 0, retour: false, but: { yaw: 0, haut: CAM.haut, dist: CAM.dist } });
  /** 6.113 : la vue rapprochée (la caméra à mi-distance de l'appareil) ; on y glisse en douceur. */
  const [proche, setProche] = useState(false);
  const zoom = useRef({ vise: 1, actuel: 1 });
  zoom.current.vise = proche ? 0.5 : 1;
  /** 6.76 : l'angle de caméra choisi (0 : derrière ; de 1 à 4 d'un côté, de -1 à -4 de l'autre). */
  const [angle, setAngle] = useState(0);
  // 6.104 : la caméra cinématique (par défaut en vol) : autour de l'appareil, en plans successifs, jusqu'à ce
  // qu'on choisisse un angle, qu'on prenne la vue en main, ou qu'on monte à bord.
  const [cine, setCine] = useState(true);
  const cineRef = useRef(true);
  const cineDebut = useRef(performance.now());
  const plans = useMemo(() => plansCinema(Math.floor(Math.random() * 1e9)), []);
  const basculerCine = (oui: boolean) => {
    if (oui === cineRef.current) return;
    cineRef.current = oui;
    setCine(oui);
    if (oui) cineDebut.current = performance.now();
  };
  const viser = (n: number) => {
    basculerCine(false);
    setAngle(n);
    setMessage(n ? t(`zep.angle.${Math.abs(n) as 1}` as 'zep.angle.1') : t('zep.vueArriere'));
    Object.assign(camera.current, { retour: true, but: angleCamera(n, CAM) });
  };
  /** 6.76 : monter ou descendre (en vol), par paliers ; le plancher et le plafond tiennent. */
  const [ajout, setAjout] = useState(vol.current.ajout);
  const altitude = (d: number) => {
    const v = vol.current;
    if (v.phase !== 'vol') return;
    // Au-delà de 800 m, le dirigeable monte par paliers de 100 m.
    const grand = DIRIG && (d > 0 ? v.ajout >= 630 : v.ajout > 630);
    const [bas, haut, pas] = A ? [PLANCHER - BASE_ALT, ajoutMax, 60] : [PLANCHER - BASE_ALT, ajoutMax, grand ? 100 : 30];
    // 6.111 : du plancher, on remonte au premier palier rond.
    const a = d > 0 && v.ajout < Math.ceil(bas / pas) * pas ? Math.ceil(bas / pas) * pas : Math.max(bas, Math.min(haut, v.ajout + d * pas));
    if (a === v.ajout) return;
    v.ajout = a;
    setAjout(a);
    setMessage(t('zep.altitudeVisee', { m: (A ? CROISIERE_AVION : CROISIERE) + a }));
  };
  const horloge = useRef(0);
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  const meteoRef = useRef(tempsEnMer(undefined));
  useEffect(() => {
    if (nat.planete) return;
    void lireEtat(base).then((e) => {
      // 6.96 : au désert, son climat à lui (aride), pas le temps de la journée.
      const m = nat.desert
        ? tirerMeteo('aride', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type
        : ((e.etat === 'E0' ? undefined : e.journee?.meteo?.type) ?? tirerMeteo('tempere', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type);
      setTypeMeteo(m);
      meteoRef.current = tempsEnMer(m);
    });
  }, []);
  // 6.84 : sur un autre astre, pas de notre météo.
  const meteoVue = nat.planete ? undefined : meteoDuDonjon(typeMeteo, reg.donjonMeteos);

  /** Le zeppelin, tel qu'il est maintenant, dans la nature (en cases). */
  const naturePresente = (): Nature => {
    const v = vol.current;
    const ici = {
      x: v.x / METRES_PAR_CASE,
      y: v.z / METRES_PAR_CASE,
      cap: v.cap,
      pose: v.phase === 'pose',
      // 6.114 : en vrai voyage, l'altitude et l'allure en vol (pour reprendre comme on l'avait laissé).
      ...(initial.voyage && v.phase === 'vol' ? { alt: v.y, allure: v.allure } : {}),
    };
    return A ? { ...nat, av: ici, aBordAvion: true } : { ...nat, zep: ici, aBord: true };
  };
  /** 6.111 : figé quand on passe au pays suivant (l'ancien ne doit plus être gardé par-dessus le nouveau). */
  const fige = useRef(false);
  const garder = async () => (fige.current ? initial : enregistrerDonjon(base, { ...initial, nature: naturePresente() }));
  /** 6.108 : on change d'appareil (du même type), sur place : là où l'on est, à l'altitude où l'on est. */
  const [changerAppareil, setChangerAppareil] = useState(false);
  const changerDAppareil = async (choix: string) => {
    setChangerAppareil(false);
    const v = vol.current;
    const ici = { x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE, cap: v.cap, pose: v.phase === 'pose', ...(v.phase === 'pose' ? {} : { alt: v.y }) };
    const { vaisseauPerso: _v, avionPerso: _a, ...reste } = naturePresente();
    const perso = choix.startsWith('perso:') ? choix.slice(6) : undefined;
    const nature: Nature = A
      ? { ...reste, ...(nat.vaisseauPerso ? { vaisseauPerso: nat.vaisseauPerso } : {}), av: ici, aBordAvion: true, ...(perso ? { avionPerso: perso } : {}) }
      : { ...reste, ...(nat.avionPerso ? { avionPerso: nat.avionPerso } : {}), zep: ici, aBord: true, zepStyle: perso ? (Q ? 'questerprise' : 'moderne') : (choix as StyleZep), ...(perso ? { vaisseauPerso: perso } : {}) };
    const d = await enregistrerDonjon(base, { ...initial, nature });
    onChangerCarte?.(d, 'reprendre');
  };
  useEffect(() => {
    const id = setInterval(() => void garder(), 3000);
    return () => {
      clearInterval(id);
      void garder();
    };
  }, []);
  /**
   * 6.114 : en vrai voyage, l'appareil a continué pendant qu'on n'était pas là (l'app fermée, l'iPhone verrouillé) :
   * tout droit, à son allure, de pays en pays ; on le retrouve là où il est arrivé, à la même hauteur au-dessus du sol.
   */
  const rattraper = (absence: number) => {
    const v = vol.current;
    if (!initial.voyage || v.phase !== 'vol' || v.allure <= 0 || fige.current) return;
    const s = tempsDeRoute(initial, absence);
    if (!s) return;
    const vitesseCarte = (ALLURES_ICI[v.allure]! / 3.6) * (A ? ECHELLE_AVION : 1);
    const hauteur = v.y - solEn(nat, v.x, v.z);
    const ici = naturePresente();
    fige.current = true;
    void rattraperVoyage(initial, ici, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, v.cap, (vitesseCarte * s) / METRES_PAR_CASE, (neuf, e) => {
      const z = { x: e.x, y: e.y, cap: v.cap, pose: false, alt: solEn(neuf, e.x * METRES_PAR_CASE, e.y * METRES_PAR_CASE) + hauteur, allure: v.allure };
      return A ? { ...neuf, av: z, aBordAvion: true } : { ...neuf, zep: z, aBord: true };
    }).then((r) => {
      if (r.d && onChangerCarte) {
        reprise = { allure: v.allure, ajout: v.ajout, vitesse: v.vitesse, message: messageAbsence(absence, r.pays) };
        onChangerCarte(r.d, 'reprendre');
        return;
      }
      fige.current = false;
      v.x = r.x * METRES_PAR_CASE;
      v.z = r.y * METRES_PAR_CASE;
      v.y = solEn(nat, v.x, v.z) + hauteur;
      setMessage(messageAbsence(absence));
      void garder();
    });
  };
  useEffect(() => {
    rattraper(absenceDe(initial.id, 'route'));
    return surRetour(initial.id, rattraper);
  }, []);

  const changerPhase = (p: Phase) => {
    vol.current.phase = p;
    vol.current.debutPhase = horloge.current;
  };
  /** 6.82 : vers un massif régénéré : la plateforme d'abord, à 45 m sous nous ; la partie se relance au-dessus d'elle. */
  const versPlateforme = async (cl: Exclude<ClasseAltitude, 'sol'>) => {
    const v = vol.current;
    v.allure = 0;
    const m = genererMassif(Math.random, cl, v.y - 45);
    const hp = m.hm[m.a.y * m.n + m.a.x]!;
    const plateforme = Math.round(altitudeCran(hp, m.mpc, m.socle));
    const retour: Nature = { ...naturePresente(), zep: { x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE, cap: v.cap, pose: false, alt: v.y }, aBord: true };
    const massif: Nature = {
      ...m,
      ...(nat.zepStyle ? { zepStyle: nat.zepStyle } : {}),
      zep: { x: m.a.x + 0.5, y: m.a.y + 0.5, cap: v.cap, pose: false, alt: plateforme + 45 },
      aBord: true,
      massif: { classe: cl, plateforme, retour },
      // 6.83 : l'ascension de Bivouac est préparée dès l'atterrissage.
      ascension: nouvelleAscension(cl, Math.random),
    };
    void noterDonjon(base, t('massif.journal', { nom: initial.nom, classe: t(`massif.classe.${cl}`).toLocaleLowerCase(), m: plateforme.toLocaleString() }), 'lieu');
    const d = await enregistrerDonjon(base, { ...initial, nature: massif });
    onChangerCarte?.(d, 'atterrir');
  };
  /** 6.82 : quitter le massif : on retrouve le pays, et le dirigeable en l'air, là où il l'avait laissé. */
  const quitterMassif = async () => {
    const r = nat.massif!.retour;
    void noterDonjon(base, t('massif.journalRetour', { nom: initial.nom }), 'lieu');
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...r, aBord: true } });
    onChangerCarte?.(d, 'reprendre');
  };
  /** 6.84 : partir dans l'espace : on monte à travers nos nuages (une transition), et l'on se retrouve en orbite. */
  const [versEspace, setVersEspace] = useState(false);
  const pe = usePleinEcran();
  /** 6.86 : le jeu de plateau du bord (dans le zeppelin seulement). */
  const [jeu, setJeu] = useState(false);
  const partirDansLEspace = () => {
    const v = vol.current;
    setVersEspace(true);
    setTimeout(async () => {
      const sys = genererSysteme(graineDe(initial.id), initial.nom, genererMonde);
      const style = nat.zepStyle ?? 'questerprise';
      const espace = { ...etatDeDepart(sys, style, nat.espace), style };
      const ici = naturePresente();
      void noterDonjon(base, t('espace.journalDepart', { nom: initial.nom }), 'lieu');
      const d = await enregistrerDonjon(base, { ...initial, nature: { ...ici, zep: { ...ici.zep!, alt: v.y }, espace } });
      onChangerCarte?.(d, 'espace');
    }, 2600);
  };
  /** 6.117 : d'une planète, repartir dans l'espace : on monte à travers ses nuages, et l'on retrouve son orbite. */
  const repartirDeLaPlanete = () => {
    setVersEspace(true);
    setTimeout(() => void quitterMassif(), 2600);
  };
  const decoller = () => {
    const v = vol.current;
    if (v.phase !== 'pose') return;
    // 6.117 : sur une planète, on décolle pour la survoler (on repart dans l'espace avec 🌌) ; d'un massif du pays, on
    // retrouve le pays.
    if (nat.massif && onChangerCarte && !A && !nat.planete) return void quitterMassif();
    // 6.81 : on le prend en main déjà en l'air, là où le relief ne peut plus le gêner : le dirigeable vers
    // 100 m, l'avion vraiment en vol, quelques instants après avoir quitté la piste.
    const sol = solEn(nat, v.x, v.z);
    v.y = sol + (A ? 150 : 100);
    v.allure = 1;
    v.vitesse = (A ? ALLURES_AVION[1] : Q ? ALLURES_QUESTERPRISE[1] : M ? ALLURES_MONTGOLFIERE[1] : ALLURES_ZEP[1]) / 3.6;
    v.tangage = A ? 0.05 : 0;
    changerPhase('vol');
    setMessage(tq('enRoute'));
    void noterDonjon(base, tq('journalDecolle', { nom: initial.nom }), 'lieu');
  };
  const seposer = () => {
    const v = vol.current;
    if (v.phase !== 'vol') return;
    if (A) {
      // L'avion descend en approche, tout droit ; il ne se pose que sur une piste (sinon, il remet les gaz).
      v.allure = 1;
      changerPhase('atterrissage');
      setMessage(t('avion.atterrissage'));
      return;
    }
    // 6.82 : le rayon sonde le vide sous nous : près du sol, on se pose sur le relief ; plus haut, une plateforme
    // de montagne se régénère sous nous, à notre altitude.
    if (DIRIG && onChangerCarte && !nat.merVol) {
      const cl = classeAtterrissage(v.y, v.y - solEn(nat, v.x, v.z));
      if (cl !== 'sol') return void versPlateforme(cl);
    }
    if (!peutSePoser(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE)) return setMessage(tq('pasIci'));
    v.allure = 0;
    changerPhase('atterrissage');
    setMessage(tq('atterrissage'));
  };
  useEffect(() => {
    // 6.111 : on vient de passer dans le pays suivant : on le dit, et l'on reprend sa route.
    if (reprise) {
      setMessage(reprise.message);
      setAjout(vol.current.ajout);
      reprise = undefined;
      return;
    }
    if (envol) decoller();
    else if (atterrir && vol.current.phase === 'vol') {
      // On arrive au-dessus de la plateforme : on s'y pose.
      vol.current.allure = 0;
      changerPhase('atterrissage');
      if (nat.planete) setMessage(t('espace.descente', { nom: nat.planete.nom, m: nat.massif?.plateforme.toLocaleString() ?? '' }));
      else if (nat.massif) setMessage(t('massif.descente', { classe: t(`massif.classe.${nat.massif.classe}`).toLocaleLowerCase(), m: nat.massif.plateforme.toLocaleString() }));
    } else if (depuisEspace) setMessage(t('espace.retourMaison'));
    else if (nat.massif === undefined && !nat.merVol && z0.alt && !z0.pose) setMessage(t('massif.retour'));
  }, []);

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurAerien | undefined;
    try {
      m = armerAerien(c, nat, meteoRef.current.couverture);
    } catch (e) {
      console.error(e);
    }
    if (!m) {
      setErreur(true);
      return;
    }
    const moteur = m;
    moteurRef.current = m;
    // 6.62 : les images de l'aileron, s'il y en a.
    for (const c of COTES_AILERON)
      void lireAileron(base, c).then(async (url) => {
        if (url) moteur.aileron(c, await imageDe(url));
      });
    let id = 0;
    let avant = performance.now();
    let affiche = 0;
    let sonRegle = 0;
    let camCap = vol.current.cap;
    let helices = 0;
    const t0 = performance.now();
    const Lm = (nat.n - 2) * METRES_PAR_CASE;
    const Pm = (lignesDe(nat) - 2) * METRES_PAR_CASE;
    let auBord = false;
    // 6.111 : le dessus du pays : le sol, la surface de l'eau (à 0), ou la cime des arbres s'il y en a.
    const cimes = canopeeDe(placerArbres(nat));
    const dessus = (x: number, z: number) => Math.max(solEn(nat, x, z), 0, cimes(x, z));
    // 6.111 : en vrai voyage, juste avant le bord, le pays suivant (une seule fois).
    let enchaine = false;
    const versPaysSuivant = () => {
      const v = vol.current;
      if (nat.planete && nat.massif) return versRegionSuivante();
      if (enchaine || !initial.voyage || v.phase !== 'vol' || !onChangerCarte) return false;
      if (!sortieDuPays(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, v.cap, 10)) return false;
      enchaine = true;
      fige.current = true;
      const hauteur = v.y - solEn(nat, v.x, v.z);
      void paysSuivant(initial, naturePresente(), v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, v.cap, (neuf, e) => {
        const ici = { x: e.x, y: e.y, cap: v.cap, pose: false, alt: solEn(neuf, e.x * METRES_PAR_CASE, e.y * METRES_PAR_CASE) + hauteur };
        return A ? { ...neuf, av: ici, aBordAvion: true } : { ...neuf, zep: ici, aBord: true };
      }).then((d) => {
        if (!d) {
          fige.current = false;
          return;
        }
        reprise = { allure: v.allure, ajout: v.ajout, vitesse: v.vitesse, message: messageNouveauPays(d) };
        onChangerCarte(d, 'reprendre');
      });
      return true;
    };
    /**
     * 6.117 : sur une planète, juste avant le bord, la région voisine (toujours la même, tirée de la graine de
     * l'astre) : on la survole sans s'arrêter, aussi loin qu'on veut.
     */
    function versRegionSuivante(): boolean {
      const v = vol.current;
      const pl = nat.planete!;
      const mf = nat.massif!;
      if (enchaine || v.phase !== 'vol' || !onChangerCarte) return false;
      const cote = sortieDuPays(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, v.cap, 10);
      if (!cote) return false;
      enchaine = true;
      fige.current = true;
      const r0 = pl.region ?? { x: 0, y: 0 };
      const [dx, dy] = { e: [1, 0], o: [-1, 0], s: [0, 1], n: [0, -1] }[cote] as [number, number];
      const region = { x: r0.x + dx, y: r0.y + dy };
      const neuf = regionDePlanete(pl.graine ?? graineDe(pl.corpsId), region, mf.classe);
      const e = entreeDuPays(nat, neuf, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, cote, 10);
      const hauteur = v.y - solEn(nat, v.x, v.z);
      const hp = neuf.hm[neuf.a.y * neuf.n + neuf.a.x]!;
      const ici = { x: e.x, y: e.y, cap: v.cap, pose: false, alt: solEn(neuf, e.x * METRES_PAR_CASE, e.y * METRES_PAR_CASE) + Math.max(60, hauteur) };
      const suite: Nature = {
        ...neuf,
        ...(nat.zepStyle ? { zepStyle: nat.zepStyle } : {}),
        ...(nat.vaisseauPerso ? { vaisseauPerso: nat.vaisseauPerso } : {}),
        massif: { classe: mf.classe, plateforme: Math.round(altitudeCran(hp, neuf.mpc, neuf.socle)), retour: mf.retour },
        planete: { ...pl, region },
        zep: ici,
        aBord: true,
      };
      void enregistrerDonjon(base, { ...initial, nature: suite }).then((d) => {
        reprise = { allure: v.allure, ajout: v.ajout, vitesse: v.vitesse, message: t('planete.region', { nom: pl.nom }) };
        onChangerCarte(d, 'reprendre');
      });
      return true;
    }
    // 6.70 : l'autre appareil, garé (au sol ou amarré), s'il est là.
    const autre = A ? nat.zep : nat.av;
    const gare: SceneAerienne['gare'] =
      autre && autre.pose
        ? {
            appareil: A ? 'zep' : 'avion',
            pos: [autre.x * METRES_PAR_CASE, solEn(nat, autre.x * METRES_PAR_CASE, autre.y * METRES_PAR_CASE) + (A ? POSE : POSE_AVION), autre.y * METRES_PAR_CASE],
            cap: autre.cap,
            tangage: A ? 0 : ASSIETTE_SOL,
          }
        : undefined;
    /** 6.70 : l'avion roule, s'arrache, vole, descend en approche, touche, et s'arrête. */
    const avionAvance = (v: typeof vol.current, sol: number, s: number, dt: number) => {
      const lisser = (x: number, cible: number, k: number) => x + (cible - x) * (1 - Math.exp(-dt * k));
      const avancer = () => {
        versPaysSuivant();
        const pas = v.vitesse * ECHELLE_AVION * dt;
        const nx = v.x + Math.cos(v.cap) * pas;
        const nz = v.z + Math.sin(v.cap) * pas;
        if (nx < 2 * METRES_PAR_CASE || nz < 2 * METRES_PAR_CASE || nx > Lm || nz > Pm) {
          // Au bord du pays : en l'air, il vire de lui-même ; au sol, il s'arrête.
          if (v.phase === 'vol' || v.phase === 'atterrissage') v.cap = (v.cap + VIRAGE_AVION * 1.6 * dt) % (2 * Math.PI);
          else v.vitesse = 0;
          if (!auBord) {
            auBord = true;
            setMessage(t('avion.bord'));
          }
          if (v.phase !== 'vol' && v.phase !== 'atterrissage') return;
        } else auBord = false;
        v.x = nx;
        v.z = nz;
      };
      let roulisCible = 0;
      const ici = () => solEn(nat, v.x, v.z);
      if (v.phase === 'pose') {
        v.vitesse = 0;
        v.y = sol + POSE_AVION;
        v.tangage = lisser(v.tangage, ASSIETTE_SOL, 3);
      } else if (v.phase === 'decollage') {
        v.vitesse = Math.min(54, v.vitesse + 5 * dt);
        avancer();
        const h = ici();
        if (v.vitesse < ROTATION) {
          v.y = h + POSE_AVION;
          v.tangage = ASSIETTE_SOL * (1 - Math.min(1, v.vitesse / 24));
        } else {
          v.y = Math.max(h + POSE_AVION, v.y + (4 + (v.vitesse - ROTATION) * 0.5) * dt);
          v.tangage = lisser(v.tangage, 0.14, 2);
        }
        if (v.y - h > 90) {
          changerPhase('vol');
          v.allure = 1;
          setMessage(t('avion.enRoute'));
        }
      } else if (v.phase === 'vol') {
        v.vitesse = lisser(v.vitesse, ALLURES_AVION[Math.max(1, v.allure) as 1] / 3.6, 0.4);
        if (barre.current) v.cap = (((v.cap + barre.current * VIRAGE_AVION * dt) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        roulisCible = barre.current * 0.5;
        avancer();
        // 6.111 : au ras du sol (sous 120 m), il regarde moins loin devant lui (pour suivre les vallées), et passe
        // au-dessus des arbres ; il monte plus vivement.
        const ras = CROISIERE_AVION + v.ajout < 120;
        const [d1, d2] = ras ? [90, 220] : [400, 900];
        const devant = Math.max(dessus(v.x, v.z), dessus(v.x + Math.cos(v.cap) * d1, v.z + Math.sin(v.cap) * d1), dessus(v.x + Math.cos(v.cap) * d2, v.z + Math.sin(v.cap) * d2));
        const vz = Math.max(-7, Math.min(ras ? 16 : 9, (devant + CROISIERE_AVION + v.ajout - v.y) * (ras ? 0.6 : 0.3)));
        v.y = Math.max(dessus(v.x, v.z) + PLANCHER, v.y + vz * dt);
        v.tangage = lisser(v.tangage, vz * 0.012, 2);
      } else if (v.phase === 'atterrissage') {
        v.vitesse = lisser(v.vitesse, 42, 0.5);
        if (barre.current) v.cap = (((v.cap + barre.current * VIRAGE_AVION * 0.6 * dt) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        roulisCible = barre.current * 0.35;
        avancer();
        const h = ici();
        v.y -= Math.min(7, Math.max(2.5, (v.y - h) * 0.05)) * dt;
        v.tangage = lisser(v.tangage, 0.06, 2);
        if (v.y - h < 22 && !pisteEn(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE, v.cap, 5)) {
          // Pas de piste sous les roues : on remet les gaz.
          changerPhase('vol');
          v.allure = 1;
          setMessage(t('avion.remise'));
        } else if (v.y <= h + POSE_AVION) {
          v.y = h + POSE_AVION;
          changerPhase('roulage');
          setMessage(t('avion.toucher'));
        }
      } else if (v.phase === 'roulage') {
        v.vitesse = Math.max(0, v.vitesse - 5 * dt);
        avancer();
        v.y = ici() + POSE_AVION;
        v.tangage = lisser(v.tangage, ASSIETTE_SOL * (1 - Math.min(1, v.vitesse / 24)), 3);
        if (v.vitesse <= 0.01) {
          changerPhase('pose');
          setMessage(t('avion.pose'));
          void noterDonjon(base, t('avion.journalPose', { nom: initial.nom }), 'lieu');
          void garder();
        }
      }
      v.roulis = lisser(v.roulis, roulisCible, 2.5);
      void s;
    };
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) {
        avant = ms;
        return;
      }
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const s = (ms - t0) / 1000;
      horloge.current = s;
      const v = vol.current;
      const sol = solEn(nat, v.x, v.z);
      if (A) avionAvance(v, sol, s, dt);
      else {
        // La vitesse suit les moteurs, lentement (un dirigeable a de l'inertie).
        const cible = v.phase === 'vol' ? ((Q ? ALLURES_QUESTERPRISE : M ? ALLURES_MONTGOLFIERE : ALLURES_ZEP)[v.allure as 0] / 3.6) : 0;
        v.vitesse += (cible - v.vitesse) * (1 - Math.exp(-dt * (Q ? 0.5 : M ? 0.15 : 0.22)));
        if (v.phase === 'vol' || v.phase === 'atterrissage') {
          if (barre.current) v.cap = (((v.cap + barre.current * VIRAGE * (Q ? 2.2 : M ? 0.6 : 1) * (0.5 + 0.5 * Math.min(1, v.vitesse / 6)) * dt) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
          versPaysSuivant();
          const nx = v.x + Math.cos(v.cap) * v.vitesse * dt;
          const nz = v.z + Math.sin(v.cap) * v.vitesse * dt;
          if (nx < 2 * METRES_PAR_CASE || nz < 2 * METRES_PAR_CASE || nx > Lm || nz > Pm) {
            v.vitesse *= 0.9;
            if (!auBord) {
              auBord = true;
              v.allure = 0;
              setMessage(tq('bord'));
            }
          } else {
            auBord = false;
            v.x = nx;
            v.z = nz;
          }
        }
        // L'altitude : en croisière, il suit le relief de haut (en regardant devant lui) ; il monte et descend sans hâte.
        const devant = Math.max(dessus(v.x, v.z), dessus(v.x + Math.cos(v.cap) * 250, v.z + Math.sin(v.cap) * 250), dessus(v.x + Math.cos(v.cap) * 500, v.z + Math.sin(v.cap) * 500));
        const age = s - v.debutPhase;
        if (v.phase === 'pose') v.y += (sol + POSE - v.y) * (1 - Math.exp(-dt * 2));
        else if (v.phase === 'decollage') {
          const visee = devant + CROISIERE;
          v.y += Math.min(Q ? 11 : 4, (0.6 + age * 0.35) * (Q ? 3 : 1)) * dt * Math.sign(visee - v.y);
          if (v.y >= visee - 8) {
            changerPhase('vol');
            // Et il part : les moteurs se mettent en route, à l'allure de flânerie.
            v.allure = 1;
            setMessage(tq('enRoute'));
          }
        } else if (v.phase === 'vol') {
          const visee = DIRIG ? Math.min(PLAFOND_DIRIGEABLE, devant + CROISIERE + v.ajout) : devant + CROISIERE + v.ajout;
          // Pour les grands écarts (vers les hautes montagnes), il monte et descend plus vite.
          const montee = DIRIG ? Math.min(16, 3.5 + Math.max(0, visee - v.y) * 0.012) : 3.5;
          const descente = DIRIG ? Math.min(12, 2.5 + Math.max(0, v.y - visee) * 0.01) : 2.5;
          v.y += Math.max(-descente, Math.min(montee, (visee - v.y) * 0.25)) * dt;
          v.y = Math.max(v.y, dessus(v.x, v.z) + PLANCHER);
        } else if (v.phase === 'atterrissage') {
          v.y -= Math.min(Q ? 9 : 3.2, Math.max(0.6, (v.y - sol - POSE) * (Q ? 0.12 : 0.06))) * dt;
          if (v.y <= sol + POSE + 0.3) {
            v.y = sol + POSE;
            changerPhase('pose');
            setMessage(tq('pose'));
            void noterDonjon(base, tq('journalPose', { nom: initial.nom }), 'lieu');
            void garder();
          }
        }
      }
      helices += dt * (v.phase === 'pose' ? 0 : A ? 26 + v.vitesse * 0.4 : 6 + v.vitesse * 2.2);
      // 6.107 : le bruit du moteur de l'avion (l'hélice), qui suit sa vitesse ; plus sourd à l'intérieur.
      if (A && sonAvion.current && ms - sonRegle > 200) {
        sonRegle = ms;
        const regime = v.phase === 'pose' && v.vitesse < 0.5 ? 0 : Math.min(1, (v.vitesse * 3.6) / ALLURES_AVION[3]);
        sonAvion.current.regler(regime, v.phase === 'pose' && v.vitesse < 0.5 ? 0.35 : visite.current.actif ? 0.45 : 0.8, 0.3);
      }
      // La caméra : derrière, en retard dans les virages ; au décollage, elle passe du flanc à l'arrière.
      camCap += virer(camCap, v.cap) * (1 - Math.exp(-dt * (A ? 1.8 : 0.9)));
      const cam = camera.current;
      if (v.phase === 'decollage' && !cam.glisse) {
        // Le travelling du décollage : de flanc tant qu'il quitte le sol, puis la caméra glisse derrière lui en montant.
        const prog = Math.max(0, Math.min(1, (v.y - v.yDepart) / (CROISIERE - POSE)));
        const f = Math.max(0, Math.min(1, (prog - 0.2) / 0.7));
        const e = f * f * (3 - 2 * f);
        if (A) {
          // L'avion : de flanc pendant qu'il roule et s'arrache, puis derrière lui en montant.
          const f2 = Math.max(0, Math.min(1, (v.y - v.yDepart - 4) / 60));
          const e2 = f2 * f2 * (3 - 2 * f2);
          cam.yaw = 1.2 * (1 - e2);
          cam.haut = 0.1 + (CAM.haut - 0.1) * e2;
          cam.dist = 38 + (CAM.dist - 38) * e2;
        } else {
          cam.yaw = 1.35 * (1 - e);
          cam.haut = 0.16 + (0.32 - 0.16) * e;
          cam.dist = 92 + (150 - 92) * e;
        }
        cam.retour = true;
      } else if (cineRef.current && !cam.glisse && v.phase === 'vol') {
        // 6.104 : le plan cinématique du moment.
        const c = planCinema(plans, (performance.now() - cineDebut.current) / 1000);
        cam.yaw = c.yaw;
        cam.haut = Math.max(0.04, c.haut);
        cam.dist = CAM.dist * c.dist;
      } else if (cam.retour && !cam.glisse) {
        const vitesseRetour = v.phase === 'decollage' ? 0.28 : 1.2;
        const k = 1 - Math.exp(-dt * vitesseRetour);
        const b = cam.but;
        cam.yaw += (b.yaw - cam.yaw) * k;
        cam.haut += (b.haut - cam.haut) * k;
        cam.dist += (b.dist - cam.dist) * k;
        if (Math.abs(cam.yaw - b.yaw) < 0.005 && Math.abs(cam.haut - b.haut) < 0.005 && Math.abs(cam.dist - b.dist) < 0.5) cam.retour = false;
      }
      const regard = camCap + Math.PI + cam.yaw;
      // 6.99 : son propre vaisseau, à sa taille : la caméra recule (ou s'approche) d'autant.
      zoom.current.actuel += (zoom.current.vise - zoom.current.actuel) * (1 - Math.exp(-dt * 2.5));
      const dcam = cam.dist * (A ? echelleAvion(nat.avionPerso) : echelleCamera(nat.vaisseauPerso)) * zoom.current.actuel;
      const cx = v.x + Math.cos(regard) * dcam * Math.cos(cam.haut);
      const cz = v.z + Math.sin(regard) * dcam * Math.cos(cam.haut);
      let cy = Math.max(v.y + Math.sin(cam.haut) * dcam + 6, solEn(nat, cx, cz) + 12);
      // Une colline entre la caméra et le zeppelin ? La caméra monte d'autant (on doit toujours le voir).
      for (const f of [0.25, 0.5, 0.75]) {
        const g = solEn(nat, cx + (v.x - cx) * f, cz + (v.z - cz) * f) + 14;
        const ligne = cy + (v.y - cy) * f;
        if (g > ligne) cy += Math.min(160, (g - ligne) * 1.3);
      }
      // 6.81 : dedans, le dehors se dessine depuis nos yeux, avec le même regard que l'intérieur (et sans l'appareil).
      const vis = visite.current;
      let dedansVue: { cam: V3; cible: V3; champ: number; f: [number, number]; r: [number, number] } | undefined;
      if (vis.actif) {
        tournerTete(vis, dt);
        const f: [number, number] = [Math.cos(v.cap), Math.sin(v.cap)];
        const r: [number, number] = [-Math.sin(v.cap), Math.cos(v.cap)];
        const rg = regardDe(vis);
        const o = vis.perso ? ([0, 0, 0] as V3) : ORIGINE_INTERIEUR[vis.type];
        const p = versMonde([o[0] + rg.oeil[0], o[1] + rg.oeil[1], o[2] + rg.oeil[2]], f, r);
        const d = versMonde(rg.dir, f, r);
        const cam: V3 = [v.x + p[0], v.y + p[1], v.z + p[2]];
        dedansVue = { cam, cible: [cam[0] + d[0] * 100, cam[1] + d[1] * 100, cam[2] + d[2] * 100], champ: rg.champ, f, r };
      }
      const roulis = A ? v.roulis : -barre.current * Math.min(1, v.vitesse / 6) * 0.06 + Math.sin(s * 0.5) * 0.008;
      const tangage = A ? v.tangage : Math.sin(s * 0.37) * 0.012 + (v.phase === 'decollage' ? 0.04 : v.phase === 'atterrissage' ? -0.025 : 0);
      const mt = meteoRef.current;
      // 6.88 : le vrai ciel (pas sur un autre astre).
      const cr = nat.planete ? undefined : cielActuel();
      const as = cr ? astresMaintenant(cr) : astres(new Date().getHours() + new Date().getMinutes() / 60);
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const scene: SceneAerienne = {
        t: s,
        cam: dedansVue ? dedansVue.cam : [cx, cy, cz],
        ...(dedansVue ? { champ: dedansVue.champ, interieur: true } : {}),
        // Le regard vise un peu devant la proue (de derrière) ; de flanc, droit sur le zeppelin.
        cible: dedansVue
          ? dedansVue.cible
          : A
          ? [v.x + Math.cos(v.cap) * 10 * Math.max(0, Math.cos(cam.yaw)), v.y, v.z + Math.sin(v.cap) * 10 * Math.max(0, Math.cos(cam.yaw))]
          : [v.x + Math.cos(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw)), v.y - 4, v.z + Math.sin(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw))],
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul.map((x) => x * (1 - mt.gris * 0.7)) as V3,
        // 6.84 : le ciel d'un autre astre (sans air : noir et étoilé), sa lumière à lui ; et pas de mer.
        zenith: nat.planete ? melanger(nat.planete.ciel.zenith, [0, 0, 0], as.nuit * 0.85) : melanger(as.zenith, gris, mt.gris),
        horizon: nat.planete ? melanger(nat.planete.ciel.horizon, [0, 0, 0], as.nuit * 0.8) : melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: nat.planete?.ciel.sansAir ? Math.max(0.7, as.nuit) : as.nuit,
        ...(nat.planete ? { sansEau: true, ...(nat.planete.ciel.sansAir ? { sansNuages: true } : {}) } : nat.desert ? { sansEau: true } : {}),
        // 6.82 : sur un massif, la brume des hauteurs cache les lointains (et les bords du monde).
        visibilite: Math.min(nat.massif ? 4000 : 9000, mt.visibilite * 0.6),
        couverture: mt.couverture,
        zep: { pos: [v.x, v.y, v.z], cap: v.cap, tangage, roulis, helices },
        appareil,
        zepStyle: nat.zepStyle ?? 'moderne',
        ...(nat.vaisseauPerso ? { vaisseauPerso: nat.vaisseauPerso } : {}),
        ...(A && nat.avionPerso ? { avionPerso: nat.avionPerso } : {}),
        ...(gare ? { gare } : {}),
        // L'ombre s'efface avec la hauteur (et la nuit, et sous les nuages).
        ombre: Math.max(0, 0.55 - (v.y - sol) / (A ? 500 : 900)) * (1 - as.nuit) * (1 - mt.gris * 0.8),
        feu: Math.sin(s * 7.3) * 0.5 + Math.sin(s * 3.1) * 0.5,
      };
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, L, H);
      if (dedansVue)
        dessinerVisite(vis, { soleil: versVehicule(as.dir, dedansVue.f, dedansVue.r), coulSoleil: scene.coulSoleil, ciel: scene.horizon, nuit: as.nuit, t: s, ...(vis.perso ? { lampes: LAMPES_VAISSEAU } : {}) }, L, H);
      const b = boussole.current?.getContext('2d');
      if (b) peindreBoussole(b, v.cap + Math.PI / 2);
      if (ms - affiche > 250) {
        affiche = ms;
        setHud({ phase: v.phase, allure: v.allure, alt: Math.round(v.y - Math.max(sol, 0)), mer: Math.round(v.y), kmh: Math.round(v.vitesse * 3.6), cap: v.cap, x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE });
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  // 6.107 : le bruit de l'avion naît au premier toucher (les téléphones n'accordent le son qu'à ce moment-là).
  useEffect(() => {
    if (!A) return;
    const demarrer = () => {
      sonAvion.current ??= creerSonMoteur(vaisseauPerso(nat.avionPerso)?.propulsion ?? 'helice');
    };
    const cache = () => sonAvion.current?.attendre(document.hidden);
    addEventListener('pointerdown', demarrer);
    document.addEventListener('visibilitychange', cache);
    return () => {
      removeEventListener('pointerdown', demarrer);
      document.removeEventListener('visibilitychange', cache);
      sonAvion.current?.finir();
      sonAvion.current = undefined;
    };
  }, []);

  const moteurs = (d: number) => {
    const v = vol.current;
    if (v.phase !== 'vol') return;
    const a = Math.max(0, Math.min(3, v.allure + d));
    if (A && a < 1) return;
    if (a !== v.allure) setMessage(t(`${pre}.allure.${a as 1}` as 'zep.allure.1'));
    v.allure = a;
  };
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (visite.current.actif) return;
      if (e.key === 'ArrowLeft') barre.current = -1;
      else if (e.key === 'ArrowRight') barre.current = 1;
      else if (e.key === 'ArrowUp' && !e.repeat) moteurs(1);
      else if (e.key === 'ArrowDown' && !e.repeat) moteurs(-1);
      else if (e.key === 'PageUp') altitude(1);
      else if (e.key === 'PageDown') altitude(-1);
      else return;
      e.preventDefault();
    };
    const haut = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') barre.current = 0;
    };
    addEventListener('keydown', bas);
    addEventListener('keyup', haut);
    return () => {
      removeEventListener('keydown', bas);
      removeEventListener('keyup', haut);
    };
  }, []);
  const tenir = (b: number) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      barre.current = b;
    },
    onPointerUp: () => (barre.current = 0),
    onPointerLeave: () => (barre.current = 0),
    onPointerCancel: () => (barre.current = 0),
    onContextMenu: (e: Event) => e.preventDefault(),
  });
  const glisser = {
    onPointerDown: (e: PointerEvent) => {
      basculerCine(false);
      Object.assign(camera.current, { glisse: true, gx: e.clientX, gy: e.clientY, retour: false });
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const c = camera.current;
      if (!c.glisse) return;
      c.yaw += (e.clientX - c.gx) * 0.01;
      c.haut = Math.max(-0.35, Math.min(1.2, c.haut + (e.clientY - c.gy) * 0.006));
      c.gx = e.clientX;
      c.gy = e.clientY;
    },
    onPointerUp: () => {
      camera.current.glisse = false;
    },
  };

  const debarquer = async () => {
    await garder();
    const actuel = naturePresente();
    const ap = (A ? actuel.av : actuel.zep)!;
    const p = caseDeDebarquement(actuel, ap.x, ap.y, ap.cap);
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...actuel, ...(A ? { aBordAvion: false } : { aBord: false }), px: p.x, py: p.y, dir: ap.cap } });
    void noterDonjon(base, tq('journalDebarque', { nom: initial.nom }), 'lieu');
    onDebarquer(d);
  };

  // 6.89 : en mer : l'île sous nous, la plus proche, l'escale ; la fenêtre de mer se recentre en vol.
  const [navMer, setNavMer] = useState<Navigation>();
  useEffect(() => {
    if (nat.merVol) void base.donjons.get(initial.id).then((x) => setNavMer(x?.mer?.nav ?? initial.mer?.nav));
  }, []);
  const [escaleVol, setEscaleVol] = useState(false);
  const ileIci = navMer && nat.merVol ? ileSous(navMer, nat, hud.x, hud.y) : undefined;
  const procheVol = navMer && nat.merVol ? ilePlusProche(navMer, nat, hud.x, hud.y) : undefined;
  const recentrage = useRef(false);
  useEffect(() => {
    if (!nat.merVol || !navMer || !onChangerCarte) return;
    const id = setInterval(async () => {
      const v = vol.current;
      if (recentrage.current || v.phase !== 'vol' || !doitRecentrer(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE)) return;
      recentrage.current = true;
      const p = versMer(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE);
      const fen = natureDeMer(navMer, nat.merVol!.etage, p.x, p.y, nat.merVol!.ileNavire);
      const c = fen.n / 2;
      const ici = { x: c, y: c, cap: v.cap, pose: false, alt: v.y };
      const suite: Nature = { ...fen, ...(nat.zepStyle ? { zepStyle: nat.zepStyle } : {}), ...(A ? { av: ici, aBordAvion: true } : { zep: ici, aBord: true }) };
      const d = await enregistrerDonjon(base, { ...initial, nature: suite });
      onChangerCarte(d, 'reprendre');
    }, 1000);
    return () => clearInterval(id);
  }, [navMer]);
  /** Rejoindre le navire, à l'ancre devant l'île : on retrouve la barre. */
  const rejoindreNavire = async () => {
    const { nature: _, ...reste } = initial;
    void noterDonjon(base, t('volMer.journalNavire', { nom: initial.nom }), 'lieu');
    const d = await enregistrerDonjon(base, reste as Donjon);
    onChangerCarte?.(d, 'navire');
  };

  const enVol = hud.phase === 'vol';
  const pose = hud.phase === 'pose';
  const etages = nat.etages ?? 1;
  const feu = distanceAuFeu({ ...nat, px: hud.x, py: hud.y });
  return (
    <section class="ecran donjon zeppelin">
      <h1>{initial.nom}</h1>
      <div class="marine-tete">
        <canvas ref={boussole} class="boussole-3d" width={336} height={192} aria-label={t('marine.boussole', { cap: Math.round((((hud.cap + Math.PI / 2) * 180) / Math.PI + 360) % 360) })} />
        <div class="marine-infos">
          <p>
            <strong>{t('zep.altitude', { m: hud.alt })}</strong> · {t('zep.kmh', { n: hud.kmh })}
          </p>
          <p class="contexte">
            {etages > 1 ? t('zep.etage', { n: ROMAINS[etageNature(nat, hud.x, hud.y)] ?? '' }) : tq('titre')}
            {typeMeteo ? ` · ${nomType(typeMeteo)}` : ''}
          </p>
          {nat.merVol ? (
            procheVol && (
              <p class="contexte">
                🏝️ {ileIci ? t('volMer.au-dessus', { ile: ileIci.nom }) : t('volMer.proche', { ile: procheVol.ile.nom, milles: Math.max(0.1, procheVol.distance / 1852).toLocaleString(undefined, { maximumFractionDigits: 1 }), cap: Math.round((procheVol.relevement * 180) / Math.PI) })}
              </p>
            )
          ) : (
            <p class="contexte">{nat.arrive ? t('nature.feuAtteint') : t('nature.feu', { m: feu.toLocaleString() })}</p>
          )}
          {DIRIG && (
            <p class="contexte">
              ⛰ {t('massif.altitudeMer', { m: hud.mer.toLocaleString() })}
              {nat.merVol ? '' : hud.phase === 'vol' ? ` · ${t(`massif.classe.${classeAtterrissage(hud.mer, hud.alt)}`)}` : nat.massif ? ` · ${t(`massif.classe.${nat.massif.classe}`)}` : ''}
            </p>
          )}
        </div>
      </div>
      <div class={`cadre-vue marine-cadre${pe.classe}`} {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={tq('vueAria')} />}
        {/* 6.88 : la pluie et la neige tombent dehors : dedans, on les voit par les fenêtres (l'intérieur se dessine par-dessus). */}
        {meteoVue && !erreur && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={typeMeteo === 'tempete'} />}
        {dedans && <ToileInterieure visite={visite.current} fondu={fondu} />}
        {pe.boutons}
        {versEspace && <div class="transition-espace" aria-hidden="true" />}
        {depuisEspace && <div class="arrivee-espace" aria-hidden="true" />}
        {message && <p key={message} class="message-donjon">{message}</p>}
      </div>
      {dedans ? (
        <CommandesInterieur
          visite={visite.current}
          onChange={(f) => {
            if (f) setFondu((x) => x + 1);
            rafraichir((x) => x + 1);
          }}
          onSortir={() => {
            visite.current.actif = false;
            setDedans(false);
            setMessage(undefined);
          }}
        />
      ) : (
        <>
      <div class="marine-commandes">
        <button aria-label={t('zep.gauche')} disabled={!enVol && hud.phase !== 'atterrissage'} {...tenir(-1)}>
          ↶
        </button>
        <button aria-label={t('zep.plusVite')} onClick={() => moteurs(1)} disabled={!enVol || hud.allure === 3}>
          ▲
        </button>
        <button aria-label={t('zep.moinsVite')} onClick={() => moteurs(-1)} disabled={!enVol || hud.allure === (A ? 1 : 0)}>
          ▼
        </button>
        <button aria-label={t('zep.droite')} disabled={!enVol && hud.phase !== 'atterrissage'} {...tenir(1)}>
          ↷
        </button>
      </div>
      <p class="contexte marine-allure">
        {t(`${pre}.phase.${hud.phase}` as 'zep.phase.vol')}
        {enVol ? ` · ${t(`${pre}.allure.${hud.allure}` as 'zep.allure.1')}` : ''}
      </p>
      <div class="rangee">
        {enVol && <Bouton onClick={seposer}>🛬 {t('zep.seposer')}</Bouton>}
        {enVol && Q && !nat.massif && !nat.merVol && onChangerCarte && <Bouton onClick={partirDansLEspace}>🌌 {t('espace.partir')}</Bouton>}
        {enVol && Q && nat.planete && nat.massif && onChangerCarte && <Bouton onClick={repartirDeLaPlanete}>🌌 {t('espace.partir')}</Bouton>}
        {pose && <Bouton onClick={decoller}>{A ? '✈\uFE0E' : Q ? '🛸' : M ? '🔥' : '🎈'} {t('zep.decoller')}</Bouton>}
        {pose && !nat.merVol && (
          <Bouton discret onClick={() => void debarquer()}>
            🚶 {t('zep.debarquer')}
          </Bouton>
        )}
        {/* 6.89 : en mer, se poser sur une île, c'est une escale. */}
        {pose && nat.merVol && ileIci && !escaleVol && (
          <Bouton discret onClick={() => setEscaleVol(true)}>
            🏝️ {t('volMer.escale', { ile: ileIci.nom })}
          </Bouton>
        )}
      </div>
      <div class="marine-reglages">
        {/* 6.104 : la caméra cinématique. */}
        <button class={cine ? 'choix mini actif' : 'choix mini'} aria-pressed={cine} aria-label={t('cine.bouton')} onClick={() => (cine ? viser(angle) : basculerCine(true))}>
          🎬
        </button>
        {/* 6.113 : la caméra entre ses deux flèches (sans son nom : l'icône parle d'elle-même). */}
        <span class="double-reglage" role="group" aria-label={t('zep.cameraAria')}>
          <button class="choix mini" aria-label={t('zep.cameraMoins')} onClick={() => viser(Math.max(-4, angle - 1))} disabled={angle === -4}>
            ‹
          </button>
          <button class="choix mini" aria-label={angle ? t(`zep.angle.${Math.abs(angle) as 1}` as 'zep.angle.1') : t('zep.vueArriere')} onClick={() => viser(0)}>
            🎥
          </button>
          <button class="choix mini" aria-label={t('zep.cameraPlus')} onClick={() => viser(Math.min(4, angle + 1))} disabled={angle === 4}>
            ›
          </button>
        </span>
        {/* 6.113 : se rapprocher de moitié de l'appareil, en vue de dehors. */}
        <button class={proche ? 'choix mini actif' : 'choix mini'} aria-pressed={proche} aria-label={t('zep.rapprocher')} onClick={() => setProche(!proche)}>
          🔍
        </button>
        <span class="double-reglage" role="group" aria-label={t('zep.altitudeAria')}>
          <button class="choix mini" aria-label={t('zep.descendre')} onClick={() => altitude(-1)} disabled={!enVol || ajout <= PLANCHER - BASE_ALT}>
            −
          </button>
          <span class="double-reglage-nom">{(A ? CROISIERE_AVION : CROISIERE) + ajout} m</span>
          <button class="choix mini" aria-label={t('zep.monter')} onClick={() => altitude(1)} disabled={!enVol || ajout >= ajoutMax}>
            +
          </button>
        </span>
      </div>
      <div class="rangee marine-options icones-seules">
        {/* 6.113 : des icônes seules (leur nom reste pour les lecteurs d'écran). */}
        <button
          class="choix mini"
          aria-label={t('interieur.entrer')}
          hidden={!!idPerso && !vaisseauPerso(idPerso)?.interieur}
          onClick={() => {
            barre.current = 0;
            // 6.99 : son propre vaisseau : son intérieur importé (6.108 : ou celui de son avion).
            const perso = vaisseauPerso(idPerso);
            if (perso?.interieur) visite.current.perso ??= persoDeVisite(perso.interieur);
            entrer(visite.current);
            setDedans(true);
            setFondu((x) => x + 1);
            const bienvenue = t('interieur.bienvenue', { lieu: perso ? perso.nom : t(`interieur.nom.${visite.current.type}` as 'interieur.nom.dirigeable') });
            setMessage(bienvenue);
            setTimeout(() => setMessage((m) => (m === bienvenue ? undefined : m)), 4500);
          }}
        >
          🪟
        </button>
        <button class="choix mini" aria-label={t('envol.changer')} onClick={() => setChangerAppareil(true)}>
          🔄
        </button>
        <button class="choix mini" aria-label={t('nature.carte')} onClick={() => setCarte(true)}>
          🗺️
        </button>
        {/* 6.99.1 : Orbites dans tous les appareils (dirigeables, montgolfière, avion, vaisseaux) : les longs voyages. */}
        <button class="choix mini" aria-label={t('orbites.ouvrir')} onClick={() => setJeu(true)}>
          ♟️
        </button>
        {!Q && !M && !idPerso && (
          <button class={aileron ? 'choix mini actif' : 'choix mini'} aria-pressed={aileron} aria-label={t('zep.aileron')} onClick={() => setAileron(!aileron)}>
            🎨
          </button>
        )}
      </div>
        </>
      )}
      {jeu && <Orbites habit={Q ? 'holo' : 'laiton'} onFermer={() => setJeu(false)} />}
      {changerAppareil && (
        <ChangerAppareil
          famille={A ? 'avion' : Q ? 'vaisseau' : 'dirigeable'}
          actuel={idPerso ? `perso:${idPerso}` : A ? 'avion' : (nat.zepStyle ?? 'moderne')}
          onFermer={() => setChangerAppareil(false)}
          onChoisir={(c) => void changerDAppareil(c)}
        />
      )}
      {escaleVol && ileIci && pose && (
        <EscaleDuCiel d={initial} ile={ileIci} onRembarquer={() => setEscaleVol(false)}>
          {ileIci.id === nat.merVol?.ileNavire && (
            <Bouton onClick={() => void rejoindreNavire()}>⛵ {t('volMer.rejoindre')}</Bouton>
          )}
        </EscaleDuCiel>
      )}
      {aileron && (
        <PanneauAileron
          onChange={(c, url) => {
            if (!url) return moteurRef.current?.aileron(c, undefined);
            void imageDe(url).then((i) => moteurRef.current?.aileron(c, i));
          }}
        />
      )}
      <Bouton
        discret
        icone="retour"
        onClick={async () => {
          await garder();
          onSortir();
        }}
      >
        {t('nature.sortir')}
      </Bouton>
      {carte && !cielVu && <CarteNaturePlein d={{ ...initial, nature: naturePresente() }} onFermer={() => setCarte(false)} {...(reg.cielReel && !nat.planete ? { onCiel: () => setCielVu(true) } : {})} />}
      {carte && cielVu && <CarteDuCiel onFermer={() => (setCarte(false), setCielVu(false))} onCarte={() => setCielVu(false)} />}
    </section>
  );
}

// ---------------------------------------------------------------- 6.75 : le terrain d'envol

const STYLES_ENVOL: StyleZep[] = ['moderne', 'steampunk', 'montgolfiere', 'questerprise', 'etoiles', 'ombres'];
const NOM_STYLE = {
  moderne: 'zep.versionModerne',
  steampunk: 'zep.versionSteampunk',
  questerprise: 'zep.versionQuesterprise',
  montgolfiere: 'zep.versionMontgolfiere',
  etoiles: 'zep.versionEtoiles',
  ombres: 'zep.versionOmbres',
} as const;
/** Un appareil est au terrain s'il est posé à moins de tant de cases de nous. */
const AU_TERRAIN = 14;

/**
 * 6.75, simplifié en 6.81 : le terrain d'envol est un simple panneau de choix. Le dirigeable (‹ › pour en
 * changer) ou l'avion : on embarque, et on le prend en main déjà en l'air, à l'abri du relief.
 */
export function ChoixEnvol({
  nat,
  onChoisir,
  onRepartir,
}: {
  nat: Nature;
  /** On prend l'un (de sa place au terrain), dans le style choisi ; 6.99 : ou son propre vaisseau (son id). */
  onChoisir: (appareil: 'zep' | 'avion', style: StyleZep, place: PlaceEnvol, perso?: string) => void;
  onRepartir: () => void;
}) {
  // 6.99 : après nos dirigeables et nos vaisseaux, ceux du Garage qui ont un modèle 3D.
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  // 6.108 : et, pour l'avion, ses propres avions du Garage.
  const [avions, setAvions] = useState<VaisseauPerso[]>([]);
  const [ia, setIa] = useState(0);
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['spatial', 'avion', 'dirigeable']).then((l) => {
      // 6.109 : les dirigeables du Garage d'abord (ils volent comme le dirigeable), puis les vaisseaux.
      setPersos([...l.filter((p) => p.famille === 'dirigeable'), ...l.filter((p) => p.famille === 'spatial')]);
      setAvions(l.filter((p) => p.famille === 'avion'));
      if (nat.avionPerso) setIa(Math.max(0, l.filter((p) => p.famille === 'avion').findIndex((p) => p.id === nat.avionPerso) + 1));
    });
  }, []);
  const avionChoisi = ia > 0 ? avions[ia - 1] : undefined;
  const changerAvion = (pas: number) => setIa((x) => (((x + pas) % (avions.length + 1)) + avions.length + 1) % (avions.length + 1));
  const choix: { style: StyleZep; perso?: VaisseauPerso }[] = [...STYLES_ENVOL.map((style) => ({ style })), ...persos.map((perso) => ({ style: (perso.famille === 'dirigeable' ? 'moderne' : 'questerprise') as StyleZep, perso }))];
  const [i, setI] = useState(() => Math.max(0, STYLES_ENVOL.indexOf(nat.zepStyle ?? 'moderne')));
  useEffect(() => {
    if (!nat.vaisseauPerso) return;
    const k = persos.findIndex((p) => p.id === nat.vaisseauPerso);
    if (k >= 0) setI(STYLES_ENVOL.length + k);
  }, [persos]);
  const actuel = choix[i % choix.length]!;
  const style = actuel.style;
  const loin = (p: { x: number; y: number } | undefined) => !p || Math.hypot(p.x - nat.px, p.y - nat.py) > AU_TERRAIN;
  const zep = nat.zep?.pose && !loin(nat.zep) ? nat.zep : undefined;
  const av = nat.av?.pose && !loin(nat.av) ? nat.av : undefined;
  const place = (p: { x: number; y: number; cap: number }): PlaceEnvol => ({ x: p.x, y: p.y, cap: p.cap });
  const changer = (pas: number) => setI((x) => (((x + pas) % choix.length) + choix.length) % choix.length);
  return (
    <div class="carte envol">
      <p class="meteo-titre">{t('envol.titre')}</p>
      <div class="envol-choix">
        {zep && (
          <div class="envol-appareil">
            <div class="envol-ligne">
              <button class="choix mini" aria-label={t('envol.precedent')} onClick={() => changer(-1)}>
                ‹
              </button>
              <span class="envol-nom">
                {VAISSEAUX_PILOTES.includes(style) ? '🛸' : '🎈'} {actuel.perso ? actuel.perso.nom : t(NOM_STYLE[style])}
              </span>
              <button class="choix mini" aria-label={t('envol.suivant')} onClick={() => changer(1)}>
                ›
              </button>
            </div>
            <Bouton onClick={() => onChoisir('zep', style, place(zep), actuel.perso?.id)}>{t('envol.prendre')}</Bouton>
          </div>
        )}
        {av && (
          <div class="envol-appareil">
            <div class="envol-ligne">
              {avions.length > 0 && (
                <button class="choix mini" aria-label={t('envol.precedent')} onClick={() => changerAvion(-1)}>
                  ‹
                </button>
              )}
              <span class="envol-nom">{avionChoisi ? `🛩️ ${avionChoisi.nom}` : `✈︎ ${t('envol.avion')}`}</span>
              {avions.length > 0 && (
                <button class="choix mini" aria-label={t('envol.suivant')} onClick={() => changerAvion(1)}>
                  ›
                </button>
              )}
            </div>
            <Bouton onClick={() => onChoisir('avion', style, place(av), avionChoisi?.id)}>{t('envol.prendre')}</Bouton>
          </div>
        )}
      </div>
      <Bouton discret icone="retour" onClick={onRepartir}>
        {t('envol.repartir')}
      </Bouton>
    </div>
  );
}

/** 6.108 : la caméra suit son propre avion à sa taille (l'avion d'origine fait 20 m de long). */
export function echelleAvion(id: string | undefined): number {
  const p = vaisseauPerso(id);
  return p ? Math.max(0.3, Math.min(4, p.longueur / 19.9)) : 1;
}

/** 6.108 : changer d'appareil en route, pour un autre du même type : les dirigeables entre eux (et la montgolfière),
 * les avions entre eux, les vaisseaux entre eux ; ceux du Garage qui ont un modèle 3D en font partie. */
export function ChangerAppareil({ famille, actuel, onChoisir, onFermer }: { famille: 'avion' | 'vaisseau' | 'dirigeable'; actuel: string; onChoisir: (c: string) => void; onFermer: () => void }) {
  const [persos, setPersos] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base, [famille === 'avion' ? 'avion' : famille === 'dirigeable' ? 'dirigeable' : 'spatial']).then(setPersos);
  }, []);
  const origine: { id: string; nom: string; signe: string }[] =
    famille === 'avion'
      ? [{ id: 'avion', nom: t('envol.avion'), signe: '✈︎' }]
      : (famille === 'vaisseau' ? (['questerprise', 'etoiles', 'ombres'] as StyleZep[]) : (['moderne', 'steampunk', 'montgolfiere'] as StyleZep[])).map((s) => ({ id: s, nom: t(NOM_STYLE[s]), signe: famille === 'vaisseau' ? '🛸' : '🎈' }));
  const tous = [...origine, ...persos.map((p) => ({ id: `perso:${p.id}`, nom: p.nom, signe: famille === 'avion' ? '🛩️' : famille === 'dirigeable' ? '🎈' : '🛸' }))];
  return (
    <div class="carte">
      <p class="meteo-titre">🔄 {t('envol.changer')}</p>
      <p class="contexte">{t('envol.changerAide')}</p>
      <div class="univers-filtre">
        {tous.map((c) => (
          <button key={c.id} class={c.id === actuel ? 'puce actif' : 'puce'} disabled={c.id === actuel} onClick={() => onChoisir(c.id)}>
            {c.signe} {c.nom}
          </button>
        ))}
      </div>
      <Bouton discret onClick={onFermer}>
        {t('espace.plusTard')}
      </Bouton>
    </div>
  );
}
