// 6.61 : le zeppelin (en Bêta) : le voyage ultime des années folles, au-dessus de la Nature. Il vole lentement,
// vu de derrière : ↶ ↷ (le doigt gardé) le font virer, ▲ ▼ règlent les moteurs (jusqu'à 40 km/h, pas plus : on
// est là pour rêver). Il se pose où la terre le permet, et repart ; au décollage, la caméra le regarde de flanc
// monter dans le ciel, puis se glisse derrière lui. Glisser sur la vue la fait tourner ; « Vue arrière » la ramène.
import { useEffect, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { lireEtat } from '../domaine/jeu';
import { meteoDuDonjon } from '../domaine/intemperies';
import { nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { distanceAuFeu, etageNature, lignesDe, METRES_PAR_CASE, obstacleEn, peutSePoser, pisteEn, OEIL_ENVOL, reliefEnvol, terrainDEnvol, VAISSEAUX_PILOTES, type Nature, type PlaceEnvol } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { astres, peindreBoussole, tempsEnMer } from './aLaBarre';
import { armerAerien, POSE_AVION, solEn, type Clairiere, type MoteurAerien, type SceneAerienne, type StyleZep, type V3 } from './aerien';
import { CarteNaturePlein } from './carteNature';
import { COTES_AILERON, lireAileron } from '../domaine/aileron';
import { imageDe, PanneauAileron } from './aileron';
import { Bouton } from './commun';
import { Intemperies } from './intemperies';
import { useReglages } from './reglages';

/** Les régimes des moteurs, en km/h : le vol stationnaire, la flânerie, la croisière, et le grand large. */
export const ALLURES_ZEP = [0, 12, 24, 40] as const;
/** 6.74 : l'USS Questerprise se pilote comme le zeppelin, mais il file : jusqu'à 300 km/h. */
export const ALLURES_QUESTERPRISE = [0, 60, 150, 300] as const;
/** 6.78 : la Questagolfière va où le vent la porte : de l'immobilité au grand vent, en km/h. */
export const ALLURES_MONTGOLFIERE = [0, 8, 15, 25] as const;

/** 6.78 : le nom d'un vaisseau de l'espace, sous ses formes (en tête de phrase, dans la phrase, « du », le titre). */
export function nomsVaisseau(style: StyleZep): Record<'Vaisseau' | 'vaisseau' | 'duVaisseau' | 'titre', string> {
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
export function journalEmbarque(appareil: 'zep' | 'avion', style: StyleZep | undefined, nom: string): string {
  if (appareil === 'avion') return t('avion.journalEmbarque', { nom });
  const pre = prefixeDirigeable(style);
  return t(`${pre}.journalEmbarque` as 'zep.journalEmbarque', { nom, ...(pre === 'qst' ? nomsVaisseau(style!) : {}) } as never);
}
/** La hauteur de croisière au-dessus du relief, en mètres ; la nacelle touche le sol à 16 m sous le centre. */
export const CROISIERE = 170;
export const POSE = 16;
const VIRAGE = (3 * Math.PI) / 180;

type Phase = 'pose' | 'decollage' | 'vol' | 'atterrissage' | 'roulage';

/** 6.70 : l'avion. Ses régimes (km/h), sa hauteur de croisière, son virage, sa vitesse pour s'arracher du sol. */
export const ALLURES_AVION = [0, 180, 260, 320] as const;
const CROISIERE_AVION = 300;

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
const ROTATION = 40;
/** Au sol, l'avion à train classique repose queue basse. */
const ASSIETTE_SOL = 0.19;
const ROMAINS = ['I', 'II', 'III', 'IV'];

const virer = (a: number, b: number) => ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Où débarquer, près du zeppelin posé : une case praticable à son flanc. */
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
}: {
  initial: Donjon;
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
  const [aileron, setAileron] = useState(false);
  const moteurRef = useRef<MoteurAerien | undefined>(undefined);
  // L'état du vol vit dans une ref (il change à chaque image) ; l'affichage se rafraîchit quatre fois par seconde.
  const A = appareil === 'avion';
  /** Les textes : ceux du zeppelin, ou ceux de l'avion. */
  /** 6.74 : l'USS Questerprise, piloté comme un dirigeable (ses textes à lui). */
  const Q = !A && VAISSEAUX_PILOTES.includes(nat.zepStyle ?? 'moderne');
  /** 6.78 : la Questagolfière (la montgolfière) : lente, menée par le vent, sans hélices. */
  const M = !A && nat.zepStyle === 'montgolfiere';
  const pre = A ? 'avion' : prefixeDirigeable(nat.zepStyle);
  const k = (cle: string) => `${pre}.${cle}` as 'zep.decollage';
  const noms = Q ? nomsVaisseau(nat.zepStyle!) : {};
  /** Un texte de ce qu'on pilote, avec le nom du vaisseau s'il en faut un. */
  const tq = (cle: string, v: Record<string, string | number> = {}) => t(k(cle), { ...noms, ...v } as never);
  const z0 = (A ? nat.av : nat.zep) ?? { x: nat.px, y: nat.py, cap: nat.dir, pose: true };
  const poseH = A ? POSE_AVION : POSE;
  const vol = useRef({
    x: z0.x * METRES_PAR_CASE,
    z: z0.y * METRES_PAR_CASE,
    y: solEn(nat, z0.x * METRES_PAR_CASE, z0.y * METRES_PAR_CASE) + (z0.pose ? poseH : A ? CROISIERE_AVION : CROISIERE),
    cap: z0.cap,
    allure: 0,
    vitesse: 0,
    phase: (z0.pose ? 'pose' : 'vol') as Phase,
    debutPhase: 0,
    /** L'altitude au sol, au moment du décollage (pour régler le travelling de la caméra). */
    yDepart: 0,
    /** 6.70 : l'avion penche dans les virages, et se cabre (au sol, il repose queue basse). */
    roulis: 0,
    tangage: A && z0.pose ? ASSIETTE_SOL : 0,
    /** 6.76 : ce qu'on ajoute (ou retire) à l'altitude de croisière, en mètres ; jamais sous le plancher. */
    ajout: 0,
  });
  const [hud, setHud] = useState({ phase: vol.current.phase, allure: 0, alt: 0, kmh: 0, cap: z0.cap, x: z0.x, y: z0.y });
  const barre = useRef(0);
  // La caméra au repos : derrière, un peu au-dessus (l'avion est plus petit, on s'en approche).
  const CAM = A ? { haut: 0.2, dist: 52 } : M ? { haut: 0.2, dist: 72 } : { haut: 0.32, dist: 150 };
  const camera = useRef({ yaw: 0, haut: CAM.haut, dist: CAM.dist, glisse: false, gx: 0, gy: 0, retour: false, but: { yaw: 0, haut: CAM.haut, dist: CAM.dist } });
  /** 6.76 : l'angle de caméra choisi (0 : derrière ; de 1 à 4 d'un côté, de -1 à -4 de l'autre). */
  const [angle, setAngle] = useState(0);
  const viser = (n: number) => {
    setAngle(n);
    setMessage(n ? t(`zep.angle.${Math.abs(n) as 1}` as 'zep.angle.1') : t('zep.vueArriere'));
    Object.assign(camera.current, { retour: true, but: angleCamera(n, CAM) });
  };
  /** 6.76 : monter ou descendre (en vol), par paliers ; le plancher et le plafond tiennent. */
  const [ajout, setAjout] = useState(0);
  const altitude = (d: number) => {
    const v = vol.current;
    if (v.phase !== 'vol') return;
    const [bas, haut, pas] = A ? [60 - CROISIERE_AVION, 1200, 60] : [40 - CROISIERE, 630, 30];
    const a = Math.max(bas, Math.min(haut, v.ajout + d * pas));
    if (a === v.ajout) return;
    v.ajout = a;
    setAjout(a);
    setMessage(t('zep.altitudeVisee', { m: (A ? CROISIERE_AVION : CROISIERE) + a }));
  };
  const horloge = useRef(0);
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  const meteoRef = useRef(tempsEnMer(undefined));
  useEffect(() => {
    void lireEtat(base).then((e) => {
      const m = (e.etat === 'E0' ? undefined : e.journee?.meteo?.type) ?? tirerMeteo('tempere', saisonReelle(new Date()), undefined, Math.random).type;
      setTypeMeteo(m);
      meteoRef.current = tempsEnMer(m);
    });
  }, []);
  const meteoVue = meteoDuDonjon(typeMeteo, reg.donjonMeteos);

  /** Le zeppelin, tel qu'il est maintenant, dans la nature (en cases). */
  const naturePresente = (): Nature => {
    const v = vol.current;
    const ici = { x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE, cap: v.cap, pose: v.phase === 'pose' };
    return A ? { ...nat, av: ici, aBordAvion: true } : { ...nat, zep: ici, aBord: true };
  };
  const garder = () => enregistrerDonjon(base, { ...initial, nature: naturePresente() });
  useEffect(() => {
    const id = setInterval(() => void garder(), 3000);
    return () => {
      clearInterval(id);
      void garder();
    };
  }, []);

  const changerPhase = (p: Phase) => {
    vol.current.phase = p;
    vol.current.debutPhase = horloge.current;
  };
  const decoller = () => {
    if (vol.current.phase !== 'pose') return;
    changerPhase('decollage');
    vol.current.yDepart = vol.current.y;
    // La caméra se met de flanc, tout près, pour le voir quitter le sol ; elle reviendra derrière en montant.
    Object.assign(camera.current, A ? { yaw: 1.2, haut: 0.1, dist: 38, retour: false } : { yaw: 1.35, haut: 0.16, dist: 92, retour: false });
    setMessage(tq('decollage'));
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
    if (!peutSePoser(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE)) return setMessage(tq('pasIci'));
    v.allure = 0;
    changerPhase('atterrissage');
    setMessage(tq('atterrissage'));
  };
  useEffect(() => {
    if (!envol) return;
    const id = setTimeout(decoller, 1400);
    return () => clearTimeout(id);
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
    let camCap = vol.current.cap;
    let helices = 0;
    const t0 = performance.now();
    const Lm = (nat.n - 2) * METRES_PAR_CASE;
    const Pm = (lignesDe(nat) - 2) * METRES_PAR_CASE;
    let auBord = false;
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
        const nx = v.x + Math.cos(v.cap) * v.vitesse * dt;
        const nz = v.z + Math.sin(v.cap) * v.vitesse * dt;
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
        v.x += Math.cos(v.cap) * v.vitesse * dt;
        v.z += Math.sin(v.cap) * v.vitesse * dt;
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
        const devant = Math.max(sol, solEn(nat, v.x + Math.cos(v.cap) * 400, v.z + Math.sin(v.cap) * 400), solEn(nat, v.x + Math.cos(v.cap) * 900, v.z + Math.sin(v.cap) * 900));
        const vz = Math.max(-7, Math.min(9, (devant + CROISIERE_AVION + v.ajout - v.y) * 0.3));
        v.y = Math.max(ici() + 60, v.y + vz * dt);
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
        const devant = Math.max(sol, solEn(nat, v.x + Math.cos(v.cap) * 250, v.z + Math.sin(v.cap) * 250), solEn(nat, v.x + Math.cos(v.cap) * 500, v.z + Math.sin(v.cap) * 500));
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
          const visee = devant + CROISIERE + v.ajout;
          v.y += Math.max(-2.5, Math.min(3.5, (visee - v.y) * 0.25)) * dt;
          v.y = Math.max(v.y, sol + 40);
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
      const cx = v.x + Math.cos(regard) * cam.dist * Math.cos(cam.haut);
      const cz = v.z + Math.sin(regard) * cam.dist * Math.cos(cam.haut);
      let cy = Math.max(v.y + Math.sin(cam.haut) * cam.dist + 6, solEn(nat, cx, cz) + 12);
      // Une colline entre la caméra et le zeppelin ? La caméra monte d'autant (on doit toujours le voir).
      for (const f of [0.25, 0.5, 0.75]) {
        const g = solEn(nat, cx + (v.x - cx) * f, cz + (v.z - cz) * f) + 14;
        const ligne = cy + (v.y - cy) * f;
        if (g > ligne) cy += Math.min(160, (g - ligne) * 1.3);
      }
      const roulis = A ? v.roulis : -barre.current * Math.min(1, v.vitesse / 6) * 0.06 + Math.sin(s * 0.5) * 0.008;
      const tangage = A ? v.tangage : Math.sin(s * 0.37) * 0.012 + (v.phase === 'decollage' ? 0.04 : v.phase === 'atterrissage' ? -0.025 : 0);
      const mt = meteoRef.current;
      const as = astres(new Date().getHours() + new Date().getMinutes() / 60);
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const scene: SceneAerienne = {
        t: s,
        cam: [cx, cy, cz],
        // Le regard vise un peu devant la proue (de derrière) ; de flanc, droit sur le zeppelin.
        cible: A
          ? [v.x + Math.cos(v.cap) * 10 * Math.max(0, Math.cos(cam.yaw)), v.y, v.z + Math.sin(v.cap) * 10 * Math.max(0, Math.cos(cam.yaw))]
          : [v.x + Math.cos(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw)), v.y - 4, v.z + Math.sin(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw))],
        soleil: as.dir,
        coulSoleil: as.coul.map((x) => x * (1 - mt.gris * 0.7)) as V3,
        zenith: melanger(as.zenith, gris, mt.gris),
        horizon: melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: as.nuit,
        visibilite: Math.min(9000, mt.visibilite * 0.6),
        couverture: mt.couverture,
        zep: { pos: [v.x, v.y, v.z], cap: v.cap, tangage, roulis, helices },
        appareil,
        zepStyle: nat.zepStyle ?? 'moderne',
        ...(gare ? { gare } : {}),
        // L'ombre s'efface avec la hauteur (et la nuit, et sous les nuages).
        ombre: Math.max(0, 0.55 - (v.y - sol) / (A ? 500 : 900)) * (1 - as.nuit) * (1 - mt.gris * 0.8),
        feu: Math.sin(s * 7.3) * 0.5 + Math.sin(s * 3.1) * 0.5,
      };
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, L, H);
      const b = boussole.current?.getContext('2d');
      if (b) peindreBoussole(b, v.cap + Math.PI / 2);
      if (ms - affiche > 250) {
        affiche = ms;
        setHud({ phase: v.phase, allure: v.allure, alt: Math.round(v.y - sol), kmh: Math.round(v.vitesse * 3.6), cap: v.cap, x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE });
      }
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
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
          <p class="contexte">{nat.arrive ? t('nature.feuAtteint') : t('nature.feu', { m: feu.toLocaleString() })}</p>
        </div>
      </div>
      <div class="cadre-vue marine-cadre" {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={tq('vueAria')} />}
        {meteoVue && !erreur && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={typeMeteo === 'tempete'} />}
        {message && <p class="message-donjon">{message}</p>}
      </div>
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
        {pose && <Bouton onClick={decoller}>{A ? '✈\uFE0E' : Q ? '🛸' : M ? '🔥' : '🎈'} {t('zep.decoller')}</Bouton>}
        {pose && (
          <Bouton discret onClick={() => void debarquer()}>
            🚶 {t('zep.debarquer')}
          </Bouton>
        )}
      </div>
      <div class="marine-reglages">
        <span class="double-reglage" role="group" aria-label={t('zep.cameraAria')}>
          <button class="choix mini" aria-label={t('zep.cameraMoins')} onClick={() => viser(Math.max(-4, angle - 1))} disabled={angle === -4}>
            −
          </button>
          <button class="choix mini" aria-label={t('zep.vueArriere')} onClick={() => viser(0)}>
            🎥 {t(`zep.angle.${Math.abs(angle) as 1}` as 'zep.angle.1')}
          </button>
          <button class="choix mini" aria-label={t('zep.cameraPlus')} onClick={() => viser(Math.min(4, angle + 1))} disabled={angle === 4}>
            +
          </button>
        </span>
        <span class="double-reglage" role="group" aria-label={t('zep.altitudeAria')}>
          <button class="choix mini" aria-label={t('zep.descendre')} onClick={() => altitude(-1)} disabled={!enVol || ajout <= (A ? 60 - CROISIERE_AVION : 40 - CROISIERE)}>
            −
          </button>
          <span class="double-reglage-nom">{(A ? CROISIERE_AVION : CROISIERE) + ajout} m</span>
          <button class="choix mini" aria-label={t('zep.monter')} onClick={() => altitude(1)} disabled={!enVol || ajout >= (A ? 1200 : 630)}>
            +
          </button>
        </span>
      </div>
      <div class="rangee marine-options">
        <button class="choix mini" onClick={() => setCarte(true)}>
          🗺️ {t('nature.carte')}
        </button>
        {!Q && !M && (
          <button class={aileron ? 'choix mini actif' : 'choix mini'} aria-pressed={aileron} onClick={() => setAileron(!aileron)}>
            🎨 {t('zep.aileron')}
          </button>
        )}
      </div>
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
      {carte && <CarteNaturePlein d={{ ...initial, nature: naturePresente() }} onFermer={() => setCarte(false)} />}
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
 * 6.75 : le terrain d'envol, en vue à la première personne. Devant nous, le dirigeable à gauche (celui du
 * dernier vol ; ‹ › pour changer) et l'avion à droite. On touche celui qu'on prend : il décolle.
 */
export function ChoixEnvol({
  nat,
  onChoisir,
  onRepartir,
}: {
  nat: Nature;
  /** On prend l'un (de là où on l'a vu : sa place au terrain), dans le style choisi. */
  onChoisir: (appareil: 'zep' | 'avion', style: StyleZep, place: PlaceEnvol) => void;
  onRepartir: () => void;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [style, setStyle] = useState<StyleZep>(nat.zepStyle ?? 'moderne');
  const styleRef = useRef(style);
  styleRef.current = style;
  const [erreur, setErreur] = useState(false);
  const loin = (p: { x: number; y: number } | undefined) => !p || Math.hypot(p.x - nat.px, p.y - nat.py) > AU_TERRAIN;
  const zepIci = !!nat.zep?.pose && !loin(nat.zep);
  const avIci = !!nat.av?.pose && !loin(nat.av);
  // Mis en scène devant nous (le dirigeable à gauche, l'avion à droite) ; sinon, là où ils sont garés.
  const [scene] = useState(() => {
    const large = innerWidth > innerHeight;
    const zep = zepIci ? { x: nat.zep!.x, y: nat.zep!.y, cap: nat.zep!.cap } : undefined;
    const av = avIci ? { x: nat.av!.x, y: nat.av!.y, cap: nat.av!.cap } : undefined;
    const t = terrainDEnvol(nat, zep, av, large);
    if (t) return t;
    const c = (zep ?? av)!;
    return { regard: Math.atan2(c.y - nat.py, c.x - nat.px), oeil: { x: nat.px, y: nat.py }, plus: 0, ...(zep ? { zep } : {}), ...(av ? { av } : {}) };
  });
  const zep = scene.zep;
  const av = scene.av;

  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurAerien | undefined;
    const M0 = METRES_PAR_CASE;
    // Pas un sapin entre nous et eux (ni sur nous) : on veut les voir.
    const ici: [number, number] = [scene.oeil.x * M0, scene.oeil.y * M0];
    const couloirs: Clairiere[] = [
      { a: ici, b: ici, r: 30 },
      ...[zep, av].filter((p): p is PlaceEnvol => !!p).map((p): Clairiere => ({ a: ici, b: [p.x * M0, p.y * M0], r: 25 })),
    ];
    try {
      m = armerAerien(c, nat, 0.35, couloirs);
    } catch (e) {
      console.error(e);
    }
    if (!m) {
      setErreur(true);
      return;
    }
    const moteur = m;
    const M = METRES_PAR_CASE;
    // Au ras du sol, on suit la maille telle qu'elle est dessinée (pas d'appareil enfoncé ni d'œil dans la colline).
    const relief = reliefEnvol(nat);
    const posZ: V3 | undefined = zep ? [zep.x * M, relief(zep.x, zep.y) + POSE, zep.y * M] : undefined;
    const posA: V3 | undefined = av ? [av.x * M, relief(av.x, av.y) + POSE_AVION, av.y * M] : undefined;
    // Nous, debout, à hauteur d'homme ; le regard droit devant, un peu levé vers le dirigeable.
    const cx = scene.oeil.x * M;
    const cz = scene.oeil.y * M;
    // Une butte entre nous et l'un d'eux ? On monte d'autant (on doit les voir).
    const h0 = relief(scene.oeil.x, scene.oeil.y) + OEIL_ENVOL;
    const cy = h0 + scene.plus;
    // On vise le milieu des deux, un peu en dessous : qu'ils se tiennent au-dessus des boutons.
    const vises = [posZ ? ([posZ[0], posZ[1] + 4, posZ[2]] as V3) : undefined, posA ? ([posA[0], posA[1] + 1, posA[2]] as V3) : undefined].filter(
      (p): p is V3 => !!p,
    );
    const mx = vises.reduce((a, p) => a + p[0], 0) / vises.length;
    const mz = vises.reduce((a, p) => a + p[2], 0) / vises.length;
    const dh = Math.max(1, Math.hypot(mx - cx, mz - cz));
    // Le haut du dirigeable sous le titre, l'avion au-dessus des boutons : on penche le regard entre les deux.
    const tanY = Math.tan((55 * Math.PI) / 360);
    const bas = innerWidth > innerHeight ? 0.72 : 0.7;
    const penche = (p: V3, ecran: number) => Math.atan2(p[1] - cy, Math.max(1, Math.hypot(p[0] - cx, p[2] - cz))) - Math.atan((0.5 - ecran) * 2 * tanY);
    const site = posZ && posA ? (penche([posZ[0], posZ[1] + 14, posZ[2]], 0.12) + penche(posA, bas)) / 2 : posZ ? penche(posZ, 0.35) : penche(posA!, bas * 0.75);
    const cible: V3 = [mx, cy + Math.tan(site) * dh, mz];
    const t0 = performance.now();
    let id = 0;
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const s = (performance.now() - t0) / 1000;
      const as = astres(new Date().getHours() + new Date().getMinutes() / 60);
      const principal = posZ ? 'zep' : 'avion';
      const pZ = (posZ ?? posA)!;
      const scene: SceneAerienne = {
        t: s,
        cam: [cx, cy, cz],
        cible,
        soleil: as.dir,
        coulSoleil: as.coul,
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: 6000,
        couverture: 0.35,
        zep: {
          pos: principal === 'zep' ? [pZ[0], pZ[1] + Math.sin(s * 0.6) * 0.15, pZ[2]] : pZ,
          cap: (principal === 'zep' ? zep! : av!).cap,
          tangage: principal === 'zep' ? 0 : ASSIETTE_SOL,
          roulis: 0,
          helices: 0,
        },
        appareil: principal,
        zepStyle: styleRef.current,
        ...(posZ && posA ? { gare: { appareil: 'avion' as const, pos: posA, cap: av!.cap, tangage: ASSIETTE_SOL } } : {}),
        ombre: 0.5 * (1 - as.nuit),
        feu: Math.sin(s * 7.3) * 0.5 + Math.sin(s * 3.1) * 0.5,
      };
      const dpr = Math.min(2, devicePixelRatio || 1);
      moteur.dessiner(scene, Math.round(c.clientWidth * dpr), Math.round(c.clientHeight * dpr));
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  const changer = (pas: number) => setStyle((s) => STYLES_ENVOL[(STYLES_ENVOL.indexOf(s) + pas + STYLES_ENVOL.length) % STYLES_ENVOL.length]!);
  return (
    <div class="envol">
      <canvas
        ref={toile}
        class="envol-toile"
        role="img"
        aria-label={t('envol.vueAria')}
        onClick={(e) => {
          // Toucher la moitié gauche prend le dirigeable, la droite l'avion (s'ils sont là).
          const r = (e.currentTarget as HTMLCanvasElement).getBoundingClientRect();
          const gauche = e.clientX - r.left < r.width / 2;
          if (zep && (gauche || !av)) onChoisir('zep', style, zep);
          else if (av) onChoisir('avion', style, av);
        }}
      />
      {erreur && <p class="carte info">{t('marine.pasDeWebgl')}</p>}
      <p class="envol-titre">{t('envol.titre')}</p>
      <div class="envol-choix">
        {zep && (
          <div class="envol-appareil">
            <span class="envol-nom">{t(NOM_STYLE[style])}</span>
            <div class="envol-ligne">
              <button class="choix mini" aria-label={t('envol.precedent')} onClick={() => changer(-1)}>
                ‹
              </button>
              <Bouton onClick={() => onChoisir('zep', style, zep)}>{VAISSEAUX_PILOTES.includes(style) ? '🛸' : '🎈'} {t('envol.prendre')}</Bouton>
              <button class="choix mini" aria-label={t('envol.suivant')} onClick={() => changer(1)}>
                ›
              </button>
            </div>
          </div>
        )}
        {av && (
          <div class="envol-appareil">
            <span class="envol-nom">{t('envol.avion')}</span>
            <div class="envol-ligne">
              <Bouton onClick={() => onChoisir('avion', style, av)}>✈︎ {t('envol.prendre')}</Bouton>
            </div>
          </div>
        )}
      </div>
      <Bouton discret icone="retour" onClick={onRepartir}>
        {t('envol.repartir')}
      </Bouton>
    </div>
  );
}
