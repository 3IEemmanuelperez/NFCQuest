// 6.68 : les voyages en Questaberge, de monde en monde. Le décollage (12 s) au départ ; à l'arrivée,
// l'approche de la planète (26 s), la cabine (9 s), puis l'atterrissage de profil (73 s) et la Compagnie
// qui descend. Un double toucher, à tout moment, pose le vaisseau.
import { cleNom, type AspectPlanete, type Lieu } from './lieux';
import type { Scene } from './paysage';
import type { Moyen } from './voyage';

export const DUREE_DECOLLAGE = 12;
export const DUREE_APPROCHE = 26;
export const DUREE_CABINE = 9;
export const DUREE_DESCENTE = 73;
/** Après le toucher : les moteurs s'éteignent, la Compagnie descend et fait quelques pas. */
export const DUREE_DEBARQUEMENT = 9;
export const DUREE_ARRIVEE = DUREE_APPROCHE + DUREE_CABINE + DUREE_DESCENTE + DUREE_DEBARQUEMENT;

export type PhaseArrivee = 'approche' | 'cabine' | 'descente' | 'debarquement' | 'fin';

/** Où en est l'arrivée, `t` secondes après son début : la phase, et le temps écoulé dans cette phase. */
export function phaseArrivee(t: number): { phase: PhaseArrivee; u: number } {
  if (t < DUREE_APPROCHE) return { phase: 'approche', u: Math.max(0, t) };
  t -= DUREE_APPROCHE;
  if (t < DUREE_CABINE) return { phase: 'cabine', u: t };
  t -= DUREE_CABINE;
  if (t < DUREE_DESCENTE) return { phase: 'descente', u: t };
  t -= DUREE_DESCENTE;
  if (t < DUREE_DEBARQUEMENT) return { phase: 'debarquement', u: t };
  return { phase: 'fin', u: t - DUREE_DEBARQUEMENT };
}

/** Le temps de l'arrivée où le vaisseau touche le sol (le double toucher y mène). */
export const TOUCHER = DUREE_APPROCHE + DUREE_CABINE + DUREE_DESCENTE;

/**
 * La hauteur du vaisseau pendant la descente, de 1 (au-dessus de l'écran) à 0 (posé), pour u de 0 à 73 s.
 * Il arrive vite, freine longuement, et se pose sans heurt : vitesse nulle au contact.
 */
export function altitude(u: number): number {
  const x = Math.min(1, Math.max(0, u / DUREE_DESCENTE));
  return Math.pow(1 - x, 2.4);
}

/** Le décollage : posé (0) jusqu'à 2,5 s, puis il monte, de plus en plus vite, et sort par le haut (1). */
export function montee(u: number): number {
  const x = Math.min(1, Math.max(0, (u - 2.5) / (DUREE_DECOLLAGE - 2.5)));
  return x * x * (0.35 + 0.65 * x);
}

/** La Questaberge va vers une planète : d'office quand la destination en est une. */
export function moyenVers(destination: Lieu | undefined): Moyen | undefined {
  return destination?.type === 'planete' ? 'questaberge' : undefined;
}

/** La planète qui porte ce nom (aux accents près), s'il y en a une. */
export function planeteNommee(lieux: Lieu[], nom: string): Lieu | undefined {
  const cle = cleNom(nom);
  return cle ? lieux.find((l) => l.type === 'planete' && cleNom(l.nom) === cle) : undefined;
}

/** Un lieu nommé (planète ou non). */
export function lieuNomme(lieux: Lieu[], nom: string): Lieu | undefined {
  const cle = cleNom(nom);
  return cle ? lieux.find((l) => cleNom(l.nom) === cle) : undefined;
}

/** Le paysage d'un monde : nos plaines, teintées selon la planète (le filtre se pose par-dessus). */
export const MONDES: Record<AspectPlanete, { scene: Partial<Scene>; filtre: string; teinte?: string }> = {
  tellurique: { scene: { terrain: 'plaine', climat: 'tempere', eau: false }, filtre: 'saturate(1.12)' },
  oceane: { scene: { terrain: 'plaine', climat: 'tempere', eau: true }, filtre: 'saturate(1.25) brightness(1.04)' },
  glacee: { scene: { terrain: 'plaine', climat: 'froid', eau: false, enneige: true }, filtre: 'saturate(0.6) brightness(1.1)', teinte: 'rgba(140, 196, 255, 0.55)' },
  desertique: { scene: { terrain: 'plaine', climat: 'aride', eau: false }, filtre: 'sepia(0.45) saturate(1.55) hue-rotate(-8deg)' },
  volcanique: { scene: { terrain: 'colline', climat: 'aride', eau: false }, filtre: 'sepia(0.65) saturate(2.3) hue-rotate(-28deg) brightness(0.82) contrast(1.08)' },
  luxuriante: { scene: { terrain: 'plaine', climat: 'tropical', eau: true }, filtre: 'saturate(1.5) hue-rotate(10deg)' },
  gazeuse: { scene: { terrain: 'plaine', climat: 'tempere', eau: false }, filtre: 'hue-rotate(245deg) saturate(1.35)' },
};

/** La scène d'atterrissage : celle du jeu (l'heure, la météo), dans le paysage de la planète, sans camp ni ville. */
export function sceneDuMonde(aspect: AspectPlanete | undefined, base: Scene): Scene {
  const monde = aspect ? MONDES[aspect].scene : {};
  const { decor: _decor, urbain: _urbain, neigeTombee: _neige, ...reste } = base;
  return { ...reste, enneige: false, ...monde, camp: false };
}

/** Une couleur posée en « lumière douce » sur le paysage (le bleu des mondes de glace). */
export const teinteDuMonde = (aspect: AspectPlanete | undefined): string | undefined => (aspect ? MONDES[aspect].teinte : undefined);

export const filtreDuMonde = (aspect: AspectPlanete | undefined): string => (aspect ? MONDES[aspect].filtre : 'none');
