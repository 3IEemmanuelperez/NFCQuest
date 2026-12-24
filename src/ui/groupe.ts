// 6.62 : la Compagnie en sprites : le Paladin, Safa et Vesper, qui marchent (vers la droite, vers la gauche,
// et vus de dos), cinq images par pas. Les planches sont celles d'Emmanuel, détourées (le fond retiré) et
// rangées en feuilles : trois rangées (droite, gauche, dos) de cinq images, chaque personnage dans sa case.
import paladinUrl from '../assets/groupe/paladin.png';
import safaUrl from '../assets/groupe/safa.png';
import vesperUrl from '../assets/groupe/vesper.png';

export type Sens = 'droite' | 'gauche' | 'dos';
const RANGEE: Record<Sens, number> = { droite: 0, gauche: 1, dos: 2 };

interface Feuille {
  nom: 'paladin' | 'safa' | 'vesper';
  url: string;
  /** La case d'une image, en pixels de la feuille. */
  w: number;
  h: number;
}

export const FEUILLES: Feuille[] = [
  { nom: 'paladin', url: paladinUrl, w: 115, h: 213 },
  { nom: 'safa', url: safaUrl, w: 126, h: 212 },
  { nom: 'vesper', url: vesperUrl, w: 118, h: 204 },
];

/** La hauteur de référence d'un personnage dans sa case (pour les mettre à la même échelle). */
export const HAUTEUR_CASE = 213;
export const IMAGES_PAR_PAS = 5;

let chargement: Promise<HTMLImageElement[]> | undefined;
/** Les trois feuilles, chargées une fois. */
export function chargerGroupe(): Promise<HTMLImageElement[]> {
  chargement ??= Promise.all(
    FEUILLES.map(
      (f) =>
        new Promise<HTMLImageElement>((ok, ko) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = ko;
          i.src = f.url;
        }),
    ),
  );
  return chargement;
}

/**
 * Dessiner un personnage : sa case `image` (0 à 4) dans le sens voulu, les pieds en (x, y), haut de `h` pixels.
 * `ombre` : la part de nuit (0 à 1), qui l'assombrit et le bleuit un peu.
 */
export function dessinerPerso(ctx: CanvasRenderingContext2D, img: HTMLImageElement, f: Feuille, sens: Sens, image: number, x: number, y: number, h: number, ombre = 0) {
  const k = h / HAUTEUR_CASE;
  const w = f.w * k;
  const hh = f.h * k;
  const sx = (image % IMAGES_PAR_PAS) * f.w;
  const sy = RANGEE[sens] * f.h;
  if (ombre <= 0.02) {
    ctx.drawImage(img, sx, sy, f.w, f.h, x - w / 2, y - hh, w, hh);
    return;
  }
  // La nuit, la silhouette s'assombrit d'un bleu nuit : teintée à part (sur sa petite toile), puis posée.
  const t = teinture ?? (teinture = document.createElement('canvas'));
  if (t.width !== f.w || t.height !== f.h) {
    t.width = f.w;
    t.height = f.h;
  }
  const c = t.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, f.w, f.h);
  c.drawImage(img, sx, sy, f.w, f.h, 0, 0, f.w, f.h);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = `rgba(12, 20, 48, ${Math.min(0.72, ombre * 0.68).toFixed(3)})`;
  c.fillRect(0, 0, f.w, f.h);
  ctx.drawImage(t, x - w / 2, y - hh, w, hh);
}
let teinture: HTMLCanvasElement | undefined;

/**
 * Le pas de la marche : une image toutes les `duree` secondes ; lent, en harmonie avec le bandeau
 * (le pas complet, cinq images, dure un peu plus de deux secondes).
 */
export const DUREE_IMAGE = 0.44;
