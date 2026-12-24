// 6.60 : les îles (taille, maître, lieu du carnet), la carte de la mer à l'échelle, les étages au choix,
// la route mémorisée, l'heure d'arrivée estimée.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import {
  assurerCarteMer,
  contourIle,
  disposition,
  ilesMarquees,
  largeurKm,
  lieuDeLIle,
  lieuPourIle,
  marquerIle,
  prendreIle,
  proprietaireDe,
  traitsDeRoute,
  versCarte,
} from '../src/domaine/carteMer';
import { lireImage } from '../src/domaine/cartes';
import { enregistrerDonjon, nouveauDonjon, type Donjon } from '../src/domaine/donjon';
import { hasardAGraine } from '../src/domaine/hasard';
import { nouvelleMer } from '../src/domaine/mer';
import {
  arriveeEstimee,
  COTE_MER,
  etageDe,
  etagesDe,
  ileParId,
  naviguer,
  nouvelleNavigation,
  proprietaireIle,
  rivage,
  ROUTE_MAX,
  tailleIle,
  type Ile,
  type Navigation,
} from '../src/domaine/navigation';

const nav = (etages = 4) => nouvelleNavigation(hasardAGraine(42), 'flibustier', new Date('2026-12-24T10:00:00Z'), etages);
const image = async () => ({ type: 'image/jpeg', donnees: new Uint8Array([255, 216, 1]).buffer, largeur: 3200, hauteur: 3200, vignette: 'data:,' });

async function uneMer(db: BaseQuete, etages = 4): Promise<Donjon> {
  const d: Donjon = { ...nouveauDonjon({ largeur: 65, hauteur: 65, cases: 'O'.repeat(65 * 65) }, 'La mer des Caraïbes', 'hasard'), mer: { ...nouvelleMer(hasardAGraine(3), 65), nav: nav(etages) } };
  await enregistrerDonjon(db, d);
  return d;
}

describe('6.60 · les étages au choix', () => {
  it('une mer garde son nombre d’étages ; l’ancienne mer (sans) en a quatre', () => {
    expect(etagesDe(nav(2))).toBe(2);
    expect(etagesDe({})).toBe(4);
  });
  it('un étage : aucun maelström ; deux : un seul, vers l’autre ; quatre : deux par étage', () => {
    expect(etageDe(9, 0, 1).maelstroms).toHaveLength(0);
    expect(etageDe(9, 0, 2).maelstroms.map((m) => m.vers)).toEqual([1]);
    expect(etageDe(9, 1, 2).maelstroms.map((m) => m.vers)).toEqual([0]);
    expect(etageDe(9, 0, 4).maelstroms.map((m) => m.vers).sort()).toEqual([1, 3]);
  });
  it('les mêmes îles qu’avant pour une mer de quatre étages', () => {
    expect(etageDe(9, 2, 4).iles.map((i) => i.nom)).toEqual(etageDe(9, 2).iles.map((i) => i.nom));
  });
});

describe('6.60 · les îles', () => {
  const toutes = Array.from({ length: 4 }, (_, e) => etageDe(77, e).iles).flat();
  it('trois tailles, d’après la plage', () => {
    expect(tailleIle({ r: 400 })).toBe('petite');
    expect(tailleIle({ r: 1200 })).toBe('moyenne');
    expect(tailleIle({ r: 2500 })).toBe('grande');
  });
  it('environ une sur trois a déjà un maître, toujours le même', () => {
    const avec = toutes.filter((i) => proprietaireIle(i));
    expect(avec.length).toBeGreaterThan(toutes.length * 0.15);
    expect(avec.length).toBeLessThan(toutes.length * 0.6);
    for (const i of toutes) expect(proprietaireIle(i)).toBe(proprietaireIle({ graine: i.graine }));
  });
  it('un contour propre à chaque île, autour de sa plage', () => {
    const i = toutes[0]!;
    const c = contourIle(i);
    expect(c).toHaveLength(48);
    for (const [x, y] of c) {
      expect(Math.hypot(x, y)).toBeGreaterThan(i.r * 0.34);
      expect(Math.hypot(x, y)).toBeLessThanOrEqual(i.r + 1e-6);
    }
    expect(contourIle(i)).toEqual(c);
  });
  it('retrouvée par son identifiant', () => {
    const n = nav();
    const i = etageDe(n.graine, 3, 4).iles[2]!;
    expect(ileParId(n, i.id)).toEqual(i);
  });

  it('accoster fait naître un lieu « île » ; on prend une île sans maître, pas celle d’une nation', async () => {
    const db = new BaseQuete('carte-mer-iles');
    const d = await uneMer(db);
    const libre = toutes.find((i) => !proprietaireIle(i))!;
    const prise = toutes.find((i) => proprietaireIle(i))!;
    const l = await lieuPourIle(db, d.id, libre);
    expect(l).toMatchObject({ nom: libre.nom, type: 'ile', eau: true, taille: tailleIle(libre), ile: { donjonId: d.id, id: libre.id } });
    expect(l.proprietaire).toBeUndefined();
    expect((await lieuPourIle(db, d.id, libre)).id).toBe(l.id);
    expect((await prendreIle(db, d.id, libre)).proprietaire).toBe('compagnie');
    expect((await lieuDeLIle(db, d.id, libre.id))?.proprietaire).toBe('compagnie');
    expect(proprietaireDe(libre, await lieuDeLIle(db, d.id, libre.id))).toBe('compagnie');
    expect((await prendreIle(db, d.id, prise)).proprietaire).toBe(proprietaireIle(prise));
  });
});

describe('6.60 · la carte de la mer', () => {
  it('à l’échelle : un carré de 160 km par étage, en 2 × 2', () => {
    expect(disposition(1)).toEqual({ cols: 1, rangs: 1 });
    expect(disposition(2)).toEqual({ cols: 2, rangs: 1 });
    expect(disposition(3)).toEqual({ cols: 2, rangs: 2 });
    expect(largeurKm(1)).toBe(160);
    expect(largeurKm(4)).toBe(320);
    expect(versCarte(4, 0, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(versCarte(4, 3, COTE_MER / 2, COTE_MER / 2)).toEqual({ x: 0.75, y: 0.75 });
    expect(versCarte(2, 1, 0, COTE_MER / 2)).toEqual({ x: 0.5, y: 0.5 });
  });

  it('dans l’Atlas : une carte créée une fois, ses îles marquées à leur place exacte', async () => {
    const db = new BaseQuete('carte-mer-atlas');
    let d = await uneMer(db);
    const r = await assurerCarteMer(db, d, image);
    d = r.d;
    const carte = await db.cartes.get(r.carteId);
    expect(carte).toMatchObject({ nom: 'La mer des Caraïbes', famille: 'monde', echelleKm: 320, mer: d.id });
    expect((await assurerCarteMer(db, d, image)).carteId).toBe(r.carteId);
    expect(await db.cartes.count()).toBe(1);
    const ile = etageDe(d.mer!.nav!.graine, 1, 4).iles[0]!;
    const lieu = await marquerIle(db, d, r.carteId, ile);
    expect(lieu.positions?.[r.carteId] ?? (await db.lieux.get(lieu.id))?.positions?.[r.carteId]).toEqual(versCarte(4, 1, ile.x, ile.y));
    expect(await ilesMarquees(db, d)).toEqual([ile.id]);
  });

  it('l’image perdue (après une restauration) est redessinée, la carte garde ses épingles', async () => {
    const db = new BaseQuete('carte-mer-restaure');
    const d = await uneMer(db);
    const { carteId } = await assurerCarteMer(db, d, image);
    await db.imagesCartes.delete(carteId);
    await assurerCarteMer(db, d, image);
    expect(await lireImage(db, carteId)).toBeDefined();
  });
});

describe('6.60 · la route et l’heure d’arrivée', () => {
  it('un point par mille, sans dépasser la limite', () => {
    let n: Navigation = { ...nav(), allure: 3, echelle: 1 };
    n = naviguer(n, 3600, 0).nav;
    const pts = (n.route ?? []).length / 3;
    expect(pts).toBeGreaterThan(5);
    expect(pts).toBeLessThan(20);
    n = naviguer({ ...n, route: Array.from({ length: (ROUTE_MAX + 50) * 3 }, (_, k) => (k % 3 === 2 ? n.etage : k)) }, 3600, 0).nav;
    expect((n.route ?? []).length).toBeLessThanOrEqual(ROUTE_MAX * 3);
    expect(traitsDeRoute(n).length).toBeGreaterThan(0);
  });

  it('vers l’île marquée devant la proue, à l’allure et à l’échelle du temps', () => {
    const n0 = nav();
    const ile: Ile = etageDe(n0.graine, 0, 4).iles[3]!;
    // On se place à 20 km de sa plage, cap droit sur elle.
    const n: Navigation = { ...n0, x: ile.x, y: (ile.y + ile.r + 20000) % COTE_MER, cap: 0, allure: 3, echelle: 1 };
    const e = arriveeEstimee(n, [ile.id]);
    expect(e?.ile.id).toBe(ile.id);
    expect(e!.secondes).toBeCloseTo((20000 + ile.r - rivage(ile, n.x, n.y)) / (8 * 0.5144), -1);
    expect(arriveeEstimee({ ...n, echelle: 60 }, [ile.id])!.secondes).toBeCloseTo(e!.secondes / 60, 0);
    expect(arriveeEstimee({ ...n, cap: Math.PI }, [ile.id])).toBeUndefined();
    expect(arriveeEstimee({ ...n, allure: 0 }, [ile.id])).toBeUndefined();
    expect(arriveeEstimee(n, [])).toBeUndefined();
  });
});
