// 6.7 : l'état du voyage, en tête de la quête. Un paysage né du terrain, du climat, de la saison et de
// l'heure : le ciel et ses astres d'HorizonEngine, les crêtes fractales en couches (ou en fil de fer),
// les arbres, les bâtisses du lieu, l'eau, le feu du camp. Vivant et léger : nuages, oiseaux, étoiles
// qui scintillent, la météo de la 6.5 en petit. Un toucher l'ouvre en grand, pour contempler.
import { VueCamp } from './vueCamp';
import { etoileDuTrajet, etoilerVoyage, retirerVoyageEtoile, type VoyageEtoile } from '../domaine/voyagesEtoiles';
import { garderPhotoVoyage } from '../domaine/photosVoyage';
import { signalerImages } from './portrait';
import { useEffect, useRef, useState } from 'preact/hooks';
import { hasardAGraine, type Hasard } from '../domaine/hasard';
import { METEOS_DONJON, type MeteoDonjon } from '../domaine/intemperies';
import type { EtatJeu } from '../domaine/jeu';
import { nomTypeLieu, type Lieu } from '../domaine/lieux';
import { nomType, saisonDuJour, type TypeMeteo } from '../domaine/meteo';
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
  voile as voileDuCiel,
  bordDeNeige,
  neigeSurArbres,
  neigeAccumulee,
  fonteParJour,
  graineDe,
} from '../domaine/paysage';
import { poulsAstre, teinteHaloLune, teinteHaloSoleil } from '../domaine/ciel';
import { creerNuages, peindreAstre, peindreNuages, type AstreVivant, type NuageVivant } from './ciel';
import type { StylePaysage } from '../domaine/reglages';
import { NOMS_MOMENTS } from '../domaine/types';
import { libelleDureeReelle, momentDeLHeure, nomTerrain, progressionReelle, resteReelMin } from '../domaine/voyage';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { Ico } from './icones';
import { ambiance, contexte, Intemperies } from './intemperies';
import { useReglages } from './reglages';
import { useChantDuVoyage } from './musiqueVoyage';
import { chargerGroupe, dessinerPerso, FEUILLES, IMAGES_PAR_PAS, type Sens } from './groupe';
import { silhouetteDe, type Silhouette } from './silhouetteVehicule';
import { BandeauEspace } from './bandeauEspace';
import { ecouleDuVoyage, ouDansLeVoyage, voyageCourantId, type OuVoyage } from './voyageCourant';
import { dureeLisible } from '../domaine/voyageLibre';
import { lireVehicule } from '../domaine/vehicules';
import type { Donjon } from '../domaine/donjon';
import type { Terrain } from '../domaine/voyage';
import type { Climat } from '../domaine/meteo';

/** 6.74.2 : l'origine de l'horloge de la marche, commune à tous les paysages. */
const ORIGINE_MARCHE = typeof performance !== 'undefined' ? performance.now() : 0;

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
  /** 6.23 : l'astre qui respire, peint à chaque image (aussi, voilé, derrière un ciel couvert). */
  vivant?: AstreVivant;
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
  /**
   * 6.41 : le parallaxe. Chaque couche sur sa toile, un peu plus large que l'écran (de `marge`) ; `p` dit
   * combien elle glisse (peu au lointain, davantage au premier plan). Le décor, le feu et les fenêtres
   * appartiennent à la couche `plan`.
   */
  couches?: { toile: HTMLCanvasElement; p: number }[];
  marge?: number;
  plan?: number;
}

/** 6.41 : une toile étirée en largeur (de 1 + marge), où l'on peint en coordonnées d'écran ordinaires. */
function toileEtiree(W: number, H: number, dpr: number, etire: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * etire * dpr));
  c.height = Math.max(1, Math.round(H * dpr));
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr * etire, 0, 0, dpr, 0, 0);
  return [c, ctx];
}

function toile(W: number, H: number, dpr: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(W * dpr));
  c.height = Math.max(1, Math.round(H * dpr));
  const ctx = c.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [c, ctx];
}

/**
 * 6.52 : les immeubles d'une couche de la ville : leurs fenêtres en grille (sombres le jour ; la nuit, une sur
 * trois s'allume d'un jaune chaud), ce que portent les toits (antenne, citerne, cheminées), et la neige posée
 * dessus quand il a neigé.
 */
function villeSurCouche(ct: CanvasRenderingContext2D, c: Couche, g: Geo, f: Trace, fil: boolean, ph: { ligne: Rgb; noir: Rgb }, nuit: boolean, scene: Scene) {
  const pied = g.Y(c.pied ?? 0.9);
  const ww = Math.max(1.2, g.L * 0.011 * (0.55 + c.proche));
  const neigeToits = !!scene.enneige || (scene.neigeTombee ?? 0) > 0.25;
  for (const b of c.blocs!) {
    const x0 = b.x0 * g.W;
    const x1 = b.x1 * g.W;
    const top = g.Y(b.y);
    if (x1 < 0 || x0 > g.W) continue;
    const hb = hasardAGraine(b.graine);
    // Les fenêtres, en grille.
    const sx = ww * 2.3;
    const sy = ww * 2.8;
    const cols = Math.max(1, Math.floor((x1 - x0 - ww) / sx));
    const marge = (x1 - x0 - cols * sx + (sx - ww)) / 2;
    for (let y = top + sy * 0.8; y < pied - sy * 0.6; y += sy)
      for (let k = 0; k < cols; k++) {
        const x = x0 + marge + k * sx;
        const allumee = nuit && hb() < 0.32;
        if (fil) {
          if (!allumee && hb() < 0.6) continue;
          ct.strokeStyle = css(ph.ligne, allumee ? 0.9 : 0.25);
          ct.lineWidth = 1;
          ct.strokeRect(x, y, ww, ww * 1.3);
        } else {
          ct.fillStyle = allumee ? `rgba(255, 210, 130, ${0.7 + hb() * 0.3})` : `rgba(10, 12, 20, ${0.28 + 0.2 * c.proche})`;
          ct.fillRect(x, y, ww, ww * 1.3);
        }
      }
    // Ce que porte le toit.
    const m = (x0 + x1) / 2;
    const s = g.L * 0.04 * (0.5 + c.proche);
    ct.fillStyle = f.couleur;
    ct.strokeStyle = f.trait;
    ct.lineWidth = fil ? 1 : Math.max(1, s * 0.06);
    const plein = (x: number, y: number, w: number, hh: number) => (fil ? ct.strokeRect(x, y, w, hh) : ct.fillRect(x, y, w, hh));
    if (b.toit === 'antenne') {
      ct.beginPath();
      ct.moveTo(m, top);
      ct.lineTo(m, top - s * 1.4);
      ct.moveTo(m - s * 0.3, top - s);
      ct.lineTo(m + s * 0.3, top - s);
      ct.stroke();
    } else if (b.toit === 'citerne') {
      const x = x0 + (x1 - x0) * 0.3;
      ct.beginPath();
      ct.moveTo(x - s * 0.25, top);
      ct.lineTo(x - s * 0.2, top - s * 0.5);
      ct.moveTo(x + s * 0.25, top);
      ct.lineTo(x + s * 0.2, top - s * 0.5);
      ct.stroke();
      plein(x - s * 0.35, top - s * 1.1, s * 0.7, s * 0.6);
    } else if (b.toit === 'cheminees') {
      plein(x0 + (x1 - x0) * 0.22, top - s * 0.45, s * 0.22, s * 0.45);
      plein(x0 + (x1 - x0) * 0.62, top - s * 0.32, s * 0.2, s * 0.32);
    }
    // La neige sur le toit (les plats seulement : elle glisse des pignons).
    if (neigeToits && b.toit !== 'pignon' && !fil) {
      ct.fillStyle = `rgba(232, 238, 246, ${0.6 + 0.35 * c.proche})`;
      ct.fillRect(x0, top - Math.max(1, g.L * 0.005 * (1 + c.proche)), x1 - x0, Math.max(1.5, g.L * 0.008 * (1 + c.proche)));
    }
    if (fil) {
      // Le contour de l'immeuble, plus net que la crête.
      ct.strokeStyle = css(ph.ligne, 0.35 + 0.5 * c.proche);
      ct.strokeRect(x0, top, x1 - x0, pied - top);
    }
  }
}

/** 6.52 : la rue du premier plan : la bordure du trottoir, les réverbères (leur halo la nuit). */
function rueDeVille(ct: CanvasRenderingContext2D, c: Couche, g: Geo, f: Trace, fil: boolean, ph: { ligne: Rgb; noir: Rgb }, nuit: boolean, h: Hasard) {
  const y = g.Y(c.y[0]!);
  ct.strokeStyle = fil ? css(ph.ligne, 0.6) : 'rgba(0, 0, 0, 0.35)';
  ct.lineWidth = 1;
  ct.beginPath();
  ct.moveTo(0, y + g.L * 0.012);
  ct.lineTo(g.W, y + g.L * 0.012);
  ct.stroke();
  const pas = g.W / (3 + Math.floor(h() * 2));
  const s = g.L * 0.2;
  for (let x = pas * (0.3 + h() * 0.4); x < g.W; x += pas) {
    if (nuit && !fil) {
      const r = s * 0.55;
      const gr = ct.createRadialGradient(x + s * 0.18, y - s, 0, x + s * 0.18, y - s, r);
      gr.addColorStop(0, 'rgba(255, 214, 150, 0.55)');
      gr.addColorStop(1, 'rgba(255, 214, 150, 0)');
      ct.fillStyle = gr;
      ct.fillRect(x + s * 0.18 - r, y - s - r, 2 * r, 2 * r);
    }
    ct.strokeStyle = fil ? f.trait : 'rgba(18, 18, 24, 0.95)';
    ct.lineWidth = Math.max(1.5, s * 0.03);
    ct.beginPath();
    ct.moveTo(x, y + g.L * 0.01);
    ct.lineTo(x, y - s);
    ct.quadraticCurveTo(x, y - s * 1.06, x + s * 0.18, y - s * 1.02);
    ct.stroke();
    ct.fillStyle = nuit ? (fil ? css(ph.ligne) : 'rgba(255, 226, 170, 0.95)') : fil ? css(ph.noir) : 'rgba(30, 30, 36, 0.95)';
    ct.beginPath();
    ct.ellipse(x + s * 0.18, y - s * 0.98, s * 0.06, s * 0.035, 0, 0, 6.283);
    ct.fill();
  }
}

function peindreFond(scene: Scene, style: StylePaysage, W: number, H: number, dpr: number, marge = 0): Fond {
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
  const couvert = scene.meteo === 'couvert' || scene.meteo === 'pluie' || scene.meteo === 'orage' || scene.meteo === 'neige' || scene.meteo === 'tempete' || scene.meteo === 'brouillard';
  // 6.23 : l'astre n'est plus peint dans le fond : il respire, à chaque image (ui/ciel.ts). On garde sa place.
  // Derrière un ciel couvert ou le brouillard, on le devine encore ; sous la pluie, la neige, l'orage, non.
  const devine = scene.meteo === 'couvert' || scene.meteo === 'brouillard';
  if (!couvert || fil || devine) {
    const marge = H * 0.12;
    const r0 = Math.max(6, g.L * (a.sorte === 'soleil' ? 0.065 : 0.05));
    const x = r0 + a.x * (W - 2 * r0);
    // En grand, l'arc ne monte pas jusqu'en haut de l'écran : le soir reste bas sur l'horizon.
    const y = horizon - Math.min(horizon - marge, g.L * 1.3) * a.hauteur;
    if (!couvert || fil) rep.astre = { x, y, r: r0, sorte: a.sorte };
    const soleil = a.sorte === 'soleil';
    const tt = teinteSoleil(a.hauteur);
    rep.vivant = {
      x,
      y,
      r: soleil && !fil ? r0 + (tt.agrandi * g.L) / 200 : r0,
      sorte: a.sorte,
      disque: soleil ? tt.disque : a.hauteur < 0.2 ? [235, 220, 170] : [242, 242, 235],
      halo: soleil ? teinteHaloSoleil(a.x, a.hauteur, bas) : teinteHaloLune(a.hauteur),
      pouls: poulsAstre(scene.graine, a.sorte),
      voile: couvert && !fil,
      jour: l > 0.6,
    };
  }

  // La terre : les couches, du lointain au premier plan.
  const [terre, ct0] = toile(W, H, dpr);
  // 6.41 : avec le parallaxe, une toile par couche ; on peint dans celle de la couche en cours.
  const toilesCouches = marge > 0 ? cs.map(() => toileEtiree(W, H, dpr, 1 + marge)) : [];
  let ct = toilesCouches[0]?.[1] ?? ct0;
  // 6.40 : la couleur de la brume : le bas du ciel délavé de gris, assombri la nuit.
  const brouillard = scene.meteo === 'brouillard' && !fil;
  // 6.40 : la tempête de neige blanchit tout le lointain, d'un voile plus clair et plus léger que la brume.
  const blizzard = scene.meteo === 'tempete' && !fil;
  const brume: Rgb | undefined = brouillard
    ? melanger(melanger(melanger(bas, [206, 210, 214], 0.55), [0, 0, 0], (1 - l) * 0.75), [40, 48, 70], (1 - l) * 0.35)
    : blizzard
      ? melanger(melanger(melanger(bas, [236, 240, 246], 0.7), [0, 0, 0], (1 - l) * 0.7), [40, 48, 70], (1 - l) * 0.3)
      : undefined;
  // Les ombres chinoises : sous la brume, chaque couche devient une silhouette d'un seul ton, plus sombre de près.
  const silhouette = brouillard ? melanger(brume!, [26, 30, 44], 0.42) : undefined;
  if (blizzard) {
    // Le ciel de la tempête : un blanc gris, sans profondeur.
    cc.fillStyle = css(melanger(bas, [228, 232, 238], 0.6), 0.55);
    cc.fillRect(0, 0, W, H);
  }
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
    if (toilesCouches[i]) ct = toilesCouches[i]![1];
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
      if (silhouette) {
        // 6.40 : la silhouette : un ton plat posé sur la couche, d'autant plus franc qu'elle est proche.
        ct.fillStyle = css(silhouette, 0.38 + 0.3 * c.proche);
        ct.fill();
      }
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
        // La neige perce la brume du lointain mieux que la roche : elle accroche la lumière.
        let blanc = melanger(melanger([238, 243, 248], [0, 0, 0], 1 - l), bas, (1 - c.proche) * 0.4);
        // 6.27 : à l'aube et au couchant, les cimes rosissent (la lumière rasante du soleil bas).
        if (a.sorte === 'soleil' && a.hauteur < 0.3 && !couvert) blanc = melanger(blanc, teinteHaloSoleil(a.x, a.hauteur, bas), 0.38 * (1 - a.hauteur / 0.3));
        const n = c.y.length - 1;
        const limite = crete(h, n, 0.55, 1);
        const sommet = g.Y(Math.min(...c.y));
        // La limite tient de l'altitude (une ligne) et de la crête (elle épouse un peu ses pics et ses cols) :
        // des calottes, pas des dalles. Plus il a neigé, plus elle suit le relief.
        const yAlt = g.Y(c.neige);
        const part = Math.min(1, (yAlt - sommet) / Math.max(1, g.Y(Math.max(...c.y)) - sommet));
        const suit = 0.25 + 0.35 * part;
        const yLimite = (k: number) => (1 - suit) * yAlt + suit * (g.Y(c.y[k]!) + (yAlt - sommet)) + limite[k]! * g.L * 0.06;
        // Le manteau : du blanc franc des cimes à un blanc qui s'éteint vers sa limite (un dégradé, pas un aplat).
        const ombre = melanger(blanc, c.roche ?? c.couleur, 0.16);
        const dg = ct.createLinearGradient(0, sommet, 0, yAlt + (yAlt - sommet) * suit + g.L * 0.06);
        dg.addColorStop(0, css(melanger(blanc, [255, 255, 255], 0.25)));
        dg.addColorStop(0.65, css(blanc));
        dg.addColorStop(1, css(ombre));
        ct.beginPath();
        ct.moveTo(0, -H);
        ct.lineTo(W, -H);
        for (let k = n; k >= 0; k--) ct.lineTo((k / n) * W, yLimite(k));
        ct.closePath();
        ct.fillStyle = dg;
        ct.fill();
        // Sous la limite, la neige descend encore dans les couloirs : une frange au point milieu qui s'efface.
        // (Un tirage à part : la frange ne déplace ni les arbres ni le reste du paysage.)
        const frange = crete(hasardAGraine((scene.graine ^ (0xf4a9 + Math.round(c.proche * 1000))) >>> 0), n, 0.7, 1);
        const fmax = Math.max(1e-6, ...frange.map(Math.abs));
        const profond = g.L * (0.05 + 0.06 * (1 - c.proche));
        const df = ct.createLinearGradient(0, yAlt - g.L * 0.04, 0, yAlt + (yAlt - sommet) * suit + g.L * 0.06 + profond);
        df.addColorStop(0, css(ombre, 0.9));
        df.addColorStop(1, css(ombre, 0));
        ct.beginPath();
        for (let k = 0; k <= n; k++) ct.lineTo((k / n) * W, yLimite(k) - 0.5);
        // Seules les pointes de la frange descendent : des coulées arrondies, pas une bande ni des stalactites.
        lisser(
          ct,
          Array.from({ length: n + 1 }, (_, i) => {
            const k = n - i;
            const v = frange[k]! / fmax;
            return [(k / n) * W, yLimite(k) + Math.pow(Math.max(0, v), 2.5) * profond] as [number, number];
          }),
        );
        ct.closePath();
        ct.fillStyle = df;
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
        // Sur la neige, l'ombre est un bleu froid, pas un noir.
        ct.fillStyle = c.neige !== undefined ? `rgba(70, 92, 140, ${0.22 + 0.14 * l})` : `rgba(18, 22, 48, ${0.2 + 0.16 * l})`;
        ct.fill();
        ct.restore();
      }
      if (silhouette && c.neige !== undefined) {
        // 6.40 : sous la brume, la neige des couches proches s'éteint elle aussi en silhouette ; seules les cimes
        // du lointain gardent leur blanc et sortent de la masse.
        cheminCrete(ct, c, g);
        ct.fillStyle = css(silhouette, 0.15 + 0.55 * c.proche);
        ct.fill();
      }
    }
    // 6.52 : la ville : les fenêtres (éteintes le jour, quelques-unes allumées la nuit), les toits, la neige.
    if (c.blocs) villeSurCouche(ct, c, g, f, fil, ph, nuit, scene);
    if (c.rue) rueDeVille(ct, c, g, f, fil, ph, nuit, h);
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
    if (i === Math.max(0, cs.length - 2) && !scene.urbain) decor(ct, scene, c, g, h, f, rep);
    // L'eau : la mer sous l'horizon, ou un lac entre deux crêtes.
    if (i === 0 && indiceEau === -1) {
      eau(g.Y(Math.max(...c.y)) + 1, H);
      if (h() < 0.7) navire(ct, W * (0.15 + h() * 0.7), g.Y(Math.max(...c.y)) + g.L * 0.08, g.L * 0.07, fil ? f : { plein: true, couleur: css(melanger(c.couleur, [10, 8, 12], 0.5)), trait: css(melanger(c.couleur, [10, 8, 12], 0.5)) });
    }
    if (i === indiceEau) eau(g.Y(Math.max(...c.y)) - 1, cs[i + 1] ? g.Y(Math.min(...cs[i + 1]!.y)) : H);
    // 6.40 : le brouillard. Après chaque couche, un banc de brume noie son pied et tout ce qui est derrière :
    // le lointain, voilé couche après couche, devient une suite d'ombres chinoises, et les plus hauts sommets
    // sortent de la masse. Le premier plan reste plus net (on est dedans, pas derrière).
    if (brume && i < cs.length - 1) {
      const haut = g.Y(Math.min(...c.y));
      const pied = g.Y(Math.max(...c.y));
      const yHaut = haut + (pied - haut) * (blizzard ? 0.1 : 0.32 + 0.18 * c.proche);
      const fort = (0.5 + 0.22 * (1 - c.proche)) * (blizzard ? 0.55 : 1);
      const bg = ct.createLinearGradient(0, yHaut, 0, pied + g.L * 0.04);
      bg.addColorStop(0, css(brume, 0));
      bg.addColorStop(0.55, css(brume, fort * 0.75));
      bg.addColorStop(1, css(brume, fort));
      ct.fillStyle = bg;
      ct.fillRect(0, yHaut, W, H - yHaut);
      // Le dessus du banc ondule : des volutes douces, pas une règle.
      ct.fillStyle = css(brume, fort * 0.35);
      ct.beginPath();
      for (let x = -20; x < W + 40; x += g.L * (0.06 + h() * 0.05)) {
        const r = g.L * (0.04 + h() * 0.05);
        const y = yHaut + (pied - yHaut) * (0.35 + h() * 0.25);
        ct.moveTo(x + r, y);
        ct.ellipse(x, y, r, r * 0.38, 0, 0, 6.283);
      }
      ct.fill();
    }
    // Le chemin ou la route, qui monte du premier plan vers la crête.
    if (i === cs.length - 1 && !scene.urbain && (scene.terrain === 'route' || scene.terrain === 'chemin' || scene.terrain === 'col')) {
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

  // Le camp de la nuit : une tente et un feu au premier plan (sur la couche du décor).
  if (toilesCouches.length) ct = toilesCouches[Math.max(0, cs.length - 2)]![1];
  if (scene.camp && !scene.urbain) {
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
  if (toilesCouches.length)
    return {
      ciel,
      terre,
      rep,
      couches: toilesCouches.map(([toile], i) => ({ toile, p: 0.1 + 0.9 * Math.pow(cs[i]!.proche, 1.2) })),
      marge,
      plan: Math.max(0, cs.length - 2),
    };
  return { ciel, terre, rep };
}

// ---------------------------------------------------------------- l'animation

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

/** 6.41 : le parallaxe : la part de largeur en plus de chaque couche, et la durée d’un aller-retour (lent).
 * 6.45.3 : plus ample et un peu moins lent (0,12 et 150 s ne se voyaient pas sur le bandeau). */
const MARGE_PARALLAXE = 0.22;
const PERIODE_PARALLAXE = 80;
/** 6.74.3 : le temps qu'il faut à la Compagnie pour traverser le paysage, d'un bord à l'autre (en secondes). */
const TRAVERSEE = 48;

/** La toile du paysage : le fond peint une fois, et ce qui vit par-dessus. */
/** 6.68 : la crête du premier plan, en pixels depuis le haut, au point x (paysage fixe, sans parallaxe). */
export function hauteurDuSol(scene: Scene, W: number, H: number, x: number): number {
  return geo(W, H).Y(hauteurEn(couches(scene).at(-1)!, x, W));
}

export function Paysage({
  scene,
  style,
  plein = false,
  fixe = false,
  sansGroupe = false,
  vehicule,
  arrive = false,
}: {
  scene: Scene;
  style: StylePaysage;
  plein?: boolean;
  /** 6.101 : le véhicule du voyage, peint de profil : il remplace la Compagnie qui marche. */
  vehicule?: Silhouette | undefined;
  /** 6.101 : le voyage en temps réel est arrivé : le véhicule se pose et attend. */
  arrive?: boolean;
  /** 6.68 : sans parallaxe (un vaisseau s'y pose). */
  fixe?: boolean;
  /** 6.68 : sans la Compagnie qui marche (elle est ailleurs). */
  sansGroupe?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reg = useReglages();
  // 6.27.1 : l'horloge du ciel survit aux redessins (l'heure réelle redessine chaque minute) : les nuages
  // poursuivent leur route et le souffle des astres ne repart pas de zéro, tant que c'est le même ciel.
  const horloge = useRef({ cle: '', depart: 0 });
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
    let nuages: NuageVivant[] = [];
    // Le temps écoulé depuis la dernière image : les nuages avancent en pixels par seconde.
    let pas = 0;
    let etoiles: Etoile[] = [];
    const vols: Vol[] = [];
    const r = Math.random;
    const preparer = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      if (!W || !H) return;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 6.41 : le parallaxe, si on le veut (et sans le mouvement réduit).
      fond = peindreFond(scene, style, W, H, dpr, reg.paysageParallaxe && !calme && !fixe ? MARGE_PARALLAXE : 0);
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
      // 6.23 : les nuages du jour, peints une fois chacun ; ils glissent ensuite, du lointain au premier plan.
      const ast = astre(scene.heure);
      const { bas } = couleursCiel(scene.heure, scene.meteo);
      nuages = creerNuages(
        {
          graine: scene.graine,
          ...(scene.meteo ? { meteo: scene.meteo } : {}),
          lumiere: l,
          voile: voileDuCiel(scene.meteo),
          cielBas: bas,
          ...(ast.sorte === 'soleil' && ast.hauteur < 0.3 ? { soleilBas: teinteHaloSoleil(ast.x, ast.hauteur, bas) } : {}),
          lune: ast.sorte === 'lune',
          orage: scene.meteo === 'orage',
        },
        W,
        hz,
        dpr,
        fil ? ph.ligne : undefined,
      );
      // Le même ciel qu'il y a un instant : chaque nuage reprend là où il en était.
      const ecoule = (performance.now() - horloge.current.depart) / 1000;
      for (const n of nuages) {
        const tour = W + n.iw + n.l * 0.3;
        n.x = ((((n.x + n.iw + n.v * ecoule) % tour) + tour) % tour) - n.iw;
      }
    };
    const cleCiel = `${scene.graine}|${scene.meteo ?? ''}|${plein}`;
    if (horloge.current.cle !== cleCiel) horloge.current = { cle: cleCiel, depart: performance.now() };
    preparer();
    const oiseaux = l > 0.55 && !['pluie', 'orage', 'neige', 'tempete', 'brouillard'].includes(scene.meteo ?? '');
    // 6.62 : la Compagnie qui marche sur le premier plan (pas au campement, pas en fil de fer, si on le veut).
    const avecGroupe = reg.groupeAnime && !fil && !scene.camp && !sansGroupe && !vehicule;
    let sprites: HTMLImageElement[] | undefined;
    if (avecGroupe)
      void chargerGroupe()
        .then((i) => {
          sprites = i;
          if (calme) dessine();
        })
        .catch(() => undefined);
    const solCouche = couches(scene).at(-1)!;
    let parcours = 0;
    let xGroupe: number | undefined;
    const groupe = (X: (u: number) => number) => {
      if (!sprites) return;
      const g = geo(W, H);
      const h = Math.min(g.L * 0.34, H * 0.32);
      // 6.74.3 : ils marchent, et marchent encore. Toujours de gauche à droite : ils entrent par le bord, hors
      // champ, traversent, sortent tous de l'autre côté ; une fois bien disparus, ils reviennent par le même bord.
      // Une seule horloge pour le bandeau et le plein écran (6.74.2) : au même endroit du chemin dans les deux.
      const ecart = h * 0.4;
      const tg = (performance.now() - ORIGINE_MARCHE) / 1000;
      // Hors champ, avec de la marge : la largeur de la troupe, et le glissement du décor.
      const hors = ecart + h * 0.6 + W * (fond?.marge ?? 0);
      const f = (((tg / TRAVERSEE) % 1) + 1) % 1;
      const centre = -hors + f * (W + 2 * hors);
      const v = xGroupe === undefined ? 0 : centre - xGroupe;
      // Au retour au départ, le saut en arrière ne compte pas pour des pas.
      if (!calme && v > 0) parcours += v;
      xGroupe = centre;
      const sens: Sens = 'droite';
      // Le pas suit le chemin parcouru : quand ils ralentissent, leurs pas aussi.
      // 6.74.1 : en plein écran, les pas s'enchaînent trois fois plus vite (sinon ils glissent, puis sautent d'image).
      const image = Math.floor(parcours / (h * (plein ? 0.085 / 3 : 0.085))) % IMAGES_PAR_PAS;
      const ordre = [0, 1, 2]; // le Paladin en tête, Safa, puis Vesper
      const nuit = Math.max(0, Math.min(1, 1 - l * 1.25));
      for (const k of ordre.slice().reverse()) {
        const uk = centre - (sens === 'droite' ? 1 : -1) * (k - 1) * ecart;
        const y = g.Y(hauteurEn(solCouche, Math.min(W, Math.max(0, uk)), W)) + h * 0.05;
        dessinerPerso(ctx, sprites[k]!, FEUILLES[k]!, sens, (image + k * 2) % IMAGES_PAR_PAS, X(uk), y, h, nuit);
      }
    };
    // 6.101 : le véhicule : il traverse le paysage, de gauche à droite (navire sur l'eau, appareil dans le ciel) ;
    // arrivé, il se pose au milieu et attend.
    const dessinerVehicule = () => {
      if (!vehicule || !fond) return;
      const g = geo(W, H);
      const hz = fond.rep.horizon;
      const navire = vehicule.famille === 'navire';
      const h = navire ? Math.min(g.L * 0.3, H * 0.3) : Math.min(g.L * 0.26, H * 0.24);
      const w = h * vehicule.ratio;
      const tg = (performance.now() - ORIGINE_MARCHE) / 1000;
      const f = (((tg / (TRAVERSEE * 1.4)) % 1) + 1) % 1;
      const x = arrive ? W * 0.56 - w / 2 : -w + f * (W + w);
      const houle = calme ? 0 : Math.sin(tg * (navire ? 1.1 : 0.7)) * h * (navire ? 0.03 : 0.06);
      let bas: number;
      if (navire) bas = fond.rep.eau ? fond.rep.eau.haut + (fond.rep.eau.bas - fond.rep.eau.haut) * 0.45 + h * 0.12 : g.Y(hauteurEn(solCouche, Math.min(W, Math.max(0, x + w / 2)), W));
      else if (arrive) bas = g.Y(hauteurEn(solCouche, Math.min(W, Math.max(0, x + w / 2)), W)) + h * 0.04;
      else bas = hz * 0.62 + h / 2;
      const nuit = Math.max(0, Math.min(1, 1 - l * 1.25));
      ctx.save();
      // La nuit l'assombrit (sauf ses feux, déjà peints plus clairs).
      if (nuit > 0) ctx.filter = `brightness(${(1 - nuit * 0.6).toFixed(2)})`;
      ctx.drawImage(vehicule.toile, x, bas - h + (arrive && !navire ? 0 : houle), w, h);
      ctx.restore();
    };
    let prochainVol = 2 + r() * 6;
    let t = (performance.now() - horloge.current.depart) / 1000;
    let image = 0;
    let dernier = 0;
    // 6.29 : l'air chaud au-dessus du feu. On reprend ce qui est déjà peint dans la colonne d'air, par fines
    // bandes décalées d'une onde qui monte, un peu floutées, puis fondues sur les bords : l'air tremble.
    const tampon = document.createElement('canvas');
    const chaleur = (x: number, base: number, s: number) => {
      const dpr = cv.width / Math.max(1, W);
      const larg = s * 2.6;
      const haut = s * 5;
      const x0 = x - larg / 2;
      const y0 = base - haut;
      const pw = Math.max(1, Math.round(larg * dpr));
      const phh = Math.max(1, Math.round(haut * dpr));
      if (tampon.width !== pw || tampon.height !== phh) {
        tampon.width = pw;
        tampon.height = phh;
      }
      const tc = tampon.getContext('2d');
      if (!tc) return;
      tc.globalCompositeOperation = 'source-over';
      tc.filter = 'none';
      tc.clearRect(0, 0, pw, phh);
      const bandes = Math.max(10, Math.round(phh / 3));
      const hb = phh / bandes;
      for (let i = 0; i < bandes; i++) {
        // u : 0 en haut, 1 au ras des flammes ; l'onde monte (le temps soustrait à la hauteur).
        const u = i / (bandes - 1);
        const yy = i * hb;
        const ampl = s * 0.16 * dpr * (0.25 + 0.75 * u);
        const dx = Math.sin(yy * 0.22 / dpr + t * 7.5) * ampl + Math.sin(yy * 0.09 / dpr + t * 4.1) * ampl * 0.6;
        tc.drawImage(cv, x0 * dpr, y0 * dpr + yy, pw, hb + 1, dx, yy, pw, hb + 1);
      }
      // Un voile flou, plus marqué près du feu.
      tc.filter = `blur(${(0.8 * dpr).toFixed(2)}px)`;
      tc.drawImage(tampon, 0, 0);
      tc.filter = 'none';
      // Les bords s'effacent : une colonne d'air ovale, plus large en bas, qui s'évanouit en montant.
      tc.globalCompositeOperation = 'destination-in';
      const g = tc.createRadialGradient(pw / 2, phh, 0, pw / 2, phh, phh);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      g.addColorStop(0.55, 'rgba(0, 0, 0, 0.6)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      tc.save();
      tc.scale(1, 1);
      tc.fillStyle = g;
      tc.beginPath();
      tc.ellipse(pw / 2, phh, pw / 2, phh, 0, Math.PI, 2 * Math.PI);
      tc.fill();
      tc.restore();
      tc.globalCompositeOperation = 'source-over';
      ctx.drawImage(tampon, x0, y0, larg, haut);
      // Et l'air chaud lui-même, à peine visible : des bouffées tièdes qui montent, s'élargissent et s'éteignent.
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let k = 0; k < 4; k++) {
        const p = (t * 0.32 + k / 4) % 1;
        const by = base + s * 0.4 - p * haut;
        const bx = x + Math.sin(t * 2.1 + k * 1.7) * s * 0.35 * p;
        const rr = s * (0.55 + 1.1 * p);
        const a = 0.13 * Math.sin(Math.PI * Math.min(1, p * 1.15)) * (1 - p * 0.5);
        const g2 = ctx.createRadialGradient(bx, by, 0, bx, by, rr);
        g2.addColorStop(0, `rgba(255, 190, 120, ${a.toFixed(3)})`);
        g2.addColorStop(1, 'rgba(255, 150, 80, 0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.ellipse(bx, by, rr * 0.8, rr, 0, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    };
    const dessine = () => {
      if (!fond) return;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(fond.ciel, 0, 0, W, H);
      for (const e of etoiles) {
        const a = calme ? 0.85 : 0.55 + 0.45 * Math.sin(t * (1.2 + e.phase) + e.phase * 7);
        ctx.fillStyle = fil ? css(ph.ligne, a * 0.8) : `rgba(250, 248, 236, ${a})`;
        ctx.fillRect(e.x, e.y, e.r * 1.4, e.r * 1.4);
      }
      // 6.23 : le soleil ou la lune, qui respire ; puis les nuages, qui passent devant.
      if (fond.rep.vivant) peindreAstre(ctx, fond.rep.vivant, t, calme, fil ? { ligne: ph.ligne } : undefined);
      peindreNuages(ctx, nuages, calme ? 0 : pas, W);
      // 6.41 : les couches glissent lentement, d'un côté puis de l'autre ; le lointain à peine, le premier plan
      // davantage. Le décor, le feu et les fenêtres suivent leur couche.
      let X = (x: number) => x;
      if (fond.couches) {
        const m = W * fond.marge!;
        // 6.74.2 : la même horloge que la marche : le bandeau et le plein écran glissent ensemble.
        const s = Math.sin((2 * Math.PI * ((performance.now() - ORIGINE_MARCHE) / 1000)) / PERIODE_PARALLAXE);
        const decale = (p: number) => -m / 2 + (m / 2) * s * p;
        for (const c of fond.couches) ctx.drawImage(c.toile, decale(c.p), 0, W + m, H);
        const d = decale(fond.couches[fond.plan!]!.p);
        const e = 1 + fond.marge!;
        X = (x: number) => x * e + d;
      } else ctx.drawImage(fond.terre, 0, 0, W, H);
      // La Compagnie, sur la couche du premier plan (elle glisse avec elle).
      if (avecGroupe) {
        if (fond.couches) {
          const m = W * fond.marge!;
          const sn = Math.sin((2 * Math.PI * ((performance.now() - ORIGINE_MARCHE) / 1000)) / PERIODE_PARALLAXE);
          const p1 = fond.couches.at(-1)!.p;
          const d1 = -m / 2 + (m / 2) * sn * p1;
          const e1 = 1 + fond.marge!;
          groupe((u) => u * e1 + d1);
        } else groupe((u) => u);
      }
      if (vehicule && !scene.camp) dessinerVehicule();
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
        ctx.fillRect(X(f.x) - f.s / 2, f.y - f.s / 2, f.s, f.s);
      }
      // Le feu du camp : une lueur qui danse et des flammes.
      if (rep.feu) {
        const { y, s } = rep.feu;
        const x = X(rep.feu.x);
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
          if (!calme) chaleur(x, y - s * 0.9, s);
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
      pas = dt;
      if (oiseaux && t > prochainVol && fond) {
        prochainVol = t + 12 + r() * 18;
        const gauche = r() < 0.5;
        vols.push({ x: gauche ? -20 : W + 20, y: fond.rep.horizon * (0.2 + r() * 0.4), v: (gauche ? 1 : -1) * (0.6 + r() * 0.5), n: 3 + Math.floor(r() * 4), phase: r() * 6 });
      }
      dessine();
    };
    const surTaille = () => {
      preparer();
      pas = 0;
      dessine();
    };
    window.addEventListener('resize', surTaille);
    if (calme) dessine();
    else image = requestAnimationFrame(tour);
    return () => {
      cancelAnimationFrame(image);
      window.removeEventListener('resize', surTaille);
    };
  }, [scene.graine, scene.heure, scene.meteo, scene.camp, scene.decor, scene.saison, scene.climat, scene.terrain, scene.eau, scene.enneige, scene.neigeTombee, style, reg.donjonCouleur, reg.paysageParallaxe, reg.groupeAnime, plein, fixe, sansGroupe, vehicule, arrive]);
  // 6.40 : la tempête de neige se dessine comme une neige poussée par le vent.
  const tempete = scene.meteo === 'tempete';
  const meteo = tempete ? 'neige' : scene.meteo && (METEOS_DONJON as string[]).includes(scene.meteo) ? (scene.meteo as MeteoDonjon) : undefined;
  return (
    <div class={plein ? 'paysage-toile plein' : 'paysage-toile'}>
      <canvas ref={ref} aria-hidden="true" />
      {meteo && (
        <Intemperies
          meteo={meteo}
          son={plein && reg.donjonMeteoSon}
          densite={plein ? 0.8 : 0.45}
          tempete={tempete}
          brumeBasse={meteo === 'brouillard' && style !== 'filDeFer'}
        />
      )}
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
  else if (journee) parts.push(t(quete.ambiance === 'urbain' ? 'paysage.nuitEnVille' : 'paysage.nuitAuCamp'));
  if (journee?.meteo) parts.push(majuscule(nomType(journee.meteo.type)));
  let ou = '';
  if (lieu) ou = `${lieu.nom} · ${nomTypeLieu(lieu.type)}`;
  // 6.52 : une quête urbaine traverse la ville, quel que soit le terrain du trajet.
  else if (journee?.mode === 'en-route' && quete.trajet)
    ou = `${quete.ambiance === 'urbain' ? t('paysage.enVille') : majuscule(nomTerrain(quete.trajet.terrain))}${quete.trajet.enneige ? ` ${t('paysage.enneige')}` : ''} · ${t('paysage.vers', { destination: quete.trajet.destination })}`;
  else if (quete.ambiance === 'urbain') ou = t('paysage.enVille');
  else if (quete.dernierTerrain) ou = majuscule(nomTerrain(quete.dernierTerrain));
  return [parts.join(' · '), ou];
}

/** 6.126.2 : le terrain d'une planète, dans le paysage du bandeau. */
const SOL_PLANETE: Record<string, { terrain: Terrain; climat: Climat; eau?: boolean; enneige?: boolean }> = {
  tellurique: { terrain: 'colline', climat: 'tempere' },
  oceane: { terrain: 'plaine', climat: 'tempere', eau: true },
  glacee: { terrain: 'glacier', climat: 'froid', enneige: true },
  desertique: { terrain: 'plaine', climat: 'aride' },
  lune: { terrain: 'escarpe', climat: 'aride' },
  volcanique: { terrain: 'escarpe', climat: 'aride' },
  luxuriante: { terrain: 'foret', climat: 'tropical', eau: true },
  gazeuse: { terrain: 'plaine', climat: 'tempere' },
};
const SOL_VOYAGE: Record<string, { terrain: Terrain; climat: Climat; eau?: boolean }> = {
  campagne: { terrain: 'plaine', climat: 'tempere' },
  montagnes: { terrain: 'montagne', climat: 'froid' },
  desert: { terrain: 'plaine', climat: 'aride' },
  mer: { terrain: 'eau', climat: 'tempere', eau: true },
  espace: { terrain: 'plaine', climat: 'tempere' },
};

/** 6.126.2 : le paysage d'un vrai voyage : la planète où l'on s'est posé, ou le pays traversé ; l'heure réelle. */
export function sceneDuVraiVoyage(base0: Scene, d: Donjon): Scene {
  const p = d.nature?.planete;
  const sol = p ? (SOL_PLANETE[p.sorte] ?? SOL_PLANETE.tellurique!) : (SOL_VOYAGE[d.voyage!.terrain] ?? SOL_VOYAGE.campagne!);
  const maintenant = new Date();
  return {
    ...base0,
    graine: graineDe(`${d.id}|${p?.corpsId ?? d.voyage!.terrain}`),
    terrain: sol.terrain,
    climat: sol.climat,
    eau: !!sol.eau,
    enneige: 'enneige' in sol ? !!sol.enneige : false,
    heure: maintenant.getHours() + maintenant.getMinutes() / 60,
    camp: false,
    urbain: false,
    decor: undefined,
    neigeTombee: undefined,
  };
}

/** 6.126.2 : les deux lignes du bandeau en vrai voyage : où l'on est, à bord de quoi ; depuis combien de temps. */
export function legendeDuVraiVoyage(d: Donjon, vehicule: string, ou: OuVoyage): [string, string] {
  const p = d.nature?.planete;
  const planete = p?.nom ?? '';
  const sorte = p ? t(`espace.sorte.${p.sorte}` as 'espace.sorte.lune') : '';
  const depuis = t('bandeauVoyage.depuis', { duree: dureeLisible(ecouleDuVoyage(d.id)) });
  const terrain = t(`voyageLibre.terrain.${d.voyage!.terrain}` as 'voyageLibre.terrain.campagne');
  switch (ou) {
    case 'espace':
      return [t('bandeauVoyage.espace', { vehicule }), depuis];
    case 'planeteBord':
      return [t('bandeauVoyage.planeteBord', { vehicule, planete }), `${sorte} · ${depuis}`];
    case 'planetePied':
      return [t('bandeauVoyage.planetePied', { planete }), `${sorte} · ${t('bandeauVoyage.vaisseauPose', { vehicule })}`];
    case 'route':
      return [t('bandeauVoyage.route', { vehicule }), `${terrain} · ${depuis}`];
    case 'mer':
      return [t('bandeauVoyage.mer', { vehicule }), depuis];
    case 'air':
      return [t('bandeauVoyage.air', { vehicule }), `${terrain} · ${depuis}`];
    default:
      return [t('bandeauVoyage.pied', { vehicule }), `${terrain} · ${depuis}`];
  }
}

/** Le bandeau « État du voyage » en tête de l'accueil, et son plein écran. */
export function BandeauVoyage({ etat }: { etat: EtatJeu }) {
  const reg = useReglages();
  const [lieu, setLieu] = useState<Lieu>();
  const [ouvert, setOuvert] = useState(false);
  const [minute, setMinute] = useState(0);
  const bandeau = useRef<HTMLButtonElement>(null);
  // 6.41 : les photos du voyage (un éclair blanc, puis une confirmation).
  const cadrePlein = useRef<HTMLDivElement>(null);
  const [flash, setFlash] = useState(0);
  const [message, setMessage] = useState<'voyage.gardee' | 'voyages.etoile' | 'voyages.retiree'>('voyage.gardee');
  // 6.42 : le voyage en cours est-il étoilé ?
  const [etoile, setEtoile] = useState<VoyageEtoile>();
  const trajetCle = etat.quete?.trajet ? `${etat.quete.id}|${etat.quete.trajet.depuisJour}|${etat.quete.trajet.destination}` : '';
  useEffect(() => {
    if (!etat.quete?.trajet) return setEtoile(undefined);
    void etoileDuTrajet(base, etat.quete.id, etat.quete.trajet).then(setEtoile);
  }, [trajetCle]);
  const lieuId = etat.journee?.lieuId;
  useEffect(() => {
    if (lieuId) base.lieux.get(lieuId).then(setLieu);
    else setLieu(undefined);
  }, [lieuId]);
  // 6.27 : la météo des jours passés, pour la neige qui s'accumule sur les montagnes puis fond.
  const [meteosPassees, setMeteosPassees] = useState<(TypeMeteo | undefined)[]>();
  const queteId = etat.quete?.id;
  const numero = etat.journee?.numero ?? etat.quete?.jourCourant ?? 0;
  useEffect(() => {
    if (!queteId) return;
    let vivant = true;
    base.journees
      .where('queteId')
      .equals(queteId)
      .toArray()
      .then((js) => {
        if (!vivant) return;
        const parNumero = new Map(js.map((j) => [j.numero, j.meteo?.type]));
        // Les dix derniers jours suffisent : au-delà, toute neige aurait fondu… ou couvrirait déjà tout.
        const debut = Math.max(1, numero - 10);
        setMeteosPassees(Array.from({ length: Math.max(0, numero - debut) }, (_, i) => parNumero.get(debut + i)));
      });
    return () => void (vivant = false);
  }, [queteId, numero]);
  // L'heure réelle (option à venir) : le ciel avance d'une minute à l'autre.
  useEffect(() => {
    if (!reg.paysageHeureReelle) return;
    const id = setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => clearInterval(id);
  }, [reg.paysageHeureReelle]);
  // 6.101 : le voyage en temps réel : le véhicule de profil dans le bandeau, l'heure d'arrivée.
  const enRoute = etat.journee?.mode === 'en-route' ? etat.quete?.trajet : undefined;
  const reel = reg.voyageReel ? enRoute?.reel : undefined;
  // 6.124.1 : un vrai voyage du Garage en cours (le plus récent) : le bandeau montre son véhicule (le Faucon dans
  // l'espace, le camion sur la route), tant qu'il dure.
  // 6.126.2 : seulement le voyage où l'on est (le dernier où l'on est entré, pas terminé) ; relu au retour dans l'app.
  const [courant, setCourant] = useState<{ d: Donjon; nom: string }>();
  useEffect(() => {
    let vivant = true;
    const lire = async () => {
      const id = voyageCourantId();
      const d = id ? await base.donjons.get(id) : undefined;
      if (!d?.voyage) return vivant && setCourant(undefined);
      const nom = (await lireVehicule(base, d.voyage.vehicule))?.nom ?? '';
      if (vivant) setCourant({ d, nom });
    };
    void lire();
    const retour = () => document.visibilityState === 'visible' && void lire();
    document.addEventListener('visibilitychange', retour);
    return () => {
      vivant = false;
      document.removeEventListener('visibilitychange', retour);
    };
  }, []);
  const ou: OuVoyage | undefined = courant ? ouDansLeVoyage(courant.d) : undefined;
  // À pied, pas de véhicule : les petits bonshommes marchent.
  const vehId = courant ? (ou === 'planetePied' || ou === 'pied' ? undefined : courant.d.voyage!.vehicule) : reg.voyageReel ? enRoute?.vehicule?.id : undefined;
  const [silhouette, setSilhouette] = useState<Silhouette>();
  useEffect(() => {
    if (!vehId) return setSilhouette(undefined);
    let vivant = true;
    void silhouetteDe(base, vehId).then((s) => vivant && setSilhouette(s));
    return () => void (vivant = false);
  }, [vehId]);
  useEffect(() => {
    if (!reel) return;
    const id = setInterval(() => setMinute((m) => m + 1), 30_000);
    return () => clearInterval(id);
  }, [reel?.debut, reel?.dureeMin]);
  // 6.30 : le chant du voyage, quand on contemple sans rien toucher.
  useChantDuVoyage(bandeau, Boolean(reg.paysage && reg.paysageMusique && etat.quete));
  // 6.43 : le mode veilleuse : tant que le paysage est en plein écran, l'écran ne s'éteint pas. Le téléphone
  // relâche ce verrou quand l'app passe en arrière-plan : on le reprend au retour.
  useEffect(() => {
    if (!ouvert || !reg.veilleuse) return;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!wl) return;
    let verrou: { release: () => Promise<void> } | undefined;
    let vivant = true;
    const prendre = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const v = await wl.request('screen');
        if (vivant) verrou = v;
        else void v.release();
      } catch {
        /* refusé (économie d'énergie) : tant pis */
      }
    };
    void prendre();
    document.addEventListener('visibilitychange', prendre);
    return () => {
      vivant = false;
      document.removeEventListener('visibilitychange', prendre);
      void verrou?.release().catch(() => undefined);
    };
  }, [ouvert, reg.veilleuse]);
  useEffect(() => {
    if (!ouvert) return;
    const echap = (e: KeyboardEvent) => e.key === 'Escape' && setOuvert(false);
    window.addEventListener('keydown', echap);
    return () => window.removeEventListener('keydown', echap);
  }, [ouvert]);
  if (!reg.paysage || !etat.quete) return null;
  void minute;
  const climatIci = lieu?.climat ?? etat.quete.climatActuel ?? etat.quete.climat;
  const neigeAvant = meteosPassees ? neigeAccumulee(meteosPassees, fonteParJour(saisonDuJour(etat.quete.saison, numero), climatIci)) : undefined;
  const sceneQuete = sceneDuVoyage(etat.quete, etat.journee, lieu, reg.paysageHeureReelle ? new Date() : undefined, neigeAvant);
  // 6.126.2 : en vrai voyage, le paysage est celui du voyage (la planète, le pays traversé), à l'heure réelle.
  const scene = courant ? sceneDuVraiVoyage(sceneQuete, courant.d) : sceneQuete;
  const [camp3d, setCamp3d] = useState(false);
  const [ligne1Quete, ligne2Lieu] = legendePaysage(etat, lieu, reg.paysageHeureReelle ? new Date() : undefined);
  const legendeVoyage = courant && ou ? legendeDuVraiVoyage(courant.d, courant.nom, ou) : undefined;
  const ligne1 = legendeVoyage?.[0] ?? ligne1Quete;
  const arrive = courant ? false : reel ? progressionReelle(reel) >= 1 : false;
  const ligne2 = legendeVoyage ? legendeVoyage[1] : reel && enRoute
    ? arrive
      ? t('reel.arrivee', { destination: enRoute.destination })
      : t('reel.enRoute', { destination: enRoute.destination, duree: libelleDureeReelle(resteReelMin(reel)) })
    : ligne2Lieu;
  // Dans l'espace (et seulement là : en vrai voyage, au milieu des étoiles), la nuit étoilée remplace le paysage.
  // 6.126.2 : un vaisseau sur la route d'une quête ne change pas le paysage de la quête en ciel étoilé.
  const espace = ou === 'espace';
  const toile = (plein: boolean) =>
    espace ? (
      <BandeauEspace vehicule={silhouette} arrive={arrive} graine={scene.graine} plein={plein} />
    ) : (
      <Paysage scene={scene} style={reg.paysageStyle} plein={plein} vehicule={silhouette?.famille === 'spatial' && !courant ? undefined : silhouette} arrive={arrive} />
    );
  // 6.124.1 : dans l'espace, pas un bruit (ni vent, ni vagues, ni oiseaux) : le silence.
  const sons = espace ? [] : sonsDuPaysage(scene);
  // En grand, la météo a déjà sa voix (la toile animée) : on n'y ajoute que les sons du beau temps et du feu.
  const sonsPlein = sons.filter((s) => s === 'oiseaux' || s === 'grillons' || s === 'feu');
  const legende = (
    <div class="paysage-texte">
      <p>{ligne1}</p>
      {ligne2 && <p class="paysage-ou">{ligne2}</p>}
    </div>
  );
  // 6.41 : la photo du voyage : la toile du paysage et sa météo animée, réunies telles qu'elles sont à l'écran.
  const photographier = async (cadre: HTMLElement | null) => {
    const toiles = [...(cadre?.querySelectorAll<HTMLCanvasElement>('.paysage-toile canvas') ?? [])];
    const fondT = toiles[0];
    if (!fondT || !fondT.width) return;
    const c = document.createElement('canvas');
    c.width = fondT.width;
    c.height = fondT.height;
    const x = c.getContext('2d')!;
    for (const tl of toiles) x.drawImage(tl, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.9));
    if (!b) return;
    await garderPhotoVoyage(base, { type: 'image/jpeg', donnees: await b.arrayBuffer() }, ligne2 || ligne1);
    signalerImages();
    setMessage('voyage.gardee');
    setFlash((n) => n + 1);
  };
  const boutonPhoto = (cadre: { current: HTMLElement | null }, classe: string) => (
    <button
      class={classe}
      aria-label={t('voyage.prendre')}
      title={t('voyage.prendre')}
      onClick={(e) => {
        e.stopPropagation();
        void photographier(cadre.current);
      }}
    >
      ◉
    </button>
  );
  // 6.42 : étoiler le voyage en cours (avec son paysage et sa photo), ou retirer l'étoile.
  const etoiler = async (cadre: HTMLElement | null) => {
    if (!etat.quete?.trajet) return;
    if (etoile) {
      await retirerVoyageEtoile(base, etoile.id);
      setEtoile(undefined);
      setMessage('voyages.retiree');
      setFlash((n) => n + 1);
      return;
    }
    const toiles = [...(cadre?.querySelectorAll<HTMLCanvasElement>('.paysage-toile canvas') ?? [])];
    let photo: { type: string; donnees: ArrayBuffer } | undefined;
    if (toiles[0]?.width) {
      const c = document.createElement('canvas');
      c.width = toiles[0].width;
      c.height = toiles[0].height;
      const x = c.getContext('2d')!;
      for (const tl of toiles) x.drawImage(tl, 0, 0, c.width, c.height);
      const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85));
      if (b) photo = { type: 'image/jpeg', donnees: await b.arrayBuffer() };
    }
    setEtoile(await etoilerVoyage(base, etat.quete, etat.journee, scene, photo));
    setMessage('voyages.etoile');
    setFlash((n) => n + 1);
  };
  const boutonEtoile = (cadre: { current: HTMLElement | null }, classe: string) =>
    etat.quete?.trajet && (
      <button
        class={`${classe}${etoile ? ' actif' : ''}`}
        aria-pressed={Boolean(etoile)}
        aria-label={etoile ? t('voyages.retirerEtoile') : t('voyages.etoiler')}
        title={etoile ? t('voyages.retirerEtoile') : t('voyages.etoiler')}
        onClick={(e) => {
          e.stopPropagation();
          void etoiler(cadre.current);
        }}
      >
        {etoile ? '★' : '☆'}
      </button>
    );
  const confirmation = flash > 0 && (
    <p key={flash} class="paysage-photo-gardee" role="status">
      {t(message)}
    </p>
  );
  return (
    <>
      <div class="paysage-enveloppe">
        <button ref={bandeau} class="paysage" onClick={() => setOuvert(true)} aria-label={`${t('paysage.ouvrir')} — ${ligne1}${ligne2 ? `, ${ligne2}` : ''}`}>
          {!ouvert && toile(false)}
          {!ouvert && reg.paysageSon && <SonsPaysage sons={sons} vagues cible={bandeau} />}
          {legende}
          {!ouvert && flash > 0 && <span key={flash} class="paysage-eclair" aria-hidden="true" />}
        </button>
        {!ouvert && boutonPhoto(bandeau, 'paysage-photo')}
        {!ouvert && boutonEtoile(bandeau, 'paysage-photo etoile')}
        {!ouvert && confirmation}
      </div>
      {ouvert && (
        <div class="paysage-plein" role="dialog" aria-modal="true" aria-label={t('paysage.ouvrir')}>
          <div class="paysage-cadre" ref={cadrePlein}>
            {toile(true)}
            {flash > 0 && <span key={flash} class="paysage-eclair" aria-hidden="true" />}
            {boutonPhoto(cadrePlein, 'paysage-photo plein')}
            {boutonEtoile(cadrePlein, 'paysage-photo plein etoile')}
            {confirmation}
            {reg.donjonMeteoSon && <SonsPaysage sons={sonsPlein} vagues={false} />}
            {legende}
            {/* 6.90 : la Compagnie dort au camp : le camp en 3D, autour du feu. */}
            {scene.camp && !scene.urbain && (
              <button class="paysage-camp3d" onClick={() => setCamp3d(true)}>
                🏕️ {t('camp.ouvrir')}
              </button>
            )}
            <button class="paysage-fermer" onClick={() => setOuvert(false)} aria-label={t('paysage.fermer')}>
              <Ico n="annuler" />
            </button>
          </div>
        </div>
      )}
      {camp3d && <VueCamp scene={scene} onFermer={() => setCamp3d(false)} />}
    </>
  );
}
