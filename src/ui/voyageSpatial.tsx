// 6.68 : la cinématique des voyages en Questaberge. Au départ, 12 secondes : la Compagnie monte à bord, le
// vaisseau s'arrache au sol et file vers le ciel. À l'arrivée : 26 secondes vers la planète (la Questaberge
// passe au-dessus de nous, puis on la suit, réacteurs en face), 9 secondes dans la cabine, 73 secondes de
// descente vue de profil dans le paysage du monde, puis la Compagnie descend. Deux touchers : posé.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { AspectPlanete, MondePlanete } from '../domaine/lieux';
import { graineDe, lumiere, type Scene } from '../domaine/paysage';
import {
  altitude,
  DUREE_APPROCHE,
  DUREE_ARRIVEE,
  DUREE_CABINE,
  DUREE_DEBARQUEMENT,
  DUREE_DECOLLAGE,
  filtreDuMonde,
  teinteDuMonde,
  montee,
  phaseArrivee,
  sceneDuMonde,
  TOUCHER,
  type PhaseArrivee,
} from '../domaine/voyageSpatial';
import { armerNef, etendueDe, modeleQuestaberge, type ModeleVaisseau, type Nef, type VueNef } from './nef';
import { couleursDuMonde, peindreMonde, rayonDuGlobe } from './monde';
import { peindreCabine } from './cabine';
import { hauteurDuSol, Paysage } from './paysage';
import { chargerGroupe, dessinerPerso, FEUILLES, IMAGES_PAR_PAS, type Sens } from './groupe';
import { preparerMusique, type Musique } from './musique';
import { preparerGrondement, type Grondement } from './grondement';
import { useReglages } from './reglages';
import { t } from '../i18n';

type V3 = [number, number, number];
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const v = borne(x);
  return v * v * (3 - 2 * v);
};
const unite = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const TAN = Math.tan((50 / 2) * (Math.PI / 180));

/** Les sons d'un voyage : à préparer pendant le toucher qui le lance. */
export interface SonsVoyage {
  musique?: Musique | undefined;
  grondement?: Grondement | undefined;
}
export function preparerSonsVoyage(avecMusique: boolean): SonsVoyage {
  return { musique: avecMusique ? preparerMusique() : undefined, grondement: preparerGrondement() };
}

/** La scène d'un monde quand on n'est pas en quête (pour revoir un atterrissage depuis le Carnet). */
export function sceneHorsQuete(nom: string): Scene {
  return { graine: graineDe(nom), terrain: 'plaine', climat: 'tempere', saison: 'ete', heure: 16.5, eau: false, camp: false };
}

// ------------------------------------------------------------------ les prises de vue

/** La longueur de la Questaberge (en unités de la Nef), pour laquelle l'approche est cadrée. */
const LONGUEUR_REPERE = 78;

/** Derrière la Questaberge, qui file vers la planète. 6.97 : `k`, un vaisseau plus grand ou plus petit (à sa taille
 * réelle) : on se tient d'autant plus loin ou plus près, il garde sa place à l'écran. */
function vueApproche(u: number, aspect: number, k = 1): VueNef {
  const cap = capApproche(aspect);
  const droite0 = unite(croix(cap, [0, 1, 0]));
  const haut0 = croix(droite0, cap);
  const g = 0.1 * Math.sin(u * 0.3);
  const droite = plus(plus([0, 0, 0], droite0, Math.cos(g)), haut0, Math.sin(g));
  const haut = plus(plus([0, 0, 0], haut0, Math.cos(g)), droite0, -Math.sin(g));
  let T: V3;
  // Elle arrive de derrière nous, nous passe au-dessus, puis se place devant : on la suit.
  const A: V3 = [5 * k, 14 * k, 96 * k];
  // Un peu à gauche et en dessous de nous : on voit son flanc, son pont, et ses réacteurs en face.
  // En paysage (écran large), elle se tient plus près : elle garde sa taille.
  const loin = (aspect > 1 ? 88 : 125) * k;
  const demi = loin * TAN * aspect;
  const suivi = (v: number): V3 => [-demi * 0.28 + demi * 0.08 * Math.sin(0.22 * (v - 6)), -14 * (loin / 125) - 1.5 * k * Math.sin(0.17 * v), -loin - 2.4 * k * (v - 6)];
  if (u < 6) {
    const x = u / 6;
    const e = 1 - Math.pow(1 - x, 2.2);
    const B = suivi(6);
    T = [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, A[2] + (B[2] - A[2]) * e];
  } else T = suivi(u);
  // Les dernières secondes : elle plonge vers le monde.
  if (u > 21) T = plus(T, cap, 760 * k * Math.pow((u - 21) / 5, 2.3));
  return { droite, haut, cap, T, tour: 0.4 + 0.08 * u, halo: lisse((u - 1.5) / 2) * 1.05, champ: 50 };
}

/** Le cap de l'approche : vers la planète, qui se tient au point de fuite, un peu à droite et en haut. */
function capApproche(aspect: number): V3 {
  return unite([0.24 * TAN * aspect, 0.1, -1]);
}
/** Où la planète se tient à l'écran (le point de fuite du cap), en fractions de l'écran. */
function pointDeFuite(aspect: number): { x: number; y: number } {
  const c = capApproche(aspect);
  return { x: 0.5 + (0.5 * c[0]) / (-c[2] * TAN * aspect), y: 0.5 - (0.5 * c[1]) / (-c[2] * TAN) };
}

/** 6.74 : la taille d'un vaisseau, pour le cadrer : sa longueur, son milieu, son point le plus bas (il touche le sol). */
interface Geometrie {
  LONGUEUR: number;
  /** 6.97.1 : sa taille pour l'approche : sa longueur, ou sa largeur et sa hauteur si elles l'emportent (un chasseur
   * aux grandes ailes, qu'on voit de dos). */
  ENCOMBREMENT: number;
  MILIEU: number;
  CONTACT: number;
}
const geometries = new WeakMap<ModeleVaisseau, Geometrie>();
function geometrie(m: ModeleVaisseau): Geometrie {
  let g = geometries.get(m);
  if (!g) {
    const e = etendueDe(m.faces);
    const LONGUEUR = e.max[2] - e.min[2];
    g = { LONGUEUR, ENCOMBREMENT: Math.max(LONGUEUR, 1.6 * Math.max(e.max[0] - e.min[0], e.max[1] - e.min[1])), MILIEU: (e.max[2] + e.min[2]) / 2, CONTACT: -e.min[1] };
    geometries.set(m, g);
  }
  return g;
}

interface Profil {
  vue: VueNef;
  /** Pixels par unité de la Nef, à sa distance. */
  ppu: number;
}

/** De profil, un peu de trois quarts arrière (on voit l'anneau et les réacteurs), posée au point (x, yBas). */
function vueProfil(G: Geometrie, W: number, H: number, x: number, yBas: number, tangage: number, lacet: number, tour: number, halo: number): Profil {
  const { LONGUEUR, CONTACT, MILIEU } = G;
  const aspect = W / H;
  const frac = aspect < 1 ? 0.8 : 0.42;
  const D = LONGUEUR / (frac * 2 * TAN * aspect);
  const ppu = H / (2 * D * TAN);
  const cap0: V3 = [Math.cos(lacet), 0, -Math.sin(lacet)];
  const haut0: V3 = [0, 1, 0];
  const droite = croix(haut0, cap0);
  const cap = plus(plus([0, 0, 0], cap0, Math.cos(tangage)), haut0, Math.sin(tangage));
  const haut = plus(plus([0, 0, 0], haut0, Math.cos(tangage)), cap0, -Math.sin(tangage));
  const yOrigine = yBas - CONTACT * ppu;
  let T: V3 = [(x - W / 2) / ppu, (H / 2 - yOrigine) / ppu, -D];
  T = plus(T, cap, -MILIEU);
  return { vue: { droite, haut, cap, T, tour, halo, champ: 50 }, ppu };
}

// ------------------------------------------------------------------ les étoiles

interface Etoile {
  x: number;
  y: number;
  z: number;
  b: number;
}

function nouvellesEtoiles(n: number): Etoile[] {
  return Array.from({ length: n }, () => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 0.15 + Math.random() * 0.85, b: Math.random() }));
}

// ------------------------------------------------------------------ la poussière

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vie: number;
  duree: number;
}

// ------------------------------------------------------------------ le composant

export function CineSpatiale({
  sens,
  nom,
  aspect,
  scene,
  sons,
  onFin,
  vaisseau,
  modele: forme,
  monde: surMesure,
}: {
  /** 6.79 : la planète sur mesure, si elle en est une (sinon, celle de son aspect). */
  monde?: MondePlanete | undefined;
  sens: 'depart' | 'arrivee';
  /** 6.74 : le vaisseau qui voyage (la Questaberge si rien n'est dit). */
  modele?: ModeleVaisseau;
  /** 6.69 : le nom du vaisseau (un vaisseau du Garage), dit avec le titre. */
  vaisseau?: string;
  /** Le monde où l'on se pose (arrivée), ou la destination (départ). */
  nom: string;
  /** L'aspect du monde du paysage : celui de la planète d'arrivée, ou de la planète qu'on quitte. */
  aspect?: AspectPlanete | undefined;
  /** La scène du jeu (heure, météo) ; le paysage du monde s'en déduit. */
  scene: Scene;
  sons?: SonsVoyage;
  onFin: () => void;
}) {
  const reg = useReglages();
  const modele = forme ?? modeleQuestaberge();
  const G = geometrie(modele);
  const { LONGUEUR, MILIEU } = G;
  const racine = useRef<HTMLDivElement>(null);
  const toileFond = useRef<HTMLCanvasElement>(null);
  const toileSol = useRef<HTMLCanvasElement>(null);
  const toileNef = useRef<HTMLCanvasElement>(null);
  const toileAvant = useRef<HTMLCanvasElement>(null);
  const aide = useRef<HTMLParagraphElement>(null);
  const titre = useRef<HTMLDivElement>(null);
  const fini = useRef(onFin);
  fini.current = onFin;
  const sceneMonde = aspect ? sceneDuMonde(aspect, scene) : { ...scene, camp: false };
  const [paysage, setPaysage] = useState(sens === 'depart');
  const saut = useRef<(() => void) | undefined>(undefined);
  const touches = useRef<number[]>([]);

  useEffect(() => {
    const fond = toileFond.current!, sol = toileSol.current!, avant = toileAvant.current!, nefToile = toileNef.current!;
    const cf = fond.getContext('2d')!, cs = sol.getContext('2d')!, ca = avant.getContext('2d')!;
    const { musique, grondement } = sons ?? {};
    let fermee = false;
    let nef: Nef | undefined;
    try {
      nef = armerNef(nefToile, undefined, modele);
    } catch {
      nef = undefined;
    }
    const nuit = borne(1 - lumiere(sceneMonde.heure) * 1.25);
    const monde = couleursDuMonde(aspect ?? 'tellurique', surMesure);
    const libelles = { alt: t('cine.alt'), vit: t('cine.vit'), horizon: t('cine.horizon'), chaleur: t('cine.chaleur'), flux: t('cine.flux') };

    // La planète, peinte d'abord petite (tout de suite), puis en grand, par tranches.
    const petite = document.createElement('canvas');
    const grande = document.createElement('canvas');
    let grandePrete = false;
    if (sens === 'arrivee') {
      void peindreMonde(petite, aspect ?? 'tellurique', nom, 200, undefined, surMesure).then(() =>
        peindreMonde(grande, aspect ?? 'tellurique', nom, 820, () => fermee, surMesure).then(() => (grandePrete = !fermee)),
      );
    }
    let sprites: HTMLImageElement[] | undefined;
    void chargerGroupe()
      .then((i) => (sprites = i))
      .catch(() => undefined);

    let W = 0, H = 0, dpr = 1;
    const dimensionner = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = racine.current!.clientWidth;
      H = racine.current!.clientHeight;
      for (const [c, x] of [[fond, cf], [sol, cs], [avant, ca]] as const) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    dimensionner();
    window.addEventListener('resize', dimensionner);

    const etoiles = nouvellesEtoiles(Math.round(Math.min(700, (W * H) / 900)));
    const grains: Grain[] = [];
    let couleurSol: [number, number, number] | undefined;
    const lireSol = (x: number, y: number) => {
      const c = racine.current?.querySelector<HTMLCanvasElement>('.cine-paysage .paysage-toile canvas');
      if (!c || !c.width) return;
      try {
        const k = c.width / Math.max(1, c.clientWidth);
        const d = c.getContext('2d')!.getImageData(Math.round(x * k), Math.round(Math.min(H - 2, y + 6) * k), 1, 1).data;
        if (d[3]! > 0) couleurSol = [d[0]!, d[1]!, d[2]!];
      } catch {
        /* pas de lecture : la couleur par défaut */
      }
    };

    // Le temps, qui attend quand l'app passe en arrière-plan.
    let debut = performance.now();
    let cache: number | undefined;
    const visibilite = () => {
      if (document.visibilityState === 'hidden') {
        cache = performance.now();
        musique?.attendre(true);
        grondement?.attendre(true);
      } else if (cache !== undefined) {
        debut += performance.now() - cache;
        cache = undefined;
        musique?.attendre(false);
        grondement?.attendre(false);
      }
    };
    document.addEventListener('visibilitychange', visibilite);
    const maintenant = () => (performance.now() - debut) / 1000;
    saut.current = () => {
      if (sens === 'depart') return terminer();
      const s = maintenant();
      if (s < TOUCHER) debut -= (TOUCHER - s) * 1000;
    };

    let phase: PhaseArrivee | 'depart' | undefined;
    let plein = false;
    let tour = 0.4;
    let derniere = 0;
    const entrer = (p: PhaseArrivee | 'depart') => {
      phase = p;
      if (p === 'depart') {
        grondement?.regler(0.35, 0.6);
      } else if (p === 'approche') {
        musique?.jouer();
        grondement?.regler(0.8, 2.5);
      } else if (p === 'cabine') {
        setPaysage(true);
        musique?.taire(2.5);
        grondement?.regler(1.45, 0.4);
      } else if (p === 'descente') {
        setPaysage(true);
        musique?.jouer();
        grondement?.regler(1, 2);
      } else if (p === 'debarquement') {
        setPaysage(true);
        grondement?.eteindre(3.2);
        musique?.adieu();
      }
    };
    const terminer = () => {
      if (fermee) return;
      fermee = true;
      fini.current();
    };

    let image = 0;
    const avancer = () => {
      if (fermee) return;
      image = requestAnimationFrame(avancer);
      const s = maintenant();
      const dt = Math.min(0.1, Math.max(0, s - derniere));
      derniere = s;
      if (!W || !H) dimensionner();
      cf.clearRect(0, 0, W, H);
      cs.clearRect(0, 0, W, H);
      ca.clearRect(0, 0, W, H);
      if (aide.current) aide.current.style.opacity = String(borne(1 - (s - 4) / 1.2) * borne(s / 0.8));

      if (sens === 'depart') {
        if (phase !== 'depart') entrer('depart');
        if (s >= DUREE_DECOLLAGE) return terminer();
        decollage(s, dt);
        return;
      }
      if (s >= DUREE_ARRIVEE) return terminer();
      const { phase: p, u } = phaseArrivee(s);
      if (p !== phase) entrer(p);
      nefToile.style.visibility = p === 'cabine' ? 'hidden' : 'visible';
      fond.style.visibility = p === 'approche' ? 'visible' : 'hidden';
      if (p === 'approche') approche(u, dt);
      else if (p === 'cabine') {
        peindreCabine(ca, W, H, u, monde, libelles);
        // Le blanc de la rentrée, au début ; la brume du monde, à la fin.
        voile(ca, [255, 236, 210], 1 - u / 0.7);
        voile(ca, monde.brume, (u - (DUREE_CABINE - 0.9)) / 0.9);
      } else posee(p, u, dt);
    };

    const voile = (x: CanvasRenderingContext2D, c: [number, number, number], a: number) => {
      const v = borne(a);
      if (v <= 0) return;
      x.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${v})`;
      x.fillRect(0, 0, W, H);
    };

    // ---------------------------------------------------------------- 26 s vers la planète
    const approche = (u: number, dt: number) => {
      // L'espace, et les étoiles qui s'écartent : on avance.
      const g = cf.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.hypot(W, H) * 0.7);
      g.addColorStop(0, '#0b0d1c');
      g.addColorStop(1, '#020205');
      cf.fillStyle = g;
      cf.fillRect(0, 0, W, H);
      const vitesse = 0.05 + 0.5 * Math.pow(u / DUREE_APPROCHE, 3);
      const cx = W / 2, cy = H * 0.4;
      const echelle = Math.max(W, H) * 0.6;
      cf.lineCap = 'round';
      for (const e of etoiles) {
        const z0 = e.z;
        e.z -= vitesse * dt * 0.35;
        if (e.z < 0.05) Object.assign(e, { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: 1, b: Math.random() });
        const x = cx + (e.x / e.z) * echelle, y = cy + (e.y / e.z) * echelle;
        const x0 = cx + (e.x / z0) * echelle, y0 = cy + (e.y / z0) * echelle;
        const a = (0.35 + e.b * 0.65) * borne((1 - e.z) * 1.6);
        cf.strokeStyle = `rgba(235,238,255,${a})`;
        cf.lineWidth = 0.6 + (1 - e.z) * 1.4;
        cf.beginPath();
        cf.moveTo(x0, y0);
        cf.lineTo(x + (x - x0) * 2, y + (y - y0) * 2);
        cf.stroke();
      }
      // La planète grandit, de plus en plus vite.
      const d0 = Math.min(W, H) * 0.11;
      const d1 = Math.hypot(W, H) * 2.6;
      const d = d0 * Math.pow(d1 / d0, Math.pow(u / DUREE_APPROCHE, 1.6));
      const f = pointDeFuite(W / H);
      const pc = { x: W * f.x, y: H * f.y };
      const source = grandePrete ? grande : petite;
      if (source.width) {
        const R = rayonDuGlobe(aspect ?? 'tellurique', surMesure);
        const taille = d / R;
        cf.drawImage(source, pc.x - taille / 2, pc.y - taille / 2, taille, taille);
      }
      // 6.97.1 : plus petit aussi (un chasseur de huit mètres) : on s'approche d'autant.
      nef?.dessinerVue(vueApproche(u, W / H, Math.max(0.05, G.ENCOMBREMENT / LONGUEUR_REPERE)), u);
      // L'atmosphère qui envahit tout : on y entre.
      const b = monde.brume;
      const a = lisse((u - 22.5) / 3.5);
      if (a > 0) {
        const r = ca.createRadialGradient(pc.x, pc.y, 0, pc.x, pc.y, Math.hypot(W, H));
        r.addColorStop(0, `rgba(255,240,220,${a})`);
        r.addColorStop(0.5, `rgba(${b[0]},${b[1]},${b[2]},${a})`);
        r.addColorStop(1, `rgba(${b[0]},${b[1]},${b[2]},${a * 0.85})`);
        ca.fillStyle = r;
        ca.fillRect(0, 0, W, H);
      }
      voile(ca, [0, 0, 0], 1 - u / 1.2);
    };

    // ---------------------------------------------------------------- le sol : descente, débarquement, décollage
    const ombreEtLueur = (x: number, ySol: number, ppu: number, haut: number, pousse: number) => {
      const largeur = LONGUEUR * ppu * 0.55 * (1 + haut);
      const a = 0.42 * Math.pow(1 - borne(haut), 2);
      if (a > 0.01) {
        const o = cs.createRadialGradient(x, ySol, 0, x, ySol, largeur);
        o.addColorStop(0, `rgba(0,0,0,${a})`);
        o.addColorStop(1, 'rgba(0,0,0,0)');
        cs.save();
        cs.translate(x, ySol);
        cs.scale(1, 0.16);
        cs.translate(-x, -ySol);
        cs.fillStyle = o;
        cs.fillRect(x - largeur, ySol - largeur, largeur * 2, largeur * 2);
        cs.restore();
      }
      const l = pousse * borne(1 - haut * 3.5);
      if (l > 0.01) {
        const r = largeur * 0.9;
        const lu = cs.createRadialGradient(x, ySol, 0, x, ySol, r);
        lu.addColorStop(0, `rgba(255,190,110,${0.5 * l})`);
        lu.addColorStop(1, 'rgba(255,150,60,0)');
        cs.save();
        cs.globalCompositeOperation = 'lighter';
        cs.translate(x, ySol);
        cs.scale(1, 0.3);
        cs.translate(-x, -ySol);
        cs.fillStyle = lu;
        cs.fillRect(x - r, ySol - r, r * 2, r * 2);
        cs.restore();
      }
    };
    const soulever = (x: number, ySol: number, ppu: number, force: number, dt: number) => {
      const n = Math.round(force * 70 * dt * 10) / 10;
      for (let k = 0; k < n; k++) {
        const cote = Math.random() < 0.5 ? -1 : 1;
        grains.push({
          x: x + cote * Math.random() * LONGUEUR * ppu * 0.3,
          y: ySol - Math.random() * ppu * 2,
          vx: cote * (20 + Math.random() * 90) * (ppu / 3),
          vy: -(4 + Math.random() * 16) * (ppu / 3),
          r: ppu * (1.2 + Math.random() * 2.5),
          vie: 0,
          duree: 2 + Math.random() * 3,
        });
      }
      const c = couleurSol ?? [176, 158, 128];
      for (let i = grains.length - 1; i >= 0; i--) {
        const p = grains[i]!;
        p.vie += dt;
        if (p.vie > p.duree) {
          grains.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - dt * 0.9;
        p.vy *= 1 - dt * 0.6;
        p.r += dt * ppu * 2.4;
        const a = 0.32 * Math.sin((Math.PI * p.vie) / p.duree);
        const g = cs.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(${Math.min(255, c[0] + 40)},${Math.min(255, c[1] + 36)},${Math.min(255, c[2] + 30)},${a})`);
        g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        cs.fillStyle = g;
        cs.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    };
    const flammes = (vue: VueNef, ppu: number, pousse: number, s: number) => {
      if (!nef || pousse <= 0.02) return;
      ca.save();
      ca.globalCompositeOperation = 'lighter';
      for (const [k, sortie] of modele.sorties.entries()) {
        const p0 = nef.ecran(vue, sortie);
        const p1 = nef.ecran(vue, [sortie[0], sortie[1], sortie[2] - (9 + 3 * Math.sin(s * 17 + k * 2)) * pousse]);
        if (!p0 || !p1) continue;
        const l = ca.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
        const [c0, c1, c2] = modele.flamme ?? [[255, 236, 200], [255, 150, 60], [255, 80, 20]];
        l.addColorStop(0, `rgba(${c0.join(',')},${0.85 * borne(pousse)})`);
        l.addColorStop(0.35, `rgba(${c1.join(',')},${0.55 * borne(pousse)})`);
        l.addColorStop(1, `rgba(${c2.join(',')},0)`);
        ca.strokeStyle = l;
        ca.lineCap = 'round';
        ca.lineWidth = ppu * 2.6;
        ca.beginPath();
        ca.moveTo(p0.x, p0.y);
        ca.lineTo(p1.x, p1.y);
        ca.stroke();
      }
      ca.restore();
    };
    const compagnie = (x0: number, sol: (x: number) => number, h: number, t0: number, s: number, vers: Sens, monter: boolean) => {
      if (!sprites) return;
      for (let k = 0; k < 3; k++) {
        const tk = s - t0 - k * 0.7;
        if (tk < 0) continue;
        const v = h * 0.85;
        // En sortant, ils s'éloignent de la porte ; en montant à bord, ils y vont et s'y effacent.
        const pas = monter ? Math.max(0, 2.2 - tk) * v : tk * v;
        const x = x0 + (vers === 'droite' ? 1 : -1) * pas * (monter ? -1 : 1);
        const a = monter ? borne(pas / (h * 0.5)) : borne(tk / 0.5);
        if (a <= 0.01) continue;
        const image = Math.floor(pas / (h * 0.085)) % IMAGES_PAR_PAS;
        ca.globalAlpha = a;
        dessinerPerso(ca, sprites[k]!, FEUILLES[k]!, vers, image, x, sol(x), h, nuit);
        ca.globalAlpha = 1;
      }
    };
    const porte = (vue: VueNef, ppu: number, a: number) => {
      if (!nef || a <= 0.01) return undefined;
      const p = nef.ecran(vue, [0, -2.6, MILIEU - 4]);
      if (!p) return undefined;
      const w = ppu * 2.4, h = ppu * 3.6;
      const g = ca.createRadialGradient(p.x, p.y - h / 2, 0, p.x, p.y - h / 2, h * 1.6);
      g.addColorStop(0, `rgba(255,210,140,${0.55 * a})`);
      g.addColorStop(1, 'rgba(255,170,90,0)');
      ca.fillStyle = g;
      ca.fillRect(p.x - h * 1.6, p.y - h * 2.1, h * 3.2, h * 3.2);
      ca.fillStyle = `rgba(255,224,170,${0.9 * a})`;
      ca.fillRect(p.x - w / 2, p.y - h, w, h);
      return p;
    };
    const titrer = (a: number) => {
      if (titre.current) titre.current.style.opacity = String(borne(a));
    };

    const posee = (p: PhaseArrivee, u: number, dt: number) => {
      const descente = p === 'descente';
      const haut = descente ? altitude(u) : 0;
      const x = W * (0.5 - 0.16 * haut);
      const ySol = hauteurDuSol(sceneMonde, W, H, x) + 2;
      if (!couleurSol || Math.random() < 0.02) lireSol(x, ySol);
      const yBas = ySol - haut * (ySol + H * 0.55);
      const ap = descente ? 1 : 0;
      const arret = descente ? 0 : lisse(u / 3.5);
      tour += dt * 0.26 * (1 - arret);
      const pousse = descente ? 1.05 - 0.4 * borne(1 - haut * 4) : Math.max(0, 0.6 * (1 - arret));
      const { vue, ppu } = vueProfil(G, W, H, x, yBas, 0.11 * haut + 0.012 * Math.sin(u * 0.7) * ap, 0.44 + 0.08 * haut, tour, pousse);
      ombreEtLueur(x, ySol, ppu, haut, pousse);
      soulever(x, ySol, ppu, descente ? borne(1 - haut * 4.5) * 1.2 : Math.max(0, 0.8 - u * 0.4), dt);
      nef?.dessinerVue(vue, derniere);
      flammes(vue, ppu, pousse, derniere);
      if (p === 'debarquement') {
        const d = porte(vue, ppu, lisse((u - 1.2) / 0.8));
        if (d) {
          const h = Math.max(40, Math.min(H * 0.12, ppu * 6.5));
          compagnie(d.x, (xx) => hauteurDuSol(sceneMonde, W, H, xx) + 2, h, 2.2, u, 'droite', false);
        }
        titrer(lisse((u - 1.8) / 1.2) * borne((DUREE_DEBARQUEMENT - 0.4 - u) / 1));
        voile(ca, [0, 0, 0], (u - (DUREE_DEBARQUEMENT - 0.8)) / 0.8);
      } else titrer(0);
      if (descente) voile(ca, monde.brume, 1 - u / 1.4);
    };

    // ---------------------------------------------------------------- 12 s de décollage
    const decollage = (u: number, dt: number) => {
      const m = montee(u);
      const x = W * (0.5 + 0.14 * m);
      const xs = W * 0.5;
      const ySol = hauteurDuSol(sceneMonde, W, H, xs) + 2;
      if (!couleurSol || Math.random() < 0.02) lireSol(xs, ySol);
      const yBas = ySol - m * (ySol + H * 0.8);
      tour += dt * (0.05 + 0.3 * lisse(u / 3));
      const pousse = 0.25 + 0.95 * lisse((u - 1.2) / 2);
      const { vue, ppu } = vueProfil(G, W, H, x, yBas, 0.34 * Math.pow(m, 0.7), 0.44 - 0.1 * m, tour, pousse);
      ombreEtLueur(xs, ySol, ppu, m, pousse);
      soulever(xs, ySol, ppu, u > 1.6 ? Math.max(0, 1.1 - m * 6) : 0, dt);
      nef?.dessinerVue(vue, u);
      flammes(vue, ppu, pousse * (1 - m * 0.5), u);
      const d = porte({ ...vue }, ppu, 1 - lisse((u - 2.6) / 0.6));
      if (d) {
        const h = Math.max(30, Math.min(H * 0.11, ppu * 5.5));
        compagnie(d.x, (xx) => hauteurDuSol(sceneMonde, W, H, xx) + 2, h, 0, u, 'gauche', true);
      }
      // Le ciel qui s'assombrit vers l'espace, puis le noir.
      const n = lisse((u - 7.5) / 4);
      if (n > 0) {
        const g = ca.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, `rgba(4,5,14,${n})`);
        g.addColorStop(1, `rgba(4,5,14,${n * 0.4})`);
        ca.fillStyle = g;
        ca.fillRect(0, 0, W, H);
      }
      titrer(lisse((u - 5.5) / 1.2) * borne((DUREE_DECOLLAGE - 0.6 - u) / 1));
      voile(ca, [0, 0, 0], (u - (DUREE_DECOLLAGE - 0.7)) / 0.7);
      if (u > 2.5 && !plein) {
        plein = true;
        grondement?.regler(1.15, 1.5);
      }
    };

    image = requestAnimationFrame(avancer);
    return () => {
      fermee = true;
      cancelAnimationFrame(image);
      window.removeEventListener('resize', dimensionner);
      document.removeEventListener('visibilitychange', visibilite);
      nef?.detruire();
      musique?.finir();
      grondement?.finir();
    };
  }, []);

  // Deux touchers rapprochés : posé (ou parti).
  const toucher = () => {
    const n = performance.now();
    touches.current = [...touches.current.filter((x) => n - x < 400), n];
    if (touches.current.length >= 2) {
      touches.current = [];
      saut.current?.();
    }
  };

  return (
    <div ref={racine} class="cine" onPointerDown={toucher} role="dialog" aria-label={t(sens === 'depart' ? 'cine.decollage' : 'cine.atterrissage')}>
      <canvas ref={toileFond} class="cine-toile" aria-hidden="true" />
      <div class="cine-paysage" style={{ filter: filtreDuMonde(aspect) }}>
        {paysage && <Paysage scene={sceneMonde} style={reg.paysageStyle} plein fixe sansGroupe />}
        <canvas ref={toileSol} class="cine-toile" aria-hidden="true" />
        {paysage && teinteDuMonde(aspect) && <div class="cine-teinte" style={{ background: teinteDuMonde(aspect) }} />}
      </div>
      <canvas ref={toileNef} class="cine-toile" aria-hidden="true" />
      <canvas ref={toileAvant} class="cine-toile" aria-hidden="true" />
      <div ref={titre} class="cine-titre" style={{ opacity: 0 }}>
        <span class="cine-titre-petit">
          {vaisseau ? `${vaisseau} · ` : ''}
          {t(sens === 'depart' ? 'cine.cap' : 'cine.poses')}
        </span>
        <span class="cine-titre-nom">{nom}</span>
      </div>
      <p ref={aide} class="cine-aide">
        {t(sens === 'depart' ? 'cine.aide.depart' : 'cine.aide.arrivee')}
      </p>
    </div>
  );
}
