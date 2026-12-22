// 6.34 : exporter un montage en film (MP4 quand le téléphone sait l'écrire). Ici, le calcul pur :
// le déroulé dans le temps, les fondus, le carton du début, le format et le nom du fichier.
import { dureeGenerique, GENERIQUE } from './montage';

/** Les formats essayés, du plus facile à lire au moins courant. */
export const FORMATS_VIDEO = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

/** Le premier format que le téléphone sait enregistrer (ou rien). */
export function choisirFormat(sait: (type: string) => boolean): string | undefined {
  return FORMATS_VIDEO.find((f) => {
    try {
      return sait(f);
    } catch {
      return false;
    }
  });
}

export const extension = (format: string) => (format.startsWith('video/mp4') ? 'mp4' : 'webm');

/** Un nom de fichier sage : sans accents ni signes, des tirets entre les mots. */
export function nomDuFichier(nom: string, format: string): string {
  const base =
    nom
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'montage';
  return `${base}.${extension(format)}`;
}

/** Les fondus du film : entre deux plans, à l'ouverture, à la fermeture, et le mot « Fin ». */
export const FONDUS = { enchaine: 0.8, ouverture: 1, fermeture: 1.5, fin: 2.6 };

export interface PlanDansLeTemps {
  k: number;
  debut: number;
  fin: number;
}

/** Le déroulé : chaque plan, de quand à quand ; puis la durée totale, « Fin » compris. */
export function chronologie(durees: number[]): { plans: PlanDansLeTemps[]; total: number; finImages: number } {
  let t = 0;
  const plans = durees.map((d, k) => {
    const p = { k, debut: t, fin: t + d };
    t += d;
    return p;
  });
  return { plans, finImages: t, total: t + FONDUS.fin };
}

const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => {
  const u = borne(x);
  return u * u * (3 - 2 * u);
};

/** L'opacité de la ligne `i` du carton au temps `t` du premier plan : elle apparaît lentement, en douceur. */
export function alphaLigne(t: number, i: number): number {
  return doux((t - GENERIQUE.entree - i * GENERIQUE.parLigne) / 1.6);
}

/** L'opacité du carton entier : présent, puis il s'efface à la fin de son temps de lecture. */
export function alphaCarton(t: number, n: number): number {
  const d = dureeGenerique(n);
  if (!d) return 0;
  return 1 - doux((t - (d - 1)) / 1);
}
