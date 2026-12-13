import { describe, expect, it } from 'vitest';
import { effetDuSort, modArmeDe, sortArme, type Sort } from '../src/domaine/sorts';

const sort = (niveau: number, effet: Sort['effet']): Sort => ({
  id: 'x', nom: 'X', niveau, ecole: '', classes: [], incantation: '', rituel: false, portee: '', composantes: '', duree: '',
  concentration: false, texte: [], ...(effet ? { effet } : {}),
});

describe('les sorts qui se manient comme une arme (5.3.0)', () => {
  it('ajoutent le meilleur de Force ou de Dextérité, pas le modificateur d’incantation', () => {
    const s = sort(0, { lignes: [{ des: '1d4', bonus: 0, type: 'psychique', parNiveau: '' }], mod: 'arme' });
    expect(sortArme(s)).toBe(true);
    expect(modArmeDe({ for: -1, dex: 3 })).toBe(3);
    expect(effetDuSort(s, 0, 3, 4, 3)!.libelle).toBe('1d4 + 3 psychique');
  });
  it('le modificateur d’incantation reste celui des sorts ordinaires', () => {
    const s = sort(1, { lignes: [{ des: '1d8', bonus: 0, type: '', parNiveau: '1d8' }], soins: true, mod: true });
    expect(sortArme(s)).toBe(false);
    expect(effetDuSort(s, 2, 3, 4, 1)!.libelle).toBe('2d8 + 4 soins');
  });
  it('« tous les deux niveaux » : les dés montent un emplacement sur deux', () => {
    const s = sort(2, { lignes: [{ des: '1d8', bonus: 0, type: 'force', parNiveau: '1d8' }], mod: true, pas: 2 });
    expect(effetDuSort(s, 3, 5, 3)!.libelle).toBe('1d8 + 3 force');
    expect(effetDuSort(s, 4, 5, 3)!.libelle).toBe('2d8 + 3 force');
    expect(effetDuSort(s, 6, 5, 3)!.libelle).toBe('3d8 + 3 force');
  });
});
