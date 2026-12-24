// 6.70 : la cinématique des voyages en avion (un bimoteur d'après-guerre). Au départ, 12 secondes : la Compagnie
// monte à bord, l'avion roule, s'arrache et grimpe. À l'arrivée, 22 secondes : il descend vers la piste, se cabre,
// touche (la fumée des pneus), roule et s'arrête ; la Compagnie descend. Deux touchers : posé (ou parti).
import { useEffect, useRef, useState } from 'preact/hooks';
import { lumiere, type Scene } from '../domaine/paysage';
import { armerNef, type Nef, type VueNef } from './nef';
import { avionPourNef, HELICES_AVION } from './aerien';
import { hauteurDuSol, Paysage } from './paysage';
import { chargerGroupe, dessinerPerso, FEUILLES, IMAGES_PAR_PAS, type Sens } from './groupe';
import type { SonsVoyage } from './voyageSpatial';
import { useReglages } from './reglages';
import { t } from '../i18n';

export const DUREE_DECOLLAGE_AVION = 12;
export const DUREE_ARRIVEE_AVION = 22;
/** Le toucher des roues, puis l'arrêt : le double toucher mène à l'avion arrêté. */
export const TOUCHER_AVION = 12;
export const ARRET_AVION = 16;

type V3 = [number, number, number];
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const v = borne(x);
  return v * v * (3 - 2 * v);
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const TAN = Math.tan((50 / 2) * (Math.PI / 180));
/** Au sol, queue basse. */
const ASSIETTE = 0.19;

/** L'avion au départ : sa place (0 à 1 de la largeur), sa hauteur (0 au sol, 1 sorti par le haut), son assiette. */
export function departAvion(u: number): { x: number; h: number; tangage: number; vitesse: number } {
  // 1,5 s d'embarquement, puis il roule de plus en plus vite ; il s'arrache vers 6,5 s et grimpe.
  const r = Math.max(0, u - 1.5);
  // Il roule de plus en plus vite ; en l'air, il file moins vers la droite et grimpe.
  const x = u < 6.5 ? 0.16 + 0.017 * r * r : 0.585 + 0.06 * (u - 6.5);
  const vitesse = r * 0.07;
  const h = u < 6.5 ? 0 : Math.pow((u - 6.5) / 5, 1.3);
  const tangage = u < 6.5 ? ASSIETTE * (1 - lisse((u - 4) / 2)) : 0.13 + 0.05 * lisse((u - 6.5) / 2);
  return { x, h, tangage, vitesse };
}

/** L'avion à l'arrivée : il glisse vers la piste, se cabre, touche à 12 s, roule et s'arrête à 16 s. */
export function arriveeAvion(u: number): { x: number; h: number; tangage: number; vitesse: number } {
  if (u < TOUCHER_AVION) {
    const f = u / TOUCHER_AVION;
    const h = Math.pow(1 - f, 1.6);
    const x = -0.25 + 0.67 * f;
    const tangage = -0.03 + 0.15 * lisse((u - 9.5) / 2.5);
    return { x, h, tangage, vitesse: 1 };
  }
  const r = Math.min(ARRET_AVION, u) - TOUCHER_AVION;
  const D = ARRET_AVION - TOUCHER_AVION;
  // Une décélération régulière : la course s'achève sans à-coup.
  const x = 0.42 + 0.18 * (1 - Math.pow(1 - r / D, 2));
  const tangage = 0.12 + (ASSIETTE - 0.12) * lisse(r / 2);
  return { x, h: 0, tangage, vitesse: 1 - r / D };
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

const MAILLE = avionPourNef();
const ETENDUE = etendue(MAILLE);
const LONGUEUR = ETENDUE.max[2] - ETENDUE.min[2];
const MILIEU = (ETENDUE.max[2] + ETENDUE.min[2]) / 2;
const CONTACT = -ETENDUE.min[1];
const LACET = 0.5;

/** De profil, un peu de trois quarts : la place à l'écran (x, yBas : les roues), l'assiette. */
function vueProfil(W: number, H: number, x: number, yBas: number, tangage: number): { vue: VueNef; ppu: number } {
  const aspect = W / H;
  const frac = aspect < 1 ? 0.62 : 0.32;
  const D = LONGUEUR / (frac * 2 * TAN * aspect);
  const ppu = H / (2 * D * TAN);
  const cap0: V3 = [Math.cos(LACET), 0, -Math.sin(LACET)];
  const haut0: V3 = [0, 1, 0];
  const droite = croix(haut0, cap0);
  const cap = plus(plus([0, 0, 0], cap0, Math.cos(tangage)), haut0, Math.sin(tangage));
  const haut = plus(plus([0, 0, 0], haut0, Math.cos(tangage)), cap0, -Math.sin(tangage));
  const yOrigine = yBas - CONTACT * ppu;
  const T = plus([(x - W / 2) / ppu, (H / 2 - yOrigine) / ppu, -D], cap, -MILIEU);
  return { vue: { droite, haut, cap, T, tour: 0, halo: 0, champ: 50 }, ppu };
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

export function CineAvion({
  sens,
  nom,
  scene,
  sons,
  vaisseau,
  onFin,
}: {
  sens: 'depart' | 'arrivee';
  nom: string;
  scene: Scene;
  sons?: SonsVoyage;
  vaisseau?: string;
  onFin: () => void;
}) {
  const reg = useReglages();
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
      nef = armerNef(nefToile, undefined, MAILLE);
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
      if (s < ARRET_AVION) debut -= (ARRET_AVION - s) * 1000;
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
      if (!nef) return;
      for (const [x, z, y] of HELICES_AVION) {
        const p = nef.ecran(vue, [z, y, x + 0.25]);
        if (!p) continue;
        const ry = 1.75 * ppu;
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
      const p = nef.ecran(vue, [1.25, 0.1, -5.6]);
      if (!p) return undefined;
      const w = ppu * 0.9, h = ppu * 1.6;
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
      const duree = sens === 'depart' ? DUREE_DECOLLAGE_AVION : DUREE_ARRIVEE_AVION;
      if (s >= duree) return terminer();
      const etat = sens === 'depart' ? departAvion(s) : arriveeAvion(s);
      const x = W * etat.x;
      const ySol = hauteurDuSol(sc, W, H, Math.max(0, Math.min(W - 1, x))) + 2;
      if (!couleurSol || Math.random() < 0.02) lireSol(Math.max(0, Math.min(W - 1, x)), ySol);
      const yBas = ySol - etat.h * (ySol + H * 0.35);
      const { vue, ppu } = vueProfil(W, H, x, yBas, etat.tangage);
      // Le régime des moteurs, et le son qui le suit.
      const regime = sens === 'depart' ? (s < 1.5 ? 0.3 : 1) : s < TOUCHER_AVION ? 0.75 : Math.max(0.1, 0.6 * etat.vitesse);
      const p = sens === 'depart' ? (s < 1.5 ? 'ralenti' : 'plein') : s < TOUCHER_AVION ? 'approche' : s < ARRET_AVION ? 'roule' : 'arret';
      if (p !== phase) {
        phase = p;
        if (p === 'ralenti') grondement?.regler(0.3, 0.5);
        else if (p === 'plein') grondement?.regler(1.1, 2);
        else if (p === 'approche') {
          grondement?.regler(0.75, 1.5);
          musique?.jouer();
        } else if (p === 'roule') grondement?.regler(0.45, 2);
        else if (p === 'arret') {
          grondement?.eteindre(3);
          musique?.adieu();
        }
      }
      ombre(x, ySol, ppu, etat.h);
      const auSol = etat.h < 0.01;
      soulever(x - LONGUEUR * ppu * 0.15, ySol, ppu, auSol ? (sens === 'arrivee' && s < TOUCHER_AVION + 1.2 ? 2.2 : 0.25 * Math.min(1, etat.vitesse)) : 0, dt, sens === 'arrivee' && s < TOUCHER_AVION + 1.2);
      nef?.dessinerVue(vue, s);
      helices(vue, ppu, regime, s);
      const h = Math.max(36, Math.min(H * 0.11, ppu * 1.8));
      if (sens === 'depart') {
        const d = porte(vue, ppu, 1 - lisse((s - 1.6) / 0.5));
        if (d) compagnie(d.x, h, 0, s, 'gauche', true);
        const n = lisse((s - 8.5) / 3);
        if (n > 0) voile([4, 5, 14], n * 0.5);
        titrer(lisse((s - 5) / 1.2) * borne((DUREE_DECOLLAGE_AVION - 0.6 - s) / 1));
        voile([0, 0, 0], (s - (DUREE_DECOLLAGE_AVION - 0.7)) / 0.7);
      } else {
        if (s >= ARRET_AVION) {
          const d = porte(vue, ppu, lisse((s - ARRET_AVION - 0.4) / 0.6));
          if (d) compagnie(d.x, h, ARRET_AVION + 1, s, 'droite', false);
        }
        titrer(lisse((s - ARRET_AVION - 0.5) / 1.2) * borne((DUREE_ARRIVEE_AVION - 0.4 - s) / 1));
        voile([0, 0, 0], 1 - s / 1.2);
        voile([0, 0, 0], (s - (DUREE_ARRIVEE_AVION - 0.8)) / 0.8);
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
    <div ref={racine} class="cine" onPointerDown={toucher} role="dialog" aria-label={t(sens === 'depart' ? 'cineAvion.decollage' : 'cineAvion.atterrissage')}>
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
