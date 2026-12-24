// 6.61 : le zeppelin (en Bêta) : le voyage ultime des années folles, au-dessus de la Nature. Il vole lentement,
// vu de derrière : ↶ ↷ (le doigt gardé) le font virer, ▲ ▼ règlent les moteurs (jusqu'à 40 km/h, pas plus : on
// est là pour rêver). Il se pose où la terre le permet, et repart ; au décollage, la caméra le regarde de flanc
// monter dans le ciel, puis se glisse derrière lui. Glisser sur la vue la fait tourner ; « Vue arrière » la ramène.
import { useEffect, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { lireEtat } from '../domaine/jeu';
import { meteoDuDonjon } from '../domaine/intemperies';
import { nomType, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { distanceAuFeu, etageNature, lignesDe, METRES_PAR_CASE, obstacleEn, peutSePoser, type Nature } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { astres, peindreBoussole, tempsEnMer } from './aLaBarre';
import { armerAerien, solEn, type MoteurAerien, type SceneAerienne, type V3 } from './aerien';
import { CarteNaturePlein } from './carteNature';
import { COTES_AILERON, lireAileron } from '../domaine/aileron';
import { imageDe, PanneauAileron } from './aileron';
import { Bouton } from './commun';
import { Intemperies } from './intemperies';
import { useReglages } from './reglages';

/** Les régimes des moteurs, en km/h : le vol stationnaire, la flânerie, la croisière, et le grand large. */
export const ALLURES_ZEP = [0, 12, 24, 40] as const;
/** La hauteur de croisière au-dessus du relief, en mètres ; la nacelle touche le sol à 16 m sous le centre. */
export const CROISIERE = 170;
export const POSE = 16;
const VIRAGE = (3 * Math.PI) / 180;

type Phase = 'pose' | 'decollage' | 'vol' | 'atterrissage';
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
}: {
  initial: Donjon;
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
  const z0 = nat.zep ?? { x: nat.px, y: nat.py, cap: nat.dir, pose: true };
  const vol = useRef({
    x: z0.x * METRES_PAR_CASE,
    z: z0.y * METRES_PAR_CASE,
    y: solEn(nat, z0.x * METRES_PAR_CASE, z0.y * METRES_PAR_CASE) + (z0.pose ? POSE : CROISIERE),
    cap: z0.cap,
    allure: 0,
    vitesse: 0,
    phase: (z0.pose ? 'pose' : 'vol') as Phase,
    debutPhase: 0,
    /** L'altitude au sol, au moment du décollage (pour régler le travelling de la caméra). */
    yDepart: 0,
  });
  const [hud, setHud] = useState({ phase: vol.current.phase, allure: 0, alt: 0, kmh: 0, cap: z0.cap, x: z0.x, y: z0.y });
  const barre = useRef(0);
  const camera = useRef({ yaw: 0, haut: 0.32, dist: 150, glisse: false, gx: 0, gy: 0, retour: false });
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
    return { ...nat, zep: { x: v.x / METRES_PAR_CASE, y: v.z / METRES_PAR_CASE, cap: v.cap, pose: v.phase === 'pose' }, aBord: true };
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
    Object.assign(camera.current, { yaw: 1.35, haut: 0.16, dist: 92, retour: false });
    setMessage(t('zep.decollage'));
    void noterDonjon(base, t('zep.journalDecolle', { nom: initial.nom }), 'lieu');
  };
  const seposer = () => {
    const v = vol.current;
    if (v.phase !== 'vol') return;
    if (!peutSePoser(nat, v.x / METRES_PAR_CASE, v.z / METRES_PAR_CASE)) return setMessage(t('zep.pasIci'));
    v.allure = 0;
    changerPhase('atterrissage');
    setMessage(t('zep.atterrissage'));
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
      // La vitesse suit les moteurs, lentement (un dirigeable a de l'inertie).
      const cible = v.phase === 'vol' ? (ALLURES_ZEP[v.allure as 0] / 3.6) : 0;
      v.vitesse += (cible - v.vitesse) * (1 - Math.exp(-dt * 0.22));
      if (v.phase === 'vol' || v.phase === 'atterrissage') {
        if (barre.current) v.cap = (((v.cap + barre.current * VIRAGE * (0.5 + 0.5 * Math.min(1, v.vitesse / 6)) * dt) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        const nx = v.x + Math.cos(v.cap) * v.vitesse * dt;
        const nz = v.z + Math.sin(v.cap) * v.vitesse * dt;
        if (nx < 2 * METRES_PAR_CASE || nz < 2 * METRES_PAR_CASE || nx > Lm || nz > Pm) {
          v.vitesse *= 0.9;
          if (!auBord) {
            auBord = true;
            v.allure = 0;
            setMessage(t('zep.bord'));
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
        v.y += Math.min(4, 0.6 + age * 0.35) * dt * Math.sign(visee - v.y);
        if (v.y >= visee - 8) {
          changerPhase('vol');
          // Et il part : les moteurs se mettent en route, à l'allure de flânerie.
          v.allure = 1;
          setMessage(t('zep.enRoute'));
        }
      } else if (v.phase === 'vol') {
        const visee = devant + CROISIERE;
        v.y += Math.max(-2.5, Math.min(3.5, (visee - v.y) * 0.25)) * dt;
        v.y = Math.max(v.y, sol + 40);
      } else if (v.phase === 'atterrissage') {
        v.y -= Math.min(3.2, Math.max(0.6, (v.y - sol - POSE) * 0.06)) * dt;
        if (v.y <= sol + POSE + 0.3) {
          v.y = sol + POSE;
          changerPhase('pose');
          setMessage(t('zep.pose'));
          void noterDonjon(base, t('zep.journalPose', { nom: initial.nom }), 'lieu');
          void garder();
        }
      }
      helices += dt * (v.phase === 'pose' ? 0 : 6 + v.vitesse * 2.2);
      // La caméra : derrière, en retard dans les virages ; au décollage, elle passe du flanc à l'arrière.
      camCap += virer(camCap, v.cap) * (1 - Math.exp(-dt * 0.9));
      const cam = camera.current;
      if (v.phase === 'decollage' && !cam.glisse) {
        // Le travelling du décollage : de flanc tant qu'il quitte le sol, puis la caméra glisse derrière lui en montant.
        const prog = Math.max(0, Math.min(1, (v.y - v.yDepart) / (CROISIERE - POSE)));
        const f = Math.max(0, Math.min(1, (prog - 0.2) / 0.7));
        const e = f * f * (3 - 2 * f);
        cam.yaw = 1.35 * (1 - e);
        cam.haut = 0.16 + (0.32 - 0.16) * e;
        cam.dist = 92 + (150 - 92) * e;
        cam.retour = true;
      } else if (cam.retour && !cam.glisse) {
        const vitesseRetour = v.phase === 'decollage' ? 0.28 : 1.2;
        const k = 1 - Math.exp(-dt * vitesseRetour);
        cam.yaw += (0 - cam.yaw) * k;
        cam.haut += (0.32 - cam.haut) * k;
        cam.dist += (150 - cam.dist) * k;
        if (Math.abs(cam.yaw) < 0.005 && Math.abs(cam.haut - 0.32) < 0.005 && Math.abs(cam.dist - 150) < 0.5) cam.retour = false;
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
      const roulis = -barre.current * Math.min(1, v.vitesse / 6) * 0.06 + Math.sin(s * 0.5) * 0.008;
      const tangage = Math.sin(s * 0.37) * 0.012 + (v.phase === 'decollage' ? 0.04 : v.phase === 'atterrissage' ? -0.025 : 0);
      const mt = meteoRef.current;
      const as = astres(new Date().getHours() + new Date().getMinutes() / 60);
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const scene: SceneAerienne = {
        t: s,
        cam: [cx, cy, cz],
        // Le regard vise un peu devant la proue (de derrière) ; de flanc, droit sur le zeppelin.
        cible: [v.x + Math.cos(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw)), v.y - 4, v.z + Math.sin(v.cap) * 25 * Math.max(0, Math.cos(cam.yaw))],
        soleil: as.dir,
        coulSoleil: as.coul.map((x) => x * (1 - mt.gris * 0.7)) as V3,
        zenith: melanger(as.zenith, gris, mt.gris),
        horizon: melanger(as.horizon, gris, mt.gris * 0.85),
        nuit: as.nuit,
        visibilite: Math.min(9000, mt.visibilite * 0.6),
        couverture: mt.couverture,
        zep: { pos: [v.x, v.y, v.z], cap: v.cap, tangage, roulis, helices },
        // L'ombre s'efface avec la hauteur (et la nuit, et sous les nuages).
        ombre: Math.max(0, 0.55 - (v.y - sol) / 900) * (1 - as.nuit) * (1 - mt.gris * 0.8),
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
    if (a !== v.allure) setMessage(t(`zep.allure.${a as 0 | 1 | 2 | 3}`));
    v.allure = a;
  };
  useEffect(() => {
    const bas = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') barre.current = -1;
      else if (e.key === 'ArrowRight') barre.current = 1;
      else if (e.key === 'ArrowUp' && !e.repeat) moteurs(1);
      else if (e.key === 'ArrowDown' && !e.repeat) moteurs(-1);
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
      c.haut = Math.max(-0.05, Math.min(1.2, c.haut + (e.clientY - c.gy) * 0.006));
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
    const p = caseDeDebarquement(actuel, actuel.zep!.x, actuel.zep!.y, actuel.zep!.cap);
    const d = await enregistrerDonjon(base, { ...initial, nature: { ...actuel, aBord: false, px: p.x, py: p.y, dir: actuel.zep!.cap } });
    void noterDonjon(base, t('zep.journalDebarque', { nom: initial.nom }), 'lieu');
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
            {etages > 1 ? t('zep.etage', { n: ROMAINS[etageNature(nat, hud.x, hud.y)] ?? '' }) : t('zep.titre')}
            {typeMeteo ? ` · ${nomType(typeMeteo)}` : ''}
          </p>
          <p class="contexte">{nat.arrive ? t('nature.feuAtteint') : t('nature.feu', { m: feu.toLocaleString() })}</p>
        </div>
      </div>
      <div class="cadre-vue marine-cadre" {...glisser}>
        {erreur ? <p class="carte info">{t('marine.pasDeWebgl')}</p> : <canvas ref={toile} class="marine-vue" role="img" aria-label={t('zep.vueAria')} />}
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
        <button aria-label={t('zep.moinsVite')} onClick={() => moteurs(-1)} disabled={!enVol || hud.allure === 0}>
          ▼
        </button>
        <button aria-label={t('zep.droite')} disabled={!enVol && hud.phase !== 'atterrissage'} {...tenir(1)}>
          ↷
        </button>
      </div>
      <p class="contexte marine-allure">{t(`zep.phase.${hud.phase}`)}{enVol ? ` · ${t(`zep.allure.${hud.allure as 0 | 1 | 2 | 3}`)}` : ''}</p>
      <div class="rangee">
        {enVol && <Bouton onClick={seposer}>🛬 {t('zep.seposer')}</Bouton>}
        {pose && <Bouton onClick={decoller}>🎈 {t('zep.decoller')}</Bouton>}
        {pose && (
          <Bouton discret onClick={() => void debarquer()}>
            🚶 {t('zep.debarquer')}
          </Bouton>
        )}
      </div>
      <div class="rangee marine-options">
        <button class="choix mini" onClick={() => Object.assign(camera.current, { retour: true })}>
          🎥 {t('zep.vueArriere')}
        </button>
        <button class="choix mini" onClick={() => setCarte(true)}>
          🗺️ {t('nature.carte')}
        </button>
        <button class={aileron ? 'choix mini actif' : 'choix mini'} aria-pressed={aileron} onClick={() => setAileron(!aileron)}>
          🎨 {t('zep.aileron')}
        </button>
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
