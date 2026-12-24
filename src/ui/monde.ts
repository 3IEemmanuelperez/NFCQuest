// 6.68 : les planètes où se pose la Questaberge, peintes une fois, pixel à pixel, selon leur aspect :
// mers et terres, glaces, sables, laves qui luisent dans la nuit, ou bandes d'une géante à anneaux.
// La même graine (le nom du lieu) donne toujours le même monde.
import type { AspectPlanete } from '../domaine/lieux';

type Rgb = [number, number, number];

interface Palette {
  /** Les creux (mers), du plus profond au moins profond. */
  creux: [Rgb, Rgb];
  /** Les terres, des basses aux hautes. */
  terres: [Rgb, Rgb];
  /** Au-dessus de ce niveau (0 à 1), c'est la terre. */
  niveau: number;
  nuages: number;
  nuage: Rgb;
  brume: Rgb;
  /** Des calottes de glace aux pôles. */
  calottes?: boolean;
  /** Les creux luisent (laves), même du côté de la nuit. */
  luisent?: boolean;
  /** Une géante : des bandes, et des anneaux. */
  bandes?: Rgb[];
}

const PALETTES: Record<AspectPlanete, Palette> = {
  tellurique: { creux: [[18, 42, 92], [44, 92, 150]], terres: [[74, 112, 58], [168, 142, 98]], niveau: 0.52, nuages: 0.5, nuage: [246, 244, 238], brume: [120, 172, 255], calottes: true },
  oceane: { creux: [[10, 52, 110], [36, 140, 182]], terres: [[214, 196, 140], [70, 140, 80]], niveau: 0.64, nuages: 0.62, nuage: [250, 252, 255], brume: [110, 200, 255] },
  glacee: { creux: [[40, 74, 120], [126, 168, 206]], terres: [[206, 224, 238], [248, 252, 255]], niveau: 0.42, nuages: 0.28, nuage: [236, 244, 252], brume: [190, 226, 255], calottes: true },
  desertique: { creux: [[146, 88, 52], [182, 124, 74]], terres: [[206, 156, 94], [240, 204, 148]], niveau: 0.4, nuages: 0.1, nuage: [250, 226, 196], brume: [255, 190, 130] },
  volcanique: { creux: [[255, 86, 16], [255, 170, 60]], terres: [[42, 32, 32], [96, 66, 54]], niveau: 0.5, nuages: 0.24, nuage: [96, 86, 84], brume: [255, 110, 60], luisent: true },
  luxuriante: { creux: [[14, 70, 88], [30, 130, 130]], terres: [[34, 112, 46], [110, 170, 66]], niveau: 0.5, nuages: 0.7, nuage: [244, 250, 246], brume: [150, 255, 200] },
  gazeuse: {
    creux: [[0, 0, 0], [0, 0, 0]], terres: [[0, 0, 0], [0, 0, 0]], niveau: 0, nuages: 0, nuage: [255, 255, 255], brume: [255, 210, 160],
    bandes: [[226, 186, 140], [178, 118, 86], [242, 222, 192], [160, 108, 78], [210, 160, 118], [236, 208, 170]],
  },
};

/** Les anneaux de la géante : leur couleur. */
const ANNEAUX: Rgb = [222, 200, 168];

function graine(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un nombre tiré d'un nom : la graine du monde. */
export function graineDuNom(nom: string): number {
  let h = 2166136261;
  for (const c of nom) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

const lisse = (t: number) => t * t * (3 - 2 * t);
const melange = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const borne = (x: number) => Math.min(1, Math.max(0, x));

function bruiteur(n: number) {
  const r = graine(n);
  const table = Float32Array.from({ length: 4096 }, () => r());
  const val = (x: number, y: number, z: number) => table[(x * 73 + y * 179 + z * 283) & 4095]!;
  const bruit = (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const u = lisse(x - i), v = lisse(y - j), w = lisse(z - k);
    const l = (a: number, b: number, t: number) => a + (b - a) * t;
    const face = (m: number) => l(l(val(i, j, m), val(i + 1, j, m), u), l(val(i, j + 1, m), val(i + 1, j + 1, m), u), v);
    return l(face(k), face(k + 1), w);
  };
  return (x: number, y: number, z: number, oct: number) => {
    let s = 0, a = 0.5;
    for (let o = 0; o < oct; o++, a /= 2, x = x * 2.03 + 11, y = y * 2.03 + 5, z = z * 2.03 + 7) s += a * bruit(x, y, z);
    return s;
  };
}

/** Le rayon du globe dans sa toile (la géante laisse la place à ses anneaux). */
export const rayonDuGlobe = (aspect: AspectPlanete) => (aspect === 'gazeuse' ? 0.5 : 0.86);

/**
 * Peint le monde dans la toile (carrée, `cote` pixels), par tranches de lignes pour ne pas figer l'écran :
 * la promesse se tient quand tout est peint. `annule` arrête en route.
 */
export async function peindreMonde(toile: HTMLCanvasElement, aspect: AspectPlanete, nom: string, cote = 640, annule?: () => boolean): Promise<void> {
  const g = toile.getContext('2d');
  if (!g) return;
  const P = PALETTES[aspect];
  const fbm = bruiteur(graineDuNom(nom) || 1138);
  const r = graine(graineDuNom(nom) ^ 0x5eed);
  const decal = [r() * 40, r() * 40, r() * 40];
  const image = new ImageData(cote, cote);
  const R = rayonDuGlobe(aspect);
  const L: Rgb = [0.78, 0.2, 0.32];
  const n0 = Math.hypot(...L);
  const Lx = L[0] / n0, Ly = L[1] / n0, Lz = L[2] / n0;
  const RG = R * 1.12; // la brume va un peu au-delà du globe
  const tache = { lat: 0.35 - r() * 0.7, lon: r() * 2 - 1 };
  let derniere = performance.now();
  for (let j = 0; j < cote; j++) {
    if (performance.now() - derniere > 12) {
      await new Promise((ok) => setTimeout(ok, 0));
      if (annule?.()) return;
      derniere = performance.now();
    }
    for (let i = 0; i < cote; i++) {
      const x = ((i + 0.5) / cote) * 2 - 1, y = 1 - ((j + 0.5) / cote) * 2;
      const d = Math.hypot(x, y);
      if (d > RG) continue;
      const o = (j * cote + i) * 4;
      const nx = x / R, ny = y / R;
      if (d > R) {
        // La brume, dehors, du côté du jour.
        const jour = (nx * Lx + ny * Ly) / Math.max(1, d / R);
        const a = Math.pow(1 - (d - R) / (RG - R), 3) * borne(jour * 1.3 + 0.15) * 0.65;
        image.data.set([P.brume[0], P.brume[1], P.brume[2], a * 255], o);
        continue;
      }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lum = nx * Lx + ny * Ly + nz * Lz;
      const e = borne((lum + 0.08) / 0.9);
      let c: Rgb;
      let lueur = 0;
      if (P.bandes) {
        // La géante : des bandes de latitude, tordues par des remous ; une grande tache.
        const remous = fbm(nx * 3 + decal[0]!, ny * 9 + decal[1]!, nz * 3 + decal[2]!, 4) - 0.5;
        const lat = ny + remous * 0.16 + Math.sin(nx * 4 + ny * 2) * 0.02;
        const nb = P.bandes.length;
        const b = ((((lat + 1) * 4.2) % nb) + nb) % nb;
        const k = Math.floor(b);
        c = melange(P.bandes[k]!, P.bandes[(k + 1) % P.bandes.length]!, lisse(b - k));
        const dt = Math.hypot((nx - tache.lon * 0.5) * 1.6, (ny - tache.lat) * 3);
        if (dt < 0.22) c = melange(c, [196, 96, 64], lisse(1 - dt / 0.22) * 0.8);
      } else {
        const t = fbm(nx * 2.1 + decal[0]!, ny * 2.1 + decal[1]!, nz * 2.1 + decal[2]!, 6);
        if (t < P.niveau) {
          const p = borne(t / P.niveau);
          c = melange(P.creux[0], P.creux[1], Math.pow(p, 1.6));
          if (P.luisent) lueur = Math.pow(p, 3) * 0.9;
        } else {
          c = melange(P.terres[0], P.terres[1], borne((t - P.niveau) / (1 - P.niveau) * 1.8));
        }
        if (P.calottes) {
          const pole = Math.abs(ny) + (fbm(nx * 5 + 3, ny * 5, nz * 5, 3) - 0.5) * 0.25;
          if (pole > 0.8) c = melange(c, [246, 250, 255], lisse(borne((pole - 0.8) / 0.08)));
        }
        if (P.nuages > 0) {
          const nu = Math.max(0, fbm(nx * 2.6 + 20 + t, ny * 5 + 3, nz * 2.6 + 8, 5) - (0.62 - P.nuages * 0.2)) * 3.2 * P.nuages;
          c = melange(c, P.nuage, Math.min(1, nu));
        }
      }
      const bord = Math.pow(1 - nz, 2.6) * 0.8;
      c = melange(c, P.brume, bord);
      const ombre = Math.pow(e, 0.9);
      const lisseBord = Math.min(1, ((R - d) * cote) / 2);
      // Les laves luisent dans la nuit.
      const nuit = lueur * (1 - ombre) * 0.85;
      image.data.set(
        [c[0] * ombre + 255 * nuit, c[1] * ombre + 90 * nuit, c[2] * ombre + 20 * nuit, 255 * Math.max(lisseBord, 0.5)],
        o,
      );
    }
  }
  if (annule?.()) return;
  toile.width = toile.height = cote;
  g.clearRect(0, 0, cote, cote);
  const globe = document.createElement('canvas');
  globe.width = globe.height = cote;
  globe.getContext('2d')!.putImageData(image, 0, 0);
  if (P.bandes) anneaux(g, cote, R, 'derriere');
  g.drawImage(globe, 0, 0);
  if (P.bandes) anneaux(g, cote, R, 'devant');
}

/** Les anneaux, inclinés : la moitié haute passe derrière le globe, la basse devant. */
function anneaux(g: CanvasRenderingContext2D, cote: number, R: number, cote2: 'derriere' | 'devant') {
  const c = cote / 2;
  g.save();
  g.translate(c, c);
  g.rotate(-0.32);
  g.scale(1, 0.26);
  g.beginPath();
  if (cote2 === 'derriere') g.rect(-c * 2, -c * 2, c * 4, c * 2);
  else g.rect(-c * 2, 0, c * 4, c * 2);
  g.clip();
  const r0 = R * c * 1.28, r1 = R * c * 1.95;
  for (let k = 0; k < 26; k++) {
    const rr = r0 + ((r1 - r0) * k) / 26;
    const a = 0.18 + 0.32 * Math.abs(Math.sin(k * 1.7)) * (k === 17 ? 0.15 : 1);
    g.strokeStyle = `rgba(${ANNEAUX[0]}, ${ANNEAUX[1]}, ${ANNEAUX[2]}, ${a})`;
    g.lineWidth = ((r1 - r0) / 26) * 1.1;
    g.beginPath();
    g.arc(0, 0, rr, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

/** 6.68 : les couleurs du monde vues de la cabine : son ciel, sa brume, son sol. */
export function couleursDuMonde(aspect: AspectPlanete): { ciel: Rgb; brume: Rgb; sol: Rgb; sol2: Rgb } {
  const P = PALETTES[aspect];
  const sol = P.bandes ? P.bandes[0]! : P.niveau > 0.6 ? P.creux[1] : P.terres[0];
  const sol2 = P.bandes ? P.bandes[1]! : P.niveau > 0.6 ? P.creux[0] : P.terres[1];
  return { ciel: melange(P.brume, [20, 30, 70], 0.55), brume: P.brume, sol, sol2 };
}
