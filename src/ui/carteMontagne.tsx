// 6.125 : la carte du donjon Montagne, dans le style des cartes de la Nature (un atlas ancien) : les teintes
// d'altitude (des prés aux neiges), le relief ombré à la lumière du nord-ouest, les courbes de niveau (maîtresses
// plus marquées, cotées), les forêts semées à la plume, le sentier en tirets rouges, les cairns, le départ et le
// sommet ; par-dessus : nous (et vers où l'on regarde), la tente. Deux échelles : toute la montagne, ou les alentours.
// Le sommet est en haut : on monte vers le haut de la carte.
import { useEffect, useRef, useState } from 'preact/hooks';
import { altitudeSentier, BASE_MONTAGNE, hasard2, hauteurMontagne, LIMITE_ARBRES, progression, sentierV, type EtatMontagne, type GeoMontagne } from '../domaine/montagne';
import { t } from '../i18n';
import { cartouche, rose } from './carteMer';
import { Bouton } from './commun';

type Rgb = [number, number, number];
const SEPIA = '#5a3d1c';

/** Les teintes d'altitude (en mètres), à la manière des atlas. */
const PALIERS: [number, Rgb][] = [
  [0, [196, 208, 146]],
  [800, [180, 200, 128]],
  [1200, [168, 190, 118]],
  [1700, [206, 196, 128]],
  [2200, [214, 182, 120]],
  [2700, [196, 158, 104]],
  [3200, [168, 146, 128]],
  [3700, [200, 194, 190]],
  [5000, [240, 240, 244]],
];
function teinte(h: number, neige: number): Rgb {
  let c: Rgb = [255, 255, 255];
  for (let i = 1; i < PALIERS.length; i++) {
    const [h1, c1] = PALIERS[i]!;
    if (h <= h1) {
      const [h0, c0] = PALIERS[i - 1]!;
      const f = Math.max(0, Math.min(1, (h - h0) / (h1 - h0 || 1)));
      c = [c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, c0[2] + (c1[2] - c0[2]) * f];
      break;
    }
  }
  // Les neiges (au-dessus de la limite de la saison, et toujours tout en haut).
  const n = Math.max(Math.min(1, Math.max(0, (h - neige) / 220)), Math.min(1, Math.max(0, (h - 3350) / 250)));
  return [c[0] + (232 - c[0]) * n, c[1] + (236 - c[1]) * n, c[2] + (244 - c[2]) * n];
}

/** Une grille agrandie en douceur (Catmull-Rom, en lignes puis en colonnes). */
function agrandir(g: Float32Array, gw: number, gh: number, W: number, H: number): Float32Array {
  const src = (x: number, y: number) => g[Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))]!;
  const cr = (p0: number, p1: number, p2: number, p3: number, f: number) => p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
  const lignes = new Float32Array(W * gh);
  for (let x = 0; x < W; x++) {
    const gx = ((x + 0.5) / W) * gw - 0.5;
    const i = Math.floor(gx);
    const f = gx - i;
    for (let y = 0; y < gh; y++) lignes[y * W + x] = cr(src(i - 1, y), src(i, y), src(i + 1, y), src(i + 2, y), f);
  }
  const out = new Float32Array(W * H);
  const L = (x: number, y: number) => lignes[Math.min(gh - 1, Math.max(0, y)) * W + x]!;
  for (let y = 0; y < H; y++) {
    const gy = ((y + 0.5) / H) * gh - 0.5;
    const j = Math.floor(gy);
    const f = gy - j;
    for (let x = 0; x < W; x++) out[y * W + x] = cr(L(x, j - 1), L(x, j), L(x, j + 1), L(x, j + 2), f);
  }
  return out;
}

export type EchelleCarte = 'montagne' | 'alentours';

/** Dessine la carte sur la toile (W de large). */
function dessiner(toile: HTMLCanvasElement, g: GeoMontagne, e: EtatMontagne, nom: string, neige: number, echelle: EchelleCarte) {
  const W = 720;
  // Le cadre : toute la montagne (un peu avant le départ, un peu après le sommet), ou trois kilomètres autour de nous.
  let u0: number;
  let u1: number;
  let v0: number;
  let v1: number;
  if (echelle === 'montagne') {
    u0 = -g.L * 0.05;
    u1 = g.L * 1.05;
    let vmin = Infinity;
    let vmax = -Infinity;
    for (let u = 0; u <= g.L; u += g.L / 200) {
      const v = sentierV(g, u);
      vmin = Math.min(vmin, v);
      vmax = Math.max(vmax, v);
    }
    const marge = Math.max(1600, g.L * 0.18);
    v0 = vmin - marge;
    v1 = vmax + marge;
  } else {
    u0 = e.u - 1900;
    u1 = e.u + 2100;
    v0 = e.v - 1600;
    v1 = e.v + 1600;
  }
  // Les proportions : la hauteur suit, sans dépasser 1,5 fois la largeur (on élargit alors le cadre).
  let H = Math.round((W * (u1 - u0)) / (v1 - v0));
  if (H > W * 1.5) {
    H = Math.round(W * 1.5);
    const vr = ((u1 - u0) * W) / H;
    const vc = (v0 + v1) / 2;
    v0 = vc - vr / 2;
    v1 = vc + vr / 2;
  }
  toile.width = W;
  toile.height = H;
  const c = toile.getContext('2d')!;
  const X = (v: number) => ((v - v0) / (v1 - v0)) * W;
  const Y = (u: number) => ((u1 - u) / (u1 - u0)) * H;
  const mParPx = (v1 - v0) / W;
  // Le relief : une grille de mesures, agrandie en douceur.
  const gw = 190;
  const gh = Math.max(20, Math.round((gw * H) / W));
  const grille = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++)
    for (let i = 0; i < gw; i++) {
      const v = v0 + ((i + 0.5) / gw) * (v1 - v0);
      const u = u1 - ((j + 0.5) / gh) * (u1 - u0);
      grille[j * gw + i] = hauteurMontagne(g, u, v);
    }
  const hz = agrandir(grille, gw, gh, W, H);
  const img = c.createImageData(W, H);
  const p = img.data;
  const lx = -0.6;
  const ly = -0.6;
  const lz = 0.53;
  const iso = echelle === 'montagne' ? (g.sommet > 3600 ? 200 : 100) : 25;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const h = hz[i]!;
      const hd = hz[y * W + Math.min(W - 1, x + 1)]!;
      const hb = hz[Math.min(H - 1, y + 1) * W + x]!;
      const hx = (hd - hz[y * W + Math.max(0, x - 1)]!) / (2 * mParPx);
      const hy = (hb - hz[Math.max(0, y - 1) * W + x]!) / (2 * mParPx);
      let c0 = teinte(h, neige);
      const l = (-hx * lx - hy * ly + lz) / Math.sqrt(hx * hx + hy * hy + 1);
      const k = 0.6 + 0.6 * Math.max(0, l);
      c0 = [c0[0] * k + (k > 1 ? 12 : 0), c0[1] * k + (k > 1 ? 9 : 0), c0[2] * k];
      // Les courbes de niveau ; une maîtresse toutes les cinq, plus marquée.
      const a = Math.floor(h / iso);
      if (a !== Math.floor(hd / iso) || a !== Math.floor(hb / iso)) {
        const maitre = Math.max(a, Math.floor(hd / iso), Math.floor(hb / iso)) % 5 === 0;
        c0 = [c0[0] * (maitre ? 0.6 : 0.8), c0[1] * (maitre ? 0.56 : 0.78), c0[2] * (maitre ? 0.52 : 0.76)];
      }
      const gr = (hasard2(x, y, 77) - 0.5) * 10;
      p[i * 4] = Math.max(0, Math.min(255, c0[0] * 0.92 + 236 * 0.08 + gr));
      p[i * 4 + 1] = Math.max(0, Math.min(255, c0[1] * 0.92 + 220 * 0.08 + gr));
      p[i * 4 + 2] = Math.max(0, Math.min(255, c0[2] * 0.92 + 180 * 0.08 + gr));
      p[i * 4 + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const Hz = (x: number, y: number) => hz[Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))]!;
  // Les forêts, semées à la plume, entre la plaine et la limite des arbres.
  const rA = echelle === 'montagne' ? 2.2 : 3.4;
  c.lineWidth = 1;
  for (let k = 0; k < (W * H) / 260; k++) {
    const x = hasard2(k, 1, 91) * W;
    const y = hasard2(k, 2, 91) * H;
    const h = Hz(x, y);
    if (h < 950 || h > LIMITE_ARBRES || h > neige + 40) continue;
    const pente = Math.hypot(Hz(x + 2, y) - Hz(x - 2, y), Hz(x, y + 2) - Hz(x, y - 2)) / (4 * mParPx);
    if (pente > 0.85) continue;
    const bosquet = 0.5 + 0.5 * Math.sin(x * 0.03 + Math.sin(y * 0.025) * 2) * Math.cos(y * 0.028 - x * 0.012);
    if (hasard2(k, 3, 91) > 0.35 + bosquet * 0.55) continue;
    c.fillStyle = 'rgba(70,96,46,0.55)';
    c.strokeStyle = 'rgba(50,60,30,0.7)';
    c.beginPath();
    c.arc(x, y - rA * 0.6, rA, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  // Les cotes des courbes maîtresses, le long du sentier (de quoi savoir à quelle altitude on passe).
  c.font = 'italic 11px Georgia, serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const pasCote = iso * 5;
  let derniere = Math.floor(altitudeSentier(g, Math.max(u0, 0)) / pasCote);
  for (let u = Math.max(u0, 0); u < Math.min(u1, g.L); u += mParPx * 4) {
    const a = Math.floor(altitudeSentier(g, u) / pasCote);
    if (a === derniere) continue;
    derniere = a;
    const x = X(sentierV(g, u)) + 22;
    const y = Y(u);
    c.fillStyle = 'rgba(245,233,200,0.8)';
    c.fillRect(x - 17, y - 7, 34, 14);
    c.fillStyle = '#4a2f12';
    c.fillText(`${a * pasCote}`, x, y);
  }
  // Le sentier, en tirets rouges ; les cairns au-dessus des arbres.
  c.strokeStyle = '#a3231a';
  c.lineWidth = 2.4;
  c.setLineDash([7, 4]);
  c.beginPath();
  let premier = true;
  for (let u = Math.max(u0, 0); u <= Math.min(u1, g.L); u += mParPx * 2) {
    const x = X(sentierV(g, u));
    const y = Y(u);
    if (premier) c.moveTo(x, y);
    else c.lineTo(x, y);
    premier = false;
  }
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#4a3a2a';
  for (let u = Math.ceil(Math.max(u0, 0) / 350) * 350; u < Math.min(u1, g.L * 0.98); u += 350) {
    if (altitudeSentier(g, u) < LIMITE_ARBRES) continue;
    const x = X(sentierV(g, u)) - 6;
    const y = Y(u);
    c.beginPath();
    c.moveTo(x, y - 4);
    c.lineTo(x + 3, y + 2);
    c.lineTo(x - 3, y + 2);
    c.closePath();
    c.fill();
  }
  // Le départ et le sommet.
  const etiquette = (x: number, y: number, texte: string) => {
    c.font = 'bold 13px Georgia, serif';
    const w = c.measureText(texte).width + 12;
    c.fillStyle = 'rgba(245,233,200,0.9)';
    c.strokeStyle = SEPIA;
    c.lineWidth = 1;
    c.fillRect(x - w / 2, y - 10, w, 20);
    c.strokeRect(x - w / 2, y - 10, w, 20);
    c.fillStyle = '#3a2410';
    c.fillText(texte, x, y);
  };
  if (u0 <= 0 && u1 >= 0) {
    const x = X(sentierV(g, 0));
    const y = Y(0);
    c.fillStyle = '#a3231a';
    c.fillRect(x - 1, y - 16, 2, 16);
    c.beginPath();
    c.moveTo(x + 1, y - 16);
    c.lineTo(x + 11, y - 12);
    c.lineTo(x + 1, y - 8);
    c.fill();
    etiquette(x, y + 16, t('carteMontagne.depart', { alt: BASE_MONTAGNE }));
  }
  if (u0 <= g.L && u1 >= g.L) {
    const x = X(sentierV(g, g.L));
    const y = Y(g.L);
    c.fillStyle = '#3a2410';
    c.beginPath();
    c.moveTo(x, y - 9);
    c.lineTo(x + 8, y + 5);
    c.lineTo(x - 8, y + 5);
    c.closePath();
    c.fill();
    etiquette(x, y - 22, `${nom} · ${Math.round(g.sommet)} m`);
  }
  // La tente.
  if (e.camp && e.camp.u > u0 && e.camp.u < u1) {
    c.font = '18px sans-serif';
    c.fillText('⛺', X(e.camp.v) + 14, Y(e.camp.u) - 4);
  }
  // Nous : un rond rouge, et la flèche de notre regard.
  const nx = X(e.v);
  const ny = Y(e.u);
  const dx = Math.sin(e.cap);
  const dy = -Math.cos(e.cap);
  c.strokeStyle = '#7a1208';
  c.fillStyle = '#d8321e';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(nx + dx * 18, ny + dy * 18);
  c.lineTo(nx + dx * 7 - dy * 5, ny + dy * 7 + dx * 5);
  c.lineTo(nx + dx * 7 + dy * 5, ny + dy * 7 - dx * 5);
  c.closePath();
  c.fill();
  c.beginPath();
  c.arc(nx, ny, 6, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  // La rose des vents (le nord : vers le sommet), le cartouche, l'échelle, le cadre.
  rose(c, 52, 52, 40);
  const alt = Math.round(hauteurMontagne(g, e.u, e.v));
  cartouche(c, W - 250, H - 100, 236, nom, t('carteMontagne.ici', { alt, n: Math.round(progression(g, alt) * 100) }));
  const pas = echelle === 'montagne' ? (g.L > 20000 ? 5000 : 2000) : 500;
  const lp = pas / mParPx;
  c.strokeStyle = SEPIA;
  c.fillStyle = SEPIA;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(18, H - 22);
  c.lineTo(18 + lp, H - 22);
  c.stroke();
  c.fillRect(18, H - 26, 2, 8);
  c.fillRect(17 + lp, H - 26, 2, 8);
  c.font = 'italic 12px Georgia, serif';
  c.textAlign = 'left';
  c.fillText(pas >= 1000 ? `${pas / 1000} km` : `${pas} m`, 22 + lp, H - 22);
  c.strokeRect(4, 4, W - 8, H - 8);
}

export function CarteMontagne({ g, e, nom, neige, onFermer }: { g: GeoMontagne; e: EtatMontagne; nom: string; neige: number; onFermer: () => void }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const [echelle, setEchelle] = useState<EchelleCarte>('montagne');
  useEffect(() => {
    if (toile.current) dessiner(toile.current, g, e, nom, neige, echelle);
  }, [echelle]);
  return (
    <div class="carte carte-montagne">
      <div class="univers-filtre" role="group" aria-label={t('carteMontagne.echelle')}>
        {(['montagne', 'alentours'] as EchelleCarte[]).map((x) => (
          <button key={x} class={echelle === x ? 'puce actif' : 'puce'} onClick={() => setEchelle(x)}>
            {t(`carteMontagne.${x}` as 'carteMontagne.montagne')}
          </button>
        ))}
      </div>
      <canvas ref={toile} class="carte-montagne-toile" role="img" aria-label={t('carteMontagne.aria', { nom })} />
      <div class="rangee">
        <Bouton discret onClick={onFermer}>
          {t('carteMontagne.fermer')}
        </Bouton>
      </div>
    </div>
  );
}
