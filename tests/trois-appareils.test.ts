import { describe, expect, it } from 'vitest';
import { construireMontgolfiere } from '../src/ui/aerien';
import { construireQuestOfShadows, construireQuestOfTheStars, modeleQuestOfShadows, modeleQuestOfTheStars } from '../src/ui/corsairesEspace';
import { journalEmbarque, nomsVaisseau, prefixeDirigeable } from '../src/ui/zeppelin';
import { vehiculesIntegres } from '../src/domaine/vehicules';
import { aUneCinematique } from '../src/ui/cineVehicule';

// 6.78 : la Questagolfière, le Quest of the Stars, le Quest of Shadows ; et le Quest of Air.
describe('Trois appareils de plus', () => {
  it('la Questagolfière : la nacelle touche le sol quand elle est posée (16 m sous le cœur)', () => {
    const m = construireMontgolfiere();
    let bas = Infinity;
    let haut = -Infinity;
    for (let i = 0; i < m.length; i += 10) {
      bas = Math.min(bas, m[i + 1]!);
      haut = Math.max(haut, m[i + 1]!);
    }
    expect(bas).toBeCloseTo(-16);
    expect(haut).toBeGreaterThan(10);
  });

  it('les deux corsaires ont leurs faces et leurs tuyères', () => {
    expect(construireQuestOfTheStars().length % 11).toBe(0);
    expect(construireQuestOfShadows().length % 11).toBe(0);
    expect(modeleQuestOfTheStars().sorties).toHaveLength(3);
    expect(modeleQuestOfShadows().sorties).toHaveLength(4);
  });

  it('chacun a ses textes, et le nom du vaisseau va dans la phrase', () => {
    expect(prefixeDirigeable('montgolfiere')).toBe('mgf');
    expect(prefixeDirigeable('etoiles')).toBe('qst');
    expect(prefixeDirigeable('moderne')).toBe('zep');
    expect(nomsVaisseau('ombres').titre).toBe('Quest of Shadows');
    expect(journalEmbarque('zep', 'etoiles', 'Ici')).toContain('du Quest of the Stars');
    expect(journalEmbarque('zep', 'questerprise', 'Ici')).toContain('de l’USS Questerprise');
    expect(journalEmbarque('zep', 'montgolfiere', 'Ici')).toContain('Questagolfière');
  });

  it('au Garage, avec leurs cinématiques ; le zeppelin moderne s’appelle le Quest of Air', () => {
    const vs = vehiculesIntegres();
    for (const id of ['questagolfiere', 'quest-of-the-stars', 'quest-of-shadows']) expect(aUneCinematique(vs.find((v) => v.id === id))).toBe(true);
    expect(vs.find((v) => v.id === 'zeppelin')!.nom).toBe('Le Quest of Air');
  });
});
