// 6.64 : les effets d'un plan du banc de montage, que l'on combine à loisir : le cinéma muet (noir et blanc
// tremblé, rayures verticales, poussières, grain, scintillement), le noir et blanc, le Polaroïd (ses noirs
// laiteux, ses hautes lumières chaudes, ses ombres bleu-vert, son petit vignetage), et la vignette.
// Les deux filtres d'avant (le HUB effect et le Démo Quest effect) restent exclusifs l'un de l'autre, mais se
// combinent avec ceux-ci.

export type Effet = 'muet' | 'nb' | 'polaroid' | 'vignette';
/** L'ordre des effets : celui où l'on applique les teintes (le Polaroïd d'abord, le noir et blanc ensuite). */
export const EFFETS: Effet[] = ['muet', 'nb', 'polaroid', 'vignette'];

/** Les effets d'un plan, sans doublon, dans l'ordre. */
export const effetsDe = (p: { effets?: Effet[] | undefined }): Effet[] => EFFETS.filter((e) => p.effets?.includes(e));

/** Allumer ou éteindre un effet. */
export function basculerEffet(effets: Effet[] | undefined, e: Effet): Effet[] {
  const l = new Set(effets ?? []);
  if (l.has(e)) l.delete(e);
  else l.add(e);
  return EFFETS.filter((x) => l.has(x));
}

/** Les teintes de chaque effet, en filtres CSS (les mêmes servent à la projection et au film exporté). */
const TEINTES: Partial<Record<Effet, string>> = {
  polaroid: 'sepia(0.16) saturate(1.3) contrast(0.86) brightness(1.07) hue-rotate(-6deg)',
  nb: 'grayscale(1) contrast(1.08)',
  muet: 'grayscale(1) sepia(0.22) contrast(1.32) brightness(1.03)',
};
const ORDRE_TEINTES: Effet[] = ['polaroid', 'nb', 'muet'];

/** Le filtre CSS des effets (vide s'il n'y a rien à teinter). */
export const filtreCss = (effets: Effet[]): string =>
  ORDRE_TEINTES.filter((e) => effets.includes(e))
    .map((e) => TEINTES[e]!)
    .join(' ');

// ---------------------------------------------------------------- les mêmes teintes, en matrice (au pixel)

/** Une matrice de couleur affine : 3 lignes de [r, g, b, décalage] (valeurs de 0 à 1). */
export type Matrice = number[];
const IDENTITE: Matrice = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

function composer(a: Matrice, b: Matrice): Matrice {
  // b puis a : a × b.
  const o: number[] = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) o.push(a[i * 4]! * b[j]! + a[i * 4 + 1]! * b[4 + j]! + a[i * 4 + 2]! * b[8 + j]!);
    o.push(a[i * 4]! * b[3]! + a[i * 4 + 1]! * b[7]! + a[i * 4 + 2]! * b[11]! + a[i * 4 + 3]!);
  }
  return o;
}
const m33 = (v: number[]): Matrice => [v[0]!, v[1]!, v[2]!, 0, v[3]!, v[4]!, v[5]!, 0, v[6]!, v[7]!, v[8]!, 0];

/** Les filtres CSS, en matrices (selon la spécification Filter Effects). */
function matriceDe(nom: string, a: number): Matrice {
  switch (nom) {
    case 'grayscale': {
      const k = 1 - Math.min(1, a);
      return m33([0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k]);
    }
    case 'sepia': {
      const k = 1 - Math.min(1, a);
      return m33([0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]);
    }
    case 'saturate':
      return m33([0.213 + 0.787 * a, 0.715 - 0.715 * a, 0.072 - 0.072 * a, 0.213 - 0.213 * a, 0.715 + 0.285 * a, 0.072 - 0.072 * a, 0.213 - 0.213 * a, 0.715 - 0.715 * a, 0.072 + 0.928 * a]);
    case 'hue-rotate': {
      const r = (a * Math.PI) / 180;
      const c = Math.cos(r);
      const s = Math.sin(r);
      return m33([
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
      ]);
    }
    case 'contrast':
      return [a, 0, 0, 0.5 - 0.5 * a, 0, a, 0, 0.5 - 0.5 * a, 0, 0, a, 0.5 - 0.5 * a];
    case 'brightness':
      return [a, 0, 0, 0, 0, a, 0, 0, 0, 0, a, 0];
    default:
      return IDENTITE;
  }
}

/** La matrice d'une chaîne de filtres CSS (« sepia(0.16) contrast(0.86) … »). */
export function matriceCss(filtre: string): Matrice {
  let m = IDENTITE;
  for (const [, nom, v, unite] of filtre.matchAll(/([a-z-]+)\(([-\d.]+)(deg)?\)/g)) {
    void unite;
    m = composer(matriceDe(nom!, Number(v)), m);
  }
  return m;
}

/** Appliquer une matrice à des pixels RGBA (le repli quand la toile ne sait pas filtrer). */
export function teindrePixels(d: Uint8ClampedArray, m: Matrice): void {
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!;
    const g = d[i + 1]!;
    const b = d[i + 2]!;
    d[i] = m[0]! * r + m[1]! * g + m[2]! * b + m[3]! * 255;
    d[i + 1] = m[4]! * r + m[5]! * g + m[6]! * b + m[7]! * 255;
    d[i + 2] = m[8]! * r + m[9]! * g + m[10]! * b + m[11]! * 255;
  }
}

// ---------------------------------------------------------------- le cinéma muet, image par image

/** Le cinéma muet tourne à 18 images par seconde : ses rayures, ses poussières, son scintillement suivent ce pas. */
export const IMAGES_MUET = 18;

/** Un hasard reproductible (le même film, la même image, les mêmes rayures). */
export function hachage(a: number, b = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface Rayure {
  /** Où (0 à 1 de la largeur), son épaisseur (en fraction de la largeur), claire ou sombre, sa force, d'où à où. */
  x: number;
  epaisseur: number;
  claire: boolean;
  alpha: number;
  y0: number;
  y1: number;
}

/**
 * Les rayures verticales de l'image `f` : jusqu'à quatre, chacune vit quelques dizaines d'images (elle tremble un
 * peu de côté), puis disparaît ; une autre naîtra ailleurs.
 */
export function rayures(f: number): Rayure[] {
  const out: Rayure[] = [];
  for (let s = 0; s < 4; s++) {
    const vie = 14 + Math.floor(hachage(s, 7) * 30);
    const seg = Math.floor((f + s * 37) / vie);
    if (hachage(seg, s * 11 + 1) > 0.5) continue;
    const x = hachage(seg, s * 11 + 2) * 0.9 + 0.05 + Math.sin(f * 0.9 + s) * 0.0025 + (hachage(f, s) - 0.5) * 0.002;
    const longue = hachage(seg, s * 11 + 3) < 0.7;
    const y0 = longue ? 0 : hachage(seg, s * 11 + 4) * 0.6;
    out.push({
      x,
      epaisseur: 0.0012 + hachage(seg, s * 11 + 5) * 0.0025,
      claire: hachage(seg, s * 11 + 6) < 0.65,
      alpha: 0.25 + hachage(f, s * 3 + 9) * 0.45,
      y0,
      y1: longue ? 1 : y0 + 0.2 + hachage(seg, s * 11 + 7) * 0.4,
    });
  }
  return out;
}

/** Le scintillement de l'image `f` : un voile sombre (ou clair) qui varie d'une image à l'autre. */
export function scintillement(f: number): number {
  return (hachage(f, 99) - 0.5) * 0.16 + Math.sin(f * 0.37) * 0.03;
}

/** Le tremblement du cadre (la pellicule qui danse dans le couloir du projecteur), en fraction du cadre. */
export function tremblement(f: number): { dx: number; dy: number } {
  const saut = hachage(Math.floor(f / 40), 5) < 0.15 && f % 40 < 2 ? 0.012 : 0;
  return { dx: (hachage(f, 21) - 0.5) * 0.004, dy: (hachage(f, 22) - 0.5) * 0.005 + saut };
}

// ---------------------------------------------------------------- 6.72 : les bandes noires

/** Les quatre bandes noires d'un plan, chacune indépendante, en fractions du cadre (0 : aucune). */
export interface Bandes {
  haut: number;
  bas: number;
  gauche: number;
  droite: number;
}
export const BORDS = ['haut', 'bas', 'gauche', 'droite'] as const;
export type Bord = (typeof BORDS)[number];
/** Une bande ne mange pas plus des deux cinquièmes du cadre (il reste toujours de l'image). */
export const BANDE_MAX = 0.4;
export const AUCUNE_BANDE: Bandes = { haut: 0, bas: 0, gauche: 0, droite: 0 };

/** Les bandes d'un plan, bornées (absentes : aucune). */
export function bandesDe(p: { bandes?: Partial<Bandes> | undefined }): Bandes {
  const b = p.bandes ?? {};
  const borne = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(BANDE_MAX, Math.max(0, x)) : 0);
  return { haut: borne(b.haut), bas: borne(b.bas), gauche: borne(b.gauche), droite: borne(b.droite) };
}

export const aDesBandes = (p: { bandes?: Partial<Bandes> | undefined }) => BORDS.some((k) => bandesDe(p)[k] > 0);

/** Le bord le plus proche d'un point du cadre (x, y de 0 à 1), et la bande qu'il y faudrait pour l'atteindre. */
export function bordLePlusProche(x: number, y: number): Bord {
  const d: [Bord, number][] = [
    ['haut', y],
    ['bas', 1 - y],
    ['gauche', x],
    ['droite', 1 - x],
  ];
  return d.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** Tirer une bande jusqu'au point (x, y) : sa nouvelle largeur, bornée. */
export function tirerBande(b: Bandes, bord: Bord, x: number, y: number): Bandes {
  const v = bord === 'haut' ? y : bord === 'bas' ? 1 - y : bord === 'gauche' ? x : 1 - x;
  return { ...b, [bord]: Math.round(Math.min(BANDE_MAX, Math.max(0, v)) * 1000) / 1000 };
}
