// 6.7 : l'état du voyage, en tête de la quête. Un paysage né du terrain, du climat, de la saison et de
// l'heure : le ciel et ses astres d'HorizonEngine, les crêtes fractales en couches (ou en fil de fer),
// les arbres, les bâtisses du lieu, l'eau, le feu du camp. Vivant et léger : nuages, oiseaux, étoiles
// qui scintillent, la météo de la 6.5 en petit. Un toucher l'ouvre en grand, pour contempler.
import { useEffect, useRef, useState } from 'preact/hooks';
import { hasardAGraine, type Hasard } from '../domaine/hasard';
import { METEOS_DONJON, type MeteoDonjon } from '../domaine/intemperies';
import type { EtatJeu } from '../domaine/jeu';
import { nomTypeLieu, type Lieu } from '../domaine/lieux';
import { nomType } from '../domaine/meteo';
import {
  astre,
  couches,
  couleursCiel,
  densiteEtoiles,
  lumiere,
  melanger,
  sceneDuVoyage,
  sonsDuPaysage,
  volumeSelonVue,
  teinteSoleil,
  type Arbre,
  type Couche,
  type Rgb,
  type Scene,
  type SonPaysage,
  crete,
  bordDeNeige,
  neigeSurArbres,
} from '../domaine/paysage';
import type { StylePaysage } from '../domaine/reglages';
import { NOMS_MOMENTS } from '../domaine/types';
import { momentDeLHeure, nomTerrain } from '../domaine/voyage';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { ResumeQuete } from './ecrans';
import { Ico } from './icones';
import { ambiance, contexte, Intemperies } from './intemperies';
import { useReglages } from './reglages';

const css = (c: Rgb, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

/** Les couleurs du phosphore (vert ou orange), lues dans la feuille de style comme pour le Donjon. */
function phosphore(): { ligne: Rgb; noir: Rgb } {
  const lire = (nom: string, defaut: Rgb): Rgb => {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
      const m = /^#?([0-9a-f]{6})$/i.exec(v);
      if (m) return [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) as Rgb;
    } catch {
      /* rien */
    }
    return defaut;
  };
  return { ligne: lire('--ph', [70, 240, 106]), noir: lire('--ph-noir', [4, 10, 5]) };
}

/** Ce que l'animation doit savoir du décor peint une fois pour toutes. */
interface Repere {
  horizon: number;
  astre?: { x: number; y: number; r: number; sorte: 'soleil' | 'lune' };
  eau?: { haut: number; bas: number };
  feu?: { x: number; y: number; s: number };
  /** Les lumières des fenêtres, la nuit. */
  fenetres: { x: number; y: number; s: number }[];
}

interface Geo {
  W: number;
  H: number;
  /** La hauteur du paysage : le bandeau entier, ou, en grand, un bas de page en 2:1 sous un ciel immense. */
  L: number;
  Y: (f: number) => number;
}

const geo = (W: number, H: number): Geo => {
  // En grand, le paysage prend plus de place, et le ciel garde le reste.
  const L = H > W * 0.6 ? Math.min(H * 0.55, W * 0.85) : Math.min(H, W / 2);
  return { W, H, L, Y: (f) => H - (1 - f) * L };
};

/** La crête en un point (interpolée entre deux segments). */
function hauteurEn(c: Couche, x: number, W: number): number {
  const n = c.y.length - 1;
  const u = Math.max(0, Math.min(n, (x / W) * n));
  const i = Math.min(n - 1, Math.floor(u));
  return c.y[i]! + (c.y[i + 1]! - c.y[i]!) * (u - i);
}

function cheminCrete(ctx: CanvasRenderingContext2D, c: Couche, g: Geo) {
  const n = c.y.length - 1;
  ctx.beginPath();
  ctx.moveTo(0, g.H);
  for (let i = 0; i <= n; i++) ctx.lineTo((i / n) * g.W, g.Y(c.y[i]!));
  ctx.lineTo(g.W, g.H);
  ctx.closePath();
}

// ---------------------------------------------------------------- les silhouettes

type Trace = { plein: boolean; couleur: string; trait: string };

const NEIGE = 'rgba(235, 242, 248, 0.85)';

/** Une ligne douce par les points donnés (des courbes passant par les milieux), à la suite du tracé en cours. */
function lisser(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.lineTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[i + 1]!;
    ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  const fin = pts.at(-1)!;
  ctx.lineTo(fin[0], fin[1]);
}

/**
 * 6.22 : une bande de neige en travers d'un arbre, de `gauche` à `droite` : son bord du bas (et son bord du
 * haut, sauf `plat`) suit une courbe au point milieu, d'une frange donnée. L'arbre la découpe (clip).
 */
function bandeDeNeige(ctx: CanvasRenderingContext2D, gauche: number, droite: number, haut: number, bas: number, frange: number, hl: Hasard, plat = false) {
  const n = 16;
  const b = bordDeNeige(hl, n, 0.66);
  const t = plat ? undefined : bordDeNeige(hl, n, 0.6);
  const x = (i: number) => gauche + ((droite - gauche) * i) / n;
  ctx.beginPath();
  ctx.moveTo(x(0), haut);
  lisser(ctx, b.map((_, i) => [x(i), haut + (t ? t[i]! * frange * 0.5 : 0)]));
  lisser(ctx, b.map((_, i) => [x(n - i), bas + b[n - i]! * frange] as [number, number]));
  ctx.closePath();
  ctx.fill();
}

/**
 * 6.22 : la neige posée sur une branche nue : une bande fine sur son dessus, d'épaisseur inégale
 * (point milieu), qui s'amincit vers la pointe.
 */
function neigeSurBranche(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, ep: number, hl: Hasard) {
  // La neige commence au-dessus de l'axe de la branche : la moitié de son trait.
  const demi = ctx.lineWidth / 2;
  const n = 8;
  const b = bordDeNeige(hl, n, 0.55);
  const lg = Math.hypot(bx - ax, by - ay) || 1;
  // La normale tournée vers le ciel.
  let nx = (by - ay) / lg;
  let ny = -(bx - ax) / lg;
  if (ny > 0) (nx = -nx), (ny = -ny);
  const pt = (i: number) => [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n] as const;
  ctx.beginPath();
  const [x0, y0] = pt(0);
  ctx.moveTo(x0, y0);
  const dessus: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const w = demi + ep * (0.35 + 0.65 * (0.5 + 0.5 * b[i]!)) * Math.sqrt(Math.max(0, 1 - u)) * Math.min(1, 0.4 + u * 3);
    const [px, py] = pt(i);
    dessus.push([px + nx * w, py + ny * w]);
  }
  lisser(ctx, dessus);
  // Le dessous de la neige épouse le dessus de la branche (son axe) : la branche reste sombre en dessous.
  for (let i = n; i >= 0; i--) {
    const [px, py] = pt(i);
    ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function arbre(ctx: CanvasRenderingContext2D, sorte: Arbre, x: number, y: number, s: number, f: Trace, neige: number) {
  ctx.fillStyle = f.couleur;
  ctx.strokeStyle = f.trait;
  ctx.lineWidth = Math.max(1, s * 0.06);
  const finir = () => (f.plein ? ctx.fill() : ctx.stroke());
  switch (sorte) {
    case 'conifere': {
      const silhouette = () => {
        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s * 0.28, y - s * 0.45);
        ctx.lineTo(x + s * 0.18, y - s * 0.45);
        ctx.lineTo(x + s * 0.34, y);
        ctx.lineTo(x - s * 0.34, y);
        ctx.lineTo(x - s * 0.18, y - s * 0.45);
        ctx.lineTo(x - s * 0.28, y - s * 0.45);
        ctx.closePath();
      };
      silhouette();
      finir();
      if (neige > 0 && f.plein) {
        // 6.22 : la neige, découpée par l'arbre ; son bord du bas suit le point milieu, jamais une règle.
        const hl = hasardAGraine(Math.round(x * 7919 + y * 104729 + s * 31));
        const ep = (k: number) => s * (0.035 + hl() * 0.05) * (0.7 + neige * 0.5) * k;
        ctx.save();
        silhouette();
        ctx.clip();
        ctx.fillStyle = NEIGE;
        // La pointe : un capuchon, plus profond quand il a beaucoup neigé.
        bandeDeNeige(ctx, x - s * 0.4, x + s * 0.4, y - s * 1.05, y - s + s * (0.14 + 0.14 * neige + hl() * 0.06), s * 0.045, hl, true);
        // Une bande posée sur des branches, plus ou moins large, et pas toujours d'un bord à l'autre.
        const bande = (yBas: number, k: number) => {
          const g = x - s * (0.4 - hl() * 0.22);
          const d = x + s * (0.4 - hl() * 0.22);
          bandeDeNeige(ctx, g, d, yBas - ep(k), yBas, s * 0.022, hl);
        };
        if (neige >= 0.6) bande(y - s * 0.45 + s * 0.015, 0.9); // sur les branches basses de l'étage du haut
        if (neige >= 0.9) {
          bande(y - s * (0.24 + hl() * 0.06), 0.6);
          bande(y + s * 0.01, 0.8); // au pied
        }
        ctx.restore();
      }
      break;
    }
    case 'feuillu': {
      ctx.fillRect(x - s * 0.04, y - s * 0.45, s * 0.08, s * 0.45);
      ctx.beginPath();
      ctx.moveTo(x + s * 0.3, y - s * 0.62);
      ctx.arc(x, y - s * 0.62, s * 0.3, 0, 6.283);
      if (f.plein) {
        ctx.moveTo(x + s * 0.04, y - s * 0.5);
        ctx.arc(x - s * 0.18, y - s * 0.5, s * 0.22, 0, 6.283);
        ctx.moveTo(x + s * 0.4, y - s * 0.5);
        ctx.arc(x + s * 0.18, y - s * 0.5, s * 0.22, 0, 6.283);
      }
      finir();
      break;
    }
    case 'palmier': {
      ctx.lineWidth = Math.max(1, s * 0.07);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + s * 0.2, y - s * 0.5, x + s * 0.1, y - s);
      ctx.stroke();
      for (const a of [-2.6, -2, -1.1, -0.5]) {
        ctx.beginPath();
        ctx.moveTo(x + s * 0.1, y - s);
        ctx.quadraticCurveTo(x + s * 0.1 + Math.cos(a) * s * 0.3, y - s - s * 0.15, x + s * 0.1 + Math.cos(a) * s * 0.45, y - s + Math.abs(Math.sin(a)) * s * 0.05 + s * 0.15);
        ctx.stroke();
      }
      break;
    }
    case 'mort': {
      ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - s * 0.8);
      ctx.moveTo(x, y - s * 0.45);
      ctx.lineTo(x - s * 0.25, y - s * 0.75);
      ctx.moveTo(x, y - s * 0.6);
      ctx.lineTo(x + s * 0.22, y - s * 0.9);
      ctx.moveTo(x, y - s * 0.3);
      ctx.lineTo(x + s * 0.18, y - s * 0.45);
      ctx.stroke();
      if (neige >= 0.35 && f.plein) {
        // 6.22 : des bandes fines de neige posées sur les branches nues.
        const hl = hasardAGraine(Math.round(x * 6151 + y * 92821 + s * 17));
        const ep = s * (0.018 + 0.014 * neige);
        ctx.fillStyle = NEIGE;
        neigeSurBranche(ctx, x, y - s * 0.45, x - s * 0.25, y - s * 0.75, ep * (0.8 + hl() * 0.4), hl);
        neigeSurBranche(ctx, x, y - s * 0.6, x + s * 0.22, y - s * 0.9, ep * (0.8 + hl() * 0.4), hl);
        if (neige >= 0.6) neigeSurBranche(ctx, x, y - s * 0.3, x + s * 0.18, y - s * 0.45, ep * (0.7 + hl() * 0.3), hl);
        // Une pincée sur le chicot du tronc.
        ctx.beginPath();
        ctx.ellipse(x, y - s * 0.8, s * 0.035, s * 0.02, 0, Math.PI, 2 * Math.PI);
        ctx.fill();
      }
      break;
    }
    case 'roseau': {
      ctx.lineWidth = Math.max(1, s * 0.03);
      for (const d of [-0.12, 0, 0.1]) {
        ctx.beginPath();
        ctx.moveTo(x + d * s, y);
        ctx.lineTo(x + d * s * 1.6, y - s * (0.5 + Math.abs(d) * 2));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.52, s * 0.025, s * 0.08, 0, 0, 6.283);
      finir();
      break;
    }
    case 'cactus': {
      ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - s * 0.7);
      ctx.moveTo(x, y - s * 0.35);
      ctx.lineTo(x - s * 0.15, y - s * 0.35);
      ctx.lineTo(x - s * 0.15, y - s * 0.55);
      ctx.moveTo(x, y - s * 0.45);
      ctx.lineTo(x + s * 0.13, y - s * 0.45);
      ctx.lineTo(x + s * 0.13, y - s * 0.6);
      ctx.stroke();
      ctx.lineCap = 'butt';
      break;
    }
  }
}

/** Une maison : un mur et un toit, et une fenêtre qui s'allume la nuit. */
function maison(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, f: Trace, rep: Repere) {
  ctx.beginPath();
  ctx.rect(x - l / 2, y - h, l, h);
  ctx.moveTo(x - l * 0.62, y - h);
  ctx.lineTo(x, y - h - l * 0.45);
  ctx.lineTo(x + l * 0.62, y - h);
  ctx.closePath();
  if (f.plein) ctx.fill();
  else ctx.stroke();
  rep.fenetres.push({ x, y: y - h * 0.55, s: Math.max(1.2, l * 0.14) });
}

function tour(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, f: Trace, creneaux = true) {
  ctx.beginPath();
  ctx.moveTo(x - l / 2, y);
  ctx.lineTo(x - l / 2, y - h);
  if (creneaux) {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const a = x - l / 2 + (i * l) / n;
      ctx.lineTo(a, y - h - l * 0.18);
      ctx.lineTo(a + l / n / 2, y - h - l * 0.18);
      ctx.lineTo(a + l / n / 2, y - h);
      ctx.lineTo(a + l / n, y - h);
    }
  } else ctx.lineTo(x + l / 2, y - h);
  ctx.lineTo(x + l / 2, y);
  ctx.closePath();
  if (f.plein) ctx.fill();
  else ctx.stroke();
}

function decor(ctx: CanvasRenderingContext2D, scene: Scene, c: Couche, g: Geo, h: Hasard, f: Trace, rep: Repere) {
  if (!scene.decor) return;
  const s = g.L * 0.1;
  const cx = g.W * (0.3 + h() * 0.4);
  const y = (x: number) => g.Y(hauteurEn(c, x, g.W)) + s * 0.08;
  ctx.fillStyle = f.couleur;
  ctx.strokeStyle = f.trait;
  ctx.lineWidth = 1.2;
  switch (scene.decor) {
    case 'village':
    case 'ferme':
    case 'auberge': {
      const n = scene.decor === 'village' ? 4 + Math.floor(h() * 3) : scene.decor === 'ferme' ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * s * 0.9 + (h() - 0.5) * s * 0.3;
        const big = scene.decor === 'auberge' ? 1.6 : scene.decor === 'ferme' && i === 1 ? 1.4 : 0.8 + h() * 0.4;
        maison(ctx, x, y(x), s * 0.6 * big, s * 0.45 * big, f, rep);
      }
      if (scene.decor === 'ferme') {
        ctx.beginPath();
        for (let x = cx + s * 1.2; x < cx + s * 3; x += s * 0.3) {
          ctx.moveTo(x, y(x));
          ctx.lineTo(x, y(x) - s * 0.2);
        }
        ctx.moveTo(cx + s * 1.2, y(cx + s * 1.2) - s * 0.14);
        ctx.lineTo(cx + s * 2.9, y(cx + s * 2.9) - s * 0.14);
        ctx.stroke();
      }
      break;
    }
    case 'ville': {
      tour(ctx, cx - s * 2.2, y(cx - s * 2.2), s * 0.5, s * 1.1, f);
      tour(ctx, cx + s * 2.2, y(cx + s * 2.2), s * 0.5, s * 1.1, f);
      for (let i = -4; i <= 4; i++) {
        const x = cx + i * s * 0.45;
        maison(ctx, x, y(x), s * 0.42, s * (0.4 + h() * 0.5), f, rep);
      }
      tour(ctx, cx - s * 0.1, y(cx) - s * 0.3, s * 0.35, s * 1.4, f, false);
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.3, y(cx) - s * 1.7);
      ctx.lineTo(cx - s * 0.1, y(cx) - s * 2.3);
      ctx.lineTo(cx + s * 0.1, y(cx) - s * 1.7);
      ctx.closePath();
      if (f.plein) ctx.fill();
      else ctx.stroke();
      break;
    }
    case 'chateau': {
      const b = y(cx);
      tour(ctx, cx, b, s * 2.4, s * 0.9, f);
      tour(ctx, cx - s * 1.3, b, s * 0.55, s * 1.5, f);
      tour(ctx, cx + s * 1.3, b, s * 0.55, s * 1.5, f);
      tour(ctx, cx, b, s * 0.8, s * 1.9, f);
      ctx.beginPath();
      ctx.moveTo(cx, b - s * 2.05);
      ctx.lineTo(cx, b - s * 2.6);
      ctx.lineTo(cx + s * 0.35, b - s * 2.5);
      ctx.lineTo(cx, b - s * 2.4);
      ctx.stroke();
      rep.fenetres.push({ x: cx, y: b - s * 1.4, s: s * 0.1 }, { x: cx - s * 1.3, y: b - s * 1.1, s: s * 0.08 });
      break;
    }
    case 'ruines': {
      for (let i = 0; i < 5; i++) {
        const x = cx + (i - 2) * s * 0.55;
        const hh = s * (0.3 + h() * 1);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.12, y(x));
        ctx.lineTo(x - s * 0.12, y(x) - hh);
        ctx.lineTo(x, y(x) - hh * (0.75 + h() * 0.2));
        ctx.lineTo(x + s * 0.12, y(x) - hh * 0.9);
        ctx.lineTo(x + s * 0.12, y(x));
        ctx.closePath();
        if (f.plein) ctx.fill();
        else ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - s * 1.1, y(cx) - s * 0.9);
      ctx.lineTo(cx - s * 0.5, y(cx) - s * 0.95);
      ctx.stroke();
      break;
    }
    case 'sanctuaire': {
      const b = y(cx);
      tour(ctx, cx, b, s * 1.2, s * 0.6, f, false);
      ctx.beginPath();
      ctx.arc(cx, b - s * 0.6, s * 0.45, Math.PI, 0);
      if (f.plein) ctx.fill();
      else ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, b - s * 1.05);
      ctx.lineTo(cx, b - s * 1.5);
      ctx.moveTo(cx - s * 0.12, b - s * 1.35);
      ctx.lineTo(cx + s * 0.12, b - s * 1.35);
      ctx.stroke();
      rep.fenetres.push({ x: cx, y: b - s * 0.3, s: s * 0.12 });
      break;
    }
    case 'camp': {
      for (let i = 0; i < 3; i++) {
        const x = cx + (i - 1) * s * 0.9;
        const b = y(x);
        ctx.beginPath();
        ctx.moveTo(x - s * 0.4, b);
        ctx.lineTo(x, b - s * 0.5);
        ctx.lineTo(x + s * 0.4, b);
        ctx.closePath();
        if (f.plein) ctx.fill();
        else ctx.stroke();
      }
      rep.feu = { x: cx + s * 1.6, y: y(cx + s * 1.6), s: s * 0.5 };
      break;
    }
    case 'port': {
      for (let i = 0; i < 4; i++) {
        const x = cx - s * 1.5 + i * s * 0.6;
        maison(ctx, x, y(x), s * 0.5, s * (0.4 + h() * 0.3), f, rep);
      }
      tour(ctx, cx + s * 1.2, y(cx + s * 1.2), s * 0.35, s * 1.3, f, false);
      rep.fenetres.push({ x: cx + s * 1.2, y: y(cx + s * 1.2) - s * 1.2, s: s * 0.14 });
      break;
    }
    case 'grotte': {
      const b = y(cx);
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 10, 0.92)';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.55, b);
      ctx.quadraticCurveTo(cx - s * 0.5, b - s * 0.9, cx, b - s * 0.95);
      ctx.quadraticCurveTo(cx + s * 0.5, b - s * 0.9, cx + s * 0.55, b);
      ctx.closePath();
      if (f.plein) ctx.fill();
      else {
        ctx.strokeStyle = f.trait;
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }
}

function navire(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, f: Trace) {
  ctx.fillStyle = f.couleur;
  ctx.strokeStyle = f.trait;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.6, y - s * 0.15);
  ctx.lineTo(x + s * 0.6, y - s * 0.15);
  ctx.lineTo(x + s * 0.4, y);
  ctx.lineTo(x - s * 0.45, y);
  ctx.closePath();
  if (f.plein) ctx.fill();
  else ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.15);
  ctx.lineTo(x, y - s * 1.1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.05, y - s * 1.05);
  ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.7, x + s * 0.05, y - s * 0.3);
  ctx.closePath();
  if (f.plein) ctx.fill();
  else ctx.stroke();
}

// ---------------------------------------------------------------- le fond (peint une fois)

interface Fond {
  ciel: HTMLCanvasElement;
  terre: HTMLCanvasElement;
  rep: Repere;
}

function toile(W: number, H: number, dpr: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * dpr));
  c.height = Math.max(1, Math.round(H * dpr));
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [c, ctx];
}

function peindreFond(scene: Scene, style: StylePaysage, W: number, H: number, dpr: number): Fond {
  const g = geo(W, H);
  const fil = style === 'filDeFer';
  const ph = phosphore();
  const { haut, bas } = couleursCiel(scene.heure, scene.meteo);
  const l = lumiere(scene.heure);
  const cs = couches(scene);
  const loin = cs[0]!;
  const horizon = g.Y(Math.max(...loin.y));
  const rep: Repere = { horizon, fenetres: [] };
  const h = hasardAGraine(scene.graine ^ 0x5eed);

  // Le ciel : le dégradé d'HorizonEngine (DrawSky), puis le soleil ou la lune (DrawSun, DrawMoon).
  const [ciel, cc] = toile(W, H, dpr);
  if (fil) {
    cc.fillStyle = css(ph.noir);
    cc.fillRect(0, 0, W, H);
  } else {
    const grad = cc.createLinearGradient(0, 0, 0, horizon);
    grad.addColorStop(0, css(haut));
    grad.addColorStop(1, css(bas));
    cc.fillStyle = grad;
    cc.fillRect(0, 0, W, H);
  }
  const a = astre(scene.heure);
  const couvert = scene.meteo === 'couvert' || scene.meteo === 'pluie' || scene.meteo === 'orage' || scene.meteo === 'neige' || scene.meteo === 'brouillard';
  if (!couvert || fil) {
    const marge = H * 0.12;
    const r0 = Math.max(6, g.L * (a.sorte === 'soleil' ? 0.065 : 0.05));
    const x = r0 + a.x * (W - 2 * r0);
    // En grand, l'arc ne monte pas jusqu'en haut de l'écran : le soir reste bas sur l'horizon.
    const y = horizon - Math.min(horizon - marge, g.L * 1.3) * a.hauteur;
    rep.astre = { x, y, r: r0, sorte: a.sorte };
    if (fil) {
      cc.strokeStyle = css(ph.ligne, couvert ? 0.35 : 0.9);
      cc.lineWidth = 1.4;
      cc.beginPath();
      cc.arc(x, y, r0, 0, 6.283);
      cc.stroke();
      if (a.sorte === 'soleil') {
        cc.beginPath();
        for (let k = 0; k < 8; k++) {
          const ang = (k * Math.PI) / 4;
          cc.moveTo(x + Math.cos(ang) * r0 * 1.4, y + Math.sin(ang) * r0 * 1.4);
          cc.lineTo(x + Math.cos(ang) * r0 * 1.9, y + Math.sin(ang) * r0 * 1.9);
        }
        cc.stroke();
      } else {
        cc.beginPath();
        cc.arc(x + r0 * 0.35, y - r0 * 0.1, r0 * 0.8, 0, 6.283);
        cc.stroke();
      }
    } else if (a.sorte === 'soleil') {
      const tt = teinteSoleil(a.hauteur);
      const r = r0 + (tt.agrandi * g.L) / 200;
      const halo = cc.createRadialGradient(x, y, r * 0.8, x, y, r * 3.2);
      halo.addColorStop(0, css(tt.halo, 0.55));
      halo.addColorStop(1, css(tt.halo, 0));
      cc.fillStyle = halo;
      cc.fillRect(0, 0, W, H);
      cc.fillStyle = css(tt.disque);
      cc.beginPath();
      cc.arc(x, y, r, 0, 6.283);
      cc.fill();
    } else {
      const teinte: Rgb = a.hauteur < 0.2 ? [235, 220, 170] : [242, 242, 235];
      const halo = cc.createRadialGradient(x, y, r0, x, y, r0 * 2.6);
      halo.addColorStop(0, 'rgba(200, 205, 220, 0.25)');
      halo.addColorStop(1, 'rgba(200, 205, 220, 0)');
      cc.fillStyle = halo;
      cc.fillRect(0, 0, W, H);
      cc.fillStyle = css(teinte);
      cc.beginPath();
      cc.arc(x, y, r0, 0, 6.283);
      cc.fill();
      // Quelques mers sombres sur la lune.
      cc.fillStyle = 'rgba(150, 150, 160, 0.35)';
      for (const [dx, dy, rr] of [[-0.3, -0.2, 0.25], [0.25, 0.15, 0.2], [0.05, -0.35, 0.13]] as const) {
        cc.beginPath();
        cc.arc(x + dx * r0, y + dy * r0, rr * r0, 0, 6.283);
        cc.fill();
      }
    }
  }

  // La terre : les couches, du lointain au premier plan.
  const [terre, ct] = toile(W, H, dpr);
  if (fil) {
    // Le sol en perspective : une grille qui file vers l'horizon, comme les jeux vectoriels d'antan.
    ct.strokeStyle = css(ph.ligne, 0.22);
    ct.lineWidth = 1;
    ct.beginPath();
    for (let k = -10; k <= 10; k++) {
      ct.moveTo(W / 2 + k * W * 0.012, horizon);
      ct.lineTo(W / 2 + k * W * 0.18, H);
    }
    for (let k = 1; k <= 8; k++) {
      const y = horizon + (H - horizon) * (k / 8) ** 2;
      ct.moveTo(0, y);
      ct.lineTo(W, y);
    }
    ct.stroke();
  }
  // 6.22 : combien de neige sur les arbres (la pointe en hiver, tout quand le pays est enneigé).
  const neigeArbres = neigeSurArbres(scene);
  // 6.10 : le soleil (ou la lune) éclaire un versant ; l'autre reste dans l'ombre.
  const versLeSoleil = (rep.astre?.x ?? W * 0.3) < W / 2 ? -1 : 1;
  const nuit = l < 0.5;
  const indiceEau = scene.terrain === 'eau' ? -1 : scene.eau ? Math.max(0, cs.length - 3) : -2;
  const eau = (yHaut: number, yVisible: number) => {
    const yBas = H;
    rep.eau = { haut: yHaut, bas: Math.max(yHaut + 2, yVisible) };
    if (fil) {
      ct.fillStyle = css(ph.noir);
      ct.fillRect(0, yHaut, W, yBas - yHaut);
      ct.strokeStyle = css(ph.ligne, 0.45);
      ct.setLineDash([6, 7]);
      ct.beginPath();
      for (let y = yHaut + 3; y < yBas; y += 7) {
        ct.moveTo(((y * 13) % 17) - 17, y);
        ct.lineTo(W, y);
      }
      ct.stroke();
      ct.setLineDash([]);
      return;
    }
    const grad = ct.createLinearGradient(0, yHaut, 0, yBas);
    const fonce = (c: Rgb, k: number): Rgb => melanger(c, [12, 30, 60], k);
    // L'eau reflète le ciel : le bas du ciel près de la rive, son haut plus près de nous, un peu assombris.
    grad.addColorStop(0, css(melanger(fonce(bas, 0.2), [255, 255, 255], 0.08)));
    grad.addColorStop(0.35, css(fonce(melanger(bas, haut, 0.5), 0.3)));
    grad.addColorStop(1, css(fonce(haut, 0.5)));
    ct.fillStyle = grad;
    ct.fillRect(0, yHaut, W, yBas - yHaut);
  };

  cs.forEach((c, i) => {
    const f: Trace = fil
      ? { plein: false, couleur: css(ph.noir), trait: css(ph.ligne, 0.3 + 0.7 * c.proche) }
      : { plein: true, couleur: css(melanger(c.couleur, [14, 12, 20], 0.25)), trait: css(melanger(c.couleur, [14, 12, 20], 0.25)) };
    cheminCrete(ct, c, g);
    if (fil) {
      ct.fillStyle = css(ph.noir);
      ct.fill();
      ct.strokeStyle = f.trait;
      ct.lineWidth = 1.3;
      ct.stroke();
    } else {
      if (c.roche) {
        // 6.10 : la roche des hauteurs, qui se fond dans le sol vers le bas de la couche.
        const haut = g.Y(Math.min(...c.y));
        const bas2 = g.Y(Math.max(...c.y));
        const gr = ct.createLinearGradient(0, haut, 0, bas2 + (bas2 - haut) * 0.3);
        gr.addColorStop(0, css(c.roche));
        gr.addColorStop(1, css(c.couleur));
        ct.fillStyle = gr;
      } else ct.fillStyle = css(c.couleur);
      ct.fill();
      if (c.glace) {
        // 6.10 : la langue de glace : des reflets clairs et des crevasses bleu sombre.
        ct.save();
        cheminCrete(ct, c, g);
        ct.clip();
        const haut = g.Y(Math.min(...c.y));
        const n = Math.round(W / 22);
        for (let k = 0; k < n; k++) {
          const x = h() * W;
          const y = haut + h() * (H - haut);
          const l2 = g.L * (0.03 + h() * 0.06) * (0.5 + c.proche);
          ct.strokeStyle = h() < 0.6 ? `rgba(40, 92, 140, ${0.35 + 0.25 * l})` : `rgba(255, 255, 255, ${0.35 * l})`;
          ct.lineWidth = Math.max(1, l2 * 0.06);
          ct.beginPath();
          ct.moveTo(x - l2, y + l2 * 0.08);
          ct.quadraticCurveTo(x, y - l2 * 0.12, x + l2, y + l2 * 0.05);
          ct.stroke();
        }
        ct.restore();
      }
      if (c.neige !== undefined) {
        // La neige des sommets : sa limite basse n'est pas une règle droite, elle descend dans les couloirs
        // et remonte sur les éperons (un tracé fractal, lui aussi).
        ct.save();
        cheminCrete(ct, c, g);
        ct.clip();
        const blanc = melanger(melanger([238, 243, 248], [0, 0, 0], 1 - l), bas, Math.min(0.8, (1 - c.proche) * 0.7));
        const n = c.y.length - 1;
        const limite = crete(h, n, 0.55, 1);
        ct.beginPath();
        ct.moveTo(0, -H);
        ct.lineTo(W, -H);
        for (let k = n; k >= 0; k--) ct.lineTo((k / n) * W, g.Y(c.neige) + limite[k]! * g.L * 0.07);
        ct.closePath();
        ct.fillStyle = css(blanc);
        ct.fill();
        ct.restore();
      }
      if (c.relief) {
        // 6.10 : le versant à l'ombre. La crête décalée vers le soleil : là où la vraie crête la dépasse,
        // la pente regarde ailleurs, et s'assombrit (moins la nuit, où tout est déjà dans la pénombre).
        const d = versLeSoleil * W * 0.02 * (0.6 + c.proche);
        const n = c.y.length - 1;
        ct.save();
        cheminCrete(ct, c, g);
        ct.clip();
        ct.beginPath();
        ct.moveTo(-W, -H);
        ct.lineTo(2 * W, -H);
        for (let k = n; k >= 0; k--) ct.lineTo((k / n) * W + d, g.Y(c.y[k]!) + g.L * 0.004);
        ct.closePath();
        ct.fillStyle = `rgba(18, 22, 48, ${0.2 + 0.16 * l})`;
        ct.fill();
        ct.restore();
      }
    }
    if (c.falaises) {
      // 6.10 : les strates des falaises, et les éboulis à leur pied.
      ct.save();
      cheminCrete(ct, c, g);
      ct.clip();
      const haut = g.Y(Math.min(...c.y));
      ct.strokeStyle = fil ? css(ph.ligne, 0.25) : `rgba(40, 28, 18, ${0.08 + 0.08 * l})`;
      ct.lineWidth = 1;
      ct.beginPath();
      for (let y = haut + g.L * 0.012; y < H; y += g.L * (0.022 + 0.012 * c.proche)) {
        const ondule = h() * 3;
        ct.moveTo(0, y + ondule);
        ct.lineTo(W, y - ondule);
      }
      ct.stroke();
      ct.restore();
    }
    if (c.nuages) {
      // 6.10 : la mer de nuages, qu'on domine depuis l'arête.
      const yN = g.Y(Math.max(...c.y)) - g.L * 0.03;
      const blanc = melanger([246, 248, 252], bas, 0.25);
      const teinte = melanger([blanc[0] * l, blanc[1] * l, blanc[2] * l].map(Math.round) as Rgb, [40, 50, 86], (1 - l) * 0.5);
      if (fil) {
        ct.strokeStyle = css(ph.ligne, 0.5);
        ct.beginPath();
        for (let x = -10; x < W + 20; x += g.L * 0.07) ct.ellipse(x, yN, g.L * 0.045, g.L * 0.02, 0, Math.PI, 0);
        ct.stroke();
      } else {
        ct.fillStyle = css(teinte, 0.94);
        ct.beginPath();
        for (let x = -10; x < W + 20; x += g.L * (0.05 + h() * 0.04)) {
          const r = g.L * (0.03 + h() * 0.03);
          ct.moveTo(x + r, yN);
          ct.ellipse(x, yN, r, r * 0.5, 0, 0, 6.283);
        }
        ct.rect(-10, yN, W + 20, H - yN);
        ct.fill();
      }
    }
    // 6.10 : le cairn au creux du col.
    if (c.col !== undefined && i === Math.max(0, cs.length - 2)) {
      const x = c.col * W;
      const y = g.Y(hauteurEn(c, x, W)) + 1;
      const s = g.L * 0.035;
      ct.fillStyle = fil ? css(ph.noir) : css(melanger(c.couleur, [20, 18, 22], 0.5));
      ct.strokeStyle = css(ph.ligne);
      for (const [dy, rx] of [[0, 1], [0.7, 0.8], [1.3, 0.6], [1.8, 0.4]] as const) {
        ct.beginPath();
        ct.ellipse(x, y - dy * s * 0.6, rx * s * 0.5, s * 0.32, 0, 0, 6.283);
        if (fil) {
          ct.fill();
          ct.stroke();
        } else ct.fill();
      }
    }
    // Les arbres, plus grands au premier plan.
    if (c.arbres) {
      const s = g.L * (0.035 + 0.13 * c.proche) * (c.arbres.sorte === 'roseau' ? 0.5 : 1);
      const fa: Trace = fil ? f : { plein: true, couleur: css(c.arbres.couleur), trait: css(c.arbres.couleur) };
      const pas = s * (c.arbres.densite > 0.6 ? 0.42 : 0.7);
      for (let x = -s * h(); x < W + s; x += pas * (0.7 + h() * 0.6)) {
        if (h() >= c.arbres.densite) continue;
        const y = g.Y(hauteurEn(c, x, W)) + s * (0.08 + h() * 0.12);
        arbre(ct, c.arbres.sorte, x, y, s * (0.75 + h() * 0.5), fa, neigeArbres);
      }
    }
    // Les bâtisses du lieu, sur l'avant-dernière crête.
    if (i === Math.max(0, cs.length - 2)) decor(ct, scene, c, g, h, f, rep);
    // L'eau : la mer sous l'horizon, ou un lac entre deux crêtes.
    if (i === 0 && indiceEau === -1) {
      eau(g.Y(Math.max(...c.y)) + 1, H);
      if (h() < 0.7) navire(ct, W * (0.15 + h() * 0.7), g.Y(Math.max(...c.y)) + g.L * 0.08, g.L * 0.07, fil ? f : { plein: true, couleur: css(melanger(c.couleur, [10, 8, 12], 0.5)), trait: css(melanger(c.couleur, [10, 8, 12], 0.5)) });
    }
    if (i === indiceEau) eau(g.Y(Math.max(...c.y)) - 1, cs[i + 1] ? g.Y(Math.min(...cs[i + 1]!.y)) : H);
    // Le chemin ou la route, qui monte du premier plan vers la crête.
    if (i === cs.length - 1 && (scene.terrain === 'route' || scene.terrain === 'chemin' || scene.terrain === 'col')) {
      const large = scene.terrain === 'route' ? 0.2 : 0.11;
      const x0 = W * (0.42 + h() * 0.16);
      // 6.10 : au col, le sentier monte vers le creux du passage.
      const creux = cs[Math.max(0, cs.length - 2)]?.col;
      const x1 = creux !== undefined ? creux * W : W * (0.3 + h() * 0.4);
      const y1 = g.Y(hauteurEn(c, x1, W)) + 2;
      ct.save();
      cheminCrete(ct, c, g);
      ct.clip();
      ct.beginPath();
      ct.moveTo(x0 - (W * large) / 2, H);
      ct.quadraticCurveTo(x0 - W * 0.02, (H + y1) / 2, x1, y1);
      ct.quadraticCurveTo(x0 + W * 0.02, (H + y1) / 2, x0 + (W * large) / 2, H);
      ct.closePath();
      if (fil) {
        ct.strokeStyle = f.trait;
        ct.stroke();
      } else {
        const teinte: Rgb = scene.terrain === 'route' ? [150, 140, 118] : scene.enneige ? [180, 186, 196] : [128, 100, 70];
        ct.fillStyle = css(melanger([teinte[0] * l, teinte[1] * l, teinte[2] * l].map(Math.round) as Rgb, c.couleur, 0.25));
        ct.fill();
      }
      ct.restore();
    }
  });

  // Le camp de la nuit : une tente et un feu au premier plan.
  if (scene.camp) {
    const c = cs[Math.max(0, cs.length - 2)]!;
    const s = g.L * 0.13;
    const x = W * (0.66 + h() * 0.14);
    const y = g.Y(hauteurEn(c, x, W)) + s * 0.12;
    ct.fillStyle = fil ? css(ph.noir) : css(melanger(c.couleur, [10, 8, 12], 0.55));
    ct.strokeStyle = css(ph.ligne);
    ct.beginPath();
    ct.moveTo(x - s * 0.9, y);
    ct.lineTo(x - s * 0.4, y - s * 0.6);
    ct.lineTo(x + s * 0.1, y);
    ct.closePath();
    if (fil) {
      ct.fill();
      ct.stroke();
    } else ct.fill();
    rep.feu = { x: x + s * 0.5, y, s: s * 0.4 };
  }
  if (!nuit) rep.fenetres = [];
  return { ciel, terre, rep };
}

// ---------------------------------------------------------------- l'animation

interface Nuage {
  x: number;
  y: number;
  l: number;
  v: number;
  bosses: [number, number, number][];
}

interface Etoile {
  x: number;
  y: number;
  r: number;
  phase: number;
}

interface Vol {
  x: number;
  y: number;
  v: number;
  n: number;
  phase: number;
}

/** La toile du paysage : le fond peint une fois, et ce qui vit par-dessus. */
export function Paysage({ scene, style, plein = false }: { scene: Scene; style: StylePaysage; plein?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reg = useReglages();
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fil = style === 'filDeFer';
    const ph = phosphore();
    const l = lumiere(scene.heure);
    let W = 0;
    let H = 0;
    let fond: Fond | undefined;
    let nuages: Nuage[] = [];
    let etoiles: Etoile[] = [];
    const vols: Vol[] = [];
    const r = Math.random;
    const h = hasardAGraine(scene.graine ^ 0xc1e1);
    const preparer = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fond = peindreFond(scene, style, W, H, dpr);
      const hz = fond.rep.horizon;
      // Les étoiles d'HorizonEngine : une trame régulière brouillée par un hachage, plus dense au cœur de la nuit.
      const d = densiteEtoiles(scene.heure, scene.meteo);
      etoiles = [];
      if (d > 0) {
        const he = hasardAGraine(scene.graine ^ 0x57a5);
        const nb = Math.round((d * W * hz) / 260);
        for (let k = 0; k < nb; k++) {
          const v = he();
          etoiles.push({ x: he() * W, y: he() * he() * hz * 0.92, r: v < 0.06 ? 1.3 : v < 0.3 ? 0.95 : 0.6, phase: he() * 6 });
        }
      }
      // Les nuages : quelques-uns par beau temps, tout un plafond quand il pleut.
      const nb = { clair: 2, vent: 4, canicule: 1, couvert: 7, pluie: 8, orage: 9, neige: 7, brouillard: 4 }[scene.meteo ?? 'clair'];
      nuages = Array.from({ length: nb }, () => {
        const l0 = W * (0.12 + h() * 0.18) * (nb > 5 ? 1.5 : 1);
        return {
          x: h() * (W + l0) - l0,
          y: hz * (0.1 + h() * 0.45),
          l: l0,
          v: (scene.meteo === 'vent' ? 0.35 : 0.06) * (0.6 + h() * 0.8),
          bosses: Array.from({ length: 5 }, () => [h() - 0.5, h() * 0.3, 0.18 + h() * 0.2] as [number, number, number]),
        };
      });
    };
    preparer();
    const voile = scene.meteo === 'orage' ? 0.7 : scene.meteo === 'pluie' || scene.meteo === 'neige' ? 0.55 : scene.meteo === 'couvert' ? 0.45 : 0;
    const teinteNuage: Rgb = melanger([250, 250, 252], [60, 62, 72], Math.min(1, voile * 0.9 + (1 - l) * 0.9));
    const oiseaux = l > 0.55 && !['pluie', 'orage', 'neige', 'brouillard'].includes(scene.meteo ?? '');
    let prochainVol = 2 + r() * 6;
    let t = 0;
    let image = 0;
    let dernier = 0;
    const dessine = () => {
      if (!fond) return;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(fond.ciel, 0, 0, W, H);
      for (const e of etoiles) {
        const a = calme ? 0.85 : 0.55 + 0.45 * Math.sin(t * (1.2 + e.phase) + e.phase * 7);
        ctx.fillStyle = fil ? css(ph.ligne, a * 0.8) : `rgba(250, 248, 236, ${a})`;
        ctx.fillRect(e.x, e.y, e.r * 1.4, e.r * 1.4);
      }
      for (const n of nuages) {
        if (!calme) {
          n.x += n.v;
          if (n.x > W + n.l * 0.6) n.x = -n.l * 1.2;
        }
        if (fil) {
          ctx.strokeStyle = css(ph.ligne, 0.4);
          ctx.lineWidth = 1;
        } else ctx.fillStyle = css(teinteNuage, 0.55 + voile * 0.4);
        ctx.beginPath();
        if (fil) {
          // En fil de fer, le nuage n'est qu'un contour festonné sur une ligne de base.
          const bosses = [...n.bosses].sort((a, b) => a[0] - b[0]);
          const g0 = n.x + n.l * 0.5 + bosses[0]![0] * n.l * 0.8 - bosses[0]![2] * n.l;
          ctx.moveTo(g0, n.y);
          for (const [dx, , rr] of bosses) {
            const cx = n.x + n.l * 0.5 + dx * n.l * 0.8;
            ctx.ellipse(cx, n.y, rr * n.l, rr * n.l * 0.55, 0, Math.PI, 0);
          }
          ctx.closePath();
          ctx.stroke();
        } else {
          for (const [dx, dy, rr] of n.bosses) {
            const cx = n.x + n.l * 0.5 + dx * n.l * 0.8;
            ctx.moveTo(cx + rr * n.l, n.y - dy * n.l * 0.3);
            ctx.ellipse(cx, n.y - dy * n.l * 0.3, rr * n.l, rr * n.l * 0.42, 0, 0, 6.283);
          }
          ctx.fill();
        }
      }
      ctx.drawImage(fond.terre, 0, 0, W, H);
      const rep = fond.rep;
      // Les reflets sur l'eau : une colonne sous l'astre, et des éclats qui scintillent.
      if (rep.eau && !fil) {
        const { haut, bas } = rep.eau;
        const ax = rep.astre?.x;
        for (let k = 0; k < 26; k++) {
          const y = haut + (((k * 37) % 100) / 100) * Math.min(bas - haut, H * 0.25);
          const x = ax !== undefined && k < 14 ? ax + Math.sin(k * 3.1 + t * 0.8) * 10 * (1 + (y - haut) / 30) : ((k * 97 + Math.floor(t * 0.7) * 31) % 1000) / 1000 * W;
          const a = 0.15 + 0.35 * Math.abs(Math.sin(t * 1.3 + k));
          ctx.fillStyle = rep.astre?.sorte === 'soleil' && k < 14 ? `rgba(255, 230, 170, ${a})` : `rgba(230, 240, 255, ${a * 0.6})`;
          ctx.fillRect(x, y, 4 + (k % 4) * 2, 1);
        }
      }
      // Les fenêtres éclairées, la nuit.
      for (const f of rep.fenetres) {
        ctx.fillStyle = fil ? css(ph.ligne, 0.9) : `rgba(255, 196, 90, ${calme ? 0.9 : 0.75 + 0.2 * Math.sin(t * 2 + f.x)})`;
        ctx.fillRect(f.x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      }
      // Le feu du camp : une lueur qui danse et des flammes.
      if (rep.feu) {
        const { x, y, s } = rep.feu;
        const k = calme ? 1 : 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3);
        if (!fil) {
          const lueur = ctx.createRadialGradient(x, y - s * 0.3, 0, x, y - s * 0.3, s * 4 * k);
          lueur.addColorStop(0, 'rgba(255, 170, 70, 0.45)');
          lueur.addColorStop(1, 'rgba(255, 120, 40, 0)');
          ctx.fillStyle = lueur;
          ctx.fillRect(x - s * 5, y - s * 5, s * 10, s * 8);
        }
        ctx.beginPath();
        ctx.moveTo(x - s * 0.4, y);
        ctx.quadraticCurveTo(x - s * 0.35, y - s * 0.6 * k, x + Math.sin(t * 7) * s * 0.1, y - s * 1.1 * k);
        ctx.quadraticCurveTo(x + s * 0.35, y - s * 0.6 * k, x + s * 0.4, y);
        ctx.closePath();
        if (fil) {
          ctx.strokeStyle = css(ph.ligne);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(255, 190, 80, 0.95)';
          ctx.fill();
        }
      }
      // Un vol d'oiseaux, de temps en temps, par beau temps.
      for (const v of vols) {
        v.x += v.v;
        ctx.strokeStyle = fil ? css(ph.ligne, 0.8) : 'rgba(25, 25, 35, 0.7)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i < v.n; i++) {
          const bx = v.x - i * 9 * Math.sign(v.v) - (i % 2) * 3;
          const by = v.y + (i % 2) * 6 + i * 1.5;
          const aile = 3 + 2 * Math.sin(t * 10 + i + v.phase);
          ctx.moveTo(bx - 4, by - aile);
          ctx.quadraticCurveTo(bx - 1.5, by - 1, bx, by);
          ctx.quadraticCurveTo(bx + 1.5, by - 1, bx + 4, by - aile);
        }
        ctx.stroke();
      }
      for (let i = vols.length - 1; i >= 0; i--) if (vols[i]!.x < -80 || vols[i]!.x > W + 80) vols.splice(i, 1);
    };
    const tour = (ms: number) => {
      image = requestAnimationFrame(tour);
      if (document.hidden || ms - dernier < 33) return; // une trentaine d'images par seconde suffit
      const dt = dernier ? Math.min(0.1, (ms - dernier) / 1000) : 1 / 30;
      dernier = ms;
      t += dt;
      if (oiseaux && t > prochainVol && fond) {
        prochainVol = t + 12 + r() * 18;
        const gauche = r() < 0.5;
        vols.push({ x: gauche ? -20 : W + 20, y: fond.rep.horizon * (0.2 + r() * 0.4), v: (gauche ? 1 : -1) * (0.6 + r() * 0.5), n: 3 + Math.floor(r() * 4), phase: r() * 6 });
      }
      dessine();
    };
    const surTaille = () => {
      preparer();
      dessine();
    };
    window.addEventListener('resize', surTaille);
    if (calme) dessine();
    else image = requestAnimationFrame(tour);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', surTaille);
    };
  }, [scene.graine, scene.heure, scene.meteo, scene.camp, scene.decor, scene.saison, scene.climat, scene.terrain, scene.eau, style, reg.donjonCouleur, plein]);
  const meteo = scene.meteo && (METEOS_DONJON as string[]).includes(scene.meteo) ? (scene.meteo as MeteoDonjon) : undefined;
  return (
    <div class={plein ? 'paysage-toile plein' : 'paysage-toile'}>
      <canvas ref={ref} aria-hidden="true" />
      {meteo && <Intemperies meteo={meteo} son={plein && reg.donjonMeteoSon} densite={plein ? 0.8 : 0.45} />}
    </div>
  );
}

// ---------------------------------------------------------------- les sons (6.7.1)

/**
 * Les sons du paysage. Par vagues sur l'accueil : une demi-minute à une minute de son qui monte doucement,
 * puis une à trois minutes de silence, et ça revient. En continu en plein écran. Tout se tait quand on s'en va.
 */
function SonsPaysage({ sons, vagues, cible }: { sons: SonPaysage[]; vagues: boolean; /** 6.7.2 : le bandeau, dont la part visible règle le volume. */ cible?: { current: HTMLElement | null } }) {
  const cle = sons.join(',');
  useEffect(() => {
    if (!sons.length) return;
    const a = contexte();
    if (!a) return;
    // Un volume commun : plein quand le paysage est à l'écran, discret quand on s'en éloigne.
    const niveau = a.createGain();
    niveau.connect(a.destination);
    let observateur: IntersectionObserver | undefined;
    const el = cible?.current;
    if (el && typeof IntersectionObserver === 'function') {
      observateur = new IntersectionObserver(
        ([e]) => {
          if (e) niveau.gain.setTargetAtTime(volumeSelonVue(e.intersectionRatio), a.currentTime, 0.25);
        },
        { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
      );
      observateur.observe(el);
    }
    let eteindre: (() => void)[] = [];
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    let fini = false;
    const jouer = () => {
      if (fini) return;
      eteindre = sons.map((s) => ambiance(s, vagues ? 4 : 0.8, vagues ? 5 : 2, niveau));
      if (vagues) minuterie = setTimeout(taire, (30 + Math.random() * 30) * 1000);
    };
    const taire = () => {
      for (const f of eteindre) f();
      eteindre = [];
      if (!fini) minuterie = setTimeout(jouer, (60 + Math.random() * 120) * 1000);
    };
    // Les téléphones gardent le son endormi jusqu'au premier toucher : on le réveille à ce moment-là.
    const reveil = () => contexte();
    for (const e of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(e, reveil);
    jouer();
    return () => {
      fini = true;
      clearTimeout(minuterie);
      for (const e of ['pointerdown', 'touchend', 'keydown']) window.removeEventListener(e, reveil);
      for (const f of eteindre) f();
      observateur?.disconnect();
      setTimeout(() => niveau.disconnect(), 5000);
    };
  }, [cle, vagues]);
  return null;
}

// ---------------------------------------------------------------- le bandeau de l'accueil

/** Les deux lignes écrites sur le paysage : le jour, le moment et la météo ; le lieu, ou le terrain et la route. */
export function legendePaysage(etat: EtatJeu, lieu: Pick<Lieu, 'nom' | 'type'> | undefined, heureReelle?: Date): [string, string] {
  const { quete, journee } = etat;
  if (!quete) return ['', ''];
  const parts = [t('accueil.jour', { n: journee?.numero ?? quete.jourCourant })];
  // 6.10 : en temps réel, le moment est celui de ton horloge.
  if (heureReelle) parts.push(majuscule(NOMS_MOMENTS[momentDeLHeure(heureReelle.getHours() + heureReelle.getMinutes() / 60)]));
  else if (journee && etat.etat === 'E2') parts.push(majuscule(NOMS_MOMENTS[journee.moment]));
  else if (journee) parts.push(t('paysage.nuitAuCamp'));
  if (journee?.meteo) parts.push(majuscule(nomType(journee.meteo.type)));
  let ou = '';
  if (lieu) ou = `${lieu.nom} · ${nomTypeLieu(lieu.type)}`;
  else if (journee?.mode === 'en-route' && quete.trajet)
    ou = `${majuscule(nomTerrain(quete.trajet.terrain))}${quete.trajet.enneige ? ` ${t('paysage.enneige')}` : ''} · ${t('paysage.vers', { destination: quete.trajet.destination })}`;
  else if (quete.dernierTerrain) ou = majuscule(nomTerrain(quete.dernierTerrain));
  return [parts.join(' · '), ou];
}

/** Le bandeau « État du voyage » en tête de l'accueil, et son plein écran. */
export function BandeauVoyage({ etat }: { etat: EtatJeu }) {
  const reg = useReglages();
  const [lieu, setLieu] = useState<Lieu>();
  const [ouvert, setOuvert] = useState(false);
  const [minute, setMinute] = useState(0);
  const bandeau = useRef<HTMLButtonElement>(null);
  const lieuId = etat.journee?.lieuId;
  useEffect(() => {
    if (lieuId) base.lieux.get(lieuId).then(setLieu);
    else setLieu(undefined);
  }, [lieuId]);
  // L'heure réelle (option à venir) : le ciel avance d'une minute à l'autre.
  useEffect(() => {
    if (!reg.paysageHeureReelle) return;
    const id = setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => clearInterval(id);
  }, [reg.paysageHeureReelle]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false);
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [ouvert]);
  if (!reg.paysage || !etat.quete) return null;
  void minute;
  const scene = sceneDuVoyage(etat.quete, etat.journee, lieu, reg.paysageHeureReelle ? new Date() : undefined);
  const [ligne1, ligne2] = legendePaysage(etat, lieu, reg.paysageHeureReelle ? new Date() : undefined);
  const sons = sonsDuPaysage(scene);
  // En grand, la météo a déjà sa voix (la toile animée) : on n'y ajoute que les sons du beau temps et du feu.
  const sonsPlein = sons.filter((s) => s === 'oiseaux' || s === 'grillons' || s === 'feu');
  const legende = (
    <div class="paysage-texte">
      <p>{ligne1}</p>
      {ligne2 && <p class="paysage-ou">{ligne2}</p>}
    </div>
  );
  return (
    <>
      <button ref={bandeau} class="paysage" onClick={() => setOuvert(true)} aria-label={`${t('paysage.ouvrir')} — ${ligne1}${ligne2 ? `, ${ligne2}` : ''}`}>
        {!ouvert && <Paysage scene={scene} style={reg.paysageStyle} />}
        {!ouvert && reg.paysageSon && <SonsPaysage sons={sons} vagues cible={bandeau} />}
        {legende}
      </button>
      {ouvert && (
        <div class="paysage-plein" role="dialog" aria-modal="true" aria-label={t('paysage.ouvrir')}>
          <div class="paysage-cadre">
            <Paysage scene={scene} style={reg.paysageStyle} plein />
            {reg.donjonMeteoSon && <SonsPaysage sons={sonsPlein} vagues={false} />}
            {legende}
            <button class="paysage-fermer" onClick={() => setOuvert(false)} aria-label={t('paysage.fermer')}>
              <Ico n="annuler" />
            </button>
          </div>
          <div class="paysage-resume">
            <ResumeQuete etat={etat} />
          </div>
        </div>
      )}
    </>
  );
}
