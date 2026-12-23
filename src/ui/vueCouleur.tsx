// 6.58 : la vue en couleurs des donjons (une option des Réglages ; le fil de fer reste par défaut).
// La même géométrie que le fil de fer (les rectangles de profondeur), mais des surfaces pleines, peintes du fond
// vers soi : les murs de pierre appareillée, les dalles et la voûte sous terre, l'herbe et le ciel dehors, les
// haies feuillues, les arbres et les rochers, l'eau qui scintille, les rues, trottoirs et façades de la ville.
// La lumière : la torche qui vacille sous terre (le noir au-delà), la brume et l'heure du jour dehors.
import { useEffect, useRef } from 'preact/hooks';
import { bloqueVue, caseEn, dehorsEn, devant, indice, NOMS_CAPS, relative, type Case, type Donjon } from '../domaine/donjon';
import { eauGelee } from '../domaine/intemperies';
import type { MeteoDonjon } from '../domaine/reglages';
import { GRILLE, homographie as homographie12, type Point } from '../domaine/setsMurs';
import { t } from '../i18n';
import { Intemperies } from './intemperies';
import { cielA } from './nature';

const W = 320;
const ECHELLES = [1, 0.56, 0.33, 0.21, 0.14, 0.095];
const PROFONDEUR = ECHELLES.length - 1;
type Rect = { l: number; t: number; r: number; b: number };
const rect = (k: number): Rect => {
  const i = (W / 2) * (1 - ECHELLES[Math.min(k, PROFONDEUR)]!);
  return { l: i, t: i, r: W - i, b: W - i };
};
/** La perspective d'un quadrilatère, en coordonnées de 0 à 1 (celle des sets va de 0 à 12). */
const homographie = (q: [Point, Point, Point, Point]) => {
  const f = homographie12(q);
  return (u: number, v: number) => f(u * GRILLE, v * GRILLE);
};
const HAIE = 0.45;
const HAIE_BASSE = 0.26;
const arbreMort = (i: number) => ((i * 2654435761) >>> 0) % 100 < 26;
/** Un petit hasard fixe par case (pour que chaque pierre, chaque fenêtre garde sa place). */
const graine = (i: number, k = 0) => (((i * 2654435761 + k * 40503) >>> 0) % 1000) / 1000;
const traverseeVerticale = (d: Donjon, x: number, y: number) => caseEn(d, x, y - 1) !== 'Z' && caseEn(d, x, y + 1) !== 'Z';

type Rgb = [number, number, number];
const mel = (a: Rgb, b: Rgb, f: number): Rgb => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const css = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

/** Les matières. */
const PIERRE: Rgb = [128, 116, 104];
const PIERRE_DEHORS: Rgb = [138, 136, 118];
const JOINT: Rgb = [70, 62, 56];
const DALLE: Rgb = [92, 84, 78];
const VOUTE: Rgb = [58, 52, 50];
const HERBE: Rgb = [86, 140, 64];
const HERBE_MARAIS: Rgb = [92, 112, 70];
const FEUILLE: Rgb = [48, 112, 52];
const EAU: Rgb = [40, 96, 150];
const EAU_MARAIS: Rgb = [58, 92, 84];
const GLACE: Rgb = [196, 224, 236];
const NEIGE: Rgb = [236, 242, 246];
const TROTTOIR: Rgb = [168, 164, 156];
const ASPHALTE: Rgb = [62, 64, 70];
const FACADES: Rgb[] = [[196, 150, 96], [170, 88, 70], [214, 200, 168], [120, 136, 150], [150, 170, 140]];

interface Ambiance {
  dehors: boolean;
  /** Ce que la brume (dehors) ou le noir (sous terre) mange au loin. */
  fond: Rgb;
  nuit: number;
  neige: boolean;
  gel: boolean;
  marais: boolean;
  temps: number;
}

/** La lumière d'une surface à la profondeur k : la torche sous terre, la brume dehors. */
function eclaire(c: Rgb, k: number, a: Ambiance, ombre = 1): Rgb {
  const v: Rgb = [c[0] * ombre, c[1] * ombre, c[2] * ombre];
  if (a.dehors) {
    const f = Math.min(0.85, (k / (PROFONDEUR + 0.5)) * (a.marais ? 0.95 : 0.7));
    return mel(mel(v, [12, 16, 34], a.nuit * 0.6), a.fond, f);
  }
  // La torche : chaude au près, qui vacille un peu, et le noir au-delà de sa portée.
  const vac = 1 + Math.sin(a.temps * 7.3) * 0.025 + Math.sin(a.temps * 13.1) * 0.015;
  const l = Math.max(0.06, Math.pow(Math.max(0, 1 - k / (PROFONDEUR + 0.3)), 1.35)) * vac;
  return [Math.min(255, v[0] * l * 1.08 + 6 * l), Math.min(255, v[1] * l * 0.98), Math.min(255, v[2] * l * 0.85)];
}

function quad(ctx: CanvasRenderingContext2D, q: Point[], fill: string | CanvasGradient) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(q[0]![0], q[0]![1]);
  for (let i = 1; i < q.length; i++) ctx.lineTo(q[i]![0], q[i]![1]);
  ctx.closePath();
  ctx.fill();
}

function trait(ctx: CanvasRenderingContext2D, f: (u: number, v: number) => Point, u1: number, v1: number, u2: number, v2: number) {
  const [x1, y1] = f(u1, v1);
  const [x2, y2] = f(u2, v2);
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

/** Une paroi de pierre appareillée, en perspective : les assises et les joints décalés, quelques pierres teintées. */
function murPierre(ctx: CanvasRenderingContext2D, q: [Point, Point, Point, Point], base: Rgb, k: number, a: Ambiance, ombre: number, gi: number, rangs = 7) {
  quad(ctx, q, css(eclaire(base, k, a, ombre)));
  const f = homographie(q);
  // Quelques pierres plus claires ou plus sombres.
  for (let r = 0; r < rangs; r++)
    for (let b = 0; b < 4; b++) {
      const g = graine(gi, r * 7 + b);
      if (g < 0.55) continue;
      const u0 = (b + (r % 2) * 0.5) / 3.5;
      const u1 = Math.min(1, u0 + 1 / 3.5);
      if (u0 >= 1) continue;
      const teinte = g > 0.8 ? mel(base, [180, 168, 150], 0.35) : mel(base, [60, 56, 52], 0.35);
      quad(ctx, [f(u0, r / rangs), f(u1, r / rangs), f(u1, (r + 1) / rangs), f(u0, (r + 1) / rangs)], css(eclaire(teinte, k, a, ombre)));
    }
  ctx.strokeStyle = css(eclaire(JOINT, k, a, ombre), 0.85);
  ctx.lineWidth = Math.max(0.5, 1.6 - k * 0.25);
  ctx.beginPath();
  for (let r = 1; r < rangs; r++) trait(ctx, f, 0, r / rangs, 1, r / rangs);
  for (let r = 0; r < rangs; r++) for (let b = 0; b < 4; b++) {
    const u = (b + (r % 2) * 0.5) / 3.5;
    if (u > 0 && u < 1) trait(ctx, f, u, r / rangs, u, (r + 1) / rangs);
  }
  ctx.stroke();
  // La mousse au pied des ruines du dehors.
  if (a.dehors) {
    const g = ctx.createLinearGradient(0, f(0, 0.7)[1], 0, f(0, 1)[1]);
    g.addColorStop(0, 'rgba(70,110,50,0)');
    g.addColorStop(1, css(eclaire([70, 110, 50], k, a, ombre), 0.6));
    quad(ctx, [f(0, 0.7), f(1, 0.7), f(1, 1), f(0, 1)], g);
  }
}

/** Une haie : un bloc feuillu, ses touffes plus claires, son sommet arrondi. */
function haie(ctx: CanvasRenderingContext2D, q: [Point, Point, Point, Point], k: number, a: Ambiance, ombre: number, gi: number, base = FEUILLE) {
  quad(ctx, q, css(eclaire(base, k, a, ombre)));
  const f = homographie(q);
  const n = Math.max(6, 22 - k * 4);
  for (let j = 0; j < n; j++) {
    const u = graine(gi, j);
    const v = graine(gi, j + 50);
    const [x, y] = f(u, v);
    const [x2] = f(Math.min(1, u + 0.08), v);
    const r = Math.max(0.8, Math.abs(x2 - x) * 0.6);
    ctx.fillStyle = css(eclaire(mel(base, j % 3 ? [90, 160, 70] : [24, 70, 30], 0.45), k, a, ombre));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Les roseaux du marais : une touffe jaune-vert, ses tiges dressées, quelques massettes brunes. */
function roseaux(ctx: CanvasRenderingContext2D, q: [Point, Point, Point, Point], k: number, a: Ambiance, ombre: number, gi: number) {
  const base: Rgb = [118, 136, 68];
  quad(ctx, q, css(eclaire(mel(base, [60, 80, 40], 0.4), k, a, ombre)));
  const f = homographie(q);
  ctx.lineWidth = Math.max(0.6, 1.4 - k * 0.25);
  const n = Math.max(8, 26 - k * 4);
  for (let j = 0; j < n; j++) {
    const u = graine(gi, j);
    const haut = 0.05 + graine(gi, j + 70) * 0.25;
    ctx.strokeStyle = css(eclaire(mel(base, j % 2 ? [170, 180, 90] : [70, 96, 44], 0.5), k, a, ombre));
    ctx.beginPath();
    const [x1, y1] = f(u, 1);
    const [x2, y2] = f(u + (graine(gi, j + 9) - 0.5) * 0.08, haut);
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (j % 5 === 0) {
      const [x3] = f(u + 0.02, haut);
      ctx.fillStyle = css(eclaire([96, 62, 34], k, a, ombre));
      ctx.fillRect(x2 - Math.max(0.6, Math.abs(x3 - x2)) / 2, y2, Math.max(0.8, Math.abs(x3 - x2)), Math.max(1.5, Math.abs(x3 - x2) * 3));
    }
  }
}

/** Une façade de ville : ses fenêtres (certaines allumées le soir), sa corniche, et sa porte pour un bâtiment ouvert. */
function facade(ctx: CanvasRenderingContext2D, q: [Point, Point, Point, Point], k: number, a: Ambiance, ombre: number, gi: number, porte: boolean) {
  const base = FACADES[Math.floor(graine(gi) * FACADES.length)]!;
  quad(ctx, q, css(eclaire(base, k, a, ombre)));
  const f = homographie(q);
  // La corniche.
  quad(ctx, [f(0, 0), f(1, 0), f(1, 0.06), f(0, 0.06)], css(eclaire(mel(base, [255, 255, 255], 0.3), k, a, ombre)));
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) {
      if (porte && r === 3 && c === 1) continue;
      const u0 = 0.12 + c * 0.29;
      const v0 = 0.12 + r * 0.21;
      const allumee = graine(gi, r * 3 + c + 9) < 0.25 + a.nuit * 0.4;
      const vitre: Rgb = allumee && a.nuit > 0.3 ? [250, 210, 120] : [90, 120, 150];
      quad(ctx, [f(u0, v0), f(u0 + 0.18, v0), f(u0 + 0.18, v0 + 0.13), f(u0, v0 + 0.13)], css(allumee && a.nuit > 0.3 ? vitre : eclaire(vitre, k, a, ombre)));
    }
  if (porte) {
    quad(ctx, [f(0.36, 0.7), f(0.64, 0.7), f(0.64, 1), f(0.36, 1)], css(eclaire([96, 60, 36], k, a, ombre)));
    quad(ctx, [f(0.3, 0.66), f(0.7, 0.66), f(0.7, 0.71), f(0.3, 0.71)], css(eclaire([170, 50, 50], k, a, ombre)));
  }
}

/** Le sol d'une case, selon ce qu'elle est. */
function sol(ctx: CanvasRenderingContext2D, d: Donjon, c: Case, p: { x: number; y: number }, q: [Point, Point, Point, Point], k: number, a: Ambiance) {
  const gi = indice(d, p.x, p.y);
  const f = homographie(q);
  const dehors = dehorsEn(d, p.x, p.y) || c === 'A' || c === 'R';
  if (c === 'W') {
    const base = a.gel ? GLACE : a.marais ? EAU_MARAIS : EAU;
    quad(ctx, q, css(eclaire(base, k, a)));
    if (!a.gel) {
      // Les rides qui passent, et un reflet du ciel.
      ctx.strokeStyle = css(eclaire([190, 225, 245], k, a), 0.55);
      ctx.lineWidth = Math.max(0.5, 1.2 - k * 0.2);
      ctx.beginPath();
      for (let j = 0; j < 4; j++) {
        const v = (j + 0.5) / 4 + Math.sin(a.temps * 1.4 + j * 1.7 + gi) * 0.06;
        const u = 0.15 + ((j * 0.37 + a.temps * 0.05 + graine(gi, j)) % 0.5);
        trait(ctx, f, u, v, u + 0.3, v);
      }
      ctx.stroke();
    } else {
      ctx.strokeStyle = css(eclaire([120, 190, 210], k, a), 0.7);
      ctx.beginPath();
      trait(ctx, f, 0.1, 0.2, 0.7, 0.9);
      trait(ctx, f, 0.5, 0.1, 0.9, 0.5);
      ctx.stroke();
    }
    return;
  }
  if (c === 'V' || c === 'U' || c === 'G') {
    quad(ctx, q, css(eclaire(TROTTOIR, k, a)));
    ctx.strokeStyle = css(eclaire([130, 126, 118], k, a), 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let j = 1; j < 3; j++) {
      trait(ctx, f, j / 3, 0, j / 3, 1);
      trait(ctx, f, 0, j / 3, 1, j / 3);
    }
    ctx.stroke();
    if (c !== 'V') quad(ctx, [f(0.2, 0.35), f(0.8, 0.35), f(0.8, 0.65), f(0.2, 0.65)], css(eclaire([232, 196, 60], k, a)));
    return;
  }
  if (c === 'Z' || c === 'X') {
    quad(ctx, q, css(eclaire(ASPHALTE, k, a)));
    if (c === 'X') {
      const long = traverseeVerticale(d, p.x, p.y) === (d.cap % 2 === 0);
      for (let j = 0; j < 4; j++) {
        const s0 = 0.08 + j * 0.24;
        const pts = long ? [f(s0, 0), f(s0 + 0.13, 0), f(s0 + 0.13, 1), f(s0, 1)] : [f(0, s0), f(1, s0), f(1, s0 + 0.13), f(0, s0 + 0.13)];
        quad(ctx, pts, css(eclaire([236, 236, 230], k, a)));
      }
    } else {
      ctx.strokeStyle = css(eclaire([230, 210, 120], k, a), 0.8);
      ctx.lineWidth = Math.max(0.6, 1.6 - k * 0.3);
      ctx.beginPath();
      trait(ctx, f, 0.5, 0.15, 0.5, 0.45);
      trait(ctx, f, 0.5, 0.6, 0.5, 0.9);
      ctx.stroke();
    }
    return;
  }
  if (dehors) {
    const base = a.neige ? NEIGE : a.marais ? HERBE_MARAIS : HERBE;
    quad(ctx, q, css(eclaire(base, k, a)));
    // Les touffes d'herbe (ou les traces dans la neige).
    ctx.fillStyle = css(eclaire(a.neige ? [210, 220, 228] : mel(base, [40, 90, 30], 0.5), k, a));
    const n = Math.max(4, 16 - k * 3);
    for (let j = 0; j < n; j++) {
      const [x, y] = f(graine(gi, j), graine(gi, j + 30));
      const [x2] = f(graine(gi, j) + 0.05, graine(gi, j + 30));
      const h = Math.max(0.6, Math.abs(x2 - x));
      ctx.fillRect(x, y - h, Math.max(0.6, h * 0.35), h);
    }
  } else {
    // Les dalles de pierre, en perspective.
    quad(ctx, q, css(eclaire(DALLE, k, a)));
    for (let j = 0; j < 4; j++) {
      const g = graine(gi, j + 3);
      if (g < 0.5) continue;
      const u = (j % 2) / 2;
      const v = Math.floor(j / 2) / 2;
      quad(ctx, [f(u, v), f(u + 0.5, v), f(u + 0.5, v + 0.5), f(u, v + 0.5)], css(eclaire(mel(DALLE, g > 0.75 ? [130, 120, 110] : [60, 56, 54], 0.4), k, a)));
    }
    ctx.strokeStyle = css(eclaire(JOINT, k, a), 0.9);
    ctx.lineWidth = Math.max(0.5, 1.4 - k * 0.25);
    ctx.beginPath();
    trait(ctx, f, 0.5, 0, 0.5, 1);
    trait(ctx, f, 0, 0.5, 1, 0.5);
    trait(ctx, f, 0, 0, 1, 0);
    ctx.stroke();
  }
  // Ce qui est posé sur le sol.
  const vu = (i: number) => d.reperes?.includes(i);
  const fait = d.faits.includes(gi);
  if (c === 'S' || c === 'K') {
    // Une descente : un trou sombre, ses marches.
    quad(ctx, [f(0.18, 0.25), f(0.82, 0.25), f(0.82, 0.85), f(0.18, 0.85)], css([12, 10, 10]));
    ctx.strokeStyle = css(eclaire(c === 'K' ? [90, 80, 60] : PIERRE, k, a), 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let j = 1; j < 5; j++) trait(ctx, f, 0.2, 0.25 + j * 0.12, 0.8, 0.25 + j * 0.12);
    ctx.stroke();
  } else if (c === 'T' && vu(gi)) {
    quad(ctx, [f(0.25, 0.3), f(0.75, 0.3), f(0.75, 0.8), f(0.25, 0.8)], css(eclaire([150, 40, 30], k, a)));
  } else if (c === 'D') {
    quad(ctx, [f(0.3, 0.3), f(0.7, 0.3), f(0.7, 0.8), f(0.3, 0.8)], css(eclaire([200, 170, 90], k, a), 0.25));
  } else if (c === 'C') {
    // Le coffre : une caisse de bois cerclée de fer (ouverte s'il a été pillé).
    const [x0, y0] = f(0.28, 0.62);
    const [x1] = f(0.72, 0.62);
    const w = x1 - x0;
    const h = w * 0.55;
    ctx.fillStyle = css(eclaire([120, 76, 40], k, a));
    ctx.fillRect(x0, y0 - h, w, h);
    ctx.fillStyle = css(eclaire(fait ? [60, 40, 24] : [150, 98, 50], k, a));
    ctx.fillRect(x0, y0 - h * (fait ? 1.35 : 1.15), w, h * 0.35);
    ctx.fillStyle = css(eclaire([200, 170, 80], k, a));
    ctx.fillRect(x0 + w * 0.45, y0 - h * 0.85, w * 0.1, h * 0.25);
  } else if (c === 'E') {
    const [xb, yb] = f(0.5, 0.5);
    const [x2] = f(0.62, 0.5);
    const w = Math.abs(x2 - xb);
    ctx.strokeStyle = css(eclaire([150, 110, 60], k, a));
    ctx.lineWidth = Math.max(1, w * 0.15);
    ctx.beginPath();
    ctx.moveTo(xb - w, yb);
    ctx.lineTo(xb - w, yb - w * 7);
    ctx.moveTo(xb + w, yb);
    ctx.lineTo(xb + w, yb - w * 7);
    for (let j = 1; j < 7; j++) {
      ctx.moveTo(xb - w, yb - w * j);
      ctx.lineTo(xb + w, yb - w * j);
    }
    ctx.stroke();
  }
}

/** Un arbre (vivant, ou mort dans le marais et çà et là) ou un rocher, debout au milieu de sa case. */
function objet(ctx: CanvasRenderingContext2D, c: Case, cx: number, solY: number, larg: number, k: number, a: Ambiance, gi: number) {
  if (c === 'R') {
    ctx.fillStyle = css(eclaire([120, 116, 110], k, a));
    ctx.beginPath();
    ctx.ellipse(cx, solY - larg * 0.18, larg * 0.32, larg * 0.22, 0, Math.PI, 0);
    ctx.lineTo(cx + larg * 0.32, solY);
    ctx.lineTo(cx - larg * 0.32, solY);
    ctx.fill();
    ctx.fillStyle = css(eclaire([160, 156, 148], k, a));
    ctx.beginPath();
    ctx.ellipse(cx - larg * 0.08, solY - larg * 0.28, larg * 0.12, larg * 0.07, -0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const mort = arbreMort(gi) || a.marais;
  const haut = larg * (1.6 + graine(gi) * 0.5);
  ctx.fillStyle = css(eclaire([92, 66, 44], k, a));
  ctx.fillRect(cx - larg * 0.05, solY - haut * 0.55, larg * 0.1, haut * 0.55);
  if (mort && (arbreMort(gi) || graine(gi, 5) < 0.5)) {
    // Un arbre mort : des branches nues, tordues.
    ctx.strokeStyle = css(eclaire([84, 70, 58], k, a));
    ctx.lineWidth = Math.max(0.8, larg * 0.035);
    ctx.beginPath();
    for (let j = 0; j < 5; j++) {
      const y = solY - haut * (0.45 + j * 0.1);
      const s = j % 2 ? 1 : -1;
      ctx.moveTo(cx, y);
      ctx.lineTo(cx + s * larg * (0.18 + graine(gi, j) * 0.15), y - larg * 0.2);
    }
    ctx.moveTo(cx, solY - haut * 0.55);
    ctx.lineTo(cx + larg * 0.03, solY - haut);
    ctx.stroke();
    return;
  }
  // Un feuillage en boules, l'ombre dessous, la lumière dessus.
  const touffes: [number, number, number][] = [[0, -0.78, 0.36], [-0.22, -0.62, 0.28], [0.22, -0.6, 0.28], [0, -0.52, 0.3], [-0.1, -0.92, 0.24], [0.14, -0.88, 0.22]];
  for (const [dx, dy, r] of touffes) {
    ctx.fillStyle = css(eclaire(mel(FEUILLE, [20, 60, 26], 0.4), k, a));
    ctx.beginPath();
    ctx.arc(cx + dx * larg, solY + dy * haut, r * larg, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [dx, dy, r] of touffes.slice(0, 4)) {
    ctx.fillStyle = css(eclaire(mel(FEUILLE, [120, 180, 80], 0.3), k, a));
    ctx.beginPath();
    ctx.arc(cx + dx * larg - r * larg * 0.25, solY + dy * haut - r * larg * 0.25, r * larg * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Le ciel du dehors : l'heure du téléphone, assombri par la météo, des nuages qui passent, des étoiles la nuit. */
function ciel(ctx: CanvasRenderingContext2D, a: Ambiance, meteo: MeteoDonjon | undefined, cap: number) {
  const h = new Date();
  const c = cielA(h.getHours() + h.getMinutes() / 60);
  const gris = meteo === 'pluie' || meteo === 'orage' ? 0.55 : meteo === 'brouillard' ? 0.7 : meteo === 'neige' ? 0.45 : 0;
  const haut = mel(c.haut, [110, 114, 120], gris);
  const bas = mel(c.bas, [170, 172, 176], gris);
  const g = ctx.createLinearGradient(0, 0, 0, W / 2);
  g.addColorStop(0, css(haut));
  g.addColorStop(1, css(bas));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, W / 2 + 1);
  if (c.nuit > 0.4)
    for (let j = 0; j < 40; j++) {
      ctx.fillStyle = `rgba(255,255,255,${0.4 + graine(j, 2) * 0.6})`;
      ctx.fillRect(((graine(j) * W * 4 - cap * W) % W + W) % W, graine(j, 1) * W * 0.42, 1, 1);
    }
  else
    for (let j = 0; j < 5; j++) {
      const x = ((graine(j, 3) * W * 4 - cap * W + a.temps * (2 + j)) % (W + 80) + W + 80) % (W + 80) - 40;
      const y = 18 + graine(j, 4) * 70;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + gris * 0.3})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + graine(j, 5) * 20, 7 + graine(j, 6) * 4, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 14, y - 5, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
}

/** Dessiner la vue entière, du fond vers soi. */
export function peindre(ctx: CanvasRenderingContext2D, d: Donjon, meteo: MeteoDonjon | undefined, temps: number) {
  const ici = devant(d, 0, 0);
  const dehorsIci = dehorsEn(d, ici.x, ici.y) || 'WHARJBQ'.includes(relative(d, 0, 0));
  const h = new Date();
  const c = cielA(h.getHours() + h.getMinutes() / 60);
  // Le marais : beaucoup d'eau, pas de pierre (la forêt n'a que quelques mares).
  const plan = d.cases.slice(0, d.largeur * d.hauteur);
  const compte = (c: string) => plan.split(c).length - 1;
  const marais = compte('W') > plan.length * 0.1 && compte('#') < plan.length * 0.05;
  const a: Ambiance = {
    dehors: dehorsIci,
    fond: dehorsIci ? mel(mel(c.bas, [170, 172, 176], meteo === 'brouillard' ? 0.8 : meteo ? 0.4 : 0), [120, 140, 120], marais ? 0.35 : 0) : [0, 0, 0],
    nuit: dehorsIci ? c.nuit : 0,
    neige: meteo === 'neige',
    gel: eauGelee(meteo),
    marais,
    temps,
  };
  // Le fond : le ciel et l'horizon dehors ; le noir sous terre.
  if (dehorsIci) {
    ciel(ctx, a, meteo, d.cap);
    ctx.fillStyle = css(a.fond);
    ctx.fillRect(0, W / 2, W, W / 2);
  } else {
    ctx.fillStyle = '#050404';
    ctx.fillRect(0, 0, W, W);
  }
  const loin = Math.min(PROFONDEUR, d.portee ?? PROFONDEUR);
  for (let k = loin - 1; k >= 0; k--) {
    const ra = rect(k);
    const rb = rect(k + 1);
    const wa = ra.r - ra.l;
    const wb = rb.r - rb.l;
    const lat = Math.min(6, Math.ceil(W / 2 / wa + 0.5));
    const ordre: number[] = [];
    for (let i = lat; i >= 1; i--) ordre.push(-i, i);
    ordre.push(0);
    for (const i of ordre) {
      const cas = relative(d, k, i);
      const p = devant(d, k, i);
      const gi = indice(d, p.x, p.y);
      const x0 = W / 2 + (i - 0.5) * wa;
      const x1 = W / 2 + (i + 0.5) * wa;
      const f0 = W / 2 + (i - 0.5) * wb;
      const f1 = W / 2 + (i + 0.5) * wb;
      if (x1 < -2 || x0 > W + 2) continue;
      const mur = bloqueVue(cas);
      if (!mur || cas === 'H' || cas === 'J') {
        // Le sol, et la voûte au-dessus d'une case sous terre.
        if (!mur) sol(ctx, d, cas, p, [[f0, rb.b], [f1, rb.b], [x1, ra.b], [x0, ra.b]], k, a);
        else quad(ctx, [[f0, rb.b], [f1, rb.b], [x1, ra.b], [x0, ra.b]], css(eclaire(a.marais ? HERBE_MARAIS : HERBE, k, a)));
        // La voûte, seulement quand on est soi-même sous terre (vue du dehors, une ruine n'a pas de toit).
        const sousTerre = !a.dehors && !mur && !dehorsEn(d, p.x, p.y) && !'WARJ'.includes(cas);
        if (sousTerre) {
          quad(ctx, [[x0, ra.t], [x1, ra.t], [f1, rb.t], [f0, rb.t]], css(eclaire(VOUTE, k, a)));
          // Les poutres de la voûte.
          ctx.strokeStyle = css(eclaire([40, 34, 30], k, a));
          ctx.lineWidth = Math.max(0.6, 2 - k * 0.35);
          ctx.beginPath();
          ctx.moveTo(f0, rb.t);
          ctx.lineTo(f1, rb.t);
          ctx.stroke();
        }
      }
      if (mur) {
        const frac = cas === 'H' ? HAIE : cas === 'J' ? HAIE_BASSE : 1;
        const ya = ra.b - (ra.b - ra.t) * frac;
        const yb = rb.b - (rb.b - rb.t) * frac;
        const face: [Point, Point, Point, Point] = [[x0, ya], [x1, ya], [x1, ra.b], [x0, ra.b]];
        // Le côté qui regarde vers le milieu, plus sombre ; puis la face.
        const cote: [Point, Point, Point, Point] | undefined = i < 0 ? [[x1, ya], [f1, yb], [f1, rb.b], [x1, ra.b]] : i > 0 ? [[f0, yb], [x0, ya], [x0, ra.b], [f0, rb.b]] : undefined;
        const peint = (q: [Point, Point, Point, Point], ombre: number) => {
          if (cas === 'H' && a.marais) roseaux(ctx, q, k, a, ombre, gi);
          else if (cas === 'H' || cas === 'J') haie(ctx, q, k, a, ombre, gi, cas === 'J' ? mel(FEUILLE, [80, 130, 60], 0.3) : FEUILLE);
          else if (cas === 'B' || cas === 'Q') facade(ctx, q, k, a, ombre, gi, cas === 'Q' && ombre === 1);
          else murPierre(ctx, q, a.dehors ? PIERRE_DEHORS : PIERRE, k, a, ombre, gi);
        };
        if (cote) peint(cote, 0.68);
        // Le dessus d'une haie, vu d'en haut.
        if (frac < 1) quad(ctx, [[x0, ya], [x1, ya], [f1, yb], [f0, yb]], css(eclaire(mel(FEUILLE, [110, 170, 80], 0.35), k + 0.5, a)));
        peint(face, 1);
        if (cas === 'L') {
          // Un mur libre : un médaillon de pierre claire.
          const cx = (x0 + x1) / 2;
          const cy = (ya + ra.b) / 2;
          const s = (x1 - x0) * 0.16;
          quad(ctx, [[cx, cy - s * 1.4], [cx + s, cy], [cx, cy + s * 1.4], [cx - s, cy]], css(eclaire([196, 180, 150], k, a)));
        }
      } else if ((cas === 'A' || cas === 'R') && k >= 1) {
        const m = { l: (ra.l + rb.l) / 2, r: (ra.r + rb.r) / 2, b: (ra.b + rb.b) / 2 };
        const larg = m.r - m.l;
        objet(ctx, cas, W / 2 + i * larg, m.b, larg, k, a, gi);
      }
    }
  }
  // Sous terre, le halo de la torche ; dehors la nuit, une légère obscurité.
  if (!dehorsIci) {
    const g = ctx.createRadialGradient(W / 2, W * 0.62, W * 0.1, W / 2, W * 0.55, W * 0.75);
    g.addColorStop(0, 'rgba(255,170,80,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
  }
}

export function VueCouleur({ d, alerte, meteo, ciel: cielOuvert, son }: { d: Donjon; alerte?: boolean; meteo?: MeteoDonjon; ciel?: boolean; son?: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const etat = useRef({ d, meteo });
  etat.current = { d, meteo };
  useEffect(() => {
    const c = toile.current?.getContext('2d');
    if (!c) return;
    let id = 0;
    let avant = 0;
    const boucle = (ms: number) => {
      id = requestAnimationFrame(boucle);
      // L'eau ride et la torche vacille : quinze images par seconde suffisent.
      if (ms - avant < 66 || document.hidden) return;
      avant = ms;
      c.setTransform(2, 0, 0, 2, 0, 0);
      peindre(c, etat.current.d, etat.current.meteo, ms / 1000);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div class="vue-fildefer vue-couleur-cadre">
      <canvas ref={toile} class={alerte ? 'vue-couleur alerte' : 'vue-couleur'} width={W * 2} height={W * 2} role="img" aria-label={t('donjon.vueAria', { cap: NOMS_CAPS[d.cap]! })} />
      {meteo && cielOuvert && <Intemperies meteo={meteo} son={!!son} />}
    </div>
  );
}
