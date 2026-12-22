// 6.33 : le filtre « HUB effect » du banc de montage, en hommage aux génériques de jeux des années 2000 :
// l'image devient une case de bande dessinée. Trois tons seulement : l'encre noire des ombres, une
// couleur franche tramée de points pour les demi-teintes, un clair crème pour les lumières ; et un trait
// d'encre sur les contours (Sobel). Calcul pur sur les pixels (RGBA), pour être testé.

export type Rgb = [number, number, number];

/** Les couleurs franches, une par plan, tour à tour. */
export const PALETTE_NEON: Rgb[] = [
  [242, 140, 40],
  [31, 181, 168],
  [224, 57, 138],
  [242, 207, 42],
  [229, 67, 59],
  [58, 123, 213],
];

const ENCRE: Rgb = [17, 14, 20];
const CLAIR: Rgb = [250, 240, 214];

/** La luminance d'un pixel (0 à 255). */
const lum = (d: Uint8ClampedArray, i: number) => 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;

/** Le seuil sous lequel tombe la part `p` des pixels (un histogramme de luminance). */
export function seuil(l: Float32Array, p: number): number {
  const h = new Uint32Array(256);
  for (const v of l) h[Math.max(0, Math.min(255, Math.round(v)))]!++;
  const but = l.length * p;
  let n = 0;
  for (let k = 0; k < 256; k++) {
    n += h[k]!;
    if (n >= but) return k;
  }
  return 255;
}

/**
 * Passer une image en case de comics, sur place. `couleur` : la couleur franche du plan ;
 * `trame` : la taille d'une cellule de la trame de points, en pixels.
 */
export function neonComics(d: Uint8ClampedArray, w: number, h: number, couleur: Rgb, trame = Math.max(4, Math.round(w / 64))) {
  const n = w * h;
  const l = new Float32Array(n);
  for (let k = 0; k < n; k++) l[k] = lum(d, k * 4);
  // Des seuils qui suivent l'image : un tiers d'ombres, un tiers de lumières.
  const s1 = seuil(l, 0.3);
  const s2 = Math.max(s1 + 8, seuil(l, 0.72));
  const sombre: Rgb = [couleur[0] * 0.55, couleur[1] * 0.55, couleur[2] * 0.55];
  const poser = (k: number, c: Rgb) => {
    d[k * 4] = c[0];
    d[k * 4 + 1] = c[1];
    d[k * 4 + 2] = c[2];
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = y * w + x;
      // Le trait d'encre : là où la luminance change brusquement (Sobel).
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
        const a = (dx: number, dy: number) => l[k + dy * w + dx]!;
        const gx = a(1, -1) + 2 * a(1, 0) + a(1, 1) - a(-1, -1) - 2 * a(-1, 0) - a(-1, 1);
        const gy = a(-1, 1) + 2 * a(0, 1) + a(1, 1) - a(-1, -1) - 2 * a(0, -1) - a(1, -1);
        if (gx * gx + gy * gy > 140 * 140) {
          poser(k, ENCRE);
          continue;
        }
      }
      const v = l[k]!;
      if (v < s1) poser(k, ENCRE);
      else if (v >= s2) poser(k, CLAIR);
      else {
        // La trame : un point par cellule, d'autant plus gros que la demi-teinte est sombre.
        const cx = (x % trame) - trame / 2 + 0.5;
        const cy = (y % trame) - trame / 2 + 0.5;
        const force = 1 - (v - s1) / (s2 - s1);
        const r = (trame / 2) * Math.sqrt(force) * 0.95;
        poser(k, cx * cx + cy * cy < r * r ? sombre : couleur);
      }
    }
}
