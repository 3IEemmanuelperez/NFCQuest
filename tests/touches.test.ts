import { describe, expect, it } from 'vitest';
import type { Lancer } from '../src/domaine/des';
import { touches } from '../src/ui/des';

const jet = (total: number, critique?: Lancer['critique']): Lancer => ({
  libelle: 'Kobold : attaque', formule: '1d20+4', des: [], mod: 4, total, le: 0, ...(critique ? { critique } : {}),
});
const cibles = [{ nom: 'Aldric', ca: 17 }, { nom: 'Lyra', ca: 12 }];

describe('l’attaque d’un monstre contre la Compagnie', () => {
  it('ne touche que les héros dont la CA est atteinte', () => {
    expect(touches(jet(10), cibles)).toEqual([]);
    expect(touches(jet(12), cibles).map((c) => c.nom)).toEqual(['Lyra']);
    expect(touches(jet(17), cibles).map((c) => c.nom)).toEqual(['Aldric', 'Lyra']);
  });
  it('un 20 naturel touche tout le monde, un 1 naturel personne', () => {
    expect(touches(jet(15, 'reussite'), cibles)).toHaveLength(2);
    expect(touches(jet(25, 'echec'), cibles)).toEqual([]);
  });
});
