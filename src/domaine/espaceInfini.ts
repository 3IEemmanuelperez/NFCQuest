// 6.103 : l'espace infini d'un donjon Espace. On part amarré à une station d'un premier système ; au bord du système
// (ou quand on veut), un saut dans l'hyperespace, de 3 à 30 minutes réelles, mène à un système nouveau, de quatre à
// sept planètes. La carte de l'espace garde les systèmes visités, reliés par nos sauts ; on peut y retourner.
import { etatPres, genererSysteme, nomAuHasard, type EtatEspace, type Infini, type Rgb, type Systeme, type SystemeCarte } from './espace';
import type { AspectPlanete, MondePlanete } from './lieux';

export type FabriqueMonde = (h: () => number, base: AspectPlanete) => MondePlanete;

/** Les durées de saut proposées (minutes réelles). */
export const DUREES_SAUT_INFINI = [3, 7, 20, 30] as const;
/** Le nouveau système, comme destination d'un saut (sinon, l'id d'un système de la carte). */
export const NOUVEAU = 'nouveau';

const ETOILES: Rgb[] = [
  [255, 236, 200],
  [255, 214, 170],
  [255, 190, 140],
  [220, 230, 255],
  [255, 245, 230],
  [255, 170, 120],
];

/** Un hasard qui se répète, tiré d'une graine. */
function hasard(n: number) {
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let x = Math.imul(n ^ (n >>> 15), 1 | n);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un système de la carte, tiré d'une graine, placé à côté de celui d'où l'on vient. */
export function nouveauSystemeCarte(graine: number, index: number, depuis?: SystemeCarte): SystemeCarte {
  const h = hasard(graine);
  const a = h() * Math.PI * 2;
  const d = depuis ? 1 + h() * 0.8 : 0;
  return {
    id: `s${index}`,
    graine: Math.floor(h() * 4294967295) >>> 0,
    nom: (() => {
      const n = nomAuHasard(h);
      return n.charAt(0).toUpperCase() + n.slice(1);
    })(),
    x: (depuis?.x ?? 0) + Math.cos(a) * d,
    y: (depuis?.y ?? 0) + Math.sin(a) * d,
    ...(depuis ? { depuis: depuis.id } : {}),
    etoile: ETOILES[Math.floor(h() * ETOILES.length)]!,
  };
}

/** Le système (ses planètes, ses stations) d'une place de la carte : de quatre à sept planètes. */
export function systemeInfini(s: SystemeCarte, monde: FabriqueMonde): Systeme {
  return genererSysteme(s.graine, undefined, monde, { prefixe: `${s.id}-`, etoile: s.etoile, planetes: [4, 7] });
}

export const systemeCourant = (inf: Infini): SystemeCarte => inf.systemes.find((s) => s.id === inf.courant) ?? inf.systemes[0]!;

/** Le départ d'un donjon Espace : un premier système, amarrés à sa première station. */
export function departInfini(graine: number, style: string, monde: FabriqueMonde): EtatEspace {
  const s0 = nouveauSystemeCarte(graine, 0);
  const sys = systemeInfini(s0, monde);
  const st = sys.stations[0]!;
  const autour = sys.corps.find((c) => c.id === st.autour) ?? sys.corps[0]!;
  const e = etatPres(sys, autour, style);
  return { ...e, graine, pos: [st.port[0] + 0.07, st.port[1], st.port[2]], cap: Math.PI, site: 0, amarre: st.id, decouvertes: [autour.id], infini: { systemes: [s0], courant: s0.id, posees: [] } };
}

/** Le rayon du système où l'on peut voler (km) : au-delà, on propose un saut. */
export function rayonSysteme(sys: Systeme): number {
  let r = 0;
  for (const c of sys.corps) r = Math.max(r, Math.hypot(c.pos[0], c.pos[2]) + c.rayon * 4);
  return r + 6000;
}

/** Lancer un saut : vers un système nouveau, ou vers un système déjà sur la carte ; pour tant de minutes réelles. */
export function lancerSautInfini(e: EtatEspace, vers: string, minutes: number, maintenant: number): EtatEspace {
  const { amarre: _a, ...reste } = e;
  return { ...reste, gaz: 0, saut: { vers, debut: maintenant, fin: maintenant + Math.max(1, minutes) * 60000 } };
}

/** La sortie d'hyperespace : le nouveau système naît (ou l'on retrouve l'ancien) ; on arrive près d'une planète. */
export function arriveeInfini(e: EtatEspace, monde: FabriqueMonde): { etat: EtatEspace; systeme: SystemeCarte; nouveau: boolean } {
  const inf = e.infini!;
  const vers = e.saut?.vers ?? NOUVEAU;
  const de = systemeCourant(inf);
  const connu = vers !== NOUVEAU ? inf.systemes.find((s) => s.id === vers) : undefined;
  const cible = connu ?? nouveauSystemeCarte((e.graine ^ Math.imul(inf.systemes.length + 1, 0x9e3779b1)) >>> 0, inf.systemes.length, de);
  const sys = systemeInfini(cible, monde);
  const { saut: _s, ...reste } = e;
  const corps = sys.corps.find((c) => c.posable && !c.parent) ?? sys.corps[0]!;
  const etat = etatPres(sys, corps, e.style, reste);
  return {
    etat: { ...etat, graine: e.graine, sortie: true, infini: { ...inf, systemes: connu ? inf.systemes : [...inf.systemes, cible], courant: cible.id } },
    systeme: cible,
    nouveau: !connu,
  };
}

/** Une planète de la carte : connue (on l'a approchée), posée (on y a atterri) ; sinon, inconnue. */
export function etatPlanete(e: EtatEspace, corpsId: string): 'inconnue' | 'connue' | 'posee' {
  if (e.infini?.posees.includes(corpsId)) return 'posee';
  return e.decouvertes.includes(corpsId) ? 'connue' : 'inconnue';
}
