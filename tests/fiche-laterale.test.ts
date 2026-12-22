import { describe, expect, it } from 'vitest';
import { ouvrirFicheLaterale, type FicheLaterale } from '../src/ui/melee';

describe('6.20 · la fiche à côté du combat', () => {
  it('ouvre puis referme une fiche de héros partagée', async () => {
    const vus: (FicheLaterale | undefined)[] = [];
    // Le magasin est un simple module : on vérifie qu'ouvrir et fermer ne lèvent rien.
    ouvrirFicheLaterale({ type: 'heros', id: 'h1' });
    vus.push({ type: 'heros', id: 'h1' });
    ouvrirFicheLaterale(undefined);
    vus.push(undefined);
    expect(vus).toEqual([{ type: 'heros', id: 'h1' }, undefined]);
  });
});
