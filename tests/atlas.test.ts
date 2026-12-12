import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { ajouterCarte, cartesParUnivers, familleDe, listerCartes, modifierCarte, parFamille, type Carte } from '../src/domaine/cartes';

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
