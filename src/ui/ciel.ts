// 6.23 : le ciel vivant du QuestHorizon Engine, dessiné à chaque image par-dessus le fond peint.
// Le soleil et la lune respirent dans leur halo ; les nuages, peints une fois chacun (ombre, lumière,
// base plate, bord au point milieu), glissent lentement, du lointain au premier plan.
import { combienDe, hauteurNuage, planNuages, souffle, vitesseNuage, type PlanNuages, type Pouls } from '../domaine/ciel';
import { hasardAGraine, type Hasard } from '../domaine/hasard';
import { bordDeNeige, crete, melanger, type Rgb } from '../domaine/paysage';
import type { TypeMeteo } from '../domaine/meteo';

const css = (c: Rgb, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

// ---------------------------------------------------------------- le soleil et la lune

export interface AstreVivant {
  x: number;
  y: number;
  r: number;
  sorte: 'soleil' | 'lune';
  disque: Rgb;
  halo: Rgb;
  pouls: Pouls;
  /** Derrière un ciel couvert ou le brouillard : une lueur diffuse, sans disque. */
  voile: boolean;
  /** Le jour, le halo doit compter davantage pour se voir sur le bleu. */
  jour: boolean;
}

/** Le soleil ou la lune, à l'instant `t` : la couronne, la lueur qui respire, les rais, l'anneau, le disque. */
export function peindreAstre(ctx: CanvasRenderingContext2D, a: AstreVivant, t: number, calme: boolean, fil?: { ligne: Rgb }) {
  const k = calme ? 0.5 : souffle(a.pouls, t);
  const { x, y, r } = a;
  if (fil) {
    // En fil de fer : le cercle, et un second qui respire autour.
    ctx.strokeStyle = css(fil.ligne, a.voile ? 0.3 : 0.9);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.283);
    ctx.stroke();
    ctx.strokeStyle = css(fil.ligne, 0.15 + 0.3 * k);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r * (1.45 + 0.45 * k), 0, 6.283);
    ctx.stroke();
    if (a.sorte === 'soleil') {
      ctx.strokeStyle = css(fil.ligne, 0.5 + 0.4 * k);
      ctx.beginPath();
      for (let n = 0; n < 8; n++) {
        const ang = (n * Math.PI) / 4 + (calme ? 0 : t * 0.02);
        ctx.moveTo(x + Math.cos(ang) * r * (1.9 + 0.4 * k), y + Math.sin(ang) * r * (1.9 + 0.4 * k));
        ctx.lineTo(x + Math.cos(ang) * r * (2.4 + 0.6 * k), y + Math.sin(ang) * r * (2.4 + 0.6 * k));
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = css(fil.ligne, 0.9);
      ctx.beginPath();
      ctx.arc(x + r * 0.35, y - r * 0.1, r * 0.8, 0, 6.283);
      ctx.stroke();
    }
    return;
  }
  const rond = (r0: number, r1: number, stops: [number, number][], c: Rgb) => {
    const g = ctx.createRadialGradient(x, y, r0, x, y, r1);
    for (const [o, al] of stops) g.addColorStop(o, css(c, al));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r1, 0, 6.283);
    ctx.fill();
  };
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const fort = a.jour ? 1.25 : 1;
  if (a.voile) {
    // Le soleil (ou la lune) devine derrière le voile : une tache de lumière qui respire à peine.
    rond(0, r * (4.5 + 1.2 * k), [[0, (0.28 + 0.1 * k) * fort], [0.35, (0.12 + 0.05 * k) * fort], [1, 0]], a.halo);
    ctx.restore();
    return;
  }
  // La couronne : large et douce.
  rond(r * 0.8, r * (3.8 + 2 * k), [[0, (0.26 + 0.14 * k) * fort], [0.45, (0.08 + 0.05 * k) * fort], [1, 0]], a.halo);
  // La lueur : serrée, vive, celle du dé qui brille sur un critique.
  rond(r * 0.9, r * (1.55 + 0.95 * k), [[0, Math.min(1, (0.55 + 0.4 * k) * fort)], [1, 0]], a.halo);
  // Les rais : un soleil qui darde, ou une lune blafarde qui rayonne. Ils tournent à peine.
  if (a.pouls.rayons || a.pouls.blafarde) {
    const n = a.sorte === 'soleil' ? 14 : 10;
    const loin = r * (a.sorte === 'soleil' ? 5.5 + 1.8 * k : 4.6 + 1.4 * k);
    const g = ctx.createRadialGradient(x, y, r, x, y, loin);
    g.addColorStop(0, css(a.halo, (a.sorte === 'soleil' ? 0.16 : 0.2) + 0.1 * k));
    g.addColorStop(1, css(a.halo, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    const tour = (calme ? 0 : t * 0.012) + a.pouls.phase;
    for (let i = 0; i < n; i++) {
      const ang = tour + (i * Math.PI * 2) / n + Math.sin(i * 7.3) * 0.12;
      const large = 0.035 + 0.03 * Math.abs(Math.sin(i * 3.7));
      const long = loin * (0.7 + 0.3 * Math.abs(Math.sin(i * 5.1)));
      ctx.moveTo(x + Math.cos(ang - large) * r, y + Math.sin(ang - large) * r);
      ctx.lineTo(x + Math.cos(ang) * long, y + Math.sin(ang) * long);
      ctx.lineTo(x + Math.cos(ang + large) * r, y + Math.sin(ang + large) * r);
      ctx.closePath();
    }
    ctx.fill();
  }
  // L'anneau de la lune blafarde, loin autour d'elle.
  if (a.pouls.blafarde) rond(r * 4.6, r * 6.4, [[0, 0], [0.5, 0.12 + 0.06 * k], [1, 0]], a.halo);
  ctx.restore();
  // Le disque.
  if (a.sorte === 'soleil') {
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, css(melanger(a.disque, [255, 255, 250], 0.6)));
    g.addColorStop(1, css(a.disque));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.283);
    ctx.fill();
  } else {
    ctx.fillStyle = css(a.disque);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.283);
    ctx.fill();
    // Quelques mers sombres, et le bord un peu plus terne.
    ctx.fillStyle = 'rgba(150, 150, 160, 0.35)';
    for (const [dx, dy, rr] of [[-0.3, -0.2, 0.25], [0.25, 0.15, 0.2], [0.05, -0.35, 0.13]] as const) {
      ctx.beginPath();
      ctx.arc(x + dx * r, y + dy * r, rr * r, 0, 6.283);
      ctx.fill();
    }
    const bord = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
    bord.addColorStop(0, 'rgba(120, 120, 140, 0)');
    bord.addColorStop(1, 'rgba(120, 120, 140, 0.22)');
    ctx.fillStyle = bord;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 6.283);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- les nuages

/** Une bulle d'un nuage : un cercle, aplati verticalement par `ay`. */
type Bulle = [cx: number, cy: number, r: number];

interface Forme {
  bulles: Bulle[];
  /** La ligne de base (plate) ; au-dessous, rien. Absente : le nuage est arrondi partout. */
  base?: number;
  ay: number;
  largeur: number;
  hauteur: number;
  /** Le relief de chaque bourgeon (1 : cumulus bourgeonnant ; peu : une nappe lisse) et le flou des bords. */
  relief: number;
  flou: number;
  /** Les ondulations de la base (point milieu, entre −1 et 1). */
  ondes: number[];
}

/** Un cumulus : un dôme bourgeonnant dont le profil suit le point milieu, sur une base presque plate. */
function formeCumulus(h: Hasard, L: number, etire: number, tour = false): Forme {
  const H = (L * (tour ? 0.95 : 0.46)) / etire;
  const base = H * 0.9;
  const n = 16;
  const prof = crete(h, n, 0.58, 1);
  const max = Math.max(1e-6, ...prof.map(Math.abs));
  const haut = (u: number) => {
    const i = Math.min(n, Math.max(0, Math.round(u * n)));
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), tour ? 1.4 : 0.75);
    return H * 0.82 * env * (0.78 + 0.22 * (prof[i]! / max));
  };
  const bulles: Bulle[] = [];
  const nb = Math.round(9 + h() * 6);
  for (let k = 0; k < nb; k++) {
    const u = 0.07 + (0.86 * k) / (nb - 1) + (h() - 0.5) * 0.04;
    const hh = haut(u);
    const r = Math.max(H * 0.12, hh * (0.5 + h() * 0.12));
    bulles.push([u * L, base - hh + r, r]);
    // Des bourgeons sur le dessus, qui font rêver.
    if (hh > H * 0.3 && h() < 0.8) {
      const rr = r * (0.38 + h() * 0.22);
      bulles.push([u * L + (h() - 0.5) * r * 0.9, base - hh + rr * 0.9, rr]);
    }
  }
  if (tour) {
    // L'enclume de l'orage : un plateau large et aplati, au sommet.
    for (let k = 0; k < 7; k++) {
      const u = 0.1 + k * 0.13 + (h() - 0.5) * 0.05;
      bulles.push([u * L, H * 0.12, H * (0.1 + h() * 0.05)]);
    }
  }
  return { bulles, base, ay: 1, largeur: L, hauteur: H, relief: tour ? 0.75 : 0.6, flou: 1, ondes: bordDeNeige(h, 16, 0.6) };
}

/** Une nappe : un long banc bas et plat, fait de bulles aplaties. */
function formeNappe(h: Hasard, L: number): Forme {
  const H = L * 0.16;
  const n = 16;
  const prof = crete(h, n, 0.6, 1);
  const max = Math.max(1e-6, ...prof.map(Math.abs));
  const bulles: Bulle[] = [];
  const nb = Math.round(12 + h() * 8);
  for (let k = 0; k < nb; k++) {
    const u = 0.04 + (0.92 * k) / (nb - 1);
    const i = Math.round(u * n);
    const env = Math.pow(Math.sin(Math.PI * u), 0.4);
    const r = H * (0.42 + 0.22 * (prof[i]! / max)) * env + H * 0.12;
    bulles.push([u * L, H * 0.55 + (h() - 0.5) * H * 0.2, r]);
  }
  return { bulles, ay: 0.55, largeur: L, hauteur: H, relief: 0.18, flou: 2.2, ondes: [] };
}

interface Teintes {
  lumiere: Rgb;
  ombre: Rgb;
  /** Le dessous chauffé par un soleil bas (aube, couchant). */
  dessous?: Rgb;
  /** Le liseré d'argent des nuits de lune. */
  argent?: boolean;
}

const PAD = 4;

/** Peindre une forme une fois pour toutes : ombre, lumière par le haut, dessous, base plate, bords doux. */
function peindreForme(f: Forme, te: Teintes, dpr: number, fil?: Rgb): HTMLCanvasElement {
  const W = f.largeur + PAD * 2 + f.hauteur * 0.2;
  const H = f.hauteur * 1.1 + PAD * 2;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(W * dpr));
  c.height = Math.max(1, Math.ceil(H * dpr));
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
  const bulles = (decal = 0, retrait = 0, k = 1) => {
    ctx.beginPath();
    for (const [x, y, r] of f.bulles) {
      const rr = Math.max(0.5, r * k - retrait);
      ctx.moveTo(x + rr, y - decal * r);
      ctx.ellipse(x, y - decal * r, rr, rr * f.ay, 0, 0, 6.283);
    }
  };
  // La base : presque plate, mais jamais une règle (point milieu, de faible ampleur).
  const ondes = f.ondes;
  const couperBase = () => {
    if (f.base === undefined) return;
    const b = f.base;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.moveTo(-PAD, H);
    for (let i = 0; i < ondes.length; i++) ctx.lineTo(-PAD + ((W + PAD) * i) / (ondes.length - 1), b + ondes[i]! * f.hauteur * 0.035);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };
  if (fil) {
    // En fil de fer : le seul contour de l'ensemble, et la ligne de base.
    ctx.fillStyle = css(fil, 0.55);
    bulles();
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    bulles(0, 1.3);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    couperBase();
    if (f.base !== undefined) {
      const xs = f.bulles.map(([x, , r]) => [x - r, x + r]).flat();
      ctx.strokeStyle = css(fil, 0.55);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(Math.min(...xs) + f.hauteur * 0.15, f.base - 0.6);
      ctx.lineTo(Math.max(...xs) - f.hauteur * 0.15, f.base - 0.6);
      ctx.stroke();
    }
    return c;
  }
  // La silhouette, d'un ton entre lumière et ombre ; un dégradé du haut (clair) vers le bas.
  const fond = ctx.createLinearGradient(0, 0, 0, f.base ?? f.hauteur);
  fond.addColorStop(0, css(melanger(te.lumiere, te.ombre, 0.12)));
  fond.addColorStop(1, css(melanger(te.lumiere, te.ombre, 0.5)));
  ctx.fillStyle = fond;
  bulles();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-atop';
  // Chaque bourgeon a son volume : éclairé en haut, doucement ombré en bas, sans trait dur.
  // Les plus bas d'abord, pour que ceux du dessus les recouvrent.
  const ordre = [...f.bulles].sort((p, q) => q[1] - p[1]);
  for (const [x, y, r] of ordre) {
    const g = ctx.createRadialGradient(x - r * 0.12, y - r * 0.38 * f.ay, r * 0.05, x, y, r * 1.02);
    const k = f.relief;
    g.addColorStop(0, css(melanger(te.lumiere, [255, 255, 255], 0.3), 0.9 * k));
    g.addColorStop(0.6, css(te.lumiere, 0.6 * k));
    g.addColorStop(0.9, css(melanger(te.lumiere, te.ombre, 0.4), 0.25 * k));
    g.addColorStop(1, css(te.ombre, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * f.ay, 0, 0, 6.283);
    ctx.fill();
  }
  // Le dessous s'assombrit, ou prend le feu du soleil bas.
  const bas = ctx.createLinearGradient(0, 0, 0, f.base ?? f.hauteur);
  bas.addColorStop(0.4, css(te.ombre, 0));
  bas.addColorStop(1, css(te.dessous ?? te.ombre, te.dessous ? 0.7 : 0.5));
  ctx.fillStyle = bas;
  ctx.fillRect(-PAD, 0, W, H);
  if (te.argent) {
    // La lune posée sur le haut du nuage : un argent doux qui pâlit en descendant.
    const sommet = Math.min(...f.bulles.map(([, y, r]) => y - r * f.ay));
    const ar = ctx.createLinearGradient(0, sommet, 0, sommet + f.hauteur * 0.45);
    ar.addColorStop(0, 'rgba(200, 212, 240, 0.45)');
    ar.addColorStop(1, 'rgba(200, 212, 240, 0)');
    ctx.fillStyle = ar;
    ctx.fillRect(-PAD, 0, W, H);
  }
  ctx.globalCompositeOperation = 'source-over';
  couperBase();
  // Des bords doux : on repasse le tout dans un léger flou (quand la toile sait le faire).
  const d = document.createElement('canvas');
  d.width = c.width;
  d.height = c.height;
  const dc = d.getContext('2d')!;
  if ('filter' in dc) dc.filter = `blur(${f.flou * dpr}px)`;
  dc.drawImage(c, 0, 0);
  return d;
}

/** Un cirrus : quelques filaments très hauts, comme peignés par le vent. */
function peindreCirrus(h: Hasard, L: number, couleur: Rgb, dpr: number, fil?: Rgb): HTMLCanvasElement {
  const H = L * 0.14;
  const c = document.createElement('canvas');
  c.width = Math.ceil((L + PAD * 2) * dpr);
  c.height = Math.ceil((H + PAD * 2) * dpr);
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, PAD * dpr, PAD * dpr);
  ctx.lineCap = 'round';
  const n = 3 + Math.floor(h() * 4);
  for (let i = 0; i < n; i++) {
    const y0 = H * (0.2 + h() * 0.6);
    const x0 = L * h() * 0.25;
    const x1 = L * (0.7 + h() * 0.3);
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    const col = fil ?? couleur;
    const al = fil ? 0.35 : 0.3 + h() * 0.25;
    g.addColorStop(0, css(col, 0));
    g.addColorStop(0.3, css(col, al));
    g.addColorStop(1, css(col, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = fil ? 1 : 1 + h() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + (x1 - x0) * 0.35, y0 - H * (h() * 0.5), x0 + (x1 - x0) * 0.65, y0 + H * (h() * 0.4), x1, y0 - H * 0.15 * h());
    ctx.stroke();
  }
  if (fil) return c;
  const d = document.createElement('canvas');
  d.width = c.width;
  d.height = c.height;
  const dc = d.getContext('2d')!;
  if ('filter' in dc) dc.filter = `blur(${0.8 * dpr}px)`;
  dc.drawImage(c, 0, 0);
  return d;
}

export interface NuageVivant {
  image: HTMLCanvasElement;
  x: number;
  y: number;
  l: number;
  h: number;
  v: number;
  alpha: number;
  profondeur: number;
  /** La taille de l'image, en pixels CSS. */
  iw: number;
  ih: number;
}

export interface CielDuJour {
  graine: number;
  meteo?: TypeMeteo;
  /** La lumière du jour (0,18 la nuit, 1 en plein jour) et le voile gris des jours couverts. */
  lumiere: number;
  voile: number;
  cielBas: Rgb;
  /** Le soleil bas (aube ou couchant) et sa teinte ; la lune levée. */
  soleilBas?: Rgb;
  lune: boolean;
  orage: boolean;
}

/** Les teintes des nuages du moment : plein jour, aube et couchant, nuit de lune, ciel gris. */
function teintes(c: CielDuJour, profondeur: number): Teintes {
  const nuit = c.lumiere < 0.45;
  let lumiere: Rgb = nuit ? melanger([150, 160, 192], [34, 36, 52], (0.45 - c.lumiere) / 0.27) : [255, 255, 255];
  let ombre: Rgb = nuit ? [30, 33, 48] : melanger([166, 176, 198], c.cielBas, 0.3);
  let dessous: Rgb | undefined;
  if (c.soleilBas && !nuit) {
    lumiere = melanger(lumiere, c.soleilBas, 0.35);
    ombre = melanger(ombre, [148, 104, 132], 0.35);
    dessous = melanger(c.soleilBas, [255, 120, 90], 0.3);
  }
  if (c.voile) {
    const gris = (v: number) => Math.round(v * (0.3 + 0.7 * c.lumiere) * (c.orage ? 0.62 : 1));
    lumiere = melanger(lumiere, [gris(232), gris(234), gris(240)], Math.min(1, c.voile * 1.3));
    ombre = melanger(ombre, [gris(120), gris(124), gris(136)], Math.min(1, c.voile * 1.4));
    dessous = c.soleilBas && !c.orage ? melanger(dessous ?? ombre, ombre, 0.6) : undefined;
  }
  // Le lointain se fond dans le ciel bas.
  const fond = (1 - profondeur) * 0.35;
  return {
    lumiere: melanger(lumiere, c.cielBas, fond),
    ombre: melanger(ombre, c.cielBas, fond),
    ...(dessous ? { dessous } : {}),
    ...(nuit && c.lune && !c.voile ? { argent: true } : {}),
  };
}

/** Les nuages du jour : tirés de la graine, peints une fois, rangés du lointain au premier plan. */
export function creerNuages(c: CielDuJour, W: number, horizon: number, dpr: number, fil?: Rgb): NuageVivant[] {
  const h = hasardAGraine((c.graine ^ 0xc10d) >>> 0);
  const plan: PlanNuages = planNuages(c.meteo);
  const out: NuageVivant[] = [];
  const ajouter = (image: HTMLCanvasElement, l: number, hh: number, y: number, profondeur: number, alpha: number) => {
    out.push({ image, x: h() * (W + l) - l, y, l, h: hh, v: vitesseNuage(plan, profondeur) * (0.85 + h() * 0.3), alpha, profondeur, iw: image.width / dpr, ih: image.height / dpr });
  };
  for (let i = 0; i < combienDe(plan.cirrus, W); i++) {
    const d = 0.1 + h() * 0.3;
    const L = W * (0.22 + h() * 0.25);
    const img = peindreCirrus(h, L, teintes(c, d).lumiere, dpr, fil);
    ajouter(img, L, L * 0.14, horizon * (0.04 + h() * 0.26), d, 0.9);
  }
  for (let i = 0; i < combienDe(plan.nappes, W); i++) {
    const d = h();
    const L = W * (0.3 + 0.4 * d) * (0.8 + h() * 0.4);
    const f = formeNappe(h, L);
    const y = (plan.bas ? horizon * (0.72 + h() * 0.26) : horizon * hauteurNuage(d, h())) - f.hauteur * 0.5;
    ajouter(peindreForme(f, teintes(c, d), dpr, fil), f.largeur, f.hauteur, y, d, (plan.bas ? 0.5 : 0.7) + 0.25 * d);
  }
  for (let i = 0; i < combienDe(plan.tours, W); i++) {
    const d = 0.4 + h() * 0.6;
    const L = W * (0.16 + 0.12 * d);
    const f = formeCumulus(h, L, 1, true);
    ajouter(peindreForme(f, teintes(c, d), dpr, fil), f.largeur, f.hauteur, horizon * (0.78 - 0.1 * d) - f.hauteur, d, 0.92);
  }
  for (let i = 0; i < combienDe(plan.cumulus, W); i++) {
    const d = h();
    const L = W * (0.08 + 0.15 * d) * plan.etires * (0.8 + h() * 0.45);
    const f = formeCumulus(h, L, plan.etires);
    // Au loin, bas sur l'horizon ; au premier plan, haut dans le ciel : répartis sur toute sa hauteur.
    const y = horizon * hauteurNuage(d, h()) - f.hauteur * 0.6;
    ajouter(peindreForme(f, teintes(c, d), dpr, fil), f.largeur, f.hauteur, y, d, 0.84 + 0.14 * d);
  }
  return out.sort((a, b) => a.profondeur - b.profondeur);
}

/** Faire glisser les nuages (`dt` en secondes) et les peindre, du lointain au premier plan. */
export function peindreNuages(ctx: CanvasRenderingContext2D, ns: NuageVivant[], dt: number, W: number) {
  for (const n of ns) {
    n.x += n.v * dt;
    // Sorti à droite, il revient de la gauche, un peu plus tard.
    if (n.x > W + PAD) n.x = -n.iw - n.l * 0.3 * ((n.y * 7) % 1);
    ctx.globalAlpha = n.alpha;
    ctx.drawImage(n.image, n.x - PAD, n.y - PAD, n.iw, n.ih);
  }
  ctx.globalAlpha = 1;
}
