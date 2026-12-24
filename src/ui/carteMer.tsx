// 6.60 : la carte marine, dessinée comme une carte de pilote du temps des flibustiers : parchemin,
// roses des vents et leurs lignes de rhumb, cadre gradué, cartouche ; un carré de 160 km par étage.
// Par-dessus (dans l'Atlas comme à la barre), une surcouche vivante : les îles aperçues, le navire
// épinglé qui avance en temps réel, sa route, l'heure d'arrivée estimée, les autres navires.
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Carte, ImagePrete } from '../domaine/cartes';
import { contourIle, dimensionsCarteMer, disposition, proprietaireDe, traitsDeRoute, versCarte } from '../domaine/carteMer';
import type { Donjon } from '../domaine/donjon';
import { hasardAGraine } from '../domaine/hasard';
import type { Lieu, ProprietaireIle } from '../domaine/lieux';
import {
  arriveeEstimee,
  COTE_MER,
  distanceMer,
  etageDe,
  etagesDe,
  naviresEnVue,
  rattraper,
  type Navigation,
  type Pavillon,
} from '../domaine/navigation';
import { base } from '../donnees/base';
import { t } from '../i18n';
import { couleurPavillon } from './galion';

const SEPIA = '#5a3d1c';
const ROMAINS = ['I', 'II', 'III', 'IV'];

// ---------------------------------------------------------------- le fond (l'image de l'Atlas)

/** Une rose des vents ornée : 32 aires, la fleur de lys au nord, l'est marqué d'une croix. */
export function rose(c: CanvasRenderingContext2D, x: number, y: number, R: number) {
  c.save();
  c.translate(x, y);
  // Les anneaux gradués.
  c.strokeStyle = SEPIA;
  for (const [r, w] of [
    [R * 1.02, 2.2],
    [R * 0.94, 1],
    [R * 0.62, 1.2],
  ] as const) {
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  for (let k = 0; k < 128; k++) {
    const a = (k / 128) * Math.PI * 2;
    const l = k % 4 === 0 ? 0.08 : 0.04;
    c.lineWidth = k % 4 === 0 ? 1.2 : 0.6;
    c.beginPath();
    c.moveTo(Math.sin(a) * R * 0.94, -Math.cos(a) * R * 0.94);
    c.lineTo(Math.sin(a) * R * (0.94 + l), -Math.cos(a) * R * (0.94 + l));
    c.stroke();
  }
  // Les pointes : les petites d'abord, les grandes par-dessus ; chaque pointe a sa face claire et sa face sombre.
  const pointe = (a: number, long: number, larg: number, clair: string, sombre: string) => {
    const px = Math.sin(a) * R * long;
    const py = -Math.cos(a) * R * long;
    const gx = Math.sin(a - Math.PI / 2) * R * larg;
    const gy = -Math.cos(a - Math.PI / 2) * R * larg;
    c.fillStyle = sombre;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(px, py);
    c.lineTo(gx, gy);
    c.closePath();
    c.fill();
    c.fillStyle = clair;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(px, py);
    c.lineTo(-gx, -gy);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(40,25,10,0.7)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(gx, gy);
    c.lineTo(px, py);
    c.lineTo(-gx, -gy);
    c.stroke();
  };
  for (let k = 0; k < 32; k++) if (k % 2) pointe((k / 32) * Math.PI * 2, 0.6, 0.05, '#e8d7ad', '#9a7a45');
  for (let k = 0; k < 16; k++) if (k % 2) pointe((k / 16) * Math.PI * 2, 0.74, 0.07, '#d9b85a', '#7a5a22');
  for (let k = 0; k < 8; k++) if (k % 2) pointe((k / 8) * Math.PI * 2, 0.84, 0.1, '#3d6b52', '#1f3d2c');
  for (let k = 0; k < 4; k++) pointe((k / 4) * Math.PI * 2, 0.98, 0.13, k === 0 ? '#c23a2a' : '#2b2b33', k === 0 ? '#7a1a12' : '#0e0e12');
  // Le cœur doré.
  const g = c.createRadialGradient(-R * 0.02, -R * 0.02, 1, 0, 0, R * 0.08);
  g.addColorStop(0, '#f8e7a8');
  g.addColorStop(1, '#a07020');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, R * 0.07, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // La fleur de lys au nord.
  c.translate(0, -R * 1.14);
  const k = R / 120;
  c.scale(k, k);
  c.fillStyle = '#7a1a12';
  c.beginPath();
  c.moveTo(0, -26);
  c.bezierCurveTo(9, -16, 9, -4, 0, 6);
  c.bezierCurveTo(-9, -4, -9, -16, 0, -26);
  c.moveTo(2, 2);
  c.bezierCurveTo(14, -12, 26, -4, 18, 8);
  c.bezierCurveTo(14, 2, 8, 4, 4, 8);
  c.moveTo(-2, 2);
  c.bezierCurveTo(-14, -12, -26, -4, -18, 8);
  c.bezierCurveTo(-14, 2, -8, 4, -4, 8);
  c.fill();
  c.fillRect(-12, 7, 24, 4);
  c.restore();
}

/** Un serpent de mer, ses anneaux qui sortent des vagues. */
function serpent(c: CanvasRenderingContext2D, x: number, y: number, k: number, h: () => number) {
  c.save();
  c.translate(x, y);
  c.scale(k * (h() < 0.5 ? 1 : -1), k);
  c.strokeStyle = SEPIA;
  c.fillStyle = 'rgba(70,110,90,0.55)';
  c.lineWidth = 1.6;
  // La tête, la crête.
  c.beginPath();
  c.moveTo(-60, 0);
  c.bezierCurveTo(-62, -30, -40, -40, -28, -26);
  c.bezierCurveTo(-22, -18, -30, -10, -44, -12);
  c.bezierCurveTo(-46, -6, -46, 0, -44, 0);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(-36, -26, 2, 0, Math.PI * 2);
  c.fillStyle = SEPIA;
  c.fill();
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.moveTo(-52 + i * 5, -34 + i * 2);
    c.lineTo(-50 + i * 5, -44 + i * 3);
    c.stroke();
  }
  // Les anneaux.
  c.fillStyle = 'rgba(70,110,90,0.55)';
  for (let i = 0; i < 3; i++) {
    const x0 = -20 + i * 30;
    c.beginPath();
    c.moveTo(x0, 0);
    c.bezierCurveTo(x0, -26, x0 + 22, -26, x0 + 22, 0);
    c.lineTo(x0 + 16, 0);
    c.bezierCurveTo(x0 + 16, -16, x0 + 6, -16, x0 + 6, 0);
    c.closePath();
    c.fill();
    c.stroke();
  }
  // La queue.
  c.beginPath();
  c.moveTo(70, 0);
  c.bezierCurveTo(78, -18, 92, -20, 98, -30);
  c.bezierCurveTo(92, -12, 84, -4, 80, 0);
  c.closePath();
  c.fill();
  c.stroke();
  // Les vagues autour.
  c.beginPath();
  for (let i = -70; i < 100; i += 12) {
    c.moveTo(i, 2);
    c.quadraticCurveTo(i + 6, -3, i + 12, 2);
  }
  c.stroke();
  c.restore();
}

/** Le fond d'un étage : un carré de mer cerclé d'un cadre gradué, une rose des vents, ses rhumbs. */
function etage(c: CanvasRenderingContext2D, ox: number, oy: number, P: number, n: number, h: () => number) {
  c.save();
  c.translate(ox, oy);
  const m = P * 0.035; // la marge du cadre
  // La mer : un lavis vert d'eau, plus soutenu le long du cadre.
  const lavis = c.createRadialGradient(P / 2, P / 2, P * 0.2, P / 2, P / 2, P * 0.75);
  lavis.addColorStop(0, 'rgba(160,195,185,0.1)');
  lavis.addColorStop(1, 'rgba(120,165,160,0.24)');
  c.fillStyle = lavis;
  c.fillRect(m, m, P - 2 * m, P - 2 * m);
  // Le quadrillage (tous les 20 km).
  c.strokeStyle = 'rgba(90,61,28,0.16)';
  c.lineWidth = 1;
  for (let k = 1; k < 8; k++) {
    const v = m + ((P - 2 * m) * k) / 8;
    c.beginPath();
    c.moveTo(v, m);
    c.lineTo(v, P - m);
    c.moveTo(m, v);
    c.lineTo(P - m, v);
    c.stroke();
  }
  // Les lignes de rhumb : de deux roses, 32 aires chacune (noires, rouges, vertes, comme les portulans).
  c.save();
  c.beginPath();
  c.rect(m, m, P - 2 * m, P - 2 * m);
  c.clip();
  const roses: [number, number, number][] = [
    [P * (0.3 + h() * 0.15), P * (0.62 + h() * 0.12), P * 0.11],
    [P * (0.7 + h() * 0.12), P * (0.24 + h() * 0.1), P * 0.06],
  ];
  for (const [rx, ry] of roses)
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      c.strokeStyle = k % 4 === 0 ? 'rgba(30,25,20,0.28)' : k % 2 === 0 ? 'rgba(160,40,30,0.24)' : 'rgba(40,110,70,0.22)';
      c.lineWidth = k % 4 === 0 ? 1.1 : 0.8;
      c.beginPath();
      c.moveTo(rx, ry);
      c.lineTo(rx + Math.sin(a) * P * 1.5, ry - Math.cos(a) * P * 1.5);
      c.stroke();
    }
  // Les petites vagues dessinées à la plume.
  c.strokeStyle = 'rgba(90,61,28,0.28)';
  c.lineWidth = 1;
  for (let k = 0; k < 70; k++) {
    const x = m + h() * (P - 2 * m);
    const y = m + h() * (P - 2 * m);
    const l = 6 + h() * 10;
    c.beginPath();
    for (let j = 0; j < 3; j++) {
      c.moveTo(x + j * l, y);
      c.quadraticCurveTo(x + j * l + l / 2, y - l * 0.35, x + (j + 1) * l, y);
    }
    c.stroke();
  }
  c.restore();
  // Les roses elles-mêmes.
  rose(c, roses[0]![0], roses[0]![1], roses[0]![2]);
  rose(c, roses[1]![0], roses[1]![1], roses[1]![2]);
  if (h() < 0.8) serpent(c, m + P * (0.15 + h() * 0.6), m + P * (0.12 + h() * 0.75), P / 1100, h);
  // Le cadre : un double filet, et la graduation en damier (tous les 10 km).
  c.strokeStyle = SEPIA;
  c.lineWidth = 3;
  c.strokeRect(m, m, P - 2 * m, P - 2 * m);
  c.lineWidth = 1;
  c.strokeRect(m * 0.45, m * 0.45, P - m * 0.9, P - m * 0.9);
  const pas = (P - 2 * m) / 16;
  for (let k = 0; k < 16; k++) {
    c.fillStyle = k % 2 ? '#2b1f12' : '#efe1bd';
    const e = m * 0.38;
    for (const [x, y, w, hh] of [
      [m + k * pas, m - e, pas, e],
      [m + k * pas, P - m, pas, e],
      [m - e, m + k * pas, e, pas],
      [P - m, m + k * pas, e, pas],
    ] as const) {
      c.fillRect(x, y, w, hh);
      c.strokeRect(x, y, w, hh);
    }
  }
  // Les kilomètres, le long du bord du haut.
  c.fillStyle = SEPIA;
  c.font = `italic ${Math.round(P * 0.011)}px Georgia, serif`;
  c.textAlign = 'center';
  for (let k = 0; k <= 8; k++) c.fillText(`${k * 20}`, m + ((P - 2 * m) * k) / 8, m * 0.38);
  // Le nom de l'étage, dans un cartouche en haut.
  const lw = P * 0.2;
  const lh = P * 0.045;
  c.fillStyle = '#f3e6c4';
  c.strokeStyle = SEPIA;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(P / 2 - lw / 2, m + P * 0.02);
  c.lineTo(P / 2 + lw / 2, m + P * 0.02);
  c.lineTo(P / 2 + lw / 2 + lh * 0.4, m + P * 0.02 + lh / 2);
  c.lineTo(P / 2 + lw / 2, m + P * 0.02 + lh);
  c.lineTo(P / 2 - lw / 2, m + P * 0.02 + lh);
  c.lineTo(P / 2 - lw / 2 - lh * 0.4, m + P * 0.02 + lh / 2);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#3a2410';
  c.font = `${Math.round(lh * 0.62)}px Georgia, serif`;
  c.textBaseline = 'middle';
  c.fillText(t('carteMer.etage', { n: ROMAINS[n] ?? `${n + 1}` }), P / 2, m + P * 0.02 + lh / 2);
  c.restore();
}

/** Le grand cartouche du titre, avec son ruban. */
export function cartouche(c: CanvasRenderingContext2D, x: number, y: number, w: number, nom: string, sous: string) {
  const h = w * 0.36;
  c.save();
  c.translate(x, y);
  c.shadowColor = 'rgba(40,25,10,0.35)';
  c.shadowBlur = w * 0.03;
  c.fillStyle = '#f5e9c8';
  c.strokeStyle = SEPIA;
  c.lineWidth = 3;
  // Un parchemin aux bords roulés.
  c.beginPath();
  c.moveTo(w * 0.06, 0);
  c.lineTo(w * 0.94, 0);
  c.quadraticCurveTo(w, h * 0.5, w * 0.94, h);
  c.lineTo(w * 0.06, h);
  c.quadraticCurveTo(0, h * 0.5, w * 0.06, 0);
  c.closePath();
  c.fill();
  c.shadowBlur = 0;
  c.stroke();
  for (const sx of [0.06, 0.94]) {
    c.beginPath();
    c.ellipse(w * sx, h / 2, w * 0.025, h * 0.5, 0, 0, Math.PI * 2);
    c.fillStyle = '#e2cf9c';
    c.fill();
    c.stroke();
  }
  c.lineWidth = 1;
  c.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
  c.fillStyle = '#3a2410';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let taille = h * 0.3;
  c.font = `italic 700 ${taille}px Georgia, serif`;
  while (c.measureText(nom).width > w * 0.74 && taille > 10) {
    taille -= 2;
    c.font = `italic 700 ${taille}px Georgia, serif`;
  }
  c.fillText(nom, w / 2, h * 0.43);
  c.font = `${h * 0.12}px Georgia, serif`;
  c.fillText(sous, w / 2, h * 0.72);
  c.restore();
}

/** L'image de la carte d'une mer (pour l'Atlas) : JPEG, avec sa vignette. */
export async function dessinerFondMer(etages: number, nom: string, graine = 7): Promise<ImagePrete & { vignette?: string }> {
  const { largeur, hauteur, parEtage: P } = dimensionsCarteMer(etages);
  const { cols } = disposition(etages);
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const c = toile.getContext('2d')!;
  const h = hasardAGraine(graine);
  // Le parchemin : un fond chaud, des taches et des fibres (dessinées petites, puis agrandies : c'est doux).
  c.fillStyle = '#ecd9ad';
  c.fillRect(0, 0, largeur, hauteur);
  const petit = document.createElement('canvas');
  petit.width = Math.ceil(largeur / 8);
  petit.height = Math.ceil(hauteur / 8);
  const pc = petit.getContext('2d')!;
  for (let k = 0; k < (petit.width * petit.height) / 90; k++) {
    const r = 3 + h() * 26;
    const g = pc.createRadialGradient(0, 0, 0, 0, 0, r);
    const sombre = h() < 0.55;
    g.addColorStop(0, sombre ? 'rgba(150,105,45,0.085)' : 'rgba(255,248,222,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    pc.save();
    pc.translate(h() * petit.width, h() * petit.height);
    pc.fillStyle = g;
    pc.beginPath();
    pc.arc(0, 0, r, 0, Math.PI * 2);
    pc.fill();
    pc.restore();
  }
  c.imageSmoothingQuality = 'high';
  c.drawImage(petit, 0, 0, largeur, hauteur);
  c.strokeStyle = 'rgba(110,80,40,0.06)';
  c.lineWidth = 1;
  for (let k = 0; k < (largeur * hauteur) / 6000; k++) {
    const x = h() * largeur;
    const y = h() * hauteur;
    const a = h() * Math.PI;
    const l = 4 + h() * 14;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  // Les étages.
  for (let e = 0; e < etages; e++) etage(c, (e % cols) * P, Math.floor(e / cols) * P, P, e, h);
  // Le titre : dans le carré laissé libre (trois étages), sinon en haut à gauche du premier.
  const sous = t('carteMer.sous', { km: (cols * COTE_MER) / 1000 });
  if (etages === 3) {
    cartouche(c, P + P * 0.15, P + P * 0.32, P * 0.7, nom, sous);
    rose(c, P * 1.5, P * 1.72, P * 0.14);
  } else cartouche(c, P * 0.07, P * 0.09, P * (etages === 1 ? 0.42 : 0.36), nom, sous);
  // Le bord usé du parchemin : une ombre brune vers les coins.
  const v = c.createRadialGradient(largeur / 2, hauteur / 2, Math.min(largeur, hauteur) * 0.35, largeur / 2, hauteur / 2, Math.hypot(largeur, hauteur) * 0.55);
  v.addColorStop(0, 'rgba(90,60,20,0)');
  v.addColorStop(1, 'rgba(90,60,20,0.32)');
  c.fillStyle = v;
  c.fillRect(0, 0, largeur, hauteur);
  const blob: Blob = await new Promise((ok, ko) => toile.toBlob((b) => (b ? ok(b) : ko(new Error('toBlob'))), 'image/jpeg', 0.86));
  const vt = document.createElement('canvas');
  const k = 360 / Math.max(largeur, hauteur);
  vt.width = Math.round(largeur * k);
  vt.height = Math.round(hauteur * k);
  vt.getContext('2d')!.drawImage(toile, 0, 0, vt.width, vt.height);
  return { type: 'image/jpeg', donnees: await blob.arrayBuffer(), largeur, hauteur, vignette: vt.toDataURL('image/jpeg', 0.72) };
}

// ---------------------------------------------------------------- la surcouche vivante

const drapeaux = new Map<string, string>();
/** Un petit pavillon (data URL), pour la carte. */
export function urlPavillon(p: Pavillon): string {
  let u = drapeaux.get(p);
  if (u) return u;
  const c = document.createElement('canvas');
  c.width = 30;
  c.height = 20;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(30, 20);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 30; x++) {
      const col = couleurPavillon(p, x / 30, y / 20);
      img.data.set([col[0] * 255, col[1] * 255, col[2] * 255, 255], (y * 30 + x) * 4);
    }
  ctx.putImageData(img, 0, 0);
  u = c.toDataURL();
  drapeaux.set(p, u);
  return u;
}

/** Une durée réelle, lisible : « 3 h 10 », « 2 j 4 h », « 25 min ». */
export function duree(s: number): string {
  if (s < 3600) return t('carteMer.min', { n: Math.max(1, Math.round(s / 60)) });
  if (s < 86400) return t('carteMer.heures', { h: Math.floor(s / 3600), m: String(Math.round((s % 3600) / 60)).padStart(2, '0') });
  return t('carteMer.jours', { j: Math.floor(s / 86400), h: Math.round((s % 86400) / 3600) });
}

/** La navigation d'une mer, avancée jusqu'à maintenant (pour la regarder, sans l'enregistrer), une fois par seconde. */
export function useNavVivante(donjonId: string | undefined, fournie?: Navigation): { d?: Donjon; nav?: Navigation; lieux: Lieu[] } {
  const [d, setD] = useState<Donjon>();
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [maintenant, setMaintenant] = useState(() => new Date());
  useEffect(() => {
    if (!donjonId) return;
    const relire = async () => {
      setD(await base.donjons.get(donjonId));
      setLieux((await base.lieux.toArray()).filter((l) => l.ile?.donjonId === donjonId));
    };
    void relire();
    const a = setInterval(() => setMaintenant(new Date()), 1000);
    const b = setInterval(() => void relire(), 5000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, [donjonId]);
  const nav = useMemo(() => fournie ?? (d?.mer?.nav ? rattraper(d.mer.nav, maintenant).nav : undefined), [fournie, d, maintenant]);
  return { ...(d ? { d } : {}), ...(nav ? { nav } : {}), lieux };
}

function Proprio({ p, x, y }: { p: ProprietaireIle; x: number; y: number }) {
  if (p === 'compagnie')
    return (
      <text x={x} y={y + 5} class="cm-couronne">
        ♛
      </text>
    );
  return <image href={urlPavillon(p)} x={x} y={y - 6} width={15} height={10} preserveAspectRatio="none" />;
}

/** Un navire vu de haut, la proue vers le haut. */
const COQUE = 'M0,-12 C5,-7 6,3 4.5,10 L-4.5,10 C-6,3 -5,-7 0,-12 Z';

/**
 * La surcouche, en pixels de la carte (largeur × hauteur), contre-zoomée de `s` pour garder les
 * pastilles lisibles. `navire` : dessiner notre navire (épinglé, ou à la barre).
 */
export function SurcoucheMer({
  carte,
  donjonId,
  s,
  navFournie,
  navire,
}: {
  carte: Pick<Carte, 'largeur' | 'hauteur'>;
  donjonId: string;
  s: number;
  navFournie?: Navigation;
  navire?: boolean;
}) {
  const { nav, lieux } = useNavVivante(donjonId, navFournie);
  if (!nav) return null;
  const L = carte.largeur;
  const H = carte.hauteur;
  const etages = etagesDe(nav);
  const { cols } = disposition(etages);
  const pxParM = L / cols / COTE_MER;
  const z = 1 / s;
  const P = (e: number, x: number, y: number) => {
    const p = versCarte(etages, e, x, y);
    return [p.x * L, p.y * H] as const;
  };
  const marquees = lieux.filter((l) => l.ile && Object.keys(l.positions ?? {}).length).map((l) => l.ile!.id);
  const montrer = navire ?? nav.epingle;
  const [nx, ny] = P(nav.etage, nav.x, nav.y);
  const eta = montrer ? arriveeEstimee(nav, marquees) : undefined;
  const autres = montrer ? naviresEnVue(nav, new Date()).filter((a) => a.suit || distanceMer(nav.x, nav.y, a.x, a.y) < 12000) : [];
  const iles = Array.from({ length: etages }, (_, e) =>
    etageDe(nav.graine, e, etages)
      .iles.filter((i) => nav.vues.includes(i.id))
      .map((i) => ({ i, e })),
  ).flat();
  const deg = (r: number) => (r * 180) / Math.PI;
  return (
    <svg class="surcouche-mer" width={L} height={H} viewBox={`0 0 ${L} ${H}`} aria-hidden="true">
      <defs>
        <pattern id="cm-hachures" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(60,70,30,0.45)" stroke-width="1.2" />
        </pattern>
      </defs>
      {/* Les îles aperçues : trois traits d'eau autour, la grève, la terre hachurée, le sommet. */}
      {iles.map(({ i, e }) => {
        const [cx, cy] = P(e, i.x, i.y);
        // À l'échelle ; mais jamais moins de sept pixels à l'écran, pour qu'on la voie à tout zoom.
        const k = Math.max(pxParM, 7 / s / i.r);
        const pts = (f: number) =>
          contourIle(i)
            .map(([x, y]) => `${(cx + x * k * f).toFixed(1)},${(cy + y * k * f).toFixed(1)}`)
            .join(' ');
        const lieu = lieux.find((l) => l.ile?.id === i.id);
        const proprio = proprietaireDe(i, lieu);
        const r = i.r * k;
        return (
          <g key={i.id}>
            <polygon points={pts(1.55)} class="cm-eau3" vector-effect="non-scaling-stroke" />
            <polygon points={pts(1.33)} class="cm-eau2" vector-effect="non-scaling-stroke" />
            <polygon points={pts(1.15)} class="cm-eau1" vector-effect="non-scaling-stroke" />
            <polygon points={pts(1)} class="cm-greve" vector-effect="non-scaling-stroke" />
            <polygon points={pts(0.72)} class="cm-terre" />
            <polygon points={pts(0.72)} fill="url(#cm-hachures)" />
            <path d={`M${cx - r * 0.25},${cy + r * 0.1} L${cx},${cy - r * 0.28} L${cx + r * 0.25},${cy + r * 0.1}`} class="cm-mont" vector-effect="non-scaling-stroke" />
            <g transform={`translate(${cx},${cy + r * 1.6}) scale(${z})`}>
              <text class={lieu?.positions && Object.keys(lieu.positions).length ? 'cm-nom marquee' : 'cm-nom'} y={12}>
                {i.nom}
              </text>
              {proprio && <Proprio p={proprio} x={-7} y={-2} />}
            </g>
          </g>
        );
      })}
      {/* Notre route récente : des pointillés. */}
      {montrer &&
        traitsDeRoute(nav).map((tr, k) => (
          <polyline key={k} class="cm-route" points={tr.map((p) => `${p.x * L},${p.y * H}`).join(' ')} vector-effect="non-scaling-stroke" />
        ))}
      {autres.map((a) => {
        const [ax, ay] = P(nav.etage, a.x, a.y);
        return (
          <g key={a.id} transform={`translate(${ax},${ay}) scale(${z})`}>
            <g transform={`rotate(${deg(a.cap)}) scale(0.7)`}>
              <path d={COQUE} class={a.suit ? 'cm-navire suit' : 'cm-navire autre'} />
            </g>
            <image href={urlPavillon(a.pavillon)} x={6} y={-14} width={12} height={8} preserveAspectRatio="none" />
          </g>
        );
      })}
      {montrer && eta && (
        <line
          class="cm-cap"
          x1={nx}
          y1={ny}
          x2={P(nav.etage, eta.ile.x, eta.ile.y)[0]}
          y2={P(nav.etage, eta.ile.x, eta.ile.y)[1]}
          vector-effect="non-scaling-stroke"
        />
      )}
      {montrer && (
        <g transform={`translate(${nx},${ny}) scale(${z})`}>
          <circle r={14} class="cm-onde" />
          <g transform={`rotate(${deg(nav.cap)})`}>
            <path d={COQUE} class="cm-navire moi" />
            <line x1={-6} y1={-3} x2={6} y2={-3} class="cm-vergue" />
            <line x1={-7} y1={3} x2={7} y2={3} class="cm-vergue" />
          </g>
          <image href={urlPavillon(nav.pavillon)} x={8} y={-20} width={15} height={10} preserveAspectRatio="none" />
          {eta && (
            <g class="cm-eta" transform="translate(0, 26)">
              <rect x={-92} y={-11} width={184} height={30} rx={6} />
              <text y={1}>{t('carteMer.vers', { ile: eta.ile.nom })}</text>
              <text y={14} class="cm-eta-heure">
                {t('carteMer.arrivee', {
                  d: duree(eta.secondes),
                  h: new Date(Date.now() + eta.secondes * 1000).toLocaleString(undefined, { weekday: eta.secondes > 86400 ? 'short' : undefined, hour: '2-digit', minute: '2-digit' }),
                })}
              </text>
            </g>
          )}
        </g>
      )}
    </svg>
  );
}

/** Le centre du navire sur la carte (en fractions), pour y viser la vue. */
export function positionNavireCarte(nav: Navigation): { x: number; y: number } {
  return versCarte(etagesDe(nav), nav.etage, nav.x, nav.y);
}
