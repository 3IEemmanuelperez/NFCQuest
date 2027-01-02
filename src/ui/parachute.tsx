// 6.130 : le saut en parachute (Bêta), une entrée à part, comme le duel. On choisit son pays, sa hauteur et son avion ;
// on est à la porte ouverte, on saute ; l'avion poursuit son vol tout seul, comme si de rien n'était. Trois secondes
// de chute, la voile s'ouvre d'un coup, et c'est la longue descente, presque silencieuse : le vent, rien d'autre.
// On guide la voile d'une main ou de l'autre, on freine pour l'arrondi, on regarde le pays de haut. Au sol, fin du
// saut. Tout est vu de nos yeux (jamais de sprite) : la voile, au-dessus de nous, ses suspentes jusqu'à nos mains.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import { base } from '../donnees/base';
import { hasardAGraine } from '../domaine/hasard';
import { lignesDe, METRES_PAR_CASE, type Nature } from '../domaine/nature';
import { paysDeVoyage } from '../domaine/voyageLibre';
import { douceur, HAUTEURS_SAUT, nouveauSaut, pasDeSaut, sauter, ventDuSaut, type EtatSaut } from '../domaine/parachute';
import { armerAerien, placerArbres, solEn, type MoteurAerien, type SceneAerienne, type V3 } from './aerien';
import { canopeeDe } from './arbres';
import { astres, astresMaintenant } from './aLaBarre';
import { cielActuel } from './cielVivant';
import { Bouton } from './commun';
import { contexte, bruit } from './intemperies';
import { creerSonMoteur, type SonMoteur } from './sonsMoteur';
import { chargerVaisseauxPerso, vaisseauPerso, type VaisseauPerso } from './vaisseauxPerso';
import { usePleinEcran } from './pleinEcran';

type TerrainSaut = 'campagne' | 'montagnes' | 'desert';
const TERRAINS_SAUT: TerrainSaut[] = ['campagne', 'montagnes', 'desert'];
interface ReglageSaut {
  terrain: TerrainSaut;
  hauteur: number;
  /** L'avion du Garage (son id), ou l'avion d'origine. */
  avion?: string;
}
/** La vitesse de l'avion au moment du saut (m/s) : lente, volets sortis. */
const VITESSE_LARGAGE = 50;
const melanger = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

export function SautParachute({ onSortir }: { onSortir: () => void }) {
  const [reglage, setReglage] = useState<ReglageSaut>({ terrain: 'campagne', hauteur: HAUTEURS_SAUT[1] });
  const [partie, setPartie] = useState<{ nat: Nature; graine: number }>();
  if (!partie)
    return (
      <ReglageParachute
        initial={reglage}
        onSortir={onSortir}
        onSauter={(r) => {
          setReglage(r);
          const graine = (Date.now() ^ 0x5bd1e995) >>> 0;
          const nat = paysDeVoyage(r.terrain, hasardAGraine(graine));
          if (nat) setPartie({ nat, graine });
        }}
      />
    );
  return <PartieSaut key={partie.graine} nat={partie.nat} graine={partie.graine} reglage={reglage} onReglage={() => setPartie(undefined)} onSortir={onSortir} />;
}

function ReglageParachute({ initial, onSauter, onSortir }: { initial: ReglageSaut; onSauter: (r: ReglageSaut) => void; onSortir: () => void }) {
  const [r, setR] = useState(initial);
  const [avions, setAvions] = useState<VaisseauPerso[]>([]);
  useEffect(() => {
    void chargerVaisseauxPerso(base, ['avion']).then((l) => setAvions(l.filter((p) => p.famille === 'avion')));
  }, []);
  return (
    <section class="carte parachute-reglage">
      <h1>🪂 {t('parachute.titre')}</h1>
      <p class="contexte">{t('parachute.intro')}</p>
      <p class="meteo-titre">{t('parachute.pays')}</p>
      <div class="univers-filtre">
        {TERRAINS_SAUT.map((x) => (
          <button key={x} class={r.terrain === x ? 'puce actif' : 'puce'} onClick={() => setR({ ...r, terrain: x })}>
            {t(`voyageLibre.terrain.${x}` as 'voyageLibre.terrain.campagne')}
          </button>
        ))}
      </div>
      <p class="meteo-titre">{t('parachute.hauteur')}</p>
      <div class="univers-filtre">
        {HAUTEURS_SAUT.map((h) => (
          <button key={h} class={r.hauteur === h ? 'puce actif' : 'puce'} onClick={() => setR({ ...r, hauteur: h })}>
            {t('parachute.metres', { m: h.toLocaleString() })}
          </button>
        ))}
      </div>
      <p class="contexte">{t('parachute.dureeApprox', { min: Math.round(r.hauteur / 4.8 / 60) })}</p>
      <p class="meteo-titre">{t('parachute.avion')}</p>
      <div class="univers-filtre">
        <button class={!r.avion ? 'puce actif' : 'puce'} onClick={() => setR({ ...r, avion: undefined })}>
          ✈️ {t('parachute.avionOrigine')}
        </button>
        {avions.map((a) => (
          <button key={a.id} class={r.avion === a.id ? 'puce actif' : 'puce'} onClick={() => setR({ ...r, avion: a.id })}>
            🛩️ {a.nom}
          </button>
        ))}
      </div>
      <div class="rangee">
        <Bouton onClick={() => onSauter(r)}>🪂 {t('parachute.embarquer')}</Bouton>
        <Bouton discret onClick={onSortir}>
          {t('parachute.quitter')}
        </Bouton>
      </div>
    </section>
  );
}

/** Le bruit du vent : un souffle filtré, dont on règle la force et la hauteur. */
function creerVent(): { regler: (force: number, hauteur: number) => void; claquer: () => void; finir: () => void } | undefined {
  const a = contexte();
  if (!a) return undefined;
  const src = a.createBufferSource();
  src.buffer = bruit(a, 'blanc');
  src.loop = true;
  const filtre = a.createBiquadFilter();
  filtre.type = 'bandpass';
  filtre.frequency.value = 500;
  filtre.Q.value = 0.7;
  const gain = a.createGain();
  gain.gain.value = 0;
  src.connect(filtre).connect(gain).connect(a.destination);
  src.start();
  return {
    regler(force, hauteur) {
      const q = a.currentTime;
      gain.gain.setTargetAtTime(Math.max(0, Math.min(0.5, force)), q, 0.4);
      filtre.frequency.setTargetAtTime(hauteur, q, 0.5);
    },
    // L'ouverture de la voile : un grand claquement de toile.
    claquer() {
      const s = a.createBufferSource();
      s.buffer = bruit(a, 'brun');
      const f = a.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = a.createGain();
      const q = a.currentTime;
      g.gain.setValueAtTime(0.0001, q);
      g.gain.exponentialRampToValueAtTime(0.7, q + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, q + 0.9);
      s.connect(f).connect(g).connect(a.destination);
      s.start(q, Math.random() * 2);
      s.stop(q + 1);
    },
    finir() {
      gain.gain.setTargetAtTime(0, a.currentTime, 0.2);
      setTimeout(() => src.stop(), 800);
    },
  };
}

function PartieSaut({ nat, graine, reglage, onReglage, onSortir }: { nat: Nature; graine: number; reglage: ReglageSaut; onReglage: () => void; onSortir: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const pe = usePleinEcran(false);
  const [erreur, setErreur] = useState(false);
  const Lm = (nat.n - 2) * METRES_PAR_CASE;
  const Pm = (lignesDe(nat) - 2) * METRES_PAR_CASE;
  const cimes = useRef(canopeeDe(placerArbres(nat))).current;
  const sol = (x: number, z: number) => {
    const s = solEn(nat, x, z);
    if (s <= 0) return { h: 0, sur: 'eau' as const };
    const c = cimes(x, z);
    return c > s + 0.5 ? { h: c, sur: 'arbre' as const } : { h: s, sur: 'sol' as const };
  };
  // Le passage de l'avion : il entre par l'ouest (un peu au nord du milieu) et file vers l'est, face au pays.
  const depart = useRef(() => {
    const h = hasardAGraine(graine ^ 0x9e37);
    const cap = -0.35 + h() * 0.7;
    const x = Lm * (0.26 + h() * 0.08);
    const z = Pm * (0.42 + h() * 0.16);
    let haut = 0;
    for (let k = 0; k <= 20; k++) haut = Math.max(haut, solEn(nat, x + Math.cos(cap) * k * 150, z + Math.sin(cap) * k * 150));
    return { x, z, cap, y: haut + reglage.hauteur };
  }).current();
  const vent = useRef(ventDuSaut(hasardAGraine(graine ^ 0x51ed))).current;
  const etat = useRef<EtatSaut>(nouveauSaut(depart.x, depart.y, depart.z, depart.cap));
  // L'avion, qui vole tout seul : sa position le long de sa route (m), depuis l'entrée.
  const avion = useRef({ s: 0 });
  const regard = useRef({ yaw: 0, pitch: -0.32, glisse: undefined as undefined | { x: number; y: number; yaw: number; pitch: number } });
  const [hud, setHud] = useState({ phase: 'avion' as EtatSaut['phase'], alt: 0, vario: 0, kmh: 0, t: 0 });
  const sons = useRef<{ moteur?: SonMoteur; vent?: ReturnType<typeof creerVent> }>({});
  const voile = useRef<SVGSVGElement>(null);

  const eveiller = () => {
    const s = sons.current;
    s.vent ??= creerVent();
    if (!s.moteur && etat.current.phase === 'avion') s.moteur = creerSonMoteur(vaisseauPerso(reglage.avion)?.propulsion ?? 'helice');
  };
  useEffect(() => {
    const c = toile.current;
    if (!c) return;
    let m: MoteurAerien | undefined;
    try {
      m = armerAerien(c, nat, 0.25);
    } catch (e) {
      console.error(e);
    }
    if (!m) return setErreur(true);
    const moteur = m;
    let id = 0;
    let avant = performance.now();
    let affiche = 0;
    let sonRegle = 0;
    let helices = 0;
    const boucle = () => {
      id = requestAnimationFrame(boucle);
      if (document.hidden) return;
      const ms = performance.now();
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      // L'avion poursuit son vol, droit devant, à sa vitesse de largage.
      avion.current.s += VITESSE_LARGAGE * dt;
      helices += dt * 30;
      const ax = depart.x + Math.cos(depart.cap) * avion.current.s;
      const az = depart.z + Math.sin(depart.cap) * avion.current.s;
      let e = etat.current;
      if (e.phase === 'avion') {
        // À bord : on suit l'avion (au bout du pays, il fait demi-tour pour un nouveau passage).
        if (ax > Lm * 0.78 || ax < Lm * 0.05 || az < Pm * 0.05 || az > Pm * 0.95) avion.current.s = 0;
        e = etat.current = { ...e, x: ax, z: az, y: depart.y };
      } else {
        const avantPhase = e.phase;
        e = etat.current = pasDeSaut(e, dt, vent, sol, VITESSE_LARGAGE);
        // Pas au-delà du pays : la voile reste dans ce qu'on voit.
        e.x = Math.max(60, Math.min(Lm - 60, e.x));
        e.z = Math.max(60, Math.min(Pm - 60, e.z));
        if (avantPhase === 'chute' && e.phase === 'ouverture') sons.current.vent?.claquer();
        if (avantPhase !== 'sol' && e.phase === 'sol') setHud((h) => ({ ...h, phase: 'sol' }));
      }
      // Le regard : droit devant (en voile, un peu vers le bas, pour voir le pays) ; à la porte, vers le dehors.
      const rg = regard.current;
      const yaw = e.phase === 'avion' ? e.cap + Math.PI / 2 + rg.yaw : e.cap + rg.yaw;
      const pitch = e.phase === 'avion' ? rg.pitch - 0.25 : e.phase === 'chute' ? Math.max(-1.35, rg.pitch - 0.9) : rg.pitch;
      const oeil: V3 = e.phase === 'avion' ? [ax - Math.sin(e.cap) * 1.6, e.y + 0.6, az + Math.cos(e.cap) * 1.6] : [e.x, e.y + (e.phase === 'sol' ? 1.7 : 0), e.z];
      const dir: V3 = [Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)];
      const cr = cielActuel();
      const as = cr ? astresMaintenant(cr) : astres(new Date().getHours() + new Date().getMinutes() / 60);
      const gris: V3 = [0.56, 0.59, 0.63].map((x) => x * (1 - as.nuit * 0.8)) as V3;
      const scene: SceneAerienne = {
        t: ms / 1000,
        cam: oeil,
        cible: [oeil[0] + dir[0] * 100, oeil[1] + dir[1] * 100, oeil[2] + dir[2] * 100],
        champ: (62 * Math.PI) / 180,
        // À la porte, l'avion est autour de nous (on ne le dessine pas) ; dehors, on le voit s'éloigner.
        ...(e.phase === 'avion' ? { interieur: true } : {}),
        pres: 0.3,
        soleil: as.dir,
        ...(cr ? { cielReel: cr } : {}),
        coulSoleil: as.coul,
        zenith: melanger(as.zenith, gris, 0.1),
        horizon: melanger(as.horizon, gris, 0.08),
        nuit: as.nuit,
        ...(nat.desert ? { sansEau: true } : {}),
        visibilite: nat.massif ? 6000 : 9000,
        couverture: 0.25,
        zep: { pos: [ax, depart.y, az], cap: depart.cap, tangage: 0, roulis: 0, helices },
        appareil: 'avion',
        ...(reglage.avion ? { avionPerso: reglage.avion } : {}),
        ombre: 0,
        feu: 0,
      };
      const L = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
      const H = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1));
      moteur.dessiner(scene, L, H);
      // La voile, au-dessus de nous : elle se déploie à l'ouverture, penche dans les virages, descend quand on lève les yeux.
      const v = voile.current;
      if (v) {
        const ouvre = e.phase === 'ouverture' ? Math.min(1, e.tPhase / 1.2) : e.phase === 'voile' ? 1 : e.phase === 'sol' ? Math.max(0, 1 - e.tPhase / 2.5) : 0;
        v.style.opacity = String(ouvre > 0 ? Math.min(1, ouvre * 1.5) : 0);
        // Elle est au-dessus de nous, dans l'axe : lever les yeux la fait descendre, les baisser la fait monter ;
        // regarder de côté la fait glisser de l'autre côté, et derrière nous, on ne la voit plus.
        const monte = (rg.pitch + 0.32) * 120;
        const cote = Math.sin(rg.yaw);
        const derriere = Math.cos(rg.yaw) < 0.2;
        v.style.visibility = derriere ? 'hidden' : 'visible';
        v.style.transform = `translate(${-cote * 70}%, ${(1 - ouvre) * -40 - 22 + monte - (e.phase === 'sol' ? e.tPhase * 30 : 0)}%) rotate(${-e.lacet * 9}deg) scale(${0.35 + ouvre * 0.65})`;
      }
      // Les sons : le moteur à la porte, qui s'éloigne ; le vent, fort en chute libre, doux sous voile, nul au sol.
      if (ms - sonRegle > 150) {
        sonRegle = ms;
        const s = sons.current;
        const loin = Math.hypot(ax - oeil[0], depart.y - oeil[1], az - oeil[2]);
        if (s.moteur) {
          const vol = e.phase === 'avion' ? 0.75 : Math.max(0, 0.6 * Math.min(1, 60 / Math.max(loin, 1)));
          s.moteur.regler(0.55, vol, 0.3);
          if (e.phase !== 'avion' && loin > 2500) {
            s.moteur.finir();
            s.moteur = undefined;
          }
        }
        if (s.vent) {
          const vitesse = e.phase === 'voile' ? 10 + Math.abs(e.lacet) * 5 - e.freins * 5 : e.phase === 'chute' ? Math.abs(e.vy) : e.phase === 'ouverture' ? 20 : e.phase === 'avion' ? 18 : 0;
          const rafale = 0.75 + 0.25 * Math.sin(ms / 2300) * Math.sin(ms / 870);
          const force = e.phase === 'chute' ? 0.32 : e.phase === 'avion' ? 0.1 : e.phase === 'sol' ? 0.015 : Math.min(0.11, vitesse * 0.008) * rafale;
          s.vent.regler(force, 260 + vitesse * (e.phase === 'chute' ? 28 : 22));
        }
      }
      if (ms - affiche > 250) {
        affiche = ms;
        setHud({ phase: e.phase, alt: Math.max(0, Math.round(e.y - sol(e.x, e.z).h)), vario: e.vy, kmh: Math.round(e.phase === 'avion' ? VITESSE_LARGAGE * 3.6 : Math.hypot((e.x - (hudPrec.x ?? e.x)) / 0.25, (e.z - (hudPrec.z ?? e.z)) / 0.25) * 3.6), t: e.t });
        hudPrec.x = e.x;
        hudPrec.z = e.z;
      }
    };
    const hudPrec: { x?: number; z?: number } = {};
    id = requestAnimationFrame(boucle);
    return () => {
      cancelAnimationFrame(id);
      moteur.detruire();
    };
  }, []);
  useEffect(() => {
    const cache = () => sons.current.moteur?.attendre(document.hidden);
    document.addEventListener('visibilitychange', cache);
    return () => {
      document.removeEventListener('visibilitychange', cache);
      sons.current.moteur?.finir();
      sons.current.vent?.finir();
    };
  }, []);

  // Regarder autour de soi : on glisse le doigt sur la vue.
  const glisser = {
    onPointerDown: (ev: PointerEvent) => {
      eveiller();
      const rg = regard.current;
      rg.glisse = { x: ev.clientX, y: ev.clientY, yaw: rg.yaw, pitch: rg.pitch };
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    },
    onPointerMove: (ev: PointerEvent) => {
      const rg = regard.current;
      if (!rg.glisse) return;
      rg.yaw = rg.glisse.yaw - (ev.clientX - rg.glisse.x) * 0.006;
      rg.pitch = Math.max(-1.45, Math.min(0.9, rg.glisse.pitch + (ev.clientY - rg.glisse.y) * 0.006));
    },
    onPointerUp: () => (regard.current.glisse = undefined),
  };
  // Les commandes de la voile : on tient, on relâche.
  const tenir = (quoi: 'gauche' | 'droite' | 'freins') => ({
    onPointerDown: (ev: PointerEvent) => {
      eveiller();
      (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
      const e = etat.current;
      if (quoi === 'freins') e.freins = 1;
      else e.virage = quoi === 'gauche' ? -1 : 1;
    },
    onPointerUp: () => {
      const e = etat.current;
      if (quoi === 'freins') e.freins = 0;
      else e.virage = 0;
    },
    onPointerCancel: () => {
      const e = etat.current;
      if (quoi === 'freins') e.freins = 0;
      else e.virage = 0;
    },
  });
  const sautez = () => {
    eveiller();
    regard.current.yaw = 0;
    regard.current.pitch = -0.32;
    etat.current = sauter(etat.current);
    setHud((h) => ({ ...h, phase: 'chute' }));
  };
  const recommencer = () => {
    sons.current.moteur?.finir();
    sons.current.moteur = undefined;
    avion.current.s = 0;
    regard.current.yaw = 0;
    regard.current.pitch = -0.32;
    etat.current = nouveauSaut(depart.x, depart.y, depart.z, depart.cap);
    setHud((h) => ({ ...h, phase: 'avion' }));
    eveiller();
  };
  const e = etat.current;
  const duree = (s: number) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, '0')}`;
  return (
    <section class="ecran donjon parachute">
      <h1>🪂 {t('parachute.titre')}</h1>
      <div class={`cadre-vue parachute-vue${pe.classe}`} {...glisser}>
        <canvas ref={toile} class="parachute-toile" />
        {hud.phase === 'avion' && <div class="parachute-porte" aria-hidden="true" />}
        <svg ref={voile} class="parachute-voile" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
          {/* Les caissons de la voile, vus de dessous, et les suspentes jusqu'aux mains. */}
          {Array.from({ length: 9 }, (_, i) => {
            const a0 = Math.PI * (0.12 + (i / 9) * 0.76);
            const a1 = Math.PI * (0.12 + ((i + 1) / 9) * 0.76);
            const P = (a: number, r: number) => `${200 - Math.cos(a) * r},${150 - Math.sin(a) * r * 0.55}`;
            return <path key={i} d={`M${P(a0, 190)} L${P(a1, 190)} L${P(a1, 150)} L${P(a0, 150)} Z`} fill={['#d9542b', '#f2efe6', '#2c5d8f'][i % 3]} stroke="rgba(0,0,0,0.35)" stroke-width="1.5" />;
          })}
          {Array.from({ length: 10 }, (_, i) => {
            const a = Math.PI * (0.12 + (i / 9) * 0.76);
            return <line key={i} x1={200 - Math.cos(a) * 150} y1={150 - Math.sin(a) * 150 * 0.55} x2={i < 5 ? 95 : 305} y2={300} stroke="rgba(230,230,230,0.32)" stroke-width="1" />;
          })}
        </svg>
        <div class="parachute-hud">
          {hud.phase !== 'avion' && hud.phase !== 'sol' && (
            <>
              <span>⛰ {t('parachute.metres', { m: hud.alt.toLocaleString() })}</span>
              <span>↓ {Math.abs(hud.vario).toFixed(1)} m/s</span>
              <span>➤ {hud.kmh} km/h</span>
            </>
          )}
          {hud.phase === 'avion' && <span>{t('parachute.aLaPorte', { m: reglage.hauteur.toLocaleString() })}</span>}
          <span>🌬 {t('parachute.vent', { v: vent.force.toFixed(0) })}</span>
        </div>
        {erreur && <p class="erreur">{t('parachute.erreur')}</p>}
        <div class="parachute-bas" onPointerDown={(ev) => ev.stopPropagation()}>
          {hud.phase === 'avion' && (
            <div class="rangee">
              <Bouton onClick={sautez}>🪂 {t('parachute.sauter')}</Bouton>
            </div>
          )}
          {(hud.phase === 'chute' || hud.phase === 'ouverture') && <p class="contexte parachute-message">{t(hud.phase === 'chute' ? 'parachute.chute' : 'parachute.ouverture')}</p>}
          {hud.phase === 'voile' && (
            <>
              <div class="parachute-commandes">
                <button class="choix parachute-main" {...tenir('gauche')}>
                  ◀ {t('parachute.gauche')}
                </button>
                <button class="choix parachute-main" {...tenir('freins')}>
                  ⏬ {t('parachute.freins')}
                </button>
                <button class="choix parachute-main" {...tenir('droite')}>
                  {t('parachute.droite')} ▶
                </button>
              </div>
              {hud.alt < 40 && <p class="contexte">{t('parachute.arrondi')}</p>}
            </>
          )}
          {hud.phase === 'sol' && e.contact && (
            <div class="carte parachute-fin">
              <p class="meteo-titre">🪂 {t(`parachute.pose.${e.contact.sur === 'sol' ? douceur(e.contact.vy) : e.contact.sur}` as 'parachute.pose.douce')}</p>
              <p class="contexte">{t('parachute.bilan', { duree: duree(e.t), km: (e.parcouru / 1000).toLocaleString(undefined, { maximumFractionDigits: 1 }) })}</p>
              <div class="rangee">
                <Bouton onClick={onSortir}>{t('parachute.terminer')}</Bouton>
                <Bouton discret onClick={recommencer}>
                  🔁 {t('parachute.encore')}
                </Bouton>
                <Bouton discret onClick={onReglage}>
                  🗺 {t('parachute.autrePays')}
                </Bouton>
              </div>
            </div>
          )}
        </div>
        {pe.boutons}
      </div>
      {hud.phase === 'voile' && <p class="contexte">{t('parachute.aide')}</p>}
      <div class="rangee">
        {hud.phase !== 'sol' && (
          <Bouton discret onClick={onSortir}>
            {t('parachute.quitter')}
          </Bouton>
        )}
      </div>
    </section>
  );
}
