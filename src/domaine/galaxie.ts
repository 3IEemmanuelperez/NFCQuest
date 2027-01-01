// 6.127 : les galaxies des voyages dans l'espace. Chacune garde sa graine, sa carte des systèmes visités, ses astres
// découverts (et leur lieu dans le Carnet), ceux où l'on s'est posé : tout reste d'un voyage à l'autre.
// 6.127 (suite) : le saut galactique : rester dans sa galaxie, ou faire le grand saut vers une galaxie inconnue
// (tout à découvrir), ou retourner dans une galaxie déjà parcourue.
import type { BaseQuete } from '../donnees/base';
import type { EtatEspace, SystemeCarte } from './espace';
import { departInfini, type FabriqueMonde } from './espaceInfini';

export interface Galaxie {
  graine: number;
  systemes: SystemeCarte[];
  decouvertes: string[];
  posees: string[];
  lieux: Record<string, string>;
}
/** Toutes les galaxies parcourues, et celle où l'on est. */
export interface Galaxies {
  courante: number;
  connues: Galaxie[];
}

export const CLE_GALAXIE = 'galaxie';
/** La destination d'un saut galactique : « galaxie:nouvelle », ou « galaxie:<graine> » d'une galaxie connue. */
export const GALACTIQUE = 'galaxie:';
export const GALAXIE_NOUVELLE = `${GALACTIQUE}nouvelle`;
export const estGalactique = (vers: string | undefined) => !!vers?.startsWith(GALACTIQUE);
/** Les durées d'un saut galactique (en minutes) : le grand saut prend son temps. */
export const DUREES_SAUT_GALACTIQUE = [45, 90, 180, 360] as const;

/** Lire les galaxies (la 6.127 première manière n'en gardait qu'une : elle devient la première connue). */
export async function lireGalaxies(db: BaseQuete): Promise<Galaxies | undefined> {
  const v = (await db.meta.get(CLE_GALAXIE))?.valeur as Galaxies | Galaxie | undefined;
  if (!v) return undefined;
  if ('connues' in v) return v;
  return { courante: v.graine, connues: [v] };
}
/** La galaxie où l'on est. */
export async function lireGalaxie(db: BaseQuete): Promise<Galaxie | undefined> {
  const gs = await lireGalaxies(db);
  return gs?.connues.find((g) => g.graine === gs.courante);
}

/** Le départ d'un voyage : dans la galaxie connue (sa carte, ses découvertes), ou une neuve qui devient la nôtre. */
export function departDansLaGalaxie(depart: EtatEspace, g: Galaxie | undefined): EtatEspace {
  if (!g || !depart.infini) return depart;
  const connus = new Set(g.systemes.map((s) => s.id));
  const systemes = [...g.systemes, ...depart.infini.systemes.filter((s) => !connus.has(s.id))];
  return {
    ...depart,
    decouvertes: [...new Set([...g.decouvertes, ...depart.decouvertes])],
    lieux: { ...g.lieux, ...depart.lieux },
    infini: { ...depart.infini, systemes, posees: [...new Set([...g.posees, ...depart.infini.posees])] },
  };
}

/** Ce que le voyage a appris rejoint sa galaxie (sans rien perdre) ; c'est elle, désormais, où l'on est. */
export function fusionnerGalaxie(gs: Galaxies | undefined, e: EtatEspace): Galaxies | undefined {
  if (!e.infini) return gs;
  const avant = gs?.connues.find((g) => g.graine === e.graine) ?? { graine: e.graine, systemes: [], decouvertes: [], posees: [], lieux: {} };
  const connus = new Set(avant.systemes.map((s) => s.id));
  const g: Galaxie = {
    graine: avant.graine,
    systemes: [...avant.systemes, ...e.infini.systemes.filter((s) => !connus.has(s.id))],
    decouvertes: [...new Set([...avant.decouvertes, ...e.decouvertes])],
    posees: [...new Set([...avant.posees, ...e.infini.posees])],
    lieux: { ...avant.lieux, ...e.lieux },
  };
  const autres = (gs?.connues ?? []).filter((x) => x.graine !== e.graine);
  return { courante: e.graine, connues: [...autres, g] };
}

export async function memoriserGalaxie(db: BaseQuete, e: EtatEspace): Promise<void> {
  const gs = fusionnerGalaxie(await lireGalaxies(db), e);
  if (gs) await db.meta.put({ cle: CLE_GALAXIE, valeur: gs });
}

/** Le nom d'une galaxie, tiré de sa graine (toujours le même). */
const DEBUTS = ['Ar', 'Vel', 'Or', 'Ka', 'Zé', 'Thal', 'Mir', 'Sol', 'Cor', 'Ny', 'Ael', 'Dra', 'Is', 'Lu', 'Ser', 'Vo'];
const MILIEUX = ['a', 'e', 'i', 'o', 'u', 'é', 'y', 'io'];
const FINS = ['ndis', 'rion', 'vane', 'thos', 'lys', 'mera', 'xis', 'dor', 'nea', 'phar', 'quis', 'tal'];
export function nomDeGalaxie(graine: number): string {
  const h = (n: number) => {
    let x = (graine + Math.imul(n, 0x632be5ab)) >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return (x ^ (x >>> 16)) >>> 0;
  };
  return `${DEBUTS[h(1) % DEBUTS.length]}${MILIEUX[h(2) % MILIEUX.length]}${FINS[h(3) % FINS.length]}`;
}

/** Une graine pour une galaxie jamais vue (différente de toutes celles qu'on connaît). */
export function graineNouvelle(gs: Galaxies | undefined, hasard = Math.random): number {
  const prises = new Set(gs?.connues.map((g) => g.graine) ?? []);
  let g = 0;
  do g = Math.floor(hasard() * 4294967295) >>> 0;
  while (prises.has(g));
  return g;
}

/** La sortie d'un saut galactique : au port de la galaxie d'arrivée, avec ce qu'on y connaît déjà (ou rien). */
export function arriveeGalactique(e: EtatEspace, gs: Galaxies | undefined, monde: FabriqueMonde, hasard = Math.random): { etat: EtatEspace; graine: number; nouvelle: boolean } {
  const vers = e.saut?.vers ?? GALAXIE_NOUVELLE;
  const connue = vers === GALAXIE_NOUVELLE ? undefined : gs?.connues.find((g) => String(g.graine) === vers.slice(GALACTIQUE.length));
  const graine = connue?.graine ?? graineNouvelle(gs, hasard);
  const etat = departDansLaGalaxie(departInfini(graine, e.style, monde), connue);
  return { etat, graine, nouvelle: !connue };
}
