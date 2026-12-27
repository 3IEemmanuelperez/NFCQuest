// 6.57 : le donjon Mer (en Bêta) : la marche sur le fond de la mer, vue par lancer de rayons comme la Nature.
// Tout est calculé, rien n'est une image : la surface vue d'en dessous qui ondule, les rais de lumière qui
// se balancent, les caustiques qui dansent sur le sable, les algues qui ondulent, le plancton et les bulles en
// parallaxe, et l'eau qui avale tout au loin. On va où l'on veut, jusqu'à ce qu'on remonte.
import { useEffect, useRef, useState } from 'preact/hooks';
import { enregistrerDonjon, noterDonjon, type Donjon } from '../domaine/donjon';
import { nager, profondeur, RECIF, type GesteMer, type Mer } from '../domaine/mer';
import { hauteurCase, hauteurEn } from '../domaine/nature';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Bouton } from './commun';
import { CroixMarche } from './nature';
import { usePleinEcran } from './pleinEcran';

const W = 320;
const H = 240;
const HORIZON = 132;
const FOV = Math.PI / 3;
const ECHELLE = 120;
const YEUX = 16;
const LOIN = 46;
const PRES = 24;
const ECHANTILLONS = 220;

type Rgb = [number, number, number];
const melange = (a: Rgb, b: Rgb, f: number): Rgb => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

/** Les caustiques : là où quatre houles se croisent presque à zéro, la lumière se concentre en fins filets. */
export function caustique(x: number, y: number, s: number): number {
  const a = Math.sin(x * 1.25 + s * 1.1) + Math.sin(y * 1.05 - s * 0.9) + Math.sin((x + y) * 0.8 + s * 0.7) + Math.sin((x - y) * 1.15 - s * 1.3);
  const v = 1 - Math.abs(a) / 4;
  return v * v * v * v * v * v * v * v;
}

/** La couleur du fond : le sable clair des hauts, le sable bleui des creux, la roche et le corail des récifs. */
function couleurFond(h: number, cx: number, cy: number): Rgb {
  if (h >= RECIF) {
    const k = (cx * 73856093) ^ (cy * 19349663);
    if ((k & 15) === 0) return [196, 104, 118];
    if ((k & 15) === 1) return [214, 150, 80];
    return melange([96, 104, 98], [122, 118, 108], ((k >> 4) & 7) / 7);
  }
  const f = Math.max(0, Math.min(1, (h - 70) / (RECIF - 70)));
  return melange([108, 128, 132], [206, 188, 140], f);
}

interface Bulle {
  x: number;
  y: number;
  r: number;
  v: number;
}

/** Une image de la mer. `s` : le temps en secondes. */
function dessiner(ctx: CanvasRenderingContext2D, img: ImageData, m: Mer, px: number, py: number, dir: number, s: number, zs: Float32Array, ys: Int16Array, nb: Uint8Array, yeux = YEUX) {
  const { hm, n } = m;
  const p = img.data;
  // Plus on est profond, plus l'eau est sombre et la lumière bleue.
  const prof = Math.max(0, Math.min(1, (profondeur({ hm, n, px, py }) - 6) / 40));
  const brume = melange([28, 132, 160], [6, 38, 72], prof);
  const haut = melange([150, 230, 240], [40, 120, 160], prof);
  const decal = dir * (W / FOV);

  // 1. L'eau au-dessus : un dégradé vers la surface, et la surface vue d'en dessous, qui ondule (parallaxe).
  for (let y = 0; y < H; y++) {
    const c = melange(haut, brume, Math.min(1, Math.pow(y / HORIZON, 0.7)));
    const bande = y < 56 ? 1 - y / 56 : 0;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let l = 0;
      if (bande > 0) {
        const u = (x + decal) * 0.045;
        const ond = Math.sin(u + s * 0.9 + Math.sin(y * 0.22 + s * 0.6) * 2.2) * Math.sin(u * 0.53 - s * 0.7 + y * 0.09);
        l = Math.max(0, ond) * 70 * bande * bande;
      }
      p[i] = c[0] + l * 0.7;
      p[i + 1] = c[1] + l;
      p[i + 2] = c[2] + l;
      p[i + 3] = 255;
    }
  }

  // 2. Le fond, colonne par colonne ; chaque colonne garde ce qu'elle a déjà couvert, pour cacher les algues.
  const eye = hauteurEn(hm, n, px - 0.5, py - 0.5) + yeux;
  const force = 1.15 - prof * 0.75;
  for (let col = 0; col < W; col++) {
    const rel = (col / (W - 1) - 0.5) * FOV;
    const a = dir + rel;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const corr = Math.cos(rel);
    let ybuf = H;
    let z = 0.25;
    let pas = 0.22;
    let k = 0;
    while (z < LOIN && ybuf > 0) {
      const wx = px + dx * z;
      const wy = py + dy * z;
      const cx = Math.floor(wx);
      const cy = Math.floor(wy);
      const dehors = cx < 0 || cy < 0 || cx >= n || cy >= n;
      const hh = dehors ? 40 : z < PRES ? hauteurEn(hm, n, wx - 0.5, wy - 0.5) : hauteurCase(hm, n, cx, cy);
      const y = Math.floor(HORIZON + ((eye - hh) * ECHELLE) / (z * corr * 8));
      if (y < ybuf) {
        let c = couleurFond(hh, cx, cy);
        // Le relief s'éclaire du côté de la lumière (le haut-gauche) et s'assombrit dans les creux.
        const pente = hh - (z < PRES ? hauteurEn(hm, n, wx - 1.5, wy - 1.5) : hauteurCase(hm, n, cx - 1, cy - 1));
        const ombre = Math.max(0.55, Math.min(1.35, 1 + pente / 40));
        c = [c[0] * ombre, c[1] * ombre, c[2] * ombre];
        // Les caustiques, au près : la lumière qui danse sur le sable.
        if (z < PRES) {
          const l = caustique(wx, wy, s) * (1 - z / PRES) * 150 * force;
          c = [c[0] + l * 0.85, c[1] + l, c[2] + l * 0.9];
        }
        // L'eau avale les couleurs : le rouge d'abord, puis tout, dans la brume bleue.
        const e = 1 - Math.exp(-z / 15);
        c = [c[0] * (1 - e * 0.35), c[1], c[2]];
        c = melange(c, brume, Math.min(1, e));
        for (let yy = Math.max(0, y); yy < ybuf; yy++) {
          const i = (yy * W + col) * 4;
          p[i] = c[0];
          p[i + 1] = c[1];
          p[i + 2] = c[2];
        }
        ybuf = Math.max(0, y);
      }
      if (k < ECHANTILLONS) {
        zs[col * ECHANTILLONS + k] = z;
        ys[col * ECHANTILLONS + k] = ybuf;
        k++;
      }
      pas *= 1.022;
      z += pas;
    }
    nb[col] = k;
  }
  // Le bord couvert d'une colonne à la distance d : ce que le fond plus proche cache déjà.
  const couvert = (col: number, d: number) => {
    let v = H;
    const k = nb[col]!;
    for (let j = 0; j < k; j++) {
      if (zs[col * ECHANTILLONS + j]! > d) break;
      v = ys[col * ECHANTILLONS + j]!;
    }
    return v;
  };

  // 3. Les algues : des brins qui ondulent, plus amples vers le haut, cachés par le fond qui est devant.
  for (const [ax, ay, g] of m.algues) {
    const vx = ax - px;
    const vy = ay - py;
    const d = Math.hypot(vx, vy);
    if (d < 0.6 || d > 30) continue;
    const r = Math.atan2(Math.sin(Math.atan2(vy, vx) - dir), Math.cos(Math.atan2(vy, vx) - dir));
    if (Math.abs(r) > FOV / 2 + 0.1) continue;
    const dp = d * Math.cos(r) * 8;
    const x0 = W / 2 + (Math.tan(r) / Math.tan(FOV / 2)) * (W / 2);
    const hb = hauteurEn(hm, n, ax - 0.5, ay - 0.5);
    const yb = HORIZON + ((eye - hb) * ECHELLE) / dp;
    const yt = HORIZON + ((eye - hb - (22 + g * 40)) * ECHELLE) / dp;
    const larg = Math.max(1, (1.1 * ECHELLE) / dp);
    const e = Math.min(1, 1 - Math.exp(-d / 13));
    for (let y = Math.max(0, Math.floor(yt)); y < Math.min(H, yb); y++) {
      const u = (yb - y) / (yb - yt);
      const sway = Math.sin(s * 1.6 + g * 6 + u * 3.2) * u * u * ((9 * ECHELLE) / dp) * 0.35;
      const c = melange(melange([34, 104, 58], [96, 160, 74], u), brume, e);
      for (let x = Math.floor(x0 + sway - larg / 2); x <= Math.floor(x0 + sway + larg / 2); x++) {
        if (x < 0 || x >= W || y >= couvert(x, d)) continue;
        const i = (y * W + x) * 4;
        p[i] = c[0];
        p[i + 1] = c[1];
        p[i + 2] = c[2];
      }
    }
  }

  // 4. Le plancton, en trois couches : la plus proche tourne avec le regard, les autres moins (parallaxe).
  for (let couche = 0; couche < 3; couche++) {
    const f = [1, 0.6, 0.3][couche]!;
    const taille = [2, 1, 1][couche]!;
    const eclat = [90, 60, 36][couche]!;
    for (let k = 0; k < 34; k++) {
      const bx = ((k * 0.6180339 + couche * 0.31) % 1) * W * 2;
      const by = ((k * 0.7548776 + couche * 0.17) % 1) * H;
      const x = Math.floor((((bx - decal * f + Math.sin(s * 0.4 + k) * 6) % (W * 2)) + W * 2) % (W * 2));
      const y = Math.floor((((by - s * (4 + couche * 3) + Math.sin(s * 0.7 + k * 1.3) * 3) % H) + H) % H);
      if (x >= W) continue;
      for (let a = 0; a < taille; a++)
        for (let b = 0; b < taille; b++) {
          const i = ((y + b) * W + x + a) * 4;
          if (i < 0 || i >= p.length) continue;
          p[i] = Math.min(255, p[i]! + eclat);
          p[i + 1] = Math.min(255, p[i + 1]! + eclat);
          p[i + 2] = Math.min(255, p[i + 2]! + eclat * 0.9);
        }
    }
  }
  ctx.putImageData(img, 0, 0);

  // 5. Les rais de lumière, qui descendent de la surface et se balancent, accrochés au ciel (parallaxe).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 7; k++) {
    const az = k * 0.9 + 0.3;
    const rel = Math.atan2(Math.sin(az - dir), Math.cos(az - dir));
    if (Math.abs(rel) > FOV) continue;
    const xh = W / 2 + (rel / (FOV / 2)) * (W / 2) + Math.sin(s * 0.35 + k) * 10;
    const larg = 10 + ((k * 7) % 5) * 5 + Math.sin(s * 0.5 + k * 2) * 4;
    const pente = 30 + k * 6;
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.85);
    const al = (0.1 + 0.05 * Math.sin(s * 0.8 + k * 1.7)) * (1 - prof * 0.6);
    g.addColorStop(0, `rgba(200,250,255,${al})`);
    g.addColorStop(1, 'rgba(200,250,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(xh - larg / 2, 0);
    ctx.lineTo(xh + larg / 2, 0);
    ctx.lineTo(xh + larg * 1.8 + pente, H * 0.85);
    ctx.lineTo(xh - larg * 0.4 + pente, H * 0.85);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 6. Le bord de l'écran s'assombrit, comme à travers un masque de plongée.
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
  v.addColorStop(0, 'rgba(0,10,25,0)');
  v.addColorStop(1, 'rgba(0,10,25,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/** Les bulles de la respiration : une grappe monte de temps en temps, en vacillant. */
function bulles(ctx: CanvasRenderingContext2D, l: Bulle[], s: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(220,250,255,0.75)';
  ctx.fillStyle = 'rgba(220,250,255,0.15)';
  for (const b of l) {
    const x = b.x + Math.sin(s * 3 + b.r * 5) * 2;
    ctx.beginPath();
    ctx.arc(x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function MiniCarteMer({ m }: { m: Mer }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(m.n, m.n);
    m.hm.forEach((h, i) => {
      const col = melange([8, 40, 80], couleurFond(h, i % m.n, Math.floor(i / m.n)), 0.35 + 0.65 * (h / 255));
      img.data.set([col[0], col[1], col[2], 255], i * 4);
    });
    c.putImageData(img, 0, 0);
    c.fillStyle = '#fff';
    c.fillRect(Math.floor(m.px) - 1, Math.floor(m.py) - 1, 3, 3);
    c.strokeStyle = '#fff';
    c.beginPath();
    c.moveTo(m.px, m.py);
    c.lineTo(m.px + Math.cos(m.dir) * 4, m.py + Math.sin(m.dir) * 4);
    c.stroke();
  }, [m]);
  return <canvas ref={ref} class="nature-carte" width={m.n} height={m.n} aria-label={t('nature.carte')} />;
}

const CAPS = ['nature.cap.e', 'nature.cap.se', 'nature.cap.s', 'nature.cap.so', 'nature.cap.o', 'nature.cap.no', 'nature.cap.n', 'nature.cap.ne'] as const;
const capDe = (dir: number) => t(CAPS[Math.round(((dir % (2 * Math.PI)) + 2 * Math.PI) / (Math.PI / 4)) % 8]!);

export function PartieMer({ initial, onSortir }: { initial: Donjon; onSortir: (d?: Donjon) => void }) {
  const [d, setD] = useState(initial);
  const m = d.mer!;
  /** 6.74 : à bord du Questanilus : on glisse au-dessus du fond, derrière les baies du salon. */
  const sm = m.nav?.navire === 'questanilus';
  const [message, setMessage] = useState<string>();
  const [carte, setCarte] = useState(false);
  const toile = useRef<HTMLCanvasElement>(null);
  const pe = usePleinEcran();
  const vue = useRef({ px: m.px, py: m.py, dir: m.dir });
  const cible = useRef(m);
  cible.current = m;
  useEffect(() => {
    const c = toile.current?.getContext('2d');
    if (!c) return;
    const img = c.createImageData(W, H);
    const zs = new Float32Array(W * ECHANTILLONS);
    const ys = new Int16Array(W * ECHANTILLONS);
    const nb = new Uint8Array(W);
    const grappe: Bulle[] = [];
    let prochaine = 0;
    let id = 0;
    let avant = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      if (ms - avant < 33 || document.hidden) return;
      const dt = Math.min(0.1, (ms - avant) / 1000);
      avant = ms;
      const v = vue.current;
      const k = cible.current;
      let dd = k.dir - v.dir;
      dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      // Sous l'eau, on glisse plus lentement.
      v.px += (k.px - v.px) * 0.2;
      v.py += (k.py - v.py) * 0.2;
      v.dir += dd * 0.22;
      const s = ms / 1000;
      // Un léger tangage : la houle, même au fond.
      dessiner(c, img, k, v.px, v.py, v.dir + Math.sin(s * 0.5) * 0.008, s, zs, ys, nb, sm ? YEUX + 14 : YEUX);
      if (s > prochaine) {
        prochaine = s + 3 + Math.random() * 3;
        for (let b = 0; b < 5 + Math.floor(Math.random() * 5); b++) grappe.push({ x: W / 2 + 40 + Math.random() * 14, y: H + b * 9, r: 1.5 + Math.random() * 3, v: 30 + Math.random() * 25 });
      }
      for (const b of grappe) b.y -= b.v * dt;
      while (grappe.length && grappe[0]!.y < -10) grappe.shift();
      bulles(c, grappe, s);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void enregistrerDonjon(base, d), 600);
    return () => clearTimeout(id);
  }, [d]);

  const geste = (g: GesteMer) => {
    const r = nager(d.mer!, g);
    if (r.bord) return setMessage(t('mer.bord'));
    setMessage(undefined);
    setD({ ...d, mer: r.mer });
  };

  return (
    <section class="ecran donjon nature mer">
      <h1>{d.nom}</h1>
      <p class="contexte">
        {t(sm ? 'questanilus.auFond' : 'mer.titre')} · {t('nature.regard', { cap: capDe(m.dir) })}
      </p>
      <div class="nature-boussole" aria-live="polite">
        <span class="mer-prof" aria-hidden="true">
          ≈
        </span>
        <span>{t('mer.profondeur', { m: profondeur(m) })}</span>
        <button class={carte ? 'choix mini actif' : 'choix mini'} aria-pressed={carte} onClick={() => setCarte(!carte)}>
          {t('nature.carte')}
        </button>
      </div>
      <div class={`cadre-vue nature-cadre${pe.classe}`}>
        <canvas ref={toile} class="nature-vue" width={W} height={H} role="img" aria-label={t('mer.vueAria')} />
        {pe.boutons}
        {sm && <div class="hublot-questanilus" aria-hidden="true" />}
        {carte && <MiniCarteMer m={m} />}
        {message && <p key={message} class="message-donjon">{message}</p>}
      </div>
      <CroixMarche onGeste={geste} />
      <Bouton
        icone="retour"
        onClick={async () => {
          // 6.59 : on remonte à bord, le navire nous attend à l'ancre.
          // 6.74 : le Questanilus, lui, refait surface (on le verra remonter, à la barre).
          const x = d.mer?.nav ? { ...d, mer: { ...d.mer, nav: { ...d.mer.nav, plongee: false, maj: new Date().toISOString(), ...(sm ? { remontee: true } : {}) } } } : d;
          await enregistrerDonjon(base, x);
          await noterDonjon(base, t(sm ? 'questanilus.journalSurface' : 'mer.journalRemonte', { nom: d.nom }), 'lieu');
          onSortir(x);
        }}
      >
        {t(sm ? 'questanilus.surface' : 'mer.remonter')}
      </Bouton>
    </section>
  );
}
