import { describe, expect, it } from 'vitest';
import { chargerRegles } from '../src/domaine/regles';

describe('les objets nés avec Questaria', () => {
  it('le carnet de Questaria rejoint les objets magiques, légendaire et rangé par ordre alphabétique', async () => {
    const r = await chargerRegles();
    const carnet = r.objets.find((o) => o.id === 'le-carnet-de-questaria');
    expect(carnet?.questaria).toBe(true);
    expect(carnet?.sousTitre).toMatch(/légendaire/);
    expect(carnet?.blocs.length).toBeGreaterThan(5);
    const noms = r.objets.map((o) => o.nom);
    expect([...noms].sort((a, b) => a.localeCompare(b, 'fr'))).toEqual(noms);
    expect(new Set(r.objets.map((o) => o.id)).size).toBe(r.objets.length);
  });
});
