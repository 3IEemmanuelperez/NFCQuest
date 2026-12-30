// 6.77 : la cinématique des voyages en Quest of the Seas. Au départ, 12 secondes : à l'ancre dans la houle, il hisse ses
// voiles noires l'une après l'autre, prend le vent et file. À l'arrivée, 14 secondes : il sort de la brume, toutes
// voiles dehors, ses fanaux rouges devant lui, puis cargue ses voiles et s'arrête. Deux touchers : arrivés (ou partis).
import { useEffect, useRef } from 'preact/hooks';
import type { Scene as ScenePaysage } from '../domaine/paysage';
import { cielALHeure } from './cielVivant';
import { astres } from './aLaBarre';
import { armerMoteur, type Moteur, type Scene } from './marine';
import type { SonsVoyage } from './voyageSpatial';
import { t } from '../i18n';

type V3 = [number, number, number];
export const DUREE_DEPART_CORSAIRE = 12;
export const DUREE_ARRIVEE_CORSAIRE = 14;
/** Il fait route vers l'est et vers nous, de trois quarts : on voit ses voiles de face, pas par la tranche. */
const CAP_CINE = Math.PI / 2 + 0.6;
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const v = borne(x);
  return v * v * (3 - 2 * v);
};

/**
 * Où il est, à la seconde u : sa place le long de la vue (en mètres), son allure (les voiles se hissent une à une
 * quand elle monte : 1, 2, 3), et la brume (la portée de la vue, en mètres).
 */
export function trajetCorsaire(sens: 'depart' | 'arrivee', u: number): { d: number; allure: number; brume: number } {
  if (sens === 'depart') {
    const allure = 3 * lisse((u - 1) / 5);
    // Il ne bouge pas tant que la toile n'est pas haute, puis il prend de la vitesse.
    const elan = Math.max(0, u - 3.5);
    return { d: elan * elan * 0.9, allure, brume: 14000 };
  }
  const e = 1 - Math.pow(1 - borne(u / 11), 2);
  return { d: -95 + 95 * e, allure: 3 * (1 - lisse((u - 7) / 4.5)), brume: 160 + 13840 * lisse((u - 1) / 7) };
}

export function CineCorsaire({
  sens,
  nom,
  scene,
  sons,
  vaisseau,
  onFin,
}: {
  sens: 'depart' | 'arrivee';
  nom: string;
  scene: ScenePaysage;
  sons?: SonsVoyage;
  vaisseau?: string;
  onFin: () => void;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  const titre = useRef<HTMLDivElement>(null);
  const aide = useRef<HTMLParagraphElement>(null);
  const voile = useRef<HTMLDivElement>(null);
  const fini = useRef(onFin);
  fini.current = onFin;
  const saut = useRef<(() => void) | undefined>(undefined);
  const touches = useRef<number[]>([]);

  useEffect(() => {
    const c = toile.current!;
    const { musique, grondement } = sons ?? {};
    let moteur: Moteur | undefined;
    try {
      moteur = armerMoteur(c);
    } catch {
      moteur = undefined;
    }
    let fermee = false;
    let debut = performance.now();
    const maintenant = () => (performance.now() - debut) / 1000;
    const duree = sens === 'depart' ? DUREE_DEPART_CORSAIRE : DUREE_ARRIVEE_CORSAIRE;
    const terminer = () => {
      if (fermee) return;
      fermee = true;
      fini.current();
    };
    saut.current = () => {
      if (sens === 'depart') return terminer();
      const s = maintenant();
      if (s < duree - 3) debut -= (duree - 3 - s) * 1000;
    };
    grondement?.regler(0.25, 1.5);
    if (sens === 'arrivee') musique?.jouer();
    const as = astres(scene.heure);
    // 6.124 : notre vrai ciel (ses étoiles, ses constellations), à l'heure de la scène.
    const cr = cielALHeure(scene.heure);
    let image = 0;
    const sillage: [number, number, number][] = [];
    const boucle = () => {
      if (fermee) return;
      image = requestAnimationFrame(boucle);
      const s = maintenant();
      if (s >= duree) return terminer();
      const p = trajetCorsaire(sens, s);
      // La caméra, au ras de la houle ; lui, de trois quarts avant : on voit le devant de toute sa toile noire.
      // En portrait, elle recule : il faut voir ses trois mâts.
      const aspect = c.clientWidth / Math.max(1, c.clientHeight);
      const sz = -50 * Math.min(2.2, Math.max(1, 0.95 / aspect));
      const dx = Math.sin(CAP_CINE);
      const dz = -Math.cos(CAP_CINE);
      const x0 = sens === 'depart' ? -14 : 6;
      const pos: V3 = [x0 + p.d * dx, 0.35 * Math.sin(s * 0.9), sz + p.d * dz];
      if (p.allure > 1 && (!sillage.length || Math.hypot(pos[0] - sillage[0]![0], pos[2] - sillage[0]![1]) > 5)) {
        sillage.unshift([pos[0], pos[2], s]);
        if (sillage.length > 16) sillage.pop();
      }
      const regard = Math.max(-40, Math.min(40, pos[0] * 0.8));
      const sc: Scene = {
        t: s,
        camH: 3.5,
        off: [1024 + s * 0.4, 1024],
        avant: [regard, (14 - 3.5) * (pos[2] / -50), pos[2]],
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul,
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: p.brume,
        couverture: 0.55,
        houle: 1.1,
        moi: {
          pos,
          cap: CAP_CINE,
          roulis: 0.05 * Math.sin(s * 0.8) + p.allure * 0.02,
          tangage: 0.03 * Math.sin(s * 0.6),
          pavillon: 'pirate',
          allure: p.allure,
          ancre: sens === 'depart' && s < 2.5 ? 1 - lisse((s - 0.5) / 2) : 0,
          profondeur: 18,
          corsaire: true,
        },
        autres: [],
        iles: [],
        sillage: sillage.map((q) => [q[0], q[1], s - q[2], Math.min(1, p.allure / 3)]),
        maelstroms: [],
      };
      const dpr = Math.min(2, devicePixelRatio || 1);
      moteur?.dessiner(sc, Math.round(c.clientWidth * dpr), Math.round(c.clientHeight * dpr));
      const noir = sens === 'depart' ? lisse((s - (duree - 0.8)) / 0.8) : Math.max(1 - lisse(s / 1.2), lisse((s - (duree - 0.8)) / 0.8));
      if (voile.current) voile.current.style.background = `rgba(0,0,0,${noir})`;
      if (titre.current) titre.current.style.opacity = String(sens === 'depart' ? lisse((s - 6) / 1.2) * borne((duree - 1.2 - s) / 1) : lisse((s - 8.5) / 1.2) * borne((duree - 0.5 - s) / 1));
      if (aide.current) aide.current.style.opacity = String(borne(1 - (s - 4) / 1.2) * borne(s / 0.8));
    };
    image = requestAnimationFrame(boucle);
    return () => {
      fermee = true;
      cancelAnimationFrame(image);
      moteur?.detruire();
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
    <div class="cine" onPointerDown={toucher} role="dialog" aria-label={t(sens === 'depart' ? 'corsaire.cineDepart' : 'corsaire.cineArrivee')}>
      <canvas ref={toile} class="cine-toile" aria-hidden="true" />
      <div ref={voile} class="cine-toile" aria-hidden="true" />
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
