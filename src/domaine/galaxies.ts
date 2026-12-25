// 6.87 : d'une galaxie à l'autre, en sautant dans l'hyperespace. Autour de la nôtre, huit galaxies, toujours les
// mêmes pour un même donjon, rangées par distance : deux proches, deux distantes, deux lointaines, deux très
// lointaines. Un saut se vit en temps réel : 5, 10, 20 ou 30 minutes. Chacune a son ciel, son étoile, son système.
import { genererSysteme, graineDe, maisonDe, etatPres, type CielGalaxie, type EtatEspace, type Systeme, type V3 } from './espace';
import type { AspectPlanete, MondePlanete } from './lieux';

export type ClasseGalaxie = 'proche' | 'distante' | 'lointaine' | 'tresLointaine';
export const CLASSES: ClasseGalaxie[] = ['proche', 'distante', 'lointaine', 'tresLointaine'];
/** La durée d'un saut (minutes, en temps réel), selon la distance. */
export const DUREES_SAUT: Record<ClasseGalaxie, number> = { proche: 5, distante: 10, lointaine: 20, tresLointaine: 30 };
export const MAISON = 'maison';

type Rgb = [number, number, number];
export interface Galaxie {
  id: string;
  /** Absent pour la nôtre. */
  nom?: string;
  classe: ClasseGalaxie | 'maison';
  etoile: Rgb;
  ciel: CielGalaxie;
}

function hasard(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const SYLL = ['an', 'dro', 'mé', 'ka', 'ly', 'sor', 'vé', 'ga', 'nix', 'tau', 'ri', 'el', 'zé', 'phy', 'ra', 'on', 'cas', 'si', 'or', 'thé', 'lu', 'mar', 'is', 'del'];
const nom = (h: () => number) => {
  let s = '';
  const n = 2 + Math.floor(h() * 2);
  for (let i = 0; i < n; i++) s += SYLL[Math.floor(h() * SYLL.length)]!;
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const unitaire = (h: () => number): V3 => {
  const z = h() * 2 - 1;
  const a = h() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, z, Math.sin(a) * r];
};

/** Les couleurs du ciel : des écharpes bleutées, rosées, dorées, vertes… */
const VOIES: Rgb[] = [
  [82, 76, 107],
  [110, 70, 98],
  [70, 96, 118],
  [118, 98, 64],
  [64, 104, 86],
  [100, 70, 120],
  [124, 80, 70],
  [76, 84, 126],
];
const ETOILES: Rgb[] = [
  [255, 236, 200],
  [255, 210, 160],
  [210, 225, 255],
  [255, 190, 150],
  [235, 240, 255],
  [255, 245, 220],
];

/** Les galaxies d'un donjon : la nôtre, et huit autres (deux par distance). */
export function galaxiesDe(graine: number): Galaxie[] {
  const h = hasard(graine ^ 0x9e3779b9);
  const lointaineMaison = unitaire(h);
  const g: Galaxie[] = [{ id: MAISON, classe: 'maison', etoile: [255, 236, 200], ciel: { voie: [82, 76, 107], coeur: [128, 107, 89], axe: [0.3, 0.86, 0.4] } }];
  CLASSES.forEach((classe, k) => {
    for (let i = 0; i < 2; i++) {
      const v = VOIES[Math.floor(h() * VOIES.length)]!;
      const eclat = [0.9, 0.6, 0.38, 0.22][k]!;
      g.push({
        id: `g${k * 2 + i + 1}`,
        nom: nom(h),
        classe,
        etoile: ETOILES[Math.floor(h() * ETOILES.length)]!,
        ciel: {
          voie: v,
          coeur: [Math.min(255, v[0] * 1.5), Math.min(255, v[1] * 1.35), Math.min(255, v[2] * 1.2)],
          axe: unitaire(h),
          // Au loin, la nôtre : plus elle est loin, plus la tache est pâle.
          lointaine: { dir: lointaineMaison, eclat },
        },
      });
    }
  });
  return g;
}

export const galaxieDe = (graine: number, id?: string) => galaxiesDe(graine).find((x) => x.id === (id ?? MAISON))!;

/** La durée d'un saut : la distance de la destination (pour rentrer, celle d'où l'on vient). */
export function dureeSaut(de: Galaxie, vers: Galaxie): number {
  if (vers.classe === 'maison') return de.classe === 'maison' ? 0 : DUREES_SAUT[de.classe];
  return DUREES_SAUT[vers.classe];
}

type FabriqueMonde = (h: () => number, base: AspectPlanete) => MondePlanete;

/** Le système d'une galaxie : le nôtre autour de notre monde ; ailleurs, un système sans « maison ». */
export function systemeDe(graine: number, galaxie: string | undefined, nomMaison: string, monde: FabriqueMonde): Systeme {
  const gal = galaxieDe(graine, galaxie);
  if (gal.id === MAISON) return genererSysteme(graine, nomMaison, monde, { ciel: gal.ciel });
  return genererSysteme(graineDe(`${graine}-${gal.id}`), undefined, monde, { prefixe: `${gal.id}-`, etoile: gal.etoile, ciel: gal.ciel });
}

/** Lancer un saut (on ne pilote plus : on file dans l'hyperespace jusqu'à l'heure d'arrivée). */
export function lancerSaut(e: EtatEspace, graine: number, vers: string, maintenant: number): EtatEspace {
  const minutes = dureeSaut(galaxieDe(graine, e.galaxie), galaxieDe(graine, vers));
  return { ...e, gaz: 0, saut: { vers, debut: maintenant, fin: maintenant + minutes * 60000 } };
}

/** L'arrivée : en orbite près de l'astre d'arrivée (notre monde, ou la première planète où l'on peut se poser). */
export function arrivee(e: EtatEspace, sys: Systeme, vers: string): EtatEspace {
  const { saut: _, ...reste } = e;
  const avant: EtatEspace = { ...reste, ...(vers === MAISON ? {} : { galaxie: vers }), visitees: [...new Set([...(e.visitees ?? []), vers])] };
  if (vers === MAISON) delete avant.galaxie;
  const corps = sys.corps.find((c) => c.maison) ?? sys.corps.find((c) => c.posable && !c.parent) ?? sys.corps[0]!;
  return { ...etatPres(sys, corps, e.style, avant), sortie: true };
}

export { maisonDe };
