import { describe, expect, it } from 'vitest';
import { decorDuCamp } from '../src/ui/vueCamp';

describe('6.90 · le camp en 3D', () => {
  it('le décor suit le voyage : la neige, le désert, la forêt, la plaine', () => {
    expect(decorDuCamp({ graine: 1, terrain: 'foret', climat: 'tempere', enneige: true }).sol).toBe('neige');
    expect(decorDuCamp({ graine: 1, terrain: 'plaine', climat: 'aride' })).toMatchObject({ sol: 'sable', arbres: 'rares' });
    expect(decorDuCamp({ graine: 1, terrain: 'foret', climat: 'tempere' })).toMatchObject({ sol: 'herbe', arbres: 'sapins' });
    expect(decorDuCamp({ graine: 1, terrain: 'plaine', climat: 'tempere' }).arbres).toBe('feuillus');
    expect(decorDuCamp({ graine: 1, terrain: 'montagne', climat: 'tempere' }).sol).toBe('roche');
  });
});
