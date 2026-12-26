// 6.90 : la vue du camp en 3D, depuis le bandeau du voyage quand la Compagnie dort au camp : la caméra tourne
// lentement autour du feu ; le doigt la fait tourner, monter ou descendre. Le vrai ciel au-dessus, la météo du
// moment qui tombe.
import { useEffect, useRef } from 'preact/hooks';
import { meteoDuDonjon } from '../domaine/intemperies';
import type { Scene } from '../domaine/paysage';
import { t } from '../i18n';
import { astres, astresMaintenant } from './aLaBarre';
import { armerCamp, type DecorCamp, type MoteurCamp } from './camp3d';
import { cielActuel } from './cielVivant';
import { Ico } from './icones';
import { Intemperies } from './intemperies';
import { useReglages } from './reglages';

/** Le décor du camp, d'après la scène du voyage. */
export function decorDuCamp(s: Pick<Scene, 'graine' | 'terrain' | 'climat' | 'enneige'>): DecorCamp {
  const sol: DecorCamp['sol'] = s.enneige || s.terrain === 'neige' || s.terrain === 'glacier' ? 'neige' : s.climat === 'aride' ? 'sable' : ['montagne', 'hauteMontagne', 'escarpe', 'col'].includes(s.terrain) ? 'roche' : 'herbe';
  const arbres: DecorCamp['arbres'] = s.climat === 'aride' ? 'rares' : ['plaine', 'colline', 'route', 'chemin', 'marais'].includes(s.terrain) && s.climat !== 'froid' ? 'feuillus' : 'sapins';
  return { graine: s.graine, sol, arbres };
}

export function VueCamp({ scene, onFermer }: { scene: Scene; onFermer: () => void }) {
  const reg = useReglages();
  const toile = useRef<HTMLCanvasElement>(null);
  const cam = useRef({ angle: 0.6, hauteur: 3.0, glisse: false, x: 0, y: 0, auto: 1 });
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurCamp | undefined;
    try {
      m = armerCamp(c, decorDuCamp(scene));
    } catch (e) {
      console.error(e);
    }
    if (!m) return;
    const moteur = m;
    let id = 0;
    let avant = performance.now();
    const t0 = avant;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const k = cam.current;
      // Sans le doigt, elle reprend doucement sa ronde autour du feu.
      if (!k.glisse) {
        k.auto = Math.min(1, k.auto + dt * 0.25);
        k.angle += dt * 0.07 * k.auto;
      }
      const cr = cielActuel();
      const as = cr ? astresMaintenant(cr) : astres(scene.heure);
      const dpr = Math.min(2, devicePixelRatio || 1);
      moteur.dessiner(
        {
          t: (ms - t0) / 1000,
          angle: k.angle,
          hauteur: k.hauteur,
          distance: 6.8 + (k.hauteur - 1) * 0.8,
          champ: (55 * Math.PI) / 180,
          nuit: as.nuit,
          ...(cr ? { ciel: cr } : {}),
          zenith: as.zenith,
          horizon: as.horizon,
          astre: as.dir,
          coulAstre: as.coul,
        },
        Math.round(c.clientWidth * dpr),
        Math.round(c.clientHeight * dpr),
      );
    };
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);

  const glisser = {
    onPointerDown: (e: PointerEvent) => {
      Object.assign(cam.current, { glisse: true, x: e.clientX, y: e.clientY, auto: 0 });
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const k = cam.current;
      if (!k.glisse) return;
      k.angle += (e.clientX - k.x) * 0.008;
      k.hauteur = Math.max(0.8, Math.min(9, k.hauteur - (e.clientY - k.y) * 0.02));
      k.x = e.clientX;
      k.y = e.clientY;
    },
    onPointerUp: () => (cam.current.glisse = false),
    onPointerCancel: () => (cam.current.glisse = false),
  };
  const meteo = meteoDuDonjon(scene.meteo, reg.donjonMeteos);
  return (
    <div class="vue-camp" role="dialog" aria-modal="true" aria-label={t('camp.titre')} {...glisser}>
      <canvas ref={toile} class="vue-camp-toile" role="img" aria-label={t('camp.aria')} />
      {meteo && <Intemperies meteo={meteo} son={reg.donjonMeteoSon} tempete={scene.meteo === 'tempete'} />}
      <p class="vue-camp-titre">🏕️ {t('camp.titre')}</p>
      <button class="paysage-fermer" onPointerDown={(e) => e.stopPropagation()} onClick={onFermer} aria-label={t('paysage.fermer')}>
        <Ico n="annuler" />
      </button>
    </div>
  );
}
