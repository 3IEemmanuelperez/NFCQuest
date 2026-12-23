// 6.57 : le donjon Nature (en Bêta) : la marche dans un relief, vue par lancer de rayons comme le Horizon Engine
// du PicoCalc. Le ciel suit l'heure du téléphone (le soleil, la lune, les étoiles), le relief se colore selon
// l'altitude et se fond dans la brume au loin ; au bout, la tour du point B et son feu. On marche comme dans le
// crawler, pas à pas, et un doigt gardé sur une flèche fait marcher sans s'arrêter.
import { useEffect, useRef, useState } from 'preact/hooks';
import { NOMS_DIFFICULTES, type Bestiaire, type Rencontre } from '../domaine/bestiaire';
import { libelleFp, type Fp } from '../domaine/combat';
import { niveauxCompagnie } from '../domaine/compagnie';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import {
  angleDuFeu,
  BAS,
  distanceAuFeu,
  EAU,
  hauteurCase,
  hauteurEn,
  marcher,
  MOYEN,
  ROC,
  type GesteNature,
  type Nature,
  type Obstacle,
} from '../domaine/nature';
import { rencontreDuDonjon } from '../domaine/peuplement';
import { FACTEUR_RENCONTRES } from '../domaine/reglages';
import { chargerBestiaireComplet, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { useReglages } from './reglages';

// ---------------------------------------------------------------- le moteur

const W = 320;
const H = 240;
const HORIZON = 150;
const FOV = Math.PI / 3;
const ECHELLE = 120;
const YEUX = 18;
const TOUR_HAUTEUR = 70;

type Rgb = [number, number, number];
const melange = (a: Rgb, b: Rgb, f: number): Rgb => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Le ciel à cette heure : haut et bas du dégradé (nuit, aube, jour, crépuscule), et la part de nuit (0 à 1). */
export function cielA(heure: number): { haut: Rgb; bas: Rgb; nuit: number } {
  const nuitH: Rgb = [8, 12, 36];
  const nuitB: Rgb = [28, 36, 78];
  const jourH: Rgb = [58, 120, 210];
  const jourB: Rgb = [170, 210, 240];
  const feuH: Rgb = [70, 60, 120];
  const feuB: Rgb = [240, 150, 90];
  const lisse = (a: number, b: number) => Math.max(0, Math.min(1, (heure - a) / (b - a)));
  if (heure < 5 || heure >= 21.5) return { haut: nuitH, bas: nuitB, nuit: 1 };
  if (heure < 7) {
    const f = lisse(5, 7);
    return f < 0.5 ? { haut: melange(nuitH, feuH, f * 2), bas: melange(nuitB, feuB, f * 2), nuit: 1 - f } : { haut: melange(feuH, jourH, f * 2 - 1), bas: melange(feuB, jourB, f * 2 - 1), nuit: 1 - f };
  }
  if (heure < 18.5) return { haut: jourH, bas: jourB, nuit: 0 };
  const f = lisse(18.5, 21.5);
  return f < 0.5 ? { haut: melange(jourH, feuH, f * 2), bas: melange(jourB, feuB, f * 2), nuit: f } : { haut: melange(feuH, nuitH, f * 2 - 1), bas: melange(feuB, nuitB, f * 2 - 1), nuit: f };
}

/** La couleur du sol selon l'altitude : l'eau, l'herbe, les collines, la roche, la neige. */
function couleurSol(h: number, x: number, y: number): Rgb {
  if (h <= EAU) return (x + y) % 7 === 0 ? [70, 120, 190] : [44, 92, 160];
  if (h < EAU + 8) return [196, 180, 120];
  if (h < BAS) return [74, 140, 62];
  if (h < MOYEN) return melange([60, 118, 52], [118, 104, 70], (h - BAS) / (MOYEN - BAS));
  if (h < ROC) return melange([120, 108, 92], [140, 136, 132], (h - MOYEN) / (ROC - MOYEN));
  if (h < 236) return [150, 148, 150];
  return [236, 240, 246];
}

/** Dessiner une image : le ciel, ses astres, le relief colonne par colonne, puis la tour et son feu. */
function dessiner(ctx: CanvasRenderingContext2D, img: ImageData, nat: Nature, px: number, py: number, dir: number, heure: number, temps: number) {
  const { hm, n } = nat;
  const p = img.data;
  const ciel = cielA(heure);
  // Le ciel, en dégradé jusqu'à l'horizon (et sous l'horizon, le bas du ciel : la brume).
  for (let y = 0; y < H; y++) {
    const c = melange(ciel.haut, ciel.bas, Math.min(1, y / HORIZON));
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      p[i] = c[0];
      p[i + 1] = c[1];
      p[i + 2] = c[2];
      p[i + 3] = 255;
    }
  }
  // Les étoiles, la nuit : toujours les mêmes, qui tournent avec le regard.
  if (ciel.nuit > 0.2)
    for (let k = 0; k < 90; k++) {
      const a = (k * 2.399963) % (2 * Math.PI);
      const rel = Math.atan2(Math.sin(a - dir), Math.cos(a - dir));
      if (Math.abs(rel) > FOV / 2) continue;
      const x = Math.round(W / 2 + (rel / (FOV / 2)) * (W / 2));
      const y = Math.round(((k * 37) % 97) / 97 * (HORIZON - 20));
      const i = (y * W + x) * 4;
      const v = 150 + ((k * 53) % 100) * ciel.nuit;
      p[i] = p[i + 1] = p[i + 2] = v;
    }
  const brume = ciel.bas;
  const eye = hauteurEn(hm, n, px, py) + YEUX;
  const dB = Math.hypot(nat.b.x + 0.5 - px, nat.b.y + 0.5 - py);
  const occl = new Int16Array(W).fill(H);
  const loin = Math.min(110, n * 1.2);
  for (let col = 0; col < W; col++) {
    const rel = (col / (W - 1) - 0.5) * FOV;
    const a = dir + rel;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const corr = Math.cos(rel);
    let ybuf = H;
    let z = 0.3;
    let pasZ = 0.3;
    let noteB = false;
    while (z < loin && ybuf > 0) {
      const wx = px + dx * z;
      const wy = py + dy * z;
      const cx = Math.floor(wx);
      const cy = Math.floor(wy);
      // Au près, la hauteur est lissée entre quatre cases ; au loin, la case suffit.
      const hh = cx < 0 || cy < 0 || cx >= n || cy >= n ? 0 : z < 24 ? hauteurEn(hm, n, wx - 0.5, wy - 0.5) : hauteurCase(hm, n, cx, cy);
      const dz = z * corr;
      if (!noteB && z >= dB) {
        occl[col] = ybuf;
        noteB = true;
      }
      const y = Math.floor(HORIZON + ((eye - Math.max(hh, EAU)) * ECHELLE) / (dz * 8));
      if (y < ybuf) {
        // L'ombre des pentes : le versant tourné vers l'ouest s'éclaire, l'autre s'assombrit.
        const pente = hh - (z < 24 ? hauteurEn(hm, n, wx - 1.5, wy - 0.5) : hauteurCase(hm, n, cx - 1, cy));
        let c = couleurSol(hh, cx, cy);
        const ombre = Math.max(0.6, Math.min(1.3, 1 + pente / 45));
        c = [c[0] * ombre, c[1] * ombre, c[2] * ombre];
        // La brume au loin, et la nuit qui assombrit tout.
        c = melange(c, brume, Math.min(1, (z / loin) ** 1.4));
        c = melange(c, [10, 14, 30], ciel.nuit * 0.55);
        for (let yy = Math.max(0, y); yy < ybuf; yy++) {
          const i = (yy * W + col) * 4;
          p[i] = c[0];
          p[i + 1] = c[1];
          p[i + 2] = c[2];
        }
        ybuf = Math.max(0, y);
      }
      pasZ *= 1.025;
      z += pasZ;
    }
    if (!noteB) occl[col] = ybuf;
  }
  // La tour du point B : une flèche de pierre, cachée par ce qui est devant elle.
  const rel = angleDuFeu({ px, py, dir, b: nat.b });
  if (Math.abs(rel) < FOV / 2 + 0.2 && dB > 0.6) {
    const dperp = dB * Math.cos(rel) * 8;
    const cx = W / 2 + (Math.tan(rel) / Math.tan(FOV / 2)) * (W / 2);
    const hb = Math.max(hauteurCase(hm, n, nat.b.x, nat.b.y), EAU);
    const bas = HORIZON + ((eye - hb) * ECHELLE) / dperp;
    const haut = HORIZON + ((eye - hb - TOUR_HAUTEUR) * ECHELLE) / dperp;
    const demi = Math.max(0.5, (4 * ECHELLE) / dperp);
    for (let x = Math.floor(cx - demi); x <= Math.ceil(cx + demi); x++) {
      if (x < 0 || x >= W) continue;
      const lim = Math.min(bas, occl[x]!);
      for (let y = Math.max(0, Math.floor(haut)); y < lim; y++) {
        const i = (y * W + x) * 4;
        const v = 70 + (x < cx ? 30 : 0);
        p[i] = v;
        p[i + 1] = v - 6;
        p[i + 2] = v - 14;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Le feu : il vacille, et se voit de très loin (une étoile chaude à l'horizon).
    const visible = haut < (occl[Math.max(0, Math.min(W - 1, Math.round(cx)))] ?? H);
    if (visible) {
      const r = Math.max(2.2, (7 * ECHELLE) / dperp) * (1 + 0.12 * Math.sin(temps / 90) + 0.08 * Math.sin(temps / 37));
      const g = ctx.createRadialGradient(cx, haut, 0, cx, haut, r * 3);
      g.addColorStop(0, 'rgba(255,240,180,1)');
      g.addColorStop(0.3, 'rgba(255,170,60,0.85)');
      g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, haut, r * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else ctx.putImageData(img, 0, 0);
  // Le soleil ou la lune, sur leur arc (de l'est au matin à l'ouest le soir).
  // Sur la carte, 0 = l'est, π/2 = le sud, π = l'ouest : l'astre se lève à l'est, passe au sud, se couche à l'ouest.
  const jour = heure >= 6 && heure < 20;
  const phase = jour ? (heure - 6) / 14 : ((heure + 24 - 20) % 24) / 10;
  const az = Math.PI * phase;
  const relA = Math.atan2(Math.sin(az - dir), Math.cos(az - dir));
  if (Math.abs(relA) < FOV / 2 + 0.1) {
    const x = W / 2 + (relA / (FOV / 2)) * (W / 2);
    const y = HORIZON - 12 - Math.sin(Math.PI * phase) * (HORIZON - 40);
    ctx.fillStyle = jour ? 'rgba(255,236,170,0.95)' : 'rgba(230,234,250,0.9)';
    ctx.beginPath();
    ctx.arc(x, y, jour ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

const CAPS = ['nature.cap.e', 'nature.cap.se', 'nature.cap.s', 'nature.cap.so', 'nature.cap.o', 'nature.cap.no', 'nature.cap.n', 'nature.cap.ne'] as const;
const capDe = (dir: number) => t(CAPS[Math.round(((dir % (2 * Math.PI)) + 2 * Math.PI) / (Math.PI / 4)) % 8]!);

/** La petite carte : le relief en couleurs, le héros, la tour. */
function MiniCarte({ nat }: { nat: Nature }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(nat.n, nat.n);
    nat.hm.forEach((h, i) => {
      const col = couleurSol(h, i % nat.n, Math.floor(i / nat.n));
      img.data.set([col[0], col[1], col[2], 255], i * 4);
    });
    c.putImageData(img, 0, 0);
    c.fillStyle = '#ff9a2e';
    c.fillRect(nat.b.x - 1, nat.b.y - 1, 3, 3);
    c.fillStyle = '#fff';
    c.fillRect(Math.floor(nat.px) - 1, Math.floor(nat.py) - 1, 3, 3);
    c.strokeStyle = '#fff';
    c.beginPath();
    c.moveTo(nat.px, nat.py);
    c.lineTo(nat.px + Math.cos(nat.dir) * 4, nat.py + Math.sin(nat.dir) * 4);
    c.stroke();
  }, [nat]);
  return <canvas ref={ref} class="nature-carte" width={nat.n} height={nat.n} aria-label={t('nature.carte')} />;
}

// ---------------------------------------------------------------- la marche (aussi pour la Mer)

export type GesteMarche = GesteNature;

/**
 * La croix de marche du crawler : un toucher, un pas ; un doigt gardé sur une flèche fait marcher (un pas toutes
 * les 280 ms). Au clavier : les flèches, ZQSD ou WASD, et A / E pour les pas de côté.
 */
export function CroixMarche({ onGeste }: { onGeste: (g: GesteMarche) => void }) {
  const gesteRef = useRef(onGeste);
  gesteRef.current = onGeste;
  const repete = useRef<number | undefined>(undefined);
  const arreter = () => {
    if (repete.current) clearInterval(repete.current);
    repete.current = undefined;
  };
  useEffect(() => arreter, []);
  const touche = (g: GesteMarche) => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      arreter();
      gesteRef.current(g);
      repete.current = window.setInterval(() => gesteRef.current(g), 280);
    },
    onPointerUp: arreter,
    onPointerLeave: arreter,
    onPointerCancel: arreter,
    onContextMenu: (e: Event) => e.preventDefault(),
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const m: Record<string, GesteMarche> = {
        ArrowUp: 'avancer', z: 'avancer', w: 'avancer',
        ArrowDown: 'reculer', s: 'reculer',
        ArrowLeft: 'gauche', q: 'gauche',
        ArrowRight: 'droite', d: 'droite',
        a: 'pas-gauche', e: 'pas-droite',
      };
      const g = m[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!g || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      e.preventDefault();
      gesteRef.current(g);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div class="croix-donjon croix-marche" aria-label={t('donjon.seDeplacer')}>
      <button class="pas" aria-label={t('donjon.pasGauche')} {...touche('pas-gauche')}>
        ⇤
      </button>
      <button aria-label={t('donjon.avancer')} {...touche('avancer')}>
        ▲
      </button>
      <button class="pas" aria-label={t('donjon.pasDroite')} {...touche('pas-droite')}>
        ⇥
      </button>
      <button aria-label={t('donjon.pivoterGauche')} {...touche('gauche')}>
        ↶
      </button>
      <button aria-label={t('donjon.reculer')} {...touche('reculer')}>
        ▼
      </button>
      <button aria-label={t('donjon.pivoterDroite')} {...touche('droite')}>
        ↷
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- la partie

export function PartieNature({ initial, onSortir }: { initial: Donjon; onSortir: () => void }) {
  const reg = useReglages();
  const [d, setD] = useState(initial);
  const nat = d.nature!;
  const [message, setMessage] = useState<string>();
  const [carte, setCarte] = useState(false);
  const [rencontre, setRencontre] = useState<Rencontre>();
  const [b, setB] = useState<Bestiaire & { univers: Univers[] }>();
  const [niveaux, setNiveaux] = useState<number[]>([1]);
  useEffect(() => {
    void chargerBestiaireComplet(base).then(setB);
    void niveauxCompagnie(base).then((x) => setNiveaux(x.length ? x : [1]));
  }, []);

  // La vue : ce que montre l'écran glisse doucement vers la position du héros.
  const toile = useRef<HTMLCanvasElement>(null);
  const vue = useRef({ px: nat.px, py: nat.py, dir: nat.dir });
  const cible = useRef(nat);
  cible.current = nat;
  useEffect(() => {
    const c = toile.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(W, H);
    let id = 0;
    let avant = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (ms - avant < 33 || document.hidden) return;
      avant = ms;
      const v = vue.current;
      const k = cible.current;
      const f = 0.28;
      let dd = k.dir - v.dir;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      v.px += (k.px - v.px) * f;
      v.py += (k.py - v.py) * f;
      v.dir += dd * f;
      const maintenant = new Date();
      dessiner(c, img, k, v.px, v.py, v.dir, maintenant.getHours() + maintenant.getMinutes() / 60, ms);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);

  // Gardé un instant après chaque pas.
  useEffect(() => {
    const id = setTimeout(() => void enregistrerDonjon(base, d), 600);
    return () => clearTimeout(id);
  }, [d]);

  const bloque = Boolean(rencontre);
  const geste = (g: GesteNature) => {
    if (rencontre) return;
    const r = marcher(d.nature!, g);
    if (r.obstacle) return setMessage(t(`nature.obstacle.${r.obstacle as Obstacle}`));
    setMessage(undefined);
    let x: Donjon = { ...d, nature: r.nat, pas: d.pas + (r.pas ? 1 : 0) };
    if (r.nat.arrive && !d.nature!.arrive) {
      void noterDonjon(base, t('nature.journalArrivee', { nom: d.nom }), 'lieu');
    } else if (r.pas && b) {
      // Les monstres errants, comme dans le crawler : la chance monte à chaque pas ; deux fois moins souvent
      // qu'en donjon, pour qu'on puisse marcher et rêver.
      const facteur = FACTEUR_RENCONTRES[reg.donjonRencontres] * 0.5;
      if (facteur > 0 && x.pas >= 4 && Math.random() < Math.min(0.35 * facteur, 0.03 * x.pas * facteur)) {
        const rr = rencontreDuDonjon(b, x, niveaux, Math.random, true);
        x = { ...x, pas: 0 };
        if (rr) {
          setRencontre(rr);
          void noterDonjon(base, t('donjon.surgit', { nom: x.nom, qui: `${rr.nombre > 1 ? `${rr.nombre} × ` : ''}${rr.creature.nom}` }));
        }
      }
    }
    setD(x);
  };
  const angle = angleDuFeu(nat);
  return (
    <section class="ecran donjon nature">
      <h1>{d.nom}</h1>
      <p class="contexte">
        {t('nature.titre')} · {t('nature.regard', { cap: capDe(nat.dir) })}
      </p>
      <div class="nature-boussole" aria-live="polite">
        <span class="nature-fleche" style={{ transform: `rotate(${angle}rad)` }} aria-hidden="true">
          ▲
        </span>
        <span>{nat.arrive ? t('nature.feuAtteint') : t('nature.feu', { m: distanceAuFeu(nat).toLocaleString() })}</span>
        <button class={carte ? 'choix mini actif' : 'choix mini'} aria-pressed={carte} onClick={() => setCarte(!carte)}>
          {t('nature.carte')}
        </button>
      </div>
      <div class="cadre-vue nature-cadre">
        <canvas ref={toile} class="nature-vue" width={W} height={H} role="img" aria-label={t('nature.vueAria')} />
        {carte && <MiniCarte nat={nat} />}
        {message && <p class="message-donjon">{message}</p>}
      </div>

      {rencontre ? (
        <div class="carte rencontre-b">
          <p class="presage">{rencontre.signe}</p>
          <p class="meteo-titre">
            {rencontre.nombre > 1 ? `${rencontre.nombre} × ` : ''}
            {rencontre.creature.nom}
          </p>
          <p class="contexte">{t('bestiaire.carteDetail', { fp: libelleFp(rencontre.creature.fp as Fp), xp: rencontre.xp, d: NOMS_DIFFICULTES[rencontre.difficulte] })}</p>
          <div class="rangee">
            <Bouton
              icone="combat"
              onClick={() => {
                void engagerCreature(rencontre.creature, rencontre.nombre);
                setRencontre(undefined);
                allerA({ onglet: 'grimoire', haut: 'combat' });
              }}
            >
              {t('donjon.combattre')}
            </Bouton>
            <Bouton
              discret
              onClick={() => {
                const r = marcher(d.nature!, 'reculer');
                setD({ ...d, nature: r.nat });
                setRencontre(undefined);
                setMessage(t('donjon.recules'));
              }}
            >
              {t('donjon.fuir')}
            </Bouton>
          </div>
        </div>
      ) : nat.arrive ? (
        <div class="carte nature-arrivee">
          <p class="meteo-titre">🔥 {t('nature.arrivee')}</p>
          <p class="contexte">{t('nature.arriveeAide')}</p>
        </div>
      ) : null}

      {!bloque && <CroixMarche onGeste={geste} />}
      <Bouton
        discret
        icone="retour"
        onClick={async () => {
          await enregistrerDonjon(base, d);
          onSortir();
        }}
      >
        {t('nature.sortir')}
      </Bouton>
    </section>
  );
}
