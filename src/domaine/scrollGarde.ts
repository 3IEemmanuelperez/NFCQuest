// 6.47 : le scroll de la page de garde. « Bonjour » et « Paix » dans les six langues de Questaria (le
// français, l'anglais, l'espagnol, le japonais, puis l'allemand et l'italien qui viendront), en hommage aux
// démos des années 80. Trois modèles s'enchaînent au hasard, sans fin, jusqu'à ce qu'on touche l'écran ;
// chacun décide seul combien de fois le texte passe en entier avant de céder la place.

/** Les salutations et la paix, langue par langue. */
export const MOTS_GARDE: { langue: string; bonjour: string; paix: string }[] = [
  { langue: 'fr', bonjour: 'Bonjour', paix: 'Paix' },
  { langue: 'en', bonjour: 'Hello', paix: 'Peace' },
  { langue: 'es', bonjour: 'Hola', paix: 'Paz' },
  { langue: 'ja', bonjour: 'こんにちは', paix: '平和' },
  { langue: 'de', bonjour: 'Guten Tag', paix: 'Frieden' },
  { langue: 'it', bonjour: 'Buongiorno', paix: 'Pace' },
];

const SEP = '  ✦  ';
/** Le texte qui défile : d'abord les six « Bonjour », puis les six « Paix ». */
export const TEXTE_GARDE = [...MOTS_GARDE.map((m) => m.bonjour), ...MOTS_GARDE.map((m) => m.paix)].join(SEP) + SEP;

/** Les trois modèles : les barres de raster, la vague sinus, le miroir. */
export type ModeleScroll = 'raster' | 'sinus' | 'miroir';
export const MODELES_SCROLL: ModeleScroll[] = ['raster', 'sinus', 'miroir'];

/** Le modèle suivant, au hasard, jamais le même deux fois de suite. */
export function modeleSuivant(avant: ModeleScroll | undefined, r: () => number = Math.random): ModeleScroll {
  const l = MODELES_SCROLL.filter((m) => m !== avant);
  return l[Math.min(l.length - 1, Math.floor(r() * l.length))]!;
}

/** Combien de passages entiers (de 1 à 3), au hasard. */
export const passagesAuHasard = (r: () => number = Math.random) => 1 + Math.min(2, Math.floor(r() * 3));

/** La vitesse du défilement, en pixels par seconde, selon la largeur de la bande. */
export const vitesseScroll = (w: number) => Math.max(90, w * 0.32);

/**
 * Où en est le texte (de largeur `l`) sur une bande de largeur `w`, `t` secondes après son entrée :
 * il entre par la droite et sort tout entier par la gauche ; `fini` quand ses passages sont faits.
 */
export function positionGarde(t: number, w: number, l: number, passages: number): { x: number; fini: boolean } {
  const course = w + l;
  const fait = t * vitesseScroll(w);
  if (fait >= course * passages) return { x: -l, fini: true };
  return { x: w - (fait % course), fini: false };
}
