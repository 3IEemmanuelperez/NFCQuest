import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseQuete } from '../src/donnees/base';
import { declarerQuete } from '../src/domaine/jeu';
import { hasardAGraine } from '../src/domaine/hasard';
import {
  chanceOracle,
  consulter,
  coupDuDestin,
  ecrireChaos,
  evenement,
  inspirer,
  lireChaos,
  lireReponse,
  type Carnets,
} from '../src/domaine/oracle';

const vides: Carnets = { fils: [], pnjs: [], lieux: [], heros: [] };

describe('la chance de « oui »', () => {
  it('suit la probabilité, et le chaos la pousse de 5 par cran', () => {
    expect(chanceOracle('egal', 5)).toBe(50);
    expect(chanceOracle('probable', 5)).toBe(70);
    expect(chanceOracle('probable', 9)).toBe(90);
    expect(chanceOracle('probable', 1)).toBe(50);
    expect(chanceOracle('certain', 9)).toBe(99); // jamais certain tout à fait
    expect(chanceOracle('impossible', 1)).toBe(1);
  });
});

describe('les réponses nuancées', () => {
  it('à 50 % : oui, et / oui / oui, mais / non, mais / non / non, et', () => {
    expect(lireReponse(1, 50)).toBe('oui-et');
    expect(lireReponse(10, 50)).toBe('oui-et');
    expect(lireReponse(11, 50)).toBe('oui');
    expect(lireReponse(41, 50)).toBe('oui-mais');
    expect(lireReponse(50, 50)).toBe('oui-mais');
    expect(lireReponse(51, 50)).toBe('non-mais');
    expect(lireReponse(60, 50)).toBe('non-mais');
    expect(lireReponse(61, 50)).toBe('non');
    expect(lireReponse(91, 50)).toBe('non-et');
    expect(lireReponse(100, 50)).toBe('non-et');
  });
  it('les six réponses existent pour chaque probabilité, sur tous les d100', () => {
    for (const chance of [5, 15, 30, 50, 70, 85, 95]) {
      const vues = new Set(Array.from({ length: 100 }, (_, i) => lireReponse(i + 1, chance)));
      expect(vues.size).toBe(6);
    }
  });
});

describe('les coups du destin', () => {
  it('un double dont le chiffre ne dépasse pas le chaos', () => {
    expect(coupDuDestin(33, 5)).toBe(true);
    expect(coupDuDestin(66, 5)).toBe(false);
    expect(coupDuDestin(66, 6)).toBe(true);
    expect(coupDuDestin(34, 9)).toBe(false);
    expect(coupDuDestin(100, 9)).toBe(false);
  });
  it('puisent dans les carnets quand ils sont remplis, sinon des thèmes généraux', () => {
    const h = hasardAGraine(3);
    for (let i = 0; i < 50; i++) {
      const e = evenement(vides, h);
      expect(e.cible).toBeUndefined();
      expect(e.mots).toHaveLength(2);
    }
    const c: Carnets = { fils: ['La dette du passeur'], pnjs: ['Brunehilde'], lieux: ['Bryn Shander'], heros: ['Aldric'] };
    const cibles = new Set(Array.from({ length: 200 }, () => evenement(c, h).cible).filter(Boolean));
    expect(cibles).toEqual(new Set(['La dette du passeur', 'Brunehilde', 'Bryn Shander', 'Aldric']));
  });
  it('une consultation complète, reproductible', () => {
    const a = consulter('Le passeur ment-il ?', 'probable', 5, vides, hasardAGraine(42));
    const b = consulter('Le passeur ment-il ?', 'probable', 5, vides, hasardAGraine(42));
    expect(a).toEqual(b);
    expect(a.d100).toBeGreaterThanOrEqual(1);
    expect(a.d100).toBeLessThanOrEqual(100);
    expect(a.chance).toBe(70);
  });
});

describe('l’inspiration', () => {
  it('un mot par table, deux descripteurs différents', () => {
    const h = hasardAGraine(7);
    expect(inspirer('action-sujet', h)).toHaveLength(2);
    expect(inspirer('personnage', h)).toHaveLength(3);
    for (let i = 0; i < 30; i++) {
      const [a, b] = inspirer('descripteurs', h);
      expect(a).not.toBe(b);
    }
  });
});

describe('le chaos', () => {
  let db: BaseQuete;
  beforeEach(async () => {
    db = new BaseQuete('oracle-chaos');
    await db.open();
  });
  afterEach(async () => {
    await db.delete();
  });
  it('5 au départ, borné de 1 à 9, propre à chaque quête', async () => {
    expect(await lireChaos(db)).toBe(5);
    expect(await ecrireChaos(db, 12)).toBe(9); // hors quête
    expect(await lireChaos(db)).toBe(9);
    await declarerQuete(db, 'Q', '');
    expect(await lireChaos(db)).toBe(5); // la quête a le sien
    await ecrireChaos(db, 3);
    expect(await lireChaos(db)).toBe(3);
    expect(await ecrireChaos(db, 0)).toBe(1);
  });
});
