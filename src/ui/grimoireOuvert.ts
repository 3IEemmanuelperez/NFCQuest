// 6.12 : le mode grimoire. Sur un grand écran tenu à l'horizontale (une tablette, un ordinateur),
// les trois onglets s'ouvrent côte à côte, comme un écran de MJ : le Grimoire à gauche, la Quête au
// centre, les Dés à droite. On ne devine pas l'appareil (un iPad se dit « Mac ») : on regarde la place.
import { useEffect, useState } from 'preact/hooks';
import { useReglages } from './reglages';
import type { Onglet } from './navigation';

/** Assez large pour trois colonnes lisibles ; un téléphone en paysage (≈ 850 px) reste en onglets. */
export const REQUETE_GRIMOIRE = '(orientation: landscape) and (min-width: 1000px)';

function placeSuffisante(): boolean {
  try {
    return globalThis.matchMedia?.(REQUETE_GRIMOIRE).matches ?? false;
  } catch {
    return false;
  }
}

/** Vrai quand l'écran le permet et que le réglage n'est pas décoché. Suit la rotation en direct. */
export function useGrimoireOuvert(): boolean {
  const reg = useReglages();
  const [place, setPlace] = useState(placeSuffisante);
  useEffect(() => {
    const m = globalThis.matchMedia?.(REQUETE_GRIMOIRE);
    if (!m) return;
    const suivre = () => setPlace(m.matches);
    suivre();
    m.addEventListener?.('change', suivre);
    return () => m.removeEventListener?.('change', suivre);
  }, []);
  return place && reg.grimoireOuvert;
}

/** La colonne d'un onglet, si le mode grimoire est ouvert. */
export function colonne(o: Onglet): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLElement>(`main.grimoire-ouvert > [data-colonne="${o}"]`);
}

/** Où en est le défilement d'un onglet : sa colonne en mode grimoire, la page sinon. */
export function hauteurDefilee(o: Onglet): number {
  const c = colonne(o);
  return c ? c.scrollTop : (globalThis.scrollY ?? 0);
}

/** Faire défiler un onglet : sa colonne en mode grimoire, la page sinon. */
export function defilerA(o: Onglet, y: number) {
  const c = colonne(o);
  if (c) c.scrollTop = y;
  else globalThis.scrollTo?.(0, y);
}
