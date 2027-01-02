// 6.131 : l'école de pilotage du duel. Un seul appareil, le sien, qu'on regarde faire chaque manœuvre autant de
// fois qu'on veut. Ici, ce qu'on en dit : où elle mène (le cap, l'altitude, la distance, à l'endroit ou sur le dos),
// sa trajectoire, et les règles du duel qui la concernent.
import { estJet, positionEn, type Interdit, type Manoeuvre, type Repere, type SorteProfil, type V3 } from './duel';

/** Le départ de l'école : à l'origine, cap à l'est, à l'endroit. */
export const DEPART_ECOLE: Repere = { pos: [0, 0, 0], av: [1, 0, 0], haut: [0, 1, 0] };

export interface BilanManoeuvre {
  /** Le changement de cap (degrés, + vers la droite), ou undefined si le nez finit à la verticale. */
  cap: number | undefined;
  /** Le gain d'altitude (m). */
  altitude: number;
  /** L'avance, dans l'axe du départ (m), et le décalage sur le côté (m, + à droite). */
  avance: number;
  cote: number;
  /** Fini sur le dos. */
  dos: boolean;
  /** Fini le nez vers le haut (+1), vers le bas (-1), ou à plat (0). */
  nez: -1 | 0 | 1;
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Où mène la manœuvre, depuis le départ de l'école. */
export function bilanManoeuvre(mn: Manoeuvre, allure = 1, depart: Repere = DEPART_ECOLE): BilanManoeuvre {
  const fin = positionEn(depart, mn, 1, allure);
  const av0 = depart.av;
  const haut0 = depart.haut;
  const dr0: V3 = [av0[1] * haut0[2] - av0[2] * haut0[1], av0[2] * haut0[0] - av0[0] * haut0[2], av0[0] * haut0[1] - av0[1] * haut0[0]];
  const d: V3 = [fin.pos[0] - depart.pos[0], fin.pos[1] - depart.pos[1], fin.pos[2] - depart.pos[2]];
  const monte = dot(fin.av, haut0);
  const horiz = Math.hypot(dot(fin.av, av0), dot(fin.av, dr0));
  const cap = horiz < 0.35 ? undefined : Math.round((Math.atan2(dot(fin.av, dr0), dot(fin.av, av0)) * 180) / Math.PI);
  return {
    cap: cap === -180 ? 180 : cap,
    altitude: Math.round(dot(d, haut0)),
    avance: Math.round(dot(d, av0)),
    cote: Math.round(dot(d, dr0)),
    dos: dot(fin.haut, haut0) < -0.3,
    nez: monte > 0.5 ? 1 : monte < -0.5 ? -1 : 0,
  };
}

/** La trajectoire de la manœuvre, en n + 1 points. */
export function trajectoire(mn: Manoeuvre, allure = 1, n = 32, depart: Repere = DEPART_ECOLE): V3[] {
  return Array.from({ length: n + 1 }, (_, k) => positionEn(depart, mn, k / n, allure).pos);
}

/** Les règles du duel qui touchent cette manœuvre, pour ce profil (celles qui peuvent l'interdire). */
export function reglesDe(mn: Manoeuvre, profil: SorteProfil, reacteur = false): Interdit[] {
  if (mn.jet && mn.vitesse === 0) return ['aerofreins', 'elan'];
  if (mn.vitesse === 3) return ['kerosene', 'pcSuite'];
  const r: Interdit[] = [];
  if (mn.vitesse === 2) r.push('rapides');
  if (profil === 'boucliers' && mn.vitesse === 2) r.push('inertieRapide');
  if (profil === 'boucliers' && mn.vitesse === 0) r.push('inertieLent');
  if (mn.famille === 'tonneau') r.push('tonneau');
  if (mn.famille === 'volte') r.push('volte');
  if (mn.famille === 'boucle' && profil === 'boucliers') r.push('boucle');
  if (mn.famille === 'volte' && profil === 'intercepteur') r.push('inertieLent');
  if (reacteur && mn.vitesse === 0 && !estJet(mn)) r.push('inertiePc');
  return r;
}
