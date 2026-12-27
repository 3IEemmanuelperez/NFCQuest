// 6.104 : la caméra cinématique, contemplative : elle tourne lentement autour du véhicule, en plans successifs.
// Le premier plan est un plan large, de loin ; puis viennent, au hasard, des plans à 2, 4 ou 6 fois la distance
// habituelle, des orbites proches, d'autres plans larges. Chaque plan glisse doucement vers le suivant. En boucle.

/** Un plan : l'angle autour du véhicule (relatif à son cap), la hauteur (radians), la distance (fois la distance habituelle). */
export interface PlanCinema {
  yaw: number;
  haut: number;
  dist: number;
}

type Sorte = 'loin' | 'z2' | 'z4' | 'z6' | 'orbite';
const DISTANCES: Record<Sorte, number> = { loin: 9, z6: 6, z4: 4, z2: 2, orbite: 1.25 };

/** Un hasard qui se répète, tiré d'une graine. */
function hasard(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

interface Plan {
  debut: number;
  duree: number;
  sorte: Sorte;
  yaw0: number;
  vitesse: number;
  haut: number;
}

/** La durée d'un fondu d'un plan au suivant (secondes). */
export const GLISSE = 3;

/** Les plans de la boucle, tirés d'une graine : le premier toujours large. */
export function plansCinema(graine: number, nombre = 40): Plan[] {
  const h = hasard(graine);
  const sortes: Sorte[] = ['z2', 'z4', 'z6', 'orbite', 'loin'];
  const plans: Plan[] = [];
  let t = 0;
  let avant: Sorte | undefined;
  for (let i = 0; i < nombre; i++) {
    let sorte: Sorte = i === 0 ? 'loin' : sortes[Math.floor(h() * sortes.length)]!;
    if (sorte === avant) sorte = sortes[(sortes.indexOf(sorte) + 1 + Math.floor(h() * 4)) % sortes.length]!;
    const proche = sorte === 'orbite' || sorte === 'z2';
    const duree = 11 + h() * 7;
    plans.push({
      debut: t,
      duree,
      sorte,
      yaw0: h() * Math.PI * 2,
      // Lentement autour : un tour en une à deux minutes (plus vite de près).
      vitesse: (h() < 0.5 ? -1 : 1) * (proche ? 0.07 + h() * 0.05 : 0.03 + h() * 0.04),
      // Des plans rasants, d'autres plongeants.
      haut: sorte === 'loin' ? 0.18 + h() * 0.25 : -0.08 + h() * 0.55,
    });
    t += duree;
    avant = sorte;
  }
  return plans;
}

const valeur = (p: Plan, t: number): PlanCinema => ({ yaw: p.yaw0 + p.vitesse * (t - p.debut), haut: p.haut, dist: DISTANCES[p.sorte] });

/** Où est la caméra à l'instant t (secondes depuis le début du mode cinéma) : la boucle recommence au bout des plans. */
export function planCinema(plans: Plan[], t: number): PlanCinema {
  const fin = plans[plans.length - 1]!;
  const total = fin.debut + fin.duree;
  const tt = ((t % total) + total) % total;
  let i = plans.length - 1;
  while (i > 0 && plans[i]!.debut > tt) i--;
  const p = plans[i]!;
  const v = valeur(p, tt);
  const dans = tt - p.debut;
  // (Le tout premier plan arrive sans fondu : la caméra se pose directement dessus.)
  if (dans >= GLISSE || (i === 0 && t < total)) return v;
  // Le fondu : du dernier instant du plan précédent vers celui-ci, en douceur (l'angle par le plus court chemin).
  const q = plans[(i + plans.length - 1) % plans.length]!;
  const w = valeur(q, i === 0 ? q.debut + q.duree : p.debut);
  const k = dans / GLISSE;
  const e = k * k * (3 - 2 * k);
  // L'écart d'angle se mesure au début du plan (il ne change pas de sens en cours de route), puis le plan avance.
  const v0 = valeur(p, p.debut);
  let dy = v0.yaw - w.yaw;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  return { yaw: w.yaw + dy * e + (v.yaw - v0.yaw), haut: w.haut + (v.haut - w.haut) * e, dist: Math.exp(Math.log(w.dist) + (Math.log(v.dist) - Math.log(w.dist)) * e) };
}
