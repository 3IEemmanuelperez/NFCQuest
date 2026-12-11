import { describe, expect, it } from 'vitest';
import { lettreDe, sectionsParLettre } from '../src/ui/bestiaire';

describe('le Bestiaire en sections', () => {
  it('range par première lettre, sans accent ; chiffres et signes sous « # », à la fin', () => {
    expect(lettreDe('Éléphant')).toBe('E');
    expect(lettreDe('œil tyran')).toBe('O');
    expect(lettreDe('3 gobelins')).toBe('#');
    const s = sectionsParLettre([{ nom: 'Zombi' }, { nom: 'Aboleth' }, { nom: '« Le Roi »' }, { nom: 'Ankheg' }, { nom: 'Élan' }]);
    expect(s.map(([l, x]) => [l, x.map((c) => c.nom)])).toEqual([
      ['A', ['Aboleth', 'Ankheg']],
      ['E', ['Élan']],
      ['Z', ['Zombi']],
      ['#', ['« Le Roi »']],
    ]);
  });
});
