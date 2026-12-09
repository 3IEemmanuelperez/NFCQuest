import donneesPnj from '../data/pnj.json';
import { describe, expect, it } from 'vitest';
import { hasardAGraine } from '../src/domaine/hasard';
import { accorder, descriptionPnj, proposerPnjs, surprisePnj, type Pnj } from '../src/domaine/pnj';
import { TYPES_LIEU } from '../src/domaine/lieux';

describe('générateur de PNJ', () => {
  it('accorde le rôle au genre', () => {
    expect(accorder('forgeronne|forgeron', 'f')).toBe('forgeronne');
    expect(accorder('forgeronne|forgeron', 'm')).toBe('forgeron');
    expect(accorder('aubergiste', 'm')).toBe('aubergiste');
  });
  it('3 propositions aux noms différents, pour chaque type de lieu et en chemin', () => {
    for (const typeLieu of TYPES_LIEU) {
      const p = proposerPnjs({ typeLieu }, hasardAGraine(2));
      expect(p).toHaveLength(3);
      expect(new Set(p.map((x) => x.nom)).size).toBe(3);
      for (const x of p) expect(x.role).not.toContain('|');
    }
    expect(proposerPnjs({ terrain: 'route' }, hasardAGraine(1))).toHaveLength(3);
    expect(proposerPnjs({}, hasardAGraine(1))).toHaveLength(3);
  });
  it('une aubergiste reste dans une auberge', () => {
    const roles = new Set(Array.from({ length: 100 }, (_, i) => proposerPnjs({ typeLieu: 'auberge' }, hasardAGraine(i), 1)[0]!.role));
    const permis = donneesPnj.roles.auberge.flatMap((r: string) => r.split('|'));
    expect(permis).toContain('aubergiste');
    for (const r of roles) expect(permis).toContain(r);
  });
  it('description accordée : « aubergiste, halfeline »', () => {
    expect(descriptionPnj({ role: 'aubergiste', peuple: 'halfelin', genre: 'f' })).toBe('aubergiste, halfeline');
  });
  it('la surprise fait parfois revenir un visage connu, de préférence d’ici', () => {
    const ici: Pnj = { id: 'a', nom: 'Rosie', lieuId: 'L1', rencontres: [], creeLe: '' };
    const ailleurs: Pnj = { id: 'b', nom: 'Thorgrim', lieuId: 'L2', rencontres: [], creeLe: '' };
    const h = hasardAGraine(5);
    let retours = 0;
    for (let i = 0; i < 1000; i++) {
      const s = surprisePnj({ typeLieu: 'auberge' }, [ici, ailleurs], 'L1', h);
      if ('connu' in s) {
        retours++;
        expect(s.connu.id).toBe('a');
      }
    }
    expect(retours).toBeGreaterThan(120);
    expect(retours).toBeLessThan(280);
  });
});
