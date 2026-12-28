import { describe, expect, it } from 'vitest';
import { nettoyerVehicule, nouveauVehicule, PROPULSIONS } from '../src/domaine/vehicules';

describe('la propulsion des avions (6.107)', () => {
  it('trois propulsions : l’hélice, la réaction, le supersonique', () => {
    expect(PROPULSIONS).toEqual(['helice', 'reaction', 'supersonique']);
  });
  it('un avion garde sa propulsion ; un autre véhicule la perd', () => {
    const v = { ...nouveauVehicule(), nom: 'Concorde', famille: 'avion' as const, propulsion: 'supersonique' as const };
    expect(nettoyerVehicule(v).propulsion).toBe('supersonique');
    expect(nettoyerVehicule({ ...v, famille: 'navire' }).propulsion).toBeUndefined();
    expect('propulsion' in nettoyerVehicule({ ...v, famille: 'spatial' })).toBe(false);
  });
});
