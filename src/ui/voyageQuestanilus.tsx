// 6.74 : la cinématique des voyages en Questanilus. Au départ, 12 secondes : il file en surface, son anneau-soleil
// qui tourne, puis il plonge et la mer se referme sur lui. À l'arrivée, 14 secondes : il remonte des profondeurs,
// refait surface, et s'arrête. Deux touchers : arrivés (ou partis).
import { useEffect, useRef } from 'preact/hooks';
import type { Scene as ScenePaysage } from '../domaine/paysage';
import { cielALHeure } from './cielVivant';
import { astres, DUREE_PLONGEE, plongeeQuestanilus } from './aLaBarre';
import { armerMoteur, type Moteur, type Scene } from './marine';
import type { SonsVoyage } from './voyageSpatial';
import { t } from '../i18n';

type V3 = [number, number, number];
export const DUREE_DEPART_QUESTANILUS = 12;
export const DUREE_ARRIVEE_QUESTANILUS = 14;
/** Quand il commence à plonger (au départ), quand il commence à remonter (à l'arrivée). */
const PLONGE_A = 4.5;
const REMONTE_A = 0.4;
const FOND = 14;
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const v = borne(x);
  return v * v * (3 - 2 * v);
};

/** Où il est, à la seconde u : sa place le long de la vue (en mètres), son enfoncement (0 à 1). */
export function trajetQuestanilus(sens: 'depart' | 'arrivee', u: number): { x: number; enfonce: number; allure: number } {
  if (sens === 'depart') return { x: -26 + 4.2 * u, enfonce: plongeeQuestanilus(u - PLONGE_A), allure: 1.6 };
  const e = 1 - Math.pow(1 - borne(u / 12), 2);
  return { x: -34 + 44 * e, enfonce: plongeeQuestanilus(u - REMONTE_A, true), allure: 1.6 * (1 - lisse((u - 8) / 4)) };
}

export function CineQuestanilus({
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
    const duree = sens === 'depart' ? DUREE_DEPART_QUESTANILUS : DUREE_ARRIVEE_QUESTANILUS;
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
    grondement?.regler(0.35, 1.5);
    if (sens === 'arrivee') musique?.jouer();
    const as = astres(scene.heure);
    // 6.124 : notre vrai ciel (ses étoiles, ses constellations), à l'heure de la scène.
    const cr = cielALHeure(scene.heure);
    let anneau = 0;
    let helice = 0;
    let avant = 0;
    let image = 0;
    const sillage: [number, number, number][] = [];
    const boucle = () => {
      if (fermee) return;
      image = requestAnimationFrame(boucle);
      const s = maintenant();
      const dt = Math.min(0.1, Math.max(0, s - avant));
      avant = s;
      if (s >= duree) return terminer();
      const p = trajetQuestanilus(sens, s);
      anneau += dt * (0.2 + p.allure * 0.3);
      helice += dt * p.allure * 5;
      // La caméra, à flanc de houle, un peu en retrait : elle le regarde passer de gauche à droite.
      // En portrait, la caméra recule : il faut voir le fuseau passer.
      const aspect = c.clientWidth / Math.max(1, c.clientHeight);
      const sz = -34 * Math.min(3.5, Math.max(1, 1.15 / aspect));
      const pos: V3 = [p.x, 0.25 * Math.sin(s * 1.1) - p.enfonce * FOND, sz];
      if (!sillage.length || p.x - sillage[0]![0] > 4) {
        sillage.unshift([p.x, s, p.enfonce < 0.4 ? 1 : 0]);
        if (sillage.length > 16) sillage.pop();
      }
      const regard = Math.max(-14, Math.min(14, p.x * 0.55));
      const sc: Scene = {
        t: s,
        camH: 4.5,
        off: [1024 + s * 0.5, 1024],
        avant: [regard, (10 - 4.5) * (sz / -34), sz],
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul,
        zenith: as.zenith,
        horizon: as.horizon,
        nuit: as.nuit,
        visibilite: 14000,
        couverture: 0.4,
        houle: 0.9,
        moi: {
          pos,
          cap: Math.PI / 2,
          roulis: 0.02 * Math.sin(s * 0.9),
          tangage: -(sens === 'depart' ? 1 : -1) * 0.07 * Math.sin(Math.PI * p.enfonce),
          pavillon: 'flibustier',
          allure: p.allure,
          ancre: 0,
          profondeur: 18,
          sousMarin: { anneau, helice },
        },
        autres: [],
        iles: [],
        sillage: sillage.filter((q) => q[2] > 0).map((q) => [q[0], sz, s - q[1], 0.6]),
        maelstroms: [],
      };
      const dpr = Math.min(2, devicePixelRatio || 1);
      moteur?.dessiner(sc, Math.round(c.clientWidth * dpr), Math.round(c.clientHeight * dpr));
      // Le bleu des profondeurs : il se referme sur lui au départ ; il s'ouvre à l'arrivée.
      const bleu = sens === 'depart' ? lisse((s - (PLONGE_A + DUREE_PLONGEE - 2.5)) / 2.5) : 1 - lisse((s - 0.2) / 1.6);
      const noir = sens === 'depart' ? lisse((s - (duree - 0.7)) / 0.7) : lisse((s - (duree - 0.8)) / 0.8);
      if (voile.current) {
        voile.current.style.background = `rgba(${Math.round(8 * (1 - noir))},${Math.round(46 * (1 - noir))},${Math.round(74 * (1 - noir))},${Math.max(bleu, noir)})`;
      }
      if (titre.current) titre.current.style.opacity = String(sens === 'depart' ? lisse((s - 5.5) / 1.2) * borne((duree - 1.2 - s) / 1) : lisse((s - 8) / 1.2) * borne((duree - 0.5 - s) / 1));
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
    <div class="cine" onPointerDown={toucher} role="dialog" aria-label={t(sens === 'depart' ? 'questanilus.cineDepart' : 'questanilus.cineArrivee')}>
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
