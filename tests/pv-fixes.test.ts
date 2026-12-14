import { expect, test } from 'vitest';
import { fabriquerCreature, nouvelleSaisie, pvDeSaisie, texteAttaque } from '../src/domaine/univers';

test('5.5.1 : sans dé de vie, des PV fixes', () => {
  const s = { ...nouvelleSaisie('u'), pv: { nombre: 0, faces: 8, bonus: 40 } };
  expect(pvDeSaisie(s)).toEqual({ moyenne: 40, formule: '40' });
  expect(fabriquerCreature('x', s).pv.moyenne).toBe(40);
});

test('5.5.1 : une ligne de dégâts sans dé est fixe', () => {
  const s = nouvelleSaisie('u');
  const a = {
    id: 'a1', nom: 'Morsure', sorte: 'cac' as const, carac: 'for' as const, allonge: '1,50 m', portee: '', texte: '', toucherForce: 3,
    degats: [{ nombre: 0, faces: 4, bonus: 1, type: 'perforant', plusMod: false }, { nombre: 1, faces: 4, bonus: 0, type: 'acide', plusMod: false }],
  };
  expect(texteAttaque(a, s)).toBe("Corps à corps : +3, allonge 1,50 m. Touché : 1 dégâts perforants plus 2 (1d4) dégâts d'acide.");
});
