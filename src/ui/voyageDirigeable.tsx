// 6.74 : la cinématique des voyages en dirigeable : le zeppelin moderne, ou le Questafière et son anneau-soleil.
// Au départ, 12 secondes : la Compagnie monte dans la nacelle, on largue les amarres, il s'élève sans hâte puis
// prend le vent. À l'arrivée, 18 secondes : il descend doucement, se pose, la Compagnie descend. Deux touchers :
// posé (ou parti).
import { useEffect, useRef, useState } from 'preact/hooks';
import { lumiere, type Scene } from '../domaine/paysage';
import { armerNef, type Nef, type VueNef } from './nef';
import { MOTEURS, zeppelinPourNef } from './aerien';
import { hauteurDuSol, Paysage } from './paysage';
import { chargerGroupe, dessinerPerso, FEUILLES, IMAGES_PAR_PAS, type Sens } from './groupe';
import type { SonsVoyage } from './voyageSpatial';
import { useReglages } from './reglages';
import { t } from '../i18n';

export const DUREE_DECOLLAGE_ZEP = 12;
export const DUREE_ARRIVEE_ZEP = 18;
/** Il touche le sol ; la porte s'ouvre un peu après. */
export const TOUCHER_ZEP = 11;
export const ARRET_ZEP = 12.5;

type V3 = [number, number, number];
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const v = borne(x);
  return v * v * (3 - 2 * v);
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const TAN = Math.tan((50 / 2) * (Math.PI / 180));
/** Le dirigeable au départ : sa place (0 à 1 de la largeur), sa hauteur (0 au sol, 1 sorti par le haut), son assiette. */
export function departZep(u: number): { x: number; h: number; tangage: number; vitesse: number } {
  // 3 s d'embarquement, puis il s'élève tout droit ; vers 6 s, les moteurs le poussent et il prend le vent.
  const r = Math.max(0, u - 3);
  const h = 0.3 * Math.pow(r / 9, 1.3) + 0.9 * Math.pow(Math.max(0, u - 6.5) / 5.5, 2.2);
  const x = 0.42 + 0.045 * Math.pow(Math.max(0, u - 5.5), 1.6);
  const tangage = 0.05 * lisse((u - 5.5) / 2);
  return { x, h, tangage, vitesse: lisse((u - 5) / 3) };
}

/** Le dirigeable à l'arrivée : il descend en glissant, se pose à 11 s ; la porte s'ouvre à 12,5 s. */
export function arriveeZep(u: number): { x: number; h: number; tangage: number; vitesse: number } {
  if (u < TOUCHER_ZEP) {
    const f = u / TOUCHER_ZEP;
    const e = 1 - Math.pow(1 - f, 2.4);
    return { x: -0.3 + 0.8 * e, h: Math.pow(1 - f, 1.7), tangage: -0.035 * (1 - lisse((u - 7) / 4)), vitesse: 1 - lisse((u - 6) / 5) };
  }
  return { x: 0.5, h: 0, tangage: 0, vitesse: 0 };
}

function etendue(m: Float32Array): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.length; i += 11)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, m[i + k]!);
      max[k] = Math.max(max[k]!, m[i + k]!);
    }
  return { min, max };
}

type StyleDirigeable = 'moderne' | 'steampunk' | 'montgolfiere';
const MAILLES: Partial<Record<StyleDirigeable, { m: Float32Array; LONGUEUR: number; MILIEU: number; CONTACT: number }>> = {};
function maille(style: StyleDirigeable) {
  let g = MAILLES[style];
  if (!g) {
    const m = zeppelinPourNef(style);
    const e = etendue(m);
    // 6.78 : la montgolfière est plus haute que longue : on la cadre sur sa hauteur.
    const long = e.max[2] - e.min[2];
    g = { m, LONGUEUR: style === 'montgolfiere' ? Math.max(long, (e.max[1] - e.min[1]) * 1.3) : long, MILIEU: (e.max[2] + e.min[2]) / 2, CONTACT: -e.min[1] };
    MAILLES[style] = g;
  }
  return g;
}
const LACET = 0.5;

/** De profil, un peu de trois quarts : la place à l'écran (x, yBas : les roues), l'assiette. */
function vueProfil(G: { LONGUEUR: number; MILIEU: number; CONTACT: number }, W: number, H: number, x: number, yBas: number, tangage: number, tour: number): { vue: VueNef; ppu: number } {
  const { LONGUEUR, MILIEU, CONTACT } = G;
  const aspect = W / H;
  const frac = aspect < 1 ? 0.78 : 0.4;
  const D = LONGUEUR / (frac * 2 * TAN * aspect);
  const ppu = H / (2 * D * TAN);
  const cap0: V3 = [Math.cos(LACET), 0, -Math.sin(LACET)];
  const haut0: V3 = [0, 1, 0];
  const droite = croix(haut0, cap0);
  const cap = plus(plus([0, 0, 0], cap0, Math.cos(tangage)), haut0, Math.sin(tangage));
  const haut = plus(plus([0, 0, 0], haut0, Math.cos(tangage)), cap0, -Math.sin(tangage));
  const yOrigine = yBas - CONTACT * ppu;
  const T = plus([(x - W / 2) / ppu, (H / 2 - yOrigine) / ppu, -D], cap, -MILIEU);
  return { vue: { droite, haut, cap, T, tour, halo: 0, champ: 50 }, ppu };
}

interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vie: number;
  duree: number;
}

export function CineDirigeable({
  sens,
  nom,
  scene,
  sons,
  vaisseau,
  style = 'moderne',
  onFin,
}: {
  sens: 'depart' | 'arrivee';
  /** Le zeppelin moderne, ou le Questafière (et son anneau). */
  style?: StyleDirigeable;
  nom: string;
  scene: Scene;
  sons?: SonsVoyage;
  vaisseau?: string;
  onFin: () => void;
}) {
  const reg = useReglages();
  const G = maille(style);
  const { LONGUEUR } = G;
  const racine = useRef<HTMLDivElement>(null);
  const toileSol = useRef<HTMLCanvasElement>(null);
  const toileNef = useRef<HTMLCanvasElement>(null);
  const toileAvant = useRef<HTMLCanvasElement>(null);
  const aide = useRef<HTMLParagraphElement>(null);
  const titre = useRef<HTMLDivElement>(null);
  const fini = useRef(onFin);
  fini.current = onFin;
  const sc: Scene = { ...scene, camp: false };
  const saut = useRef<(() => void) | undefined>(undefined);
  const touches = useRef<number[]>([]);
  const [, forcer] = useState(0);

  useEffect(() => {
    const sol = toileSol.current!, avant = toileAvant.current!, nefToile = toileNef.current!;
    const cs = sol.getContext('2d')!, ca = avant.getContext('2d')!;
    const { musique, grondement } = sons ?? {};
    let fermee = false;
    let nef: Nef | undefined;
    try {
      nef = armerNef(nefToile, undefined, G.m);
    } catch {
      nef = undefined;
    }
    const nuit = borne(1 - lumiere(sc.heure) * 1.25);
    let sprites: HTMLImageElement[] | undefined;
    void chargerGroupe()
      .then((i) => (sprites = i))
      .catch(() => undefined);
    let W = 0, H = 0;
    const dimensionner = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = racine.current!.clientWidth;
      H = racine.current!.clientHeight;
      for (const [c, x] of [[sol, cs], [avant, ca]] as const) {
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    dimensionner();
    window.addEventListener('resize', dimensionner);
    forcer(1);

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
    const terminer = () => {
      if (fermee) return;
      fermee = true;
      fini.current();
    };
    saut.current = () => {
      if (sens === 'depart') return terminer();
      const s = maintenant();
      if (s < TOUCHER_ZEP) debut -= (TOUCHER_ZEP - s) * 1000;
    };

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
        /* la couleur par défaut */
      }
    };
    const soulever = (x: number, y: number, ppu: number, force: number, dt: number, fumee: boolean) => {
      const n = Math.round(force * 60 * dt * 10) / 10;
      for (let k = 0; k < n; k++)
        grains.push({ x: x + (Math.random() - 0.5) * ppu * 3, y: y - Math.random() * ppu * 0.5, vx: -(10 + Math.random() * 30) * (ppu / 3), vy: -(1 + Math.random() * 4) * (ppu / 3), r: ppu * (0.4 + Math.random() * 0.6), vie: 0, duree: 1.2 + Math.random() * 1.5 });
      const base = couleurSol ?? [176, 158, 128];
      // La poussière de la piste, pâle ; au toucher, la fumée blanche des pneus.
      const c: [number, number, number] = fumee ? [230, 230, 230] : [base[0] * 0.4 + 140, base[1] * 0.4 + 130, base[2] * 0.4 + 110];
      for (let i = grains.length - 1; i >= 0; i--) {
        const p = grains[i]!;
        p.vie += dt;
        if (p.vie > p.duree) {
          grains.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 1 - dt * 0.8;
        p.r += dt * ppu * 0.8;
        const a = 0.22 * Math.sin((Math.PI * p.vie) / p.duree);
        const g = cs.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
        g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        cs.fillStyle = g;
        cs.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    };
    const ombre = (x: number, ySol: number, ppu: number, h: number) => {
      const a = 0.4 * Math.pow(1 - borne(h * 2), 2);
      if (a < 0.01) return;
      const l = LONGUEUR * ppu * 0.75;
      cs.save();
      cs.translate(x, ySol);
      cs.scale(1, 0.12);
      const o = cs.createRadialGradient(0, 0, 0, 0, 0, l);
      o.addColorStop(0, `rgba(0,0,0,${a})`);
      o.addColorStop(1, 'rgba(0,0,0,0)');
      cs.fillStyle = o;
      cs.fillRect(-l, -l, l * 2, l * 2);
      cs.restore();
    };
    /** Les hélices : un disque flou qui tourne (et des pales qu'on voit quand elles ralentissent). */
    const helices = (vue: VueNef, ppu: number, regime: number, s: number) => {
      if (!nef || style === 'montgolfiere') return;
      for (const [x, z, y] of MOTEURS) {
        const p = nef.ecran(vue, [z, y, x - 3.4]);
        if (!p) continue;
        const ry = 3.2 * ppu;
        const rx = Math.max(1, ry * Math.sin(LACET) * 0.95);
        if (regime > 0.15) {
          const g = ca.createRadialGradient(p.x, p.y, 0, p.x, p.y, ry);
          g.addColorStop(0, `rgba(60,60,64,${0.35 * regime})`);
          g.addColorStop(0.85, `rgba(90,90,96,${0.22 * regime})`);
          g.addColorStop(1, 'rgba(90,90,96,0)');
          ca.save();
          ca.translate(p.x, p.y);
          ca.scale(rx / ry, 1);
          ca.translate(-p.x, -p.y);
          ca.fillStyle = g;
          ca.beginPath();
          ca.arc(p.x, p.y, ry, 0, Math.PI * 2);
          ca.fill();
          ca.restore();
        }
        if (regime < 0.6) {
          ca.strokeStyle = `rgba(40,40,44,${0.9 * (1 - regime)})`;
          ca.lineWidth = Math.max(1, ppu * 0.22);
          ca.lineCap = 'round';
          const a0 = s * (2 + regime * 30);
          for (let k = 0; k < 3; k++) {
            const a = a0 + (k * 2 * Math.PI) / 3;
            ca.beginPath();
            ca.moveTo(p.x, p.y);
            ca.lineTo(p.x + Math.sin(a) * rx, p.y - Math.cos(a) * ry);
            ca.stroke();
          }
        }
      }
    };
    const porte = (vue: VueNef, ppu: number, a: number) => {
      if (!nef || a <= 0.01) return undefined;
      const p = nef.ecran(vue, style === 'steampunk' ? [-4.4, -15.4, 14] : style === 'montgolfiere' ? [-1.05, -15.3, 0] : [-2.7, -13.2, 22]);
      if (!p) return undefined;
      const w = ppu * 1.1, h = ppu * 2;
      ca.fillStyle = `rgba(255,224,170,${0.85 * a})`;
      ca.fillRect(p.x - w / 2, p.y - h / 2, w, h);
      return p;
    };
    const compagnie = (x0: number, h: number, t0: number, s: number, vers: Sens, monter: boolean) => {
      if (!sprites) return;
      for (let k = 0; k < 3; k++) {
        const tk = s - t0 - k * 0.6;
        if (tk < 0) continue;
        const v = h * 0.85;
        const pas = monter ? Math.max(0, 1.8 - tk) * v : tk * v;
        const x = x0 + (vers === 'droite' ? 1 : -1) * pas * (monter ? -1 : 1);
        const a = monter ? borne(pas / (h * 0.5)) : borne(tk / 0.5);
        if (a <= 0.01) continue;
        ca.globalAlpha = a;
        dessinerPerso(ca, sprites[k]!, FEUILLES[k]!, vers, Math.floor(pas / (h * 0.085)) % IMAGES_PAR_PAS, x, hauteurDuSol(sc, W, H, x) + 2, h, nuit);
        ca.globalAlpha = 1;
      }
    };
    const voile = (c: [number, number, number], a: number) => {
      const v = borne(a);
      if (v <= 0) return;
      ca.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${v})`;
      ca.fillRect(0, 0, W, H);
    };
    const titrer = (a: number) => {
      if (titre.current) titre.current.style.opacity = String(borne(a));
    };

    let derniere = 0;
    let tour = 0;
    let phase = '';
    let image = 0;
    const avancer = () => {
      if (fermee) return;
      image = requestAnimationFrame(avancer);
      const s = maintenant();
      const dt = Math.min(0.1, Math.max(0, s - derniere));
      derniere = s;
      if (!W || !H) dimensionner();
      cs.clearRect(0, 0, W, H);
      ca.clearRect(0, 0, W, H);
      if (aide.current) aide.current.style.opacity = String(borne(1 - (s - 4) / 1.2) * borne(s / 0.8));
      const duree = sens === 'depart' ? DUREE_DECOLLAGE_ZEP : DUREE_ARRIVEE_ZEP;
      if (s >= duree) return terminer();
      const etat = sens === 'depart' ? departZep(s) : arriveeZep(s);
      const x = W * etat.x;
      const ySol = hauteurDuSol(sc, W, H, Math.max(0, Math.min(W - 1, x))) + 2;
      if (!couleurSol || Math.random() < 0.02) lireSol(Math.max(0, Math.min(W - 1, x)), ySol);
      const yBas = ySol - etat.h * (ySol + H * 0.35);
      // L'anneau-soleil du Questafière tourne, plus vite quand les moteurs poussent.
      tour += dt * (0.12 + 0.35 * etat.vitesse);
      const { vue, ppu } = vueProfil(G, W, H, x, yBas, etat.tangage, tour);
      // Le régime des moteurs, et le son qui le suit.
      const regime = sens === 'depart' ? (s < 3 ? 0.2 : 0.35 + 0.65 * etat.vitesse) : s < TOUCHER_ZEP ? 0.25 + 0.5 * etat.vitesse : 0.1;
      const p = sens === 'depart' ? (s < 3 ? 'ralenti' : 'plein') : s < TOUCHER_ZEP ? 'approche' : s < ARRET_ZEP ? 'roule' : 'arret';
      if (p !== phase) {
        phase = p;
        if (p === 'ralenti') grondement?.regler(0.2, 0.5);
        else if (p === 'plein') grondement?.regler(0.6, 3);
        else if (p === 'approche') {
          grondement?.regler(0.45, 1.5);
          musique?.jouer();
        } else if (p === 'roule') grondement?.regler(0.2, 2);
        else if (p === 'arret') {
          grondement?.eteindre(3);
          musique?.adieu();
        }
      }
      ombre(x, ySol, ppu, etat.h);
      // Un souffle d'herbe et de poussière quand il est tout près du sol.
      soulever(x, ySol, ppu, etat.h < 0.08 ? 0.35 * (1 - etat.h / 0.08) * (sens === 'arrivee' && s > TOUCHER_ZEP + 1 ? 0 : 1) : 0, dt, false);
      nef?.dessinerVue(vue, s);
      helices(vue, ppu, regime, s);
      const h = Math.max(36, Math.min(H * 0.11, ppu * 1.8));
      if (sens === 'depart') {
        const d = porte(vue, ppu, 1 - lisse((s - 2.6) / 0.5));
        if (d) compagnie(d.x, h, 0, s, 'gauche', true);
        titrer(lisse((s - 5) / 1.2) * borne((DUREE_DECOLLAGE_ZEP - 0.6 - s) / 1));
        voile([0, 0, 0], (s - (DUREE_DECOLLAGE_ZEP - 0.7)) / 0.7);
      } else {
        if (s >= ARRET_ZEP) {
          const d = porte(vue, ppu, lisse((s - ARRET_ZEP - 0.4) / 0.6));
          if (d) compagnie(d.x, h, ARRET_ZEP + 1, s, 'droite', false);
        }
        titrer(lisse((s - ARRET_ZEP - 0.5) / 1.2) * borne((DUREE_ARRIVEE_ZEP - 0.4 - s) / 1));
        voile([0, 0, 0], 1 - s / 1.2);
        voile([0, 0, 0], (s - (DUREE_ARRIVEE_ZEP - 0.8)) / 0.8);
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

  const toucher = () => {
    const n = performance.now();
    touches.current = [...touches.current.filter((x) => n - x < 400), n];
    if (touches.current.length >= 2) {
      touches.current = [];
      saut.current?.();
    }
  };

  return (
    <div ref={racine} class="cine" onPointerDown={toucher} role="dialog" aria-label={t(sens === 'depart' ? 'cineZep.decollage' : 'cineZep.atterrissage')}>
      <div class="cine-paysage">
        <Paysage scene={sc} style={reg.paysageStyle} plein fixe sansGroupe />
        <canvas ref={toileSol} class="cine-toile" aria-hidden="true" />
      </div>
      <canvas ref={toileNef} class="cine-toile" aria-hidden="true" />
      <canvas ref={toileAvant} class="cine-toile" aria-hidden="true" />
      <div ref={titre} class="cine-titre" style={{ opacity: 0 }}>
        <span class="cine-titre-petit">
          {vaisseau ? `${vaisseau} · ` : ''}
          {t(sens === 'depart' ? 'cine.cap' : 'cineAvion.poses')}
        </span>
        <span class="cine-titre-nom">{nom}</span>
      </div>
      <p ref={aide} class="cine-aide">
        {t(sens === 'depart' ? 'cine.aide.depart' : 'cine.aide.arrivee')}
      </p>
    </div>
  );
}
