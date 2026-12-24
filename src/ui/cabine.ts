// 6.68 : la cabine de la Questaberge, pendant les 9 secondes de la rentrée dans l'atmosphère. On est tout
// près du tableau de bord : les cadrans de laiton (altitude, vitesse, horizon, chaleur de la coque, flux des
// réacteurs), leurs aiguilles qui tremblent, et la verrière à meneaux, où passent le feu de la rentrée, les
// nuages, puis le sol du monde qui monte.
import { DUREE_CABINE } from '../domaine/voyageSpatial';

type Rgb = [number, number, number];
const css = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
const borne = (x: number) => Math.min(1, Math.max(0, x));
const lisse = (x: number) => {
  const t = borne(x);
  return t * t * (3 - 2 * t);
};

/** Ce que l'on voit du monde à travers la verrière. */
export interface VueMonde {
  ciel: Rgb;
  brume: Rgb;
  sol: Rgb;
  sol2: Rgb;
}

/** Les libellés des cadrans, dans la langue de l'app. */
export interface Libelles {
  alt: string;
  vit: string;
  horizon: string;
  chaleur: string;
  flux: string;
}

interface Nuage {
  x: number;
  y: number;
  r: number;
  v: number;
}

/** Un hasard qui se répète (les nuages, les tremblements). */
function graine(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const r0 = graine(4242);
const NUAGES: Nuage[] = Array.from({ length: 22 }, () => ({ x: r0() * 1.4 - 0.2, y: r0() * 1.6, r: 0.08 + r0() * 0.22, v: 0.5 + r0() * 0.8 }));
const RIVETS = 9;

/** Un tremblement doux, fait de quelques sinus. */
const secousse = (u: number, k: number) => Math.sin(u * 37.1 + k) * 0.5 + Math.sin(u * 23.3 + k * 2.1) * 0.3 + Math.sin(u * 61.7 + k * 0.7) * 0.2;

/** Les valeurs des instruments, de 0 à 1, à l'instant u (0 à 9 s). */
export function instruments(u: number) {
  const x = borne(u / DUREE_CABINE);
  const feu = Math.exp(-u / 2.4);
  return {
    /** L'altitude : elle fond. */
    alt: 0.96 - 0.6 * x,
    /** La vitesse : elle chute avec le freinage de l'air. */
    vit: 0.88 - 0.42 * lisse(x * 1.2) + secousse(u, 1) * 0.015 * feu,
    /** La chaleur de la coque : elle monte en flèche, puis retombe. */
    chaleur: 0.25 + 0.7 * lisse(u / 2.2) - 0.32 * lisse((u - 3.5) / 5),
    /** Le flux des réacteurs, qui respire. */
    flux: 0.6 + 0.12 * Math.sin(u * 2.3) + 0.05 * secousse(u, 4),
    /** L'assiette : roulis et tangage, qui se calment. */
    roulis: (0.16 * Math.sin(u * 1.1) + 0.05 * secousse(u, 7)) * (0.4 + 0.6 * feu),
    tangage: -0.18 + 0.12 * x + 0.03 * secousse(u, 9),
    /** Le feu de la rentrée, sur la verrière. */
    feu,
  };
}

/**
 * Peint la cabine à l'instant u (0 à 9 s), dans un contexte en pixels CSS de W × H.
 */
export function peindreCabine(ctx: CanvasRenderingContext2D, W: number, H: number, u: number, monde: VueMonde, libelles: Libelles) {
  const v = instruments(u);
  const s = Math.min(W, H * 0.78);
  // On est tout près ; on s'approche encore, doucement, et tout tremble au plus fort de la rentrée.
  const amp = s * 0.006 * (0.25 + v.feu * 1.4);
  const zoom = 1.04 + 0.05 * lisse(u / DUREE_CABINE);
  ctx.save();
  ctx.fillStyle = '#07060a';
  ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2 + secousse(u, 0) * amp, H * 0.6 + secousse(u, 3) * amp);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H * 0.6);

  const basVerriere = H * 0.6;
  dehors(ctx, W, basVerriere, u, v, monde);
  verriere(ctx, W, basVerriere, s, v);
  tableau(ctx, W, H, basVerriere, s, u, v, monde, libelles);
  ctx.restore();

  // Le noir des bords : on est dans une cabine.
  const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

// ------------------------------------------------------------------ dehors

function dehors(ctx: CanvasRenderingContext2D, W: number, Hv: number, u: number, v: ReturnType<typeof instruments>, m: VueMonde) {
  const x = borne(u / DUREE_CABINE);
  // Le ciel : du noir de l'espace vers la brume du monde, qui gagne à mesure qu'on descend.
  const ciel = ctx.createLinearGradient(0, 0, 0, Hv);
  ciel.addColorStop(0, css(mix([4, 5, 14], m.ciel, x * 0.9)));
  ciel.addColorStop(0.65, css(mix([20, 16, 30], m.brume, 0.35 + x * 0.6)));
  ciel.addColorStop(1, css(m.brume));
  ctx.fillStyle = ciel;
  ctx.fillRect(0, 0, W, Hv);

  // Le monde : un horizon courbe qui monte et s'aplatit, penché comme l'assiette.
  ctx.save();
  ctx.translate(W / 2, Hv * 0.5);
  ctx.rotate(-v.roulis * 0.8);
  const hy = Hv * (0.42 - 0.5 * lisse(x) + v.tangage * 0.6);
  const R = W * (1.2 + 6 * x);
  const sol = ctx.createLinearGradient(0, hy, 0, hy + Hv);
  sol.addColorStop(0, css(mix(m.sol, m.brume, 0.55)));
  sol.addColorStop(0.3, css(m.sol));
  sol.addColorStop(1, css(m.sol2));
  ctx.fillStyle = sol;
  ctx.beginPath();
  ctx.arc(0, hy + R, R, 0, Math.PI * 2);
  ctx.fill();
  // La brume au ras de l'horizon.
  const lis = ctx.createLinearGradient(0, hy - Hv * 0.08, 0, hy + Hv * 0.1);
  lis.addColorStop(0, css(m.brume, 0));
  lis.addColorStop(0.5, css(m.brume, 0.85));
  lis.addColorStop(1, css(m.brume, 0));
  ctx.fillStyle = lis;
  ctx.fillRect(-W, hy - Hv * 0.08, W * 2, Hv * 0.18);
  ctx.restore();

  // Les nuages qu'on traverse : ils montent, grossissent, s'effacent.
  for (const n of NUAGES) {
    const y = (((n.y - u * 0.16 * n.v) % 1.6) + 1.6) % 1.6 - 0.3;
    const grand = 1 + (1.3 - y) * 0.9;
    const a = 0.22 * lisse((u - 0.8) / 2) * borne(1 - Math.abs(y - 0.6));
    if (a <= 0.01) continue;
    const cx = (n.x - 0.5) * W * grand + W / 2, cy = y * Hv;
    const r = n.r * W * grand;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Le feu de la rentrée : un bouclier de plasma sous la proue, des traînées qui filent vers le haut.
  if (v.feu > 0.02) {
    const f = v.feu * (0.85 + 0.15 * Math.sin(u * 31));
    const g = ctx.createRadialGradient(W / 2, Hv * 1.15, 0, W / 2, Hv * 1.15, Hv * 1.1);
    g.addColorStop(0, `rgba(255,250,230,${0.95 * f})`);
    g.addColorStop(0.25, `rgba(255,190,90,${0.75 * f})`);
    g.addColorStop(0.6, `rgba(255,96,30,${0.35 * f})`);
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, Hv);
    ctx.lineCap = 'round';
    const r = graine(Math.floor(u * 24));
    for (let k = 0; k < 26; k++) {
      const a = r() * Math.PI - Math.PI;
      const d0 = Hv * (0.25 + r() * 0.3);
      const d1 = d0 + Hv * (0.15 + r() * 0.35);
      ctx.strokeStyle = `rgba(255,${180 + r() * 60},${110 + r() * 80},${0.35 * f})`;
      ctx.lineWidth = 1 + r() * 2.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * d0, Hv * 1.15 + Math.sin(a) * d0);
      ctx.lineTo(W / 2 + Math.cos(a) * d1, Hv * 1.15 + Math.sin(a) * d1);
      ctx.stroke();
    }
  }
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ------------------------------------------------------------------ la verrière

/** Les trois vitres : la grande au milieu, deux plus étroites, de biais. */
function vitres(W: number, Hv: number): [number, number][][] {
  const m = W * 0.035;
  const haut = Hv * 0.09;
  const c0 = W * 0.27, c1 = W * 0.73;
  return [
    [[m, haut + Hv * 0.12], [c0 - m * 0.5, haut], [c0 - m * 0.5, Hv - m * 0.6], [m, Hv - m * 0.6]],
    [[c0 + m * 0.5, haut], [c1 - m * 0.5, haut], [c1 - m * 0.5, Hv - m * 0.6], [c0 + m * 0.5, Hv - m * 0.6]],
    [[c1 + m * 0.5, haut], [W - m, haut + Hv * 0.12], [W - m, Hv - m * 0.6], [c1 + m * 0.5, Hv - m * 0.6]],
  ];
}

function trace(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.moveTo(pts[0]![0], pts[0]![1]);
  for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
}

function verriere(ctx: CanvasRenderingContext2D, W: number, Hv: number, s: number, v: ReturnType<typeof instruments>) {
  const vs = vitres(W, Hv);
  // Les reflets sur le verre : deux longues bandes pâles, et l'ambre des cadrans en bas.
  ctx.save();
  ctx.beginPath();
  for (const p of vs) trace(ctx, p);
  ctx.clip();
  const refl = ctx.createLinearGradient(0, 0, W, Hv);
  refl.addColorStop(0.18, 'rgba(255,255,255,0)');
  refl.addColorStop(0.24, 'rgba(255,255,255,0.07)');
  refl.addColorStop(0.3, 'rgba(255,255,255,0)');
  refl.addColorStop(0.58, 'rgba(255,255,255,0)');
  refl.addColorStop(0.62, 'rgba(255,255,255,0.045)');
  refl.addColorStop(0.67, 'rgba(255,255,255,0)');
  ctx.fillStyle = refl;
  ctx.fillRect(0, 0, W, Hv);
  const ambre = ctx.createLinearGradient(0, Hv * 0.7, 0, Hv);
  ambre.addColorStop(0, 'rgba(255,170,80,0)');
  ambre.addColorStop(1, `rgba(255,170,80,${0.1 + v.feu * 0.05})`);
  ctx.fillStyle = ambre;
  ctx.fillRect(0, Hv * 0.7, W, Hv * 0.3);
  ctx.restore();

  // Le cadre : du bronze sombre, partout sauf dans les vitres.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-W * 0.1, -Hv * 0.2, W * 1.2, Hv * 1.2);
  for (const p of vs) trace(ctx, p);
  const bronze = ctx.createLinearGradient(0, 0, 0, Hv);
  bronze.addColorStop(0, '#120c09');
  bronze.addColorStop(0.5, '#2a1c13');
  bronze.addColorStop(1, '#3b281a');
  ctx.fillStyle = bronze;
  ctx.fill('evenodd');
  ctx.restore();
  // Le liseré de cuivre au bord des vitres, éclairé par le feu de la rentrée.
  for (const p of vs) {
    ctx.beginPath();
    trace(ctx, p);
    ctx.lineWidth = s * 0.012;
    ctx.strokeStyle = `rgba(${200 + v.feu * 55},${130 + v.feu * 60},${70 + v.feu * 40},0.85)`;
    ctx.stroke();
    ctx.lineWidth = s * 0.004;
    ctx.strokeStyle = 'rgba(255,220,170,0.35)';
    ctx.stroke();
    // Les rivets, le long des montants.
    for (let k = 0; k < p.length; k++) {
      const a = p[k]!, b = p[(k + 1) % p.length]!;
      if (Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1])) continue;
      for (let i = 1; i < RIVETS; i++) {
        const x = a[0] + ((b[0] - a[0]) * i) / RIVETS + (k === 1 ? s * 0.016 : -s * 0.016) * (a[0] < W / 2 ? 1 : -1);
        const y = a[1] + ((b[1] - a[1]) * i) / RIVETS;
        rivet(ctx, x, y, s * 0.006);
      }
    }
  }
}

function rivet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r);
  g.addColorStop(0, '#f2c98f');
  g.addColorStop(0.5, '#9a6436');
  g.addColorStop(1, '#3a2414');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ------------------------------------------------------------------ le tableau de bord

function tableau(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  y0: number,
  s: number,
  u: number,
  v: ReturnType<typeof instruments>,
  m: VueMonde,
  l: Libelles,
) {
  // La casquette de cuir au-dessus des cadrans, courbe, avec sa couture.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-W * 0.1, y0 + s * 0.05);
  ctx.quadraticCurveTo(W / 2, y0 - s * 0.07, W * 1.1, y0 + s * 0.05);
  ctx.lineTo(W * 1.1, H * 1.1);
  ctx.lineTo(-W * 0.1, H * 1.1);
  ctx.closePath();
  const bois = ctx.createLinearGradient(0, y0, 0, H);
  bois.addColorStop(0, '#2b1b14');
  bois.addColorStop(0.05, '#1a110d');
  bois.addColorStop(0.5, '#120c0a');
  bois.addColorStop(1, '#070506');
  ctx.fillStyle = bois;
  ctx.fill();
  ctx.setLineDash([s * 0.012, s * 0.01]);
  ctx.strokeStyle = 'rgba(214,150,86,0.55)';
  ctx.lineWidth = s * 0.0035;
  ctx.beginPath();
  ctx.moveTo(-W * 0.1, y0 + s * 0.075);
  ctx.quadraticCurveTo(W / 2, y0 - s * 0.045, W * 1.1, y0 + s * 0.075);
  ctx.stroke();
  ctx.setLineDash([]);
  // Le liseré de cuivre sous la casquette.
  ctx.strokeStyle = 'rgba(200,128,64,0.8)';
  ctx.lineWidth = s * 0.006;
  ctx.beginPath();
  ctx.moveTo(-W * 0.1, y0 + s * 0.05);
  ctx.quadraticCurveTo(W / 2, y0 - s * 0.07, W * 1.1, y0 + s * 0.05);
  ctx.stroke();
  ctx.restore();

  const cy = y0 + s * 0.2;
  const R = s * 0.135;
  // L'horizon au centre, l'altitude et la vitesse de part et d'autre, plus bas la chaleur et le flux.
  horizonArtificiel(ctx, W / 2, cy, R * 1.18, s, v, m, l.horizon);
  cadran(ctx, W / 2 - s * 0.34, cy + s * 0.025, R, s, l.alt, v.alt, 10, 'double');
  cadran(ctx, W / 2 + s * 0.34, cy + s * 0.025, R, s, l.vit, v.vit, 8, 'simple');
  cadran(ctx, W / 2 - s * 0.19, cy + s * 0.29, R * 0.72, s, l.chaleur, v.chaleur, 5, 'chaleur');
  cadran(ctx, W / 2 + s * 0.19, cy + s * 0.29, R * 0.72, s, l.flux, v.flux, 5, 'simple');
  // Les voyants : vert qui veille, ambre qui bat, rouge tant que la coque brûle.
  const voyants: [string, number][] = [
    ['#58e07a', 1],
    ['#ffb347', Math.sin(u * 5) > 0 ? 1 : 0.25],
    ['#ff5a3c', v.chaleur > 0.7 ? (Math.sin(u * 9) > -0.2 ? 1 : 0.2) : 0.15],
    ['#58e07a', 0.9],
    ['#7cc8ff', 0.5 + 0.5 * Math.sin(u * 1.7)],
  ];
  voyants.forEach(([c, a], k) => {
    const x = W / 2 + (k - 2) * s * 0.075;
    const y = cy + s * 0.5;
    ctx.fillStyle = '#0b0807';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.019, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a30';
    ctx.lineWidth = s * 0.004;
    ctx.stroke();
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.04);
    g.addColorStop(0, c);
    g.addColorStop(0.35, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

function lunette(ctx: CanvasRenderingContext2D, x: number, y: number, R: number) {
  // La lunette de laiton : un anneau qui accroche la lumière en haut à gauche.
  const g = ctx.createLinearGradient(x - R, y - R, x + R, y + R);
  g.addColorStop(0, '#f6d396');
  g.addColorStop(0.35, '#b07a3e');
  g.addColorStop(0.7, '#5c3a1c');
  g.addColorStop(1, '#c89458');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, R * 1.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a120c';
  ctx.beginPath();
  ctx.arc(x, y, R * 1.02, 0, Math.PI * 2);
  ctx.fill();
}

function vitreDeCadran(ctx: CanvasRenderingContext2D, x: number, y: number, R: number) {
  // Le reflet du verre bombé.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  const g = ctx.createLinearGradient(x - R, y - R, x + R * 0.2, y + R * 0.2);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.03)');
  g.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x - R * 0.25, y - R * 0.3, R * 0.9, R * 0.55, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // L'ambre du rétroéclairage, sur le bord.
  const a = ctx.createRadialGradient(x, y, R * 0.6, x, y, R);
  a.addColorStop(0, 'rgba(255,170,80,0)');
  a.addColorStop(1, 'rgba(255,170,80,0.16)');
  ctx.fillStyle = a;
  ctx.fillRect(x - R, y - R, R * 2, R * 2);
  ctx.restore();
}

function aiguille(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, long: number, large: number, couleur: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // L'ombre portée sur le cadran.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.moveTo(-large + 2, 2 + long * 0.18);
  ctx.lineTo(2, 2 - long);
  ctx.lineTo(large + 2, 2 + long * 0.18);
  ctx.fill();
  ctx.fillStyle = couleur;
  ctx.beginPath();
  ctx.moveTo(-large, long * 0.18);
  ctx.lineTo(0, -long);
  ctx.lineTo(large, long * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#d9a45e';
  ctx.beginPath();
  ctx.arc(x, y, large * 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function cadran(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, s: number, nom: string, val: number, graduations: number, sorte: 'double' | 'simple' | 'chaleur') {
  lunette(ctx, x, y, R);
  const face = ctx.createRadialGradient(x, y - R * 0.3, R * 0.1, x, y, R);
  face.addColorStop(0, '#241b16');
  face.addColorStop(1, '#0c0907');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fill();
  const debut = sorte === 'double' ? -Math.PI : -Math.PI * 1.25;
  const course = sorte === 'double' ? Math.PI * 2 : Math.PI * 1.5;
  // La zone rouge de la chaleur.
  if (sorte === 'chaleur') {
    ctx.strokeStyle = 'rgba(220,60,40,0.85)';
    ctx.lineWidth = R * 0.1;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.8, debut + course * 0.75 - Math.PI / 2, debut + course - Math.PI / 2);
    ctx.stroke();
  }
  const n = graduations * 5;
  for (let k = 0; k <= n; k++) {
    if (sorte === 'double' && k === n) break;
    const a = debut + (course * k) / n;
    const grand = k % 5 === 0;
    const r1 = R * 0.9, r2 = R * (grand ? 0.72 : 0.8);
    ctx.strokeStyle = grand ? '#f1e2c2' : 'rgba(241,226,194,0.6)';
    ctx.lineWidth = grand ? s * 0.005 : s * 0.0025;
    ctx.beginPath();
    ctx.moveTo(x + Math.sin(a) * r1, y - Math.cos(a) * r1);
    ctx.lineTo(x + Math.sin(a) * r2, y - Math.cos(a) * r2);
    ctx.stroke();
    if (grand && R > s * 0.11) {
      ctx.fillStyle = '#f1e2c2';
      ctx.font = `600 ${Math.round(R * 0.15)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(k / 5), x + Math.sin(a) * R * 0.56, y - Math.cos(a) * R * 0.56);
    }
  }
  ctx.fillStyle = 'rgba(241,226,194,0.75)';
  ctx.font = `600 ${Math.round(R * (R > s * 0.11 ? 0.13 : 0.17))}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nom, x, y + R * (sorte === 'double' ? 0.3 : 0.45));
  if (sorte === 'double') {
    // Deux aiguilles : la petite fait un tour, la grande en fait dix.
    aiguille(ctx, x, y, debut + Math.PI + course * val, R * 0.5, R * 0.06, '#e8d3a8');
    aiguille(ctx, x, y, debut + Math.PI + course * ((val * 10) % 1), R * 0.82, R * 0.035, '#ff7a3c');
  } else {
    aiguille(ctx, x, y, debut + Math.PI + course * borne(val), R * 0.8, R * 0.045, '#ff7a3c');
  }
  vitreDeCadran(ctx, x, y, R);
}

function horizonArtificiel(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, s: number, v: ReturnType<typeof instruments>, m: VueMonde, nom: string) {
  lunette(ctx, x, y, R);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(v.roulis);
  const dy = v.tangage * R * 2.2;
  const haut = ctx.createLinearGradient(0, -R, 0, dy);
  haut.addColorStop(0, css(mix(m.ciel, [10, 14, 30], 0.4)));
  haut.addColorStop(1, css(mix(m.brume, [30, 40, 70], 0.3)));
  ctx.fillStyle = haut;
  ctx.fillRect(-R * 1.5, -R * 2, R * 3, R * 2 + dy);
  const bas = ctx.createLinearGradient(0, dy, 0, R);
  bas.addColorStop(0, css(mix(m.sol, [60, 40, 20], 0.3)));
  bas.addColorStop(1, css(mix(m.sol2, [20, 12, 8], 0.5)));
  ctx.fillStyle = bas;
  ctx.fillRect(-R * 1.5, dy, R * 3, R * 2.5);
  ctx.strokeStyle = '#f1e2c2';
  ctx.lineWidth = s * 0.004;
  ctx.beginPath();
  ctx.moveTo(-R * 1.5, dy);
  ctx.lineTo(R * 1.5, dy);
  ctx.stroke();
  // L'échelle de tangage.
  ctx.lineWidth = s * 0.0025;
  for (const k of [-2, -1, 1, 2]) {
    const l = R * (k % 2 ? 0.22 : 0.4);
    ctx.beginPath();
    ctx.moveTo(-l, dy - k * R * 0.22);
    ctx.lineTo(l, dy - k * R * 0.22);
    ctx.stroke();
  }
  ctx.restore();
  // La maquette fixe : deux ailes orange et un point.
  ctx.strokeStyle = '#ff9a3c';
  ctx.lineWidth = s * 0.008;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - R * 0.55, y);
  ctx.lineTo(x - R * 0.18, y);
  ctx.lineTo(x - R * 0.1, y + R * 0.08);
  ctx.moveTo(x + R * 0.55, y);
  ctx.lineTo(x + R * 0.18, y);
  ctx.lineTo(x + R * 0.1, y + R * 0.08);
  ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.arc(x, y, s * 0.006, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(241,226,194,0.75)';
  ctx.font = `600 ${Math.round(R * 0.11)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText(nom, x, y + R * 0.78);
  vitreDeCadran(ctx, x, y, R);
}
