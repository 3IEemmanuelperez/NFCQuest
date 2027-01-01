// 6.60 : la carte d'une mer et ses îles. La carte est à l'échelle du donjon : un étage par carré de
// 160 km, rangés en 2 × 2 (un étage : un carré ; deux : côte à côte). Elle vit dans l'Atlas comme les
// autres cartes (son image est dessinée par l'appli) ; les îles marquées y sont des lieux du carnet,
// épinglés à leur place exacte.
import type { BaseQuete } from '../donnees/base';
import { ajouterCarte, carteDuDonjon, placerLieu, remplacerImage, type ImagePrete, type Position } from './cartes';
import { enregistrerDonjon, type Donjon } from './donjon';
import type { Lieu, ProprietaireIle } from './lieux';
import { COTE_MER, etagesDe, formeIle, proprietaireIle, tailleIle, type Ile, type Navigation } from './navigation';
import type { Id } from './types';
import { SRD } from './univers';

/** Le rangement des étages sur la carte : colonnes et rangées. */
export function disposition(etages: number): { cols: number; rangs: number } {
  return etages <= 1 ? { cols: 1, rangs: 1 } : etages === 2 ? { cols: 2, rangs: 1 } : { cols: 2, rangs: 2 };
}

/** La largeur réelle de la carte, en kilomètres. */
export const largeurKm = (etages: number) => (disposition(etages).cols * COTE_MER) / 1000;

/** Où tombe un point de la mer (étage, x, y en mètres) sur la carte, en fractions. */
export function versCarte(etages: number, etage: number, x: number, y: number): Position {
  const { cols, rangs } = disposition(etages);
  const col = etage % cols;
  const rang = Math.floor(etage / cols);
  return { x: (col + x / COTE_MER) / cols, y: (rang + y / COTE_MER) / rangs };
}

/** Les dimensions de l'image : 1 600 pixels par étage (10 px par km), 2 048 pour un étage seul. */
export function dimensionsCarteMer(etages: number): { largeur: number; hauteur: number; parEtage: number } {
  const { cols, rangs } = disposition(etages);
  const parEtage = etages <= 1 ? 2048 : 1600;
  return { largeur: cols * parEtage, hauteur: rangs * parEtage, parEtage };
}

/** Le contour d'une île : un polygone en mètres autour de son centre, son rivage (le même qu'en 3D). */
export function contourIle(ile: Pick<Ile, 'r' | 'graine'>, points = 48): [number, number][] {
  const forme = formeIle(ile);
  const out: [number, number][] = [];
  for (let k = 0; k < points; k++) {
    const a = (k / points) * Math.PI * 2;
    out.push([Math.sin(a) * ile.r * forme(a), -Math.cos(a) * ile.r * forme(a)]);
  }
  return out;
}

/** Le lieu du carnet né de cette île, s'il existe. */
export async function lieuDeLIle(db: BaseQuete, donjonId: Id, ileId: string): Promise<Lieu | undefined> {
  return (await db.lieux.toArray()).find((l) => l.ile?.donjonId === donjonId && l.ile.id === ileId);
}

/** Le propriétaire d'une île : celui du carnet (si la Compagnie l'a prise), sinon celui de la mer. */
export const proprietaireDe = (ile: Ile, lieu: Pick<Lieu, 'proprietaire'> | undefined): ProprietaireIle | undefined =>
  lieu?.proprietaire ?? proprietaireIle(ile);

/** Le lieu d'une île : trouvé, ou créé (type « île », sa taille, au bord de l'eau). */
export async function lieuPourIle(db: BaseQuete, donjonId: Id, ile: Ile, maintenant = new Date()): Promise<Lieu> {
  const deja = await lieuDeLIle(db, donjonId, ile.id);
  if (deja) return deja;
  const proprio = proprietaireIle(ile);
  const lieu: Lieu = {
    id: crypto.randomUUID(),
    nom: ile.nom,
    type: 'ile',
    eau: true,
    taille: tailleIle(ile),
    ...(proprio ? { proprietaire: proprio } : {}),
    ile: { donjonId, id: ile.id },
    visites: [],
    creeLe: maintenant.toISOString(),
  };
  await db.lieux.add(lieu);
  return lieu;
}

/** Devenir propriétaire d'une île sans maître : elle est à la Compagnie. */
export async function prendreIle(db: BaseQuete, donjonId: Id, ile: Ile): Promise<Lieu> {
  const lieu = await lieuPourIle(db, donjonId, ile);
  if (lieu.proprietaire && lieu.proprietaire !== 'compagnie') return lieu;
  await db.lieux.update(lieu.id, { proprietaire: 'compagnie' });
  return { ...lieu, proprietaire: 'compagnie' };
}

/** Les îles marquées sur la carte de cette mer (leurs identifiants). */
export async function ilesMarquees(db: BaseQuete, d: Pick<Donjon, 'id' | 'mer'>): Promise<string[]> {
  const carteId = d.mer?.nav?.carteId;
  if (!carteId) return [];
  return (await db.lieux.toArray()).filter((l) => l.ile?.donjonId === d.id && l.positions?.[carteId]).map((l) => l.ile!.id);
}

/**
 * La carte de cette mer dans l'Atlas : la sienne si elle existe encore (son image redessinée si elle
 * s'est perdue, après une restauration), sinon une nouvelle. `dessiner` fabrique l'image.
 */
export async function assurerCarteMer(
  db: BaseQuete,
  d: Donjon,
  dessiner: (etages: number, nom: string) => Promise<ImagePrete & { vignette?: string }>,
): Promise<{ d: Donjon; carteId: Id }> {
  // Relu : la carte a pu naître ailleurs entre-temps (à la barre, dans l'Atlas).
  d = (await db.donjons.get(d.id)) ?? d;
  const nav = d.mer?.nav;
  if (!nav) throw new Error('Pas de navigation');
  const etages = etagesDe(nav);
  if (nav.carteId && (await db.cartes.get(nav.carteId))) {
    if (!(await db.imagesCartes.get(nav.carteId))) {
      const image = await dessiner(etages, d.nom);
      await remplacerImage(db, nav.carteId, image, image.vignette);
    }
    return { d, carteId: nav.carteId };
  }
  // 6.126.1 : une seule carte par mer : celle qui existe déjà (même si le donjon l'a oubliée), sinon une nouvelle.
  const deja = await carteDuDonjon(db, 'mer', d.id);
  if (deja) {
    if (!(await db.imagesCartes.get(deja.id))) {
      const image = await dessiner(etages, d.nom);
      await remplacerImage(db, deja.id, image, image.vignette);
    }
    const nd: Donjon = { ...d, mer: { ...d.mer!, nav: { ...nav, carteId: deja.id } } };
    await enregistrerDonjon(db, nd);
    return { d: nd, carteId: deja.id };
  }
  const image = await dessiner(etages, d.nom);
  const carte = await ajouterCarte(db, d.nom, d.universId ?? SRD.id, image, new Date(), { famille: 'monde', ...(image.vignette ? { vignette: image.vignette } : {}) });
  await db.cartes.update(carte.id, { echelleKm: largeurKm(etages), mer: d.id });
  const nd: Donjon = { ...d, mer: { ...d.mer!, nav: { ...nav, carteId: carte.id } } };
  await enregistrerDonjon(db, nd);
  return { d: nd, carteId: carte.id };
}

/** Marquer une île sur la carte de sa mer : son lieu (créé s'il le faut), épinglé à sa place exacte. */
export async function marquerIle(db: BaseQuete, d: Donjon, carteId: Id, ile: Ile): Promise<Lieu> {
  const nav = d.mer!.nav!;
  const lieu = await lieuPourIle(db, d.id, ile);
  const etage = Number(/^e(\d+)i/.exec(ile.id)?.[1] ?? 0);
  await placerLieu(db, lieu.id, carteId, versCarte(etagesDe(nav), etage, ile.x, ile.y));
  return lieu;
}

/** La route récente du navire, découpée en traits (un trait ne passe ni d'un étage à l'autre ni par le bord replié). */
export function traitsDeRoute(nav: Pick<Navigation, 'route' | 'etages'>): Position[][] {
  const r = nav.route ?? [];
  const etages = etagesDe(nav);
  const traits: Position[][] = [];
  let courant: Position[] = [];
  for (let k = 0; k + 2 < r.length; k += 3) {
    const [x, y, e] = [r[k]!, r[k + 1]!, r[k + 2]!];
    if (k > 0) {
      const [px, py, pe] = [r[k - 3]!, r[k - 2]!, r[k - 1]!];
      if (pe !== e || Math.abs(px - x) > COTE_MER / 2 || Math.abs(py - y) > COTE_MER / 2) {
        if (courant.length > 1) traits.push(courant);
        courant = [];
      }
    }
    courant.push(versCarte(etages, e, x, y));
  }
  if (courant.length > 1) traits.push(courant);
  return traits;
}
