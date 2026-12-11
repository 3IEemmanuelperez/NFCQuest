import { describe, expect, it } from 'vitest';
import { degatsDuTexte, segmenter } from '../src/domaine/des';

const d = (t: string) => degatsDuTexte(segmenter(t));

describe('les dégâts d’une attaque de créature', () => {
  it('lit la formule et le type (le Kobold)', () => {
    expect(d('Corps à corps ou à distance : +4, allonge 1,50 m ou portée 6/18 m. Touché : 4 (1d4 + 2) dégâts perforants.')).toEqual([
      { formule: '1d4 + 2', type: 'perforants' },
    ]);
  });
  it('ajoute les dégâts annoncés par « plus »', () => {
    expect(d('Corps à corps : +5, allonge 1,50 m. Touché : 10 (2d6 + 3) dégâts tranchants plus 4 (1d8) dégâts radiants.')).toEqual([
      { formule: '2d6 + 3', type: 'tranchants' },
      { formule: '1d8', type: 'radiants' },
    ]);
  });
  it('n’ajoute ni une variante à deux mains, ni des dégâts plus loin dans le texte', () => {
    expect(d('Corps à corps : +5, allonge 1,50 m. Touché : 7 (1d8 + 3) dégâts tranchants, ou 8 (1d10 + 3) dégâts tranchants à deux mains.')).toHaveLength(1);
    expect(d('Corps à corps : +5. Touché : 8 (1d10 + 3) dégâts contondants plus 10 (3d6) dégâts nécrotiques. Si la cible est maudite, son maximum diminue de 10 (3d6) toutes les 24 heures.')).toHaveLength(2);
  });
  it('lit des dégâts fixes sans dé', () => {
    expect(d('Corps à corps : +5, allonge 1,50 m. Touché : 1 dégât perforant.')).toEqual([{ formule: '1', type: 'perforant' }]);
  });
});
