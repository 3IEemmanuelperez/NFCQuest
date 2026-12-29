// 6.57 : le donjon Nature (en Bêta) : la marche dans un relief, vue par lancer de rayons comme le Horizon Engine
// du PicoCalc. Le ciel suit l'heure du téléphone (le soleil, la lune, les étoiles), le relief se colore selon
// l'altitude et se fond dans la brume au loin ; au bout, la tour du point B et son feu. On marche comme dans le
// crawler, pas à pas, et un doigt gardé sur une flèche fait marcher sans s'arrêter.
import { meteoDuDonjon } from '../domaine/intemperies';
import { lireEtat } from '../domaine/jeu';
import { hasardDeLaDemiJournee, saisonReelle, tirerMeteo, type TypeMeteo } from '../domaine/meteo';
import { Intemperies } from './intemperies';
import { CarteDuCiel } from './carteDuCiel';
import { heureEquivalente, type CielReel } from '../domaine/cielReel';
import { cielActuel } from './cielVivant';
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
  etageNature,
  hauteurCase,
  hauteurEn,
  lignesDe,
  marcher,
  placerZeppelin,
  presDuZeppelin,
  placerAvion,
  presDeLAvion,
  MOYEN,
  ROC,
  type GesteNature,
  type PlaceEnvol,
  type Nature,
  type Obstacle,
  type StyleDirigeable,
} from '../domaine/nature';
import { rencontreDuDonjon } from '../domaine/peuplement';
import { FACTEUR_RENCONTRES } from '../domaine/reglages';
import { chargerBestiaireComplet, type Univers } from '../domaine/univers';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { CarteNaturePlein } from './carteNature';
import { ChoixEnvol, journalEmbarque } from './zeppelin';
import { EcranBivouac } from './bivouac';
import { ChoixConduite, routePres } from './conduite';
import { vaisseauPerso } from './vaisseauxPerso';
import { Bouton } from './commun';
import { engagerCreature } from './melee';
import { allerA } from './navigation';
import { useReglages } from './reglages';
import { usePleinEcran } from './pleinEcran';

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

/** 6.96 : le sable du désert : des creux ocre aux crêtes dorées ; la roche des inselbergs. */
function couleurSable(h: number, x: number, y: number): Rgb {
  if (h >= ROC) return [150, 98, 70];
  const grain = ((x * 7 + y * 13) % 5) * 2;
  return melange([196, 146, 92], [238, 200, 140], Math.max(0, Math.min(1, (h - 70) / 110))).map((v) => v + grain) as Rgb;
}

/** 6.88 : les vrais astres sur l'image (un pixel par radian ici vaut W / FOV, à l'horizontale comme en hauteur). */
function peindreCielReel(p: Uint8ClampedArray, cr: CielReel, dir: number, degage: number) {
  const k = W / FOV;
  const point = (v: readonly number[], f: (x: number, y: number) => void) => {
    if (v[1]! <= 0.005) return;
    const rel = Math.atan2(Math.sin(Math.atan2(v[2]!, v[0]!) - dir), Math.cos(Math.atan2(v[2]!, v[0]!) - dir));
    if (Math.abs(rel) > FOV / 2 + 0.05) return;
    const y = HORIZON - Math.asin(Math.min(1, v[1]!)) * k;
    if (y < 0) return;
    f(W / 2 + rel * k, y);
  };
  const ajouter = (x: number, y: number, r: number, g: number, b: number) => {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || xi >= W || yi < 0 || yi >= HORIZON) return;
    const i = (yi * W + xi) * 4;
    p[i] = Math.min(255, p[i]! + r);
    p[i + 1] = Math.min(255, p[i + 1]! + g);
    p[i + 2] = Math.min(255, p[i + 2]! + b);
  };
  // Sous un ciel couvert (pluie, neige, brouillard), les étoiles se cachent, et la lune n'est plus qu'une lueur.
  const voile = cr.nuit * degage;
  if (voile > 0.05) {
    const e = cr.etoiles;
    for (let i = 0; i < e.length; i += 7) {
      const mag = e[i + 3]!;
      const v = Math.max(0, Math.min(255, (5.6 - mag) * 60)) * Math.min(1, voile * 1.6 - mag * 0.1);
      if (v < 12) continue;
      point([e[i]!, e[i + 1]!, e[i + 2]!], (x, y) => ajouter(x, y, v * e[i + 4]!, v * e[i + 5]!, v * e[i + 6]!));
    }
    for (const pl of cr.planetes) point(pl.dir, (x, y) => ajouter(x, y, 240 * voile, 230 * voile, 200 * voile));
  }
  // La lune : un petit disque, éclairé du côté du soleil.
  point(cr.lune, (x, y) => {
    const s = cr.soleil;
    const cote = Math.sign(Math.sin(Math.atan2(s[2], s[0]) - Math.atan2(cr.lune[2], cr.lune[0]))) || 1;
    const R = 3.2;
    const e = 1 - 2 * cr.eclairee;
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const r2 = (dx * dx + dy * dy) / (R * R);
        if (r2 > 1) continue;
        const u = (dx / R) * cote;
        const lim = e * Math.sqrt(Math.max(0, 1 - (dy * dy) / (R * R)));
        const lit = (u > lim ? 1 : 0.06) * (0.15 + 0.85 * degage);
        ajouter(x + dx, y + dy, 235 * lit, 232 * lit, 215 * lit);
      }
  });
}

/** Dessiner une image : le ciel, ses astres, le relief colonne par colonne, puis la tour et son feu. */
function dessiner(ctx: CanvasRenderingContext2D, img: ImageData, nat: Nature, px: number, py: number, dir: number, heure: number, temps: number, cr?: CielReel, degage = 1) {
  const { hm, n } = nat;
  const nh = lignesDe(nat);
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
  // 6.88 : le vrai ciel : les vraies étoiles, les planètes et la lune, à leur place (le nord est en haut de la carte).
  if (cr) peindreCielReel(p, cr, dir, degage);
  // Les étoiles, la nuit : toujours les mêmes, qui tournent avec le regard.
  else if (ciel.nuit > 0.2)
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
  // 6.96 : au désert, une brume de chaleur, couleur de sable.
  const brume = nat.desert ? melange(ciel.bas, [236, 206, 160], 0.4 * (1 - ciel.nuit)) : ciel.bas;
  const eye = hauteurEn(hm, n, px, py, nh) + YEUX;
  const dB = Math.hypot(nat.b.x + 0.5 - px, nat.b.y + 0.5 - py);
  const occl = new Int16Array(W).fill(H);
  // 6.61 : le zeppelin amarré, s'il est là : on note aussi ce qui le cache.
  const zep = nat.zep?.pose && !nat.aBord ? nat.zep : undefined;
  const dZ = zep ? Math.hypot(zep.x - px, zep.y - py) : Infinity;
  const occlZ = new Int16Array(W).fill(H);
  // 6.70 : l'avion sur sa piste, et ce qui le cache.
  const av = nat.av?.pose && !nat.aBordAvion ? nat.av : undefined;
  const dA = av ? Math.hypot(av.x - px, av.y - py) : Infinity;
  const occlA = new Int16Array(W).fill(H);
  const loin = Math.min(110, Math.max(n, nh) * 1.2);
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
    let noteZ = false;
    let noteA = false;
    while (z < loin && ybuf > 0) {
      const wx = px + dx * z;
      const wy = py + dy * z;
      const cx = Math.floor(wx);
      const cy = Math.floor(wy);
      // Au près, la hauteur est lissée entre quatre cases ; au loin, la case suffit.
      const hh = cx < 0 || cy < 0 || cx >= n || cy >= nh ? 0 : z < 24 ? hauteurEn(hm, n, wx - 0.5, wy - 0.5, nh) : hauteurCase(hm, n, cx, cy, nh);
      const dz = z * corr;
      if (!noteB && z >= dB) {
        occl[col] = ybuf;
        noteB = true;
      }
      if (!noteZ && z >= dZ - 2) {
        occlZ[col] = ybuf;
        noteZ = true;
      }
      if (!noteA && z >= dA - 1) {
        occlA[col] = ybuf;
        noteA = true;
      }
      const y = Math.floor(HORIZON + ((eye - Math.max(hh, EAU)) * ECHELLE) / (dz * 8));
      if (y < ybuf) {
        // L'ombre des pentes : le versant tourné vers l'ouest s'éclaire, l'autre s'assombrit.
        const pente = hh - (z < 24 ? hauteurEn(hm, n, wx - 1.5, wy - 0.5, nh) : hauteurCase(hm, n, cx - 1, cy, nh));
        let c = nat.desert ? couleurSable(hh, cx, cy) : couleurSol(hh, cx, cy);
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
    if (!noteZ) occlZ[col] = ybuf;
    if (!noteA) occlA[col] = ybuf;
  }
  // La tour du point B : une flèche de pierre, cachée par ce qui est devant elle.
  const rel = angleDuFeu({ px, py, dir, b: nat.b });
  if (Math.abs(rel) < FOV / 2 + 0.2 && dB > 0.6) {
    const dperp = dB * Math.cos(rel) * 8;
    const cx = W / 2 + (Math.tan(rel) / Math.tan(FOV / 2)) * (W / 2);
    const hb = Math.max(hauteurCase(hm, n, nat.b.x, nat.b.y, nh), EAU);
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
  const style = nat.zepStyle ?? 'moderne';
  if (zep) dessinerZeppelinAuSol(ctx, zep, px, py, dir, eye, hm, n, nh, occlZ, ciel.nuit, style);
  // 6.70 : l'avion sur sa piste (le plus proche des deux devant l'autre).
  if (av) dessinerAvionAuSol(ctx, av, px, py, dir, eye, hm, n, nh, occlA, ciel.nuit);
  if (zep && av && dZ < dA) dessinerZeppelinAuSol(ctx, zep, px, py, dir, eye, hm, n, nh, occlZ, ciel.nuit, style);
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

/**
 * 6.61 : le zeppelin amarré, vu depuis le sol : une enveloppe argentée qui flotte au-dessus de l'herbe, ses
 * empennages, sa nacelle aux fenêtres éclairées, son ombre ; à demi caché par ce qui est devant lui.
 */
function dessinerZeppelinAuSol(
  ctx: CanvasRenderingContext2D,
  zep: { x: number; y: number; cap: number },
  px: number,
  py: number,
  dir: number,
  eye: number,
  hm: number[],
  n: number,
  nh: number,
  occl: Int16Array,
  nuit: number,
  /** 6.71 : la version steampunk (toile et laiton, coque de bois) ; 6.74 : le Questafière, ou l'USS Questerprise. */
  style: StyleDirigeable = 'moderne',
) {
  const vapeur = style === 'steampunk';
  const dx = zep.x - px;
  const dy = zep.y - py;
  const d = Math.hypot(dx, dy);
  if (d < 0.8) return;
  const rel = Math.atan2(Math.sin(Math.atan2(dy, dx) - dir), Math.cos(Math.atan2(dy, dx) - dir));
  if (Math.abs(rel) > FOV / 2 + 0.6) return;
  const dperp = d * Math.cos(rel);
  if (dperp < 0.5) return;
  const cx = W / 2 + (Math.tan(rel) / Math.tan(FOV / 2)) * (W / 2);
  const sol = Math.max(hauteurEn(hm, n, zep.x - 0.5, zep.y - 0.5, nh), EAU);
  const parCase = W / 2 / Math.tan(FOV / 2) / dperp;
  const yc = HORIZON + ((eye - sol - 14) * ECHELLE) / (dperp * 8);
  const ysol = HORIZON + ((eye - sol) * ECHELLE) / (dperp * 8);
  // On le voit de flanc ou de bout, selon son cap.
  const flanc = Math.abs(Math.sin(zep.cap - Math.atan2(dy, dx)));
  const demiL = parCase * 2.3 * (0.3 + 0.7 * flanc);
  const demiH = parCase * 0.58;
  const lim = occl[Math.max(0, Math.min(W - 1, Math.round(cx)))] ?? H;
  if (yc - demiH > lim) return;
  ctx.save();
  // Ce qui est devant (le relief) le cache : on ne dessine qu'au-dessus de l'horizon de ce qui le précède.
  ctx.beginPath();
  for (let x = 0; x < W; x++) ctx.rect(x, 0, 1, occl[x]!);
  ctx.clip();
  ctx.fillStyle = 'rgba(20,30,20,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, ysol, demiL * 0.9, Math.max(1, demiH * 0.22), 0, 0, Math.PI * 2);
  ctx.fill();
  const k = 1 - nuit * 0.6;
  const versDroite = Math.cos(zep.cap - Math.atan2(dy, dx) + Math.PI / 2) > 0 ? 1 : -1;
  if (style === 'montgolfiere') {
    // 6.78 : la Questagolfière, posée : la nacelle au sol, l'enveloppe gonflée au-dessus, rouge et or.
    const r = parCase * 0.5;
    const ye = ysol - parCase * 1.35;
    const g = ctx.createLinearGradient(cx - r, 0, cx + r, 0);
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? `rgb(${Math.round(240 * k)},${Math.round(190 * k)},${Math.round(70 * k)})` : `rgb(${Math.round(200 * k)},${Math.round(45 * k)},${Math.round(36 * k)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, ye, r, r * 1.08, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx + r, ye + r * 0.9, cx + r * 0.22, ye + r * 1.25);
    ctx.lineTo(cx - r * 0.22, ye + r * 1.25);
    ctx.quadraticCurveTo(cx - r, ye + r * 0.9, cx - r, ye);
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,30,20,0.7)';
    ctx.lineWidth = Math.max(0.5, parCase * 0.015);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, ye + r * 1.25);
    ctx.lineTo(cx - r * 0.1, ysol - parCase * 0.07);
    ctx.moveTo(cx + r * 0.2, ye + r * 1.25);
    ctx.lineTo(cx + r * 0.1, ysol - parCase * 0.07);
    ctx.stroke();
    ctx.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(108 * k)},${Math.round(60 * k)})`;
    ctx.fillRect(cx - r * 0.12, ysol - parCase * 0.07, r * 0.24, parCase * 0.07);
    ctx.restore();
    return;
  }
  if (style === 'etoiles' || style === 'ombres') {
    // 6.78 : un corsaire de l'espace, en sustentation : une longue coque sombre, sa tour arrière, ses tuyères.
    const noir = style === 'ombres';
    const proue = cx + versDroite * demiL;
    const poupe = cx - versDroite * demiL * 0.95;
    const coque = (v: number) => (noir ? `rgb(${Math.round(v * 0.28 * k)},${Math.round(v * 0.28 * k)},${Math.round(v * 0.32 * k)})` : `rgb(${Math.round(v * 0.62 * k)},${Math.round(v * 0.68 * k)},${Math.round(v * 0.74 * k)})`);
    ctx.fillStyle = coque(150);
    ctx.beginPath();
    ctx.moveTo(poupe, yc - demiH * 0.35);
    ctx.lineTo(proue, yc - demiH * 0.15);
    ctx.lineTo(cx + versDroite * demiL * 0.6, yc + demiH * 0.55);
    ctx.lineTo(poupe, yc + demiH * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = coque(190);
    const tx = poupe + versDroite * demiL * 0.05;
    ctx.fillRect(Math.min(tx, tx + versDroite * demiL * 0.42), yc - demiH * 1.2, demiL * 0.42, demiH * 0.9);
    ctx.fillStyle = noir ? 'rgba(255,80,50,0.95)' : 'rgba(255,190,90,0.95)';
    ctx.fillRect(Math.min(tx, tx + versDroite * demiL * 0.42) + demiL * 0.04, yc - demiH * 0.95, demiL * 0.34, Math.max(1, demiH * 0.12));
    ctx.fillStyle = noir ? 'rgba(255,70,40,0.9)' : 'rgba(255,150,60,0.9)';
    ctx.fillRect(poupe - versDroite * demiL * 0.03 - 1, yc - demiH * 0.2, 2 + demiL * 0.03, demiH * 0.5);
    ctx.restore();
    return;
  }
  if (style === 'questerprise') {
    // 6.74 : l'USS Questerprise, en sustentation : la soucoupe à la proue, le bloc et les réacteurs bleus derrière.
    const proue = cx + versDroite * demiL * 0.42;
    const arriere = cx - versDroite * demiL * 0.45;
    const metal = (v: number) => `rgb(${Math.round(v * 0.94 * k)},${Math.round(v * 0.95 * k)},${Math.round(v * k)})`;
    ctx.fillStyle = metal(150);
    // Les deux réacteurs du bas, et le bloc du haut.
    ctx.fillRect(Math.min(arriere, cx) - demiL * 0.05, yc + demiH * 0.55, Math.abs(cx - arriere) + demiL * 0.1, demiH * 0.35);
    ctx.fillStyle = metal(200);
    ctx.fillRect(Math.min(arriere, cx), yc - demiH * 0.75, Math.abs(cx - arriere) + demiL * 0.05, demiH * 0.6);
    ctx.fillStyle = 'rgba(110,180,255,0.95)';
    ctx.fillRect(arriere - versDroite * demiL * 0.04 - 1, yc - demiH * 0.6, 2 + demiL * 0.03, demiH * 0.3);
    ctx.fillRect(arriere - versDroite * demiL * 0.06 - 1, yc + demiH * 0.6, 2 + demiL * 0.03, demiH * 0.25);
    // La soucoupe : une lentille, son dôme, sa couronne de hublots.
    const rs = demiL * (0.55 + 0.25 * (1 - flanc));
    const g = ctx.createLinearGradient(0, yc - demiH * 0.5, 0, yc + demiH * 0.3);
    g.addColorStop(0, metal(236));
    g.addColorStop(1, metal(140));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(proue, yc - demiH * 0.15, rs, Math.max(1.5, demiH * 0.32), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = metal(210);
    ctx.beginPath();
    ctx.ellipse(proue, yc - demiH * 0.38, rs * 0.16, Math.max(1, demiH * 0.18), 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = nuit > 0.3 ? 'rgba(255,220,150,0.95)' : 'rgba(255,230,180,0.55)';
    for (let i = -6; i <= 6; i++) ctx.fillRect(proue + (i / 7) * rs * 0.95, yc - demiH * 0.17, Math.max(0.8, rs * 0.03), Math.max(0.8, demiH * 0.06));
    ctx.restore();
    return;
  }
  // Les amarres.
  ctx.strokeStyle = 'rgba(60,50,40,0.6)';
  ctx.lineWidth = Math.max(0.5, parCase * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx - demiL * 0.5, yc + demiH * 0.7);
  ctx.lineTo(cx - demiL * 0.7, ysol);
  ctx.moveTo(cx + demiL * 0.5, yc + demiH * 0.7);
  ctx.lineTo(cx + demiL * 0.7, ysol);
  ctx.stroke();
  // L'enveloppe : argent, éclairée par le haut.
  const g = ctx.createLinearGradient(0, yc - demiH, 0, yc + demiH);
  const [c0, c1, c2] = vapeur
    ? [[214, 180, 128], [168, 134, 88], [104, 78, 48]]
    : [[235, 233, 222], [185, 184, 176], [120, 120, 118]];
  g.addColorStop(0, `rgb(${c0![0]! * k},${c0![1]! * k},${c0![2]! * k})`);
  g.addColorStop(0.55, `rgb(${c1![0]! * k},${c1![1]! * k},${c1![2]! * k})`);
  g.addColorStop(1, `rgb(${c2![0]! * k},${c2![1]! * k},${c2![2]! * k})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, yc, demiL, demiH, 0, 0, Math.PI * 2);
  ctx.fill();
  // Les membrures.
  ctx.strokeStyle = vapeur ? `rgba(200,150,60,${0.6 * flanc})` : `rgba(90,90,88,${0.35 * flanc})`;
  ctx.lineWidth = Math.max(0.4, parCase * 0.02);
  for (let i = -3; i <= 3; i++) {
    const x = cx + (i / 4) * demiL;
    const h = demiH * Math.sqrt(Math.max(0, 1 - (i / 4) ** 2));
    ctx.beginPath();
    ctx.moveTo(x, yc - h);
    ctx.lineTo(x, yc + h);
    ctx.stroke();
  }
  // 6.74 : l'anneau-soleil du Questafière, de laiton, autour de l'enveloppe.
  if (vapeur) {
    const xa = cx - versDroite * demiL * 0.28 * flanc;
    ctx.strokeStyle = `rgb(${214 * k},${163 * k},${66 * k})`;
    ctx.lineWidth = Math.max(1, parCase * 0.06);
    ctx.beginPath();
    ctx.ellipse(xa, yc, Math.max(1, demiH * 0.35 * (1 - flanc * 0.7) + 1), demiH * 1.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Les empennages bleu nuit, côté poupe ; la nacelle, côté proue.
  const poupe = cx - versDroite * demiL * 0.92;
  ctx.fillStyle = vapeur ? `rgb(${108 * k},${28 * k},${22 * k})` : `rgb(${30 * k},${40 * k},${82 * k})`;
  ctx.beginPath();
  ctx.moveTo(poupe + versDroite * demiL * 0.2, yc - demiH * 0.6);
  ctx.lineTo(poupe - versDroite * demiL * 0.05, yc - demiH * 1.5);
  ctx.lineTo(poupe - versDroite * demiL * 0.08, yc - demiH * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(poupe + versDroite * demiL * 0.2, yc + demiH * 0.6);
  ctx.lineTo(poupe - versDroite * demiL * 0.05, yc + demiH * 1.5);
  ctx.lineTo(poupe - versDroite * demiL * 0.08, yc + demiH * 0.3);
  ctx.closePath();
  ctx.fill();
  const nx = cx + versDroite * demiL * 0.45 * flanc;
  ctx.fillStyle = vapeur ? `rgb(${110 * k},${68 * k},${34 * k})` : `rgb(${234 * k},${224 * k},${194 * k})`;
  ctx.fillRect(nx - demiL * 0.18 * flanc - 1, yc + demiH * 0.85, demiL * 0.36 * flanc + 2, Math.max(1.5, demiH * (vapeur ? 0.5 : 0.32)));
  ctx.fillStyle = nuit > 0.3 ? 'rgba(255,210,120,0.95)' : 'rgba(80,100,120,0.8)';
  ctx.fillRect(nx - demiL * 0.15 * flanc, yc + demiH * 0.92, demiL * 0.3 * flanc + 1, Math.max(0.8, demiH * 0.12));
  ctx.restore();
}

/**
 * 6.70 : l'avion au sol, vu depuis la piste : un fuselage d'argent, les ailes basses, la dérive haute, ses deux
 * moteurs ; de flanc ou de face selon son cap, à demi caché par ce qui est devant lui.
 */
function dessinerAvionAuSol(
  ctx: CanvasRenderingContext2D,
  av: { x: number; y: number; cap: number },
  px: number,
  py: number,
  dir: number,
  eye: number,
  hm: number[],
  n: number,
  nh: number,
  occl: Int16Array,
  nuit: number,
) {
  const dx = av.x - px;
  const dy = av.y - py;
  const d = Math.hypot(dx, dy);
  if (d < 0.6) return;
  const rel = Math.atan2(Math.sin(Math.atan2(dy, dx) - dir), Math.cos(Math.atan2(dy, dx) - dir));
  if (Math.abs(rel) > FOV / 2 + 0.6) return;
  const dperp = d * Math.cos(rel);
  if (dperp < 0.4) return;
  const cx = W / 2 + (Math.tan(rel) / Math.tan(FOV / 2)) * (W / 2);
  const sol = Math.max(hauteurEn(hm, n, av.x - 0.5, av.y - 0.5, nh), EAU);
  const parCase = W / 2 / Math.tan(FOV / 2) / dperp;
  const ysol = HORIZON + ((eye - sol) * ECHELLE) / (dperp * 8);
  const vise = Math.atan2(dy, dx);
  const flanc = Math.abs(Math.sin(av.cap - vise));
  const face = Math.abs(Math.cos(av.cap - vise));
  // Un avion de 20 m de long et 29 m d'envergure, un peu grandi pour qu'on le voie bien de loin.
  const g0 = 1.7;
  const L = parCase * 0.5 * g0 * (0.25 + 0.75 * flanc);
  const E = parCase * 0.72 * g0 * (0.3 + 0.7 * face);
  const r = parCase * 0.065 * g0;
  const yc = ysol - parCase * 0.16 * g0;
  const lim = occl[Math.max(0, Math.min(W - 1, Math.round(cx)))] ?? H;
  if (yc - r * 3 > lim) return;
  const k = 1 - nuit * 0.6;
  const versDroite = Math.cos(av.cap - vise + Math.PI / 2) > 0 ? 1 : -1;
  ctx.save();
  ctx.beginPath();
  for (let x = 0; x < W; x++) ctx.rect(x, 0, 1, occl[x]!);
  ctx.clip();
  ctx.fillStyle = 'rgba(20,30,20,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, ysol, Math.max(L, E) * 0.9, Math.max(1, parCase * 0.03), 0, 0, Math.PI * 2);
  ctx.fill();
  const metal = (a: number) => `rgb(${Math.round(a * 215 * k)},${Math.round(a * 218 * k)},${Math.round(a * 222 * k)})`;
  // Les ailes (une ligne fine de face, un trait de flanc), puis le fuselage incliné queue basse, la dérive.
  ctx.fillStyle = metal(0.8);
  ctx.fillRect(cx - E, yc + r * 0.4, E * 2, Math.max(1, r * 0.35 + face * r * 0.2));
  ctx.save();
  ctx.translate(cx, yc);
  ctx.rotate(-versDroite * 0.19 * flanc);
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, metal(1.05));
  g.addColorStop(0.5, metal(0.85));
  g.addColorStop(1, metal(0.6));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.max(r, L), r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgb(${30 * k},${50 * k},${105 * k})`;
  ctx.fillRect(-L * 0.8, -r * 0.25, L * 1.5, Math.max(0.6, r * 0.18));
  ctx.fillStyle = metal(0.9);
  ctx.beginPath();
  ctx.moveTo(-versDroite * L * 0.7, -r * 0.6);
  ctx.lineTo(-versDroite * L * 0.98, -r * 3.2);
  ctx.lineTo(-versDroite * L * 1.08, -r * 3.2);
  ctx.lineTo(-versDroite * L * 1.02, -r * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Les deux moteurs, sur les ailes.
  ctx.fillStyle = metal(0.55);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + s * E * 0.38, yc + r * 0.3, Math.max(1, r * 0.55 * (0.6 + 0.4 * flanc)), r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const CAPS = ['nature.cap.e', 'nature.cap.se', 'nature.cap.s', 'nature.cap.so', 'nature.cap.o', 'nature.cap.no', 'nature.cap.n', 'nature.cap.ne'] as const;
const capDe = (dir: number) => t(CAPS[Math.round(((dir % (2 * Math.PI)) + 2 * Math.PI) / (Math.PI / 4)) % 8]!);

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

export function PartieNature({
  initial,
  onSortir,
  onEmbarquer,
  onDonjon,
}: {
  initial: Donjon;
  onSortir: () => void;
  onEmbarquer?: (d: Donjon, appareil: 'zep' | 'avion') => void;
  /** 6.83 : au sommet de l'ascension, on entre dans le donjon. */
  onDonjon?: (d: Donjon) => void;
}) {
  const reg = useReglages();
  // 6.88 : la météo du moment tombe aussi quand on marche (la même que vue du zeppelin, sans la retirer).
  const [typeMeteo, setTypeMeteo] = useState<TypeMeteo>();
  useEffect(() => {
    if (d.nature?.planete) return;
    // 6.96 : au désert, son climat à lui (aride), pas le temps de la journée.
    if (d.nature?.desert) return setTypeMeteo(tirerMeteo('aride', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type);
    void lireEtat(base).then((e) => setTypeMeteo((e.etat === 'E0' ? undefined : e.journee?.meteo?.type) ?? tirerMeteo('tempere', saisonReelle(new Date()), undefined, hasardDeLaDemiJournee()).type));
  }, []);
  const meteoVue = meteoDuDonjon(typeMeteo, reg.donjonMeteos);
  /** La part de ciel dégagé, pour les étoiles. */
  const degage = useRef(1);
  degage.current = !typeMeteo ? 1 : ['clair', 'canicule'].includes(typeMeteo) ? 1 : typeMeteo === 'vent' ? 0.7 : 0;
  // 6.61 : une Nature d'avant le zeppelin le reçoit, amarré près du point A.
  // 6.70 : et l'avion, au bout d'une piste.
  const [d, setD] = useState(() => {
    if (!initial.nature) return initial;
    let nat = initial.nature;
    if (!nat.zep) nat = { ...nat, zep: placerZeppelin(nat) };
    // 6.82 : pas d'avion sur un massif (on y est venu en dirigeable).
    if (!nat.av && !nat.massif) nat = { ...nat, av: placerAvion(nat) };
    return nat === initial.nature ? initial : { ...initial, nature: nat };
  });
  const nat = d.nature!;
  const [message, setMessage] = useState<string>();
  const [carte, setCarte] = useState(false);
  /** 6.88 : la carte du ciel (dans la fenêtre de la carte). */
  const [cielVu, setCielVu] = useState(false);
  const [rencontre, setRencontre] = useState<Rencontre>();
  const pe = usePleinEcran(Boolean(rencontre));
  /** 6.83 : l'écran de Bivouac (l'ascension du massif). */
  const [bivouac, setBivouac] = useState(false);
  /** 6.75 : la case d'où l'on a quitté le terrain d'envol à pied (la scène ne s'y rouvre pas). */
  const [terrainQuitte, setTerrainQuitte] = useState<string>();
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
      const cr = k.planete ? undefined : cielActuel();
      dessiner(c, img, k, v.px, v.py, v.dir, cr ? heureEquivalente(cr) : maintenant.getHours() + maintenant.getMinutes() / 60, ms, cr, degage.current);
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
  const pres = presDuZeppelin(nat);
  const presAvion = presDeLAvion(nat);
  // 6.75 : au terrain d'envol (à côté d'un appareil posé), sauf si l'on vient de choisir d'en repartir à pied.
  const cleTerrain = `${nat.px},${nat.py}`;
  const terrain = (pres || presAvion) && terrainQuitte !== cleTerrain;
  const etages = nat.etages ?? 1;
  const [conduire, setConduire] = useState(false);
  const auVolant = async (id: string) => {
    setConduire(false);
    // 6.112 : le véhicule attend là où l'on peut rouler, au plus près.
    const ici = routePres(nat, nat.px, nat.py);
    const x = await enregistrerDonjon(base, { ...d, nature: { ...d.nature!, auVolant: { perso: id, x: ici.x, y: ici.y, cap: nat.dir } } });
    void noterDonjon(base, t('conduite.journalMonte', { nom: vaisseauPerso(id)?.nom ?? '' }), 'lieu');
    onEmbarquer?.(x, 'zep');
  };
  const embarquer = async (appareil: 'zep' | 'avion' = 'zep', zepStyle?: StyleDirigeable, place?: PlaceEnvol, perso?: string) => {
    // 6.75 : il décolle de là où on l'a vu, au terrain d'envol.
    const pose = place ? { ...place, pose: true } : undefined;
    // 6.99 : son propre vaisseau, ou pas (on oublie celui d'avant).
    // 6.108 : de même pour son propre avion.
    const { vaisseauPerso: _ancien, ...reste } = d.nature!;
    const { avionPerso: _ancienAvion, ...resteAvion } = d.nature!;
    const x = await enregistrerDonjon(base, {
      ...d,
      nature: {
        ...(appareil === 'zep' ? reste : resteAvion),
        ...(appareil === 'avion' ? { aBordAvion: true, ...(pose ? { av: pose } : {}), ...(perso ? { avionPerso: perso } : {}) } : { aBord: true, zepStyle: zepStyle ?? 'moderne', ...(pose ? { zep: pose } : {}), ...(perso ? { vaisseauPerso: perso } : {}) }),
      },
    });
    void noterDonjon(base, journalEmbarque(appareil, zepStyle, d.nom, perso), 'lieu');
    onEmbarquer?.(x, appareil);
  };
  // 6.83 : Bivouac : l'ascension, du massif jusqu'au sommet.
  if (bivouac && nat.massif)
    return (
      <EcranBivouac
        d={d}
        onChange={(x) => setD(x)}
        onDonjon={(x) => onDonjon?.(x)}
        onQuitter={() => setBivouac(false)}
      />
    );
  return (
    <section class="ecran donjon nature">
      <h1>{d.nom}</h1>
      <p class="contexte">
        {t(nat.desert ? 'desert.titre' : 'nature.titre')}
        {etages > 1 ? ` · ${t('zep.etage', { n: ['I', 'II', 'III', 'IV'][etageNature(nat, nat.px, nat.py)] ?? '' })}` : ''} · {t('nature.regard', { cap: capDe(nat.dir) })}
      </p>
      <div class="nature-boussole" aria-live="polite">
        <span class="nature-fleche" style={{ transform: `rotate(${angle}rad)` }} aria-hidden="true">
          ▲
        </span>
        <span>{nat.arrive ? t('nature.feuAtteint') : t('nature.feu', { m: distanceAuFeu(nat).toLocaleString() })}</span>
        <button class="choix mini" onClick={() => setCarte(true)}>
          🗺️ {t('nature.carte')}
        </button>
        {nat.massif && (
          <button class="choix mini" onClick={() => setBivouac(true)}>
            🧗 {nat.ascension?.premier ? t('bivouac.reprendre') : t('bivouac.ascension')}
          </button>
        )}
      </div>
      <div class={`cadre-vue nature-cadre${pe.classe}`}>
        <canvas ref={toile} class="nature-vue" width={W} height={H} role="img" aria-label={t('nature.vueAria')} />
        {meteoVue && <Intemperies meteo={meteoVue} son={reg.donjonMeteoSon} tempete={typeMeteo === 'tempete'} />}
        {pe.boutons}
        {message && <p key={message} class="message-donjon">{message}</p>}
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
      ) : terrain && onEmbarquer ? (
        // 6.75 : au terrain d'envol, la scène de choix : le dirigeable à gauche, l'avion à droite.
        <ChoixEnvol
          key={cleTerrain}
          nat={nat}
          onChoisir={(a, style, place, perso) => void embarquer(a, style, place, perso)}
          onRepartir={() => setTerrainQuitte(cleTerrain)}
        />
      ) : nat.arrive ? (
        <div class="carte nature-arrivee">
          <p class="meteo-titre">🔥 {t('nature.arrivee')}</p>
          <p class="contexte">{t('nature.arriveeAide')}</p>
        </div>
      ) : null}

      {!bloque && <CroixMarche onGeste={geste} />}
      {/* 6.110 : prendre le volant d'un véhicule terrestre du Garage, là où l'on est. */}
      {!bloque && onEmbarquer && !conduire && (
        <Bouton discret onClick={() => setConduire(true)}>
          🚙 {t('conduite.prendre')}
        </Bouton>
      )}
      {conduire && <ChoixConduite onChoisir={(id) => void auVolant(id)} onFermer={() => setConduire(false)} />}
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
      {carte && !cielVu && <CarteNaturePlein d={d} onFermer={() => setCarte(false)} {...(reg.cielReel && !nat.planete ? { onCiel: () => setCielVu(true) } : {})} />}
      {carte && cielVu && <CarteDuCiel onFermer={() => (setCarte(false), setCielVu(false))} onCarte={() => setCielVu(false)} />}
    </section>
  );
}
