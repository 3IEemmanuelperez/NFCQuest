import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import type { Lieu } from '../src/domaine/lieux';
import { ajouterCarte, ajouterRepere, barreEchelle, cartesParUnivers, exploration, familleDe, listerCartes, modifierCarte, modifierRepere, parFamille, type Carte } from '../src/domaine/cartes';

let db: BaseQuete;
let n = 0;
beforeEach(() => {
  db = new BaseQuete(`atlas-${n++}`);
});
const image = () => ({ type: 'image/jpeg', donnees: new ArrayBuffer(8), largeur: 100, hauteur: 80 });
const carte = (nom: string, universId: string, famille?: Carte['famille']): Carte => ({
  id: nom, nom, universId, largeur: 10, hauteur: 10, creeLe: '2026-12-12', ...(famille ? { famille } : {}),
});

describe('l’Atlas', () => {
  it('une carte d’avant l’Atlas est une carte du monde', () => {
    expect(familleDe(carte('Toril', 'srd'))).toBe('monde');
    expect(familleDe(carte('Bryn Shander', 'iwd', 'cite'))).toBe('cite');
    expect(familleDe({ ...carte('X', 'srd'), famille: 'n’importe' as Carte['famille'] })).toBe('monde');
  });

  it('range les cartes par famille, dans l’ordre de l’Atlas, sans famille vide', () => {
    const g = parFamille([carte('Undermountain', 'w', 'donjon'), carte('Eauprofonde', 'w', 'cite'), carte('Faerûn', 'w'), carte('Amphail', 'w', 'cite')]);
    expect(g.map((x) => [x.famille.id, x.cartes.map((c) => c.nom)])).toEqual([
      ['monde', ['Faerûn']],
      ['cite', ['Amphail', 'Eauprofonde']],
      ['donjon', ['Undermountain']],
    ]);
  });

  it('les portes : les cartes de chaque univers', () => {
    const m = cartesParUnivers([carte('A', 'srd'), carte('B', 'iwd'), carte('C', 'srd')]);
    expect([...m.entries()].map(([k, v]) => [k, v.length])).toEqual([['srd', 2], ['iwd', 1]]);
  });

  it('la fiche garde famille, notes et vignette', async () => {
    const c = await ajouterCarte(db, 'Ten-Towns', 'iwd', image(), new Date(), { famille: 'region', vignette: 'data:image/jpeg;base64,AA' });
    expect(c.famille).toBe('region');
    await modifierCarte(db, c.id, { famille: 'cite', notes: 'Les Dix-Cités' });
    const [lu] = await listerCartes(db);
    expect([lu!.famille, lu!.notes, lu!.vignette]).toEqual(['cite', 'Les Dix-Cités', 'data:image/jpeg;base64,AA']);
  });
});

describe('l’habillage et l’exploration', () => {
  it('compte les lieux visités et les repères découverts', () => {
    const c = { id: 'c', reperes: [{ id: 'r1', nom: 'Tour', x: 0, y: 0, decouvert: true }, { id: 'r2', nom: 'Épave', x: 0, y: 0, decouvert: false }] };
    const lieux: Pick<Lieu, 'positions' | 'visites'>[] = [
      { positions: { c: { x: 0, y: 0 } }, visites: [{ queteId: 'q', jour: 1, le: '' }] },
      { positions: { c: { x: 0, y: 0 } }, visites: [] },
      { positions: { autre: { x: 0, y: 0 } }, visites: [{ queteId: 'q', jour: 1, le: '' }] },
    ];
    expect(exploration(c, lieux)).toEqual({ decouverts: 2, total: 4 });
  });

  it('l’échelle tombe sur une longueur ronde', () => {
    expect(barreEchelle(1).texte).toBe('50 km'); // 90 km bruts → 50
    expect(barreEchelle(0.02).texte).toBe('2 km');
    expect(barreEchelle(0.0005).texte).toBe('50 m');
    const b = barreEchelle(3);
    expect(b.km).toBe(200);
    expect(Math.round(b.pixels)).toBe(67);
  });

  it('pose, découvre, déplace et retire un repère', async () => {
    const c = await ajouterCarte(db, 'Faerûn', 'srd', image());
    const r = await ajouterRepere(db, c.id, 'Krowen', { x: 0.2, y: 1.3 });
    expect(r).toMatchObject({ nom: 'Krowen', x: 0.2, y: 1, decouvert: false });
    await modifierRepere(db, c.id, r.id, { decouvert: true, x: -1 });
    expect((await listerCartes(db))[0]!.reperes).toEqual([{ ...r, decouvert: true, x: 0, y: 1 }]);
    await modifierRepere(db, c.id, r.id);
    expect((await listerCartes(db))[0]!.reperes).toEqual([]);
  });
});
