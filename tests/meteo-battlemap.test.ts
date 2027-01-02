// 6.133 : la météo d'une battlemap se garde avec la carte, et s'enlève.
import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { ajouterCarte, BATAILLE, METEOS_CARTE, modifierCarte } from '../src/domaine/cartes';

const image = { type: 'image/jpeg', donnees: new Uint8Array([255, 216]).buffer, largeur: 1200, hauteur: 900 };

describe('6.133 · la météo des battlemaps', () => {
  it('neuf météos, toutes différentes', () => {
    expect(METEOS_CARTE).toHaveLength(9);
    expect(new Set(METEOS_CARTE.map((m) => m.id)).size).toBe(9);
  });
  it('se garde avec la carte, et s’enlève', async () => {
    const db = new BaseQuete(`meteo-${Math.random()}`);
    const c = await ajouterCarte(db, 'Clairière', BATAILLE.id, image, new Date('2027-01-02'), { terrain: 'foret' });
    await modifierCarte(db, c.id, { meteo: 'orage' });
    expect((await db.cartes.get(c.id))?.meteo).toBe('orage');
    await modifierCarte(db, c.id, { meteo: undefined });
    expect((await db.cartes.get(c.id))?.meteo).toBeUndefined();
  });
});
